from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from ..websockets import manager
import asyncio
from sqlalchemy.orm import Session

from .. import auth, crud, database, models, schemas
from ..email_utils import send_winner_email

router = APIRouter()


@router.post("/", response_model=schemas.MatchResponse)
def create_match(
    match: schemas.MatchCreate,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, match.tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    if match.player1_id == match.player2_id:
        raise HTTPException(status_code=400, detail="A player cannot play against themselves")



    created = crud.create_match(db, match)
    crud.refresh_tournament_status(db, tournament)
    return created


@router.get("/", response_model=list[schemas.MatchResponse])
def list_matches(tournament_id: int | None = None, db: Session = Depends(database.get_db)):
    return crud.get_matches(db, tournament_id=tournament_id)


@router.get("/user/my-matches", response_model=list[schemas.MatchResponse])
def my_matches(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_user_matches(db, current_user.id)


@router.patch("/{match_id}/result", response_model=schemas.MatchResponse)
def update_result(
    match_id: int,
    payload: schemas.MatchUpdate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    match = crud.get_match(db, match_id)
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")
    valid_winners = {match.player1_id, match.player2_id}
    if payload.winner_id not in valid_winners:
        raise HTTPException(status_code=400, detail="Winner must be one of the participating players")
    if payload.score1 == payload.score2:
        raise HTTPException(status_code=400, detail="Draws are not allowed for this scoring model")
    updated = crud.update_match_result(db, match, payload)
    tournament = crud.get_tournament(db, updated.tournament_id)
    if tournament:
        crud.refresh_tournament_status(db, tournament)

    if payload.winner_id:
        winner = crud.get_user(db, payload.winner_id)
        if winner and tournament:
            background_tasks.add_task(send_winner_email, winner.email, winner.name, tournament.name)

    background_tasks.add_task(manager.broadcast, {"type": "MATCH_UPDATED", "match_id": match_id})
    return updated


@router.post("/tournaments/{tournament_id}/generate-bracket", response_model=list[schemas.MatchResponse])
def generate_bracket(
    tournament_id: int,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    existing_matches = crud.get_matches(db, tournament_id=tournament_id)
    if existing_matches:
        raise HTTPException(status_code=400, detail="Bracket already exists for this tournament")

    approved_regs = crud.get_tournament_approved_registrations(db, tournament_id)
    participant_ids = [reg.user_id for reg in approved_regs]
    if len(participant_ids) < 2:
        raise HTTPException(status_code=400, detail="At least 2 approved participants required for bracket")

    matches = crud.create_bracket_matches(db, tournament_id=tournament_id, participant_ids=participant_ids)
    crud.refresh_tournament_status(db, tournament)
    return matches
