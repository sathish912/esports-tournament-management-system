# eSports Tournament Management System (ETMS)

## Overview
A Full Stack web application designed for managing eSports tournaments. Players can register for tournaments, view matches, and track their rankings on the global leaderboard. Admins can create tournaments and manage matches and results.

## Tech Stack
- **Frontend**: React.js (Vite), Tailwind CSS, React Router, Axios
- **Backend**: FastAPI, SQLAlchemy
- **Database**: MySQL (default), PostgreSQL (optional)

## Setup Instructions

### 1. Database Configuration
By default, the backend is configured for **MySQL**:
```env
DATABASE_URL=mysql+pymysql://root:mysql%402026@127.0.0.1:3306/etms?charset=utf8mb4
```
Notes:
- Database name should already exist (`etms`).
- If your password contains special characters (like `@`), URL-encode them (`@` -> `%40`).
- You can place this in `backend/.env` to override defaults safely.

Optional PostgreSQL configuration:
```env
DATABASE_URL=postgresql://user:password@localhost/etms
```

### 2. Backend Setup
1. Open a terminal and navigate to the project root.
2. Install dependencies:
   ```bash
   pip install -r backend/requirements.txt
   ```
3. Run the FastAPI server:
   ```bash
   python run_backend.py
   ```
   *The backend will be available at http://localhost:8000*
   *(Swagger UI available at http://localhost:8000/docs)*

### 3. Frontend Setup
1. Open a new terminal and navigate to the `frontend` directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   *The frontend will be available at http://localhost:5173*

## Application Workflow
- **First Registered User**: The first user to register automatically gets the `admin` role for testing.
- **Admin Dashboard**:
  - Create, update status, and delete tournaments
  - View tournament registrations
  - Schedule matches and update match results
- **Player Dashboard**:
  - Search/filter tournaments by game and status
  - Register for tournaments (with duplicate and capacity checks)
  - View registered tournaments and scheduled matches
- **Leaderboard**:
  - Auto-calculated from match outcomes using wins, points, and win rate

## Implemented API Endpoints

### Auth
- `POST /register`
- `POST /login`
- `GET /users/me`

### Users
- `GET /users` (admin)

### Tournaments
- `POST /tournaments/` (admin)
- `GET /tournaments/`
- `PATCH /tournaments/{id}` (admin)
- `DELETE /tournaments/{id}` (admin)
- `POST /tournaments/{id}/register`
- `GET /tournaments/user/my-tournaments`
- `GET /tournaments/{id}/registrations` (admin)

### Matches
- `POST /matches/` (admin)
- `GET /matches`
- `GET /matches/user/my-matches`
- `PATCH /matches/{id}/result` (admin)

### Leaderboard
- `GET /leaderboard/`
