from datetime import datetime, timedelta

from sqlalchemy.orm import Session, joinedload

from . import auth, models, schemas


def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()


def create_user(db: Session, user: schemas.UserCreate):
    hashed_password = auth.get_password_hash(user.password)
    role = models.RoleEnum.admin if db.query(models.User).count() == 0 else models.RoleEnum.player
    db_user = models.User(name=user.name, email=user.email, hashed_password=hashed_password, role=role)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def create_admin_user(db: Session, user: schemas.AdminCreate):
    hashed_password = auth.get_password_hash(user.password)
    db_user = models.User(
        name=user.name,
        email=user.email,
        hashed_password=hashed_password,
        role=models.RoleEnum.admin,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


def get_users(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.User).offset(skip).limit(limit).all()


def set_player_bonus_points(db: Session, user: models.User, bonus_points: int):
    override = db.query(models.PlayerStatOverride).filter(models.PlayerStatOverride.user_id == user.id).first()
    if not override:
        override = models.PlayerStatOverride(user_id=user.id, bonus_points=bonus_points)
        db.add(override)
    else:
        override.bonus_points = bonus_points
    db.commit()
    db.refresh(override)
    return override


def create_tournament(db: Session, tournament: schemas.TournamentCreate):
    db_tournament = models.Tournament(**tournament.model_dump())
    db.add(db_tournament)
    db.commit()
    db.refresh(db_tournament)
    return db_tournament


def get_tournaments(
    db: Session,
    skip: int = 0,
    limit: int = 100,
    game: str | None = None,
    status: str | None = None,
    sort: str = "latest",
):
    query = db.query(models.Tournament)
    if game:
        query = query.filter(models.Tournament.game.ilike(f"%{game}%"))
    if status:
        query = query.filter(models.Tournament.status == status)

    order_expr = models.Tournament.start_date.asc() if sort == "upcoming" else models.Tournament.created_at.desc()
    return query.order_by(order_expr).offset(skip).limit(limit).all()


def get_tournament(db: Session, tournament_id: int):
    return db.query(models.Tournament).filter(models.Tournament.id == tournament_id).first()


def update_tournament(db: Session, tournament: models.Tournament, payload: schemas.TournamentUpdate):
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(tournament, key, value)
    db.commit()
    db.refresh(tournament)
    return tournament


def set_tournament_status(db: Session, tournament: models.Tournament, status: models.TournamentStatusEnum):
    tournament.status = status
    db.commit()
    db.refresh(tournament)
    return tournament


def delete_tournament(db: Session, tournament: models.Tournament):
    db.delete(tournament)
    db.commit()


def get_registration(db: Session, tournament_id: int, user_id: int):
    return (
        db.query(models.Registration)
        .filter(models.Registration.tournament_id == tournament_id, models.Registration.user_id == user_id)
        .first()
    )


def create_registration(db: Session, tournament_id: int, user_id: int):
    db_registration = models.Registration(tournament_id=tournament_id, user_id=user_id)
    db.add(db_registration)
    db.commit()
    db.refresh(db_registration)
    return db_registration


def get_tournament_registrations(db: Session, tournament_id: int):
    return db.query(models.Registration).filter(models.Registration.tournament_id == tournament_id).all()


def get_tournament_approved_registrations(db: Session, tournament_id: int):
    return (
        db.query(models.Registration)
        .filter(
            models.Registration.tournament_id == tournament_id,
            models.Registration.status == models.RegistrationStatusEnum.approved,
        )
        .all()
    )


def get_registration_by_id(db: Session, registration_id: int):
    return db.query(models.Registration).filter(models.Registration.id == registration_id).first()


def get_user_registrations(db: Session, user_id: int):
    return (
        db.query(models.Registration)
        .options(joinedload(models.Registration.tournament))
        .filter(models.Registration.user_id == user_id)
        .order_by(models.Registration.created_at.desc())
        .all()
    )


def update_registration_status(
    db: Session,
    registration: models.Registration,
    status: models.RegistrationStatusEnum,
    reviewed_by: int | None = None,
    reason: str | None = None,
):
    registration.status = status
    registration.reviewed_by = reviewed_by
    registration.reviewed_at = datetime.utcnow()
    registration.review_reason = reason
    db.commit()
    db.refresh(registration)
    return registration


def create_match(db: Session, match: schemas.MatchCreate):
    db_match = models.Match(**match.model_dump())
    db.add(db_match)
    db.commit()
    db.refresh(db_match)
    return db_match


def create_bracket_matches(db: Session, tournament_id: int, participant_ids: list[int]):
    if len(participant_ids) < 2:
        return []

    # Single elimination skeleton; pairs by current order.
    current_round = participant_ids[:]
    round_number = 1
    created_matches: list[models.Match] = []
    scheduled_at = datetime.utcnow() + timedelta(hours=1)
    previous_round_matches: list[models.Match] = []

    while len(current_round) > 1:
        next_round_size = (len(current_round) + 1) // 2
        next_round_placeholders = [None] * next_round_size
        round_matches: list[models.Match] = []
        slot = 1
        for idx in range(0, len(current_round), 2):
            player1_id = current_round[idx]
            player2_id = current_round[idx + 1] if idx + 1 < len(current_round) else current_round[idx]
            match = models.Match(
                tournament_id=tournament_id,
                player1_id=player1_id,
                player2_id=player2_id,
                scheduled_at=scheduled_at,
                round_number=round_number,
                slot_number=slot,
            )
            db.add(match)
            round_matches.append(match)
            slot += 1

        db.flush()

        if previous_round_matches:
            for prev in previous_round_matches:
                target_index = max((prev.slot_number or 1) - 1, 0) // 2
                if target_index < len(round_matches):
                    prev.next_match_id = round_matches[target_index].id

        created_matches.extend(round_matches)
        previous_round_matches = round_matches
        current_round = next_round_placeholders
        round_number += 1
        scheduled_at += timedelta(hours=2)

    db.commit()
    for match in created_matches:
        db.refresh(match)
    return created_matches


def get_match(db: Session, match_id: int):
    return db.query(models.Match).filter(models.Match.id == match_id).first()


def update_match_result(db: Session, match: models.Match, result: schemas.MatchUpdate):
    match.score1 = result.score1
    match.score2 = result.score2
    match.winner_id = result.winner_id
    
    if match.next_match_id and match.winner_id:
        next_match = get_match(db, match.next_match_id)
        if next_match:
            # Determine if this match goes to slot 1 or 2 of the next match
            # If current slot is odd, it's player1, if even, it's player2
            if (match.slot_number or 1) % 2 != 0:
                next_match.player1_id = match.winner_id
            else:
                next_match.player2_id = match.winner_id

    db.commit()
    db.refresh(match)
    return match


def get_matches(db: Session, tournament_id: int | None = None):
    query = db.query(models.Match)
    if tournament_id is not None:
        query = query.filter(models.Match.tournament_id == tournament_id)
    return query.order_by(models.Match.round_number.asc(), models.Match.slot_number.asc(), models.Match.scheduled_at.asc()).all()


def get_user_matches(db: Session, user_id: int):
    return (
        db.query(models.Match)
        .filter((models.Match.player1_id == user_id) | (models.Match.player2_id == user_id))
        .order_by(models.Match.scheduled_at.asc())
        .all()
    )


def get_leaderboard(db: Session):
    players = db.query(models.User).filter(models.User.role == models.RoleEnum.player).all()
    overrides = db.query(models.PlayerStatOverride).all()
    bonus_map = {row.user_id: row.bonus_points for row in overrides}
    rows = []
    for player in players:
        wins = db.query(models.Match).filter(models.Match.winner_id == player.id).count()
        matches_played = db.query(models.Match).filter(
            (models.Match.winner_id != None) & 
            ((models.Match.player1_id == player.id) | (models.Match.player2_id == player.id))
        ).count()
        base_points = wins * 3 + max(matches_played - wins, 0)
        bonus_points = bonus_map.get(player.id, 0)
        points = base_points + bonus_points
        win_rate = round((wins / matches_played) * 100, 2) if matches_played else 0.0
        rows.append(
            {
                "user_id": player.id,
                "name": player.name,
                "wins": wins,
                "matches_played": matches_played,
                "base_points": base_points,
                "bonus_points": bonus_points,
                "points": points,
                "win_rate": win_rate,
            }
        )
    rows.sort(key=lambda row: (row["points"], row["wins"], row["win_rate"]), reverse=True)
    for idx, row in enumerate(rows, start=1):
        row["rank"] = idx
    return rows


def refresh_tournament_status(db: Session, tournament: models.Tournament):
    approved_count = (
        db.query(models.Registration)
        .filter(
            models.Registration.tournament_id == tournament.id,
            models.Registration.status == models.RegistrationStatusEnum.approved,
        )
        .count()
    )
    total_matches = db.query(models.Match).filter(models.Match.tournament_id == tournament.id).count()
    completed_matches = (
        db.query(models.Match)
        .filter(models.Match.tournament_id == tournament.id, models.Match.winner_id.isnot(None))
        .count()
    )

    next_status = tournament.status
    if total_matches > 0 and completed_matches == total_matches:
        next_status = models.TournamentStatusEnum.completed
    elif total_matches > 0 and completed_matches < total_matches:
        next_status = models.TournamentStatusEnum.ongoing
    elif approved_count >= 2:
        next_status = models.TournamentStatusEnum.ongoing if tournament.start_date <= datetime.utcnow() else models.TournamentStatusEnum.upcoming
    else:
        next_status = models.TournamentStatusEnum.upcoming

    if next_status != tournament.status:
        tournament.status = next_status
        db.commit()
        db.refresh(tournament)
    return tournament
