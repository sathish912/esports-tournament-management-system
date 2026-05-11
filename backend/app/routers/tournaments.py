from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from .. import auth, crud, database, models, schemas

router = APIRouter()
ALLOWED_STATUS_TRANSITIONS = {
    models.TournamentStatusEnum.upcoming: {models.TournamentStatusEnum.ongoing},
    models.TournamentStatusEnum.ongoing: {models.TournamentStatusEnum.completed},
    models.TournamentStatusEnum.completed: set(),
}


@router.post("/", response_model=schemas.TournamentResponse)
def create_tournament(
    tournament: schemas.TournamentCreate,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    return crud.create_tournament(db, tournament)


@router.get("/", response_model=list[schemas.TournamentResponse])
def list_tournaments(
    skip: int = 0,
    limit: int = 100,
    game: str | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    sort: str = Query(default="latest", pattern="^(latest|upcoming)$"),
    db: Session = Depends(database.get_db),
):
    return crud.get_tournaments(db, skip=skip, limit=limit, game=game, status=status_filter, sort=sort)


@router.patch("/{tournament_id}", response_model=schemas.TournamentResponse)
def edit_tournament(
    tournament_id: int,
    payload: schemas.TournamentUpdate,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    if payload.status and payload.status != tournament.status:
        allowed = ALLOWED_STATUS_TRANSITIONS.get(tournament.status, set())
        if payload.status not in allowed:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid status transition from {tournament.status.value} to {payload.status.value}",
            )
    return crud.update_tournament(db, tournament, payload)


@router.delete("/{tournament_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_tournament(
    tournament_id: int,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    crud.delete_tournament(db, tournament)
    return None


@router.post("/{tournament_id}/register", response_model=schemas.RegistrationResponse)
def register_for_tournament(
    tournament_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    if tournament.status != models.TournamentStatusEnum.upcoming:
        raise HTTPException(status_code=400, detail="Registration is open only for upcoming tournaments")

    existing = crud.get_registration(db, tournament_id=tournament_id, user_id=current_user.id)
    if existing:
        raise HTTPException(status_code=409, detail="Already registered for this tournament")

    approved_count = len(crud.get_tournament_approved_registrations(db, tournament_id))
    if approved_count >= tournament.max_players:
        raise HTTPException(status_code=400, detail="Tournament player limit reached")

    return crud.create_registration(db, tournament_id=tournament_id, user_id=current_user.id)


@router.get("/user/my-tournaments", response_model=list[schemas.RegistrationWithTournament])
def my_tournaments(
    db: Session = Depends(database.get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    return crud.get_user_registrations(db, current_user.id)


@router.get("/{tournament_id}/registrations", response_model=list[schemas.RegistrationResponse])
def tournament_registrations(
    tournament_id: int,
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")
    return crud.get_tournament_registrations(db, tournament_id)


@router.get("/registrations/pending", response_model=list[schemas.RegistrationResponse])
def global_pending_registrations(
    db: Session = Depends(database.get_db),
    _: models.User = Depends(auth.get_current_admin),
):
    return db.query(models.Registration).filter(models.Registration.status == models.RegistrationStatusEnum.pending).all()

@router.patch("/{tournament_id}/registrations/{registration_id}", response_model=schemas.RegistrationResponse)
def review_registration(
    tournament_id: int,
    registration_id: int,
    payload: schemas.RegistrationStatusUpdate,
    db: Session = Depends(database.get_db),
    current_admin: models.User = Depends(auth.get_current_admin),
):
    tournament = crud.get_tournament(db, tournament_id)
    if not tournament:
        raise HTTPException(status_code=404, detail="Tournament not found")

    registration = crud.get_registration_by_id(db, registration_id)
    if not registration or registration.tournament_id != tournament_id:
        raise HTTPException(status_code=404, detail="Registration not found")

    if payload.status == models.RegistrationStatusEnum.approved:
        approved_regs = crud.get_tournament_approved_registrations(db, tournament_id)
        approved_without_current = [reg for reg in approved_regs if reg.id != registration_id]
        if len(approved_without_current) >= tournament.max_players:
            raise HTTPException(status_code=400, detail="Tournament approved player limit reached")

    updated = crud.update_registration_status(
        db,
        registration=registration,
        status=payload.status,
        reviewed_by=current_admin.id,
        reason=payload.reason,
    )
    crud.refresh_tournament_status(db, tournament)
    return updated
