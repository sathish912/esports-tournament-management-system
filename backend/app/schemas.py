from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from .models import RegistrationStatusEnum, RoleEnum, TournamentStatusEnum


class UserBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(min_length=6, max_length=128)


class AdminCreate(UserBase):
    password: str = Field(min_length=6, max_length=128)


class UserResponse(UserBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    role: RoleEnum
    created_at: datetime


class PlayerStatOverrideUpdate(BaseModel):
    bonus_points: int = Field(default=0, ge=-100000, le=100000)


class TournamentBase(BaseModel):
    name: str = Field(min_length=2, max_length=180)
    game: str = Field(min_length=2, max_length=80)
    max_players: int = Field(ge=2, le=1024)
    start_date: datetime
    rules: Optional[str] = None


class TournamentCreate(TournamentBase):
    pass


class TournamentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=180)
    game: Optional[str] = Field(default=None, min_length=2, max_length=80)
    max_players: Optional[int] = Field(default=None, ge=2, le=1024)
    start_date: Optional[datetime] = None
    status: Optional[TournamentStatusEnum] = None
    rules: Optional[str] = None


class TournamentResponse(TournamentBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: TournamentStatusEnum
    created_at: datetime


class RegistrationCreate(BaseModel):
    tournament_id: int


class RegistrationStatusUpdate(BaseModel):
    status: RegistrationStatusEnum
    reason: Optional[str] = Field(default=None, max_length=500)


class RegistrationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    tournament_id: int
    status: RegistrationStatusEnum
    reviewed_by: Optional[int]
    reviewed_at: Optional[datetime]
    review_reason: Optional[str]
    created_at: datetime


class RegistrationWithTournament(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    status: RegistrationStatusEnum
    created_at: datetime
    tournament: TournamentResponse


class MatchCreate(BaseModel):
    tournament_id: int
    player1_id: int
    player2_id: int
    scheduled_at: datetime


class MatchUpdate(BaseModel):
    score1: int = Field(ge=0)
    score2: int = Field(ge=0)
    winner_id: int


class MatchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    tournament_id: int
    player1_id: Optional[int]
    player2_id: Optional[int]
    score1: int
    score2: int
    winner_id: Optional[int]
    scheduled_at: datetime
    round_number: Optional[int]
    slot_number: Optional[int]
    next_match_id: Optional[int]
    created_at: datetime


class LeaderboardItem(BaseModel):
    rank: int
    user_id: int
    name: str
    wins: int
    matches_played: int
    base_points: int
    bonus_points: int
    points: int
    win_rate: float


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    email: Optional[str] = None
