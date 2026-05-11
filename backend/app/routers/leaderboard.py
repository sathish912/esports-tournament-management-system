from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import crud, database, schemas

router = APIRouter()


@router.get("/", response_model=list[schemas.LeaderboardItem])
def leaderboard(db: Session = Depends(database.get_db)):
    return crud.get_leaderboard(db)
