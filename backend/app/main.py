from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from . import models
from .database import engine
from .routers import users, tournaments, matches, leaderboard
from .websockets import manager
from fastapi import WebSocket, WebSocketDisconnect

models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="eSports Tournament Management System API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins in development
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

app.include_router(users.router, tags=["Users"])
app.include_router(tournaments.router, prefix="/tournaments", tags=["Tournaments"])
app.include_router(matches.router, prefix="/matches", tags=["Matches"])
app.include_router(leaderboard.router, prefix="/leaderboard", tags=["Leaderboard"])


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    message = exc.detail if isinstance(exc.detail, str) else "Request failed"
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": f"HTTP_{exc.status_code}",
            "message": message,
            "details": exc.detail if isinstance(exc.detail, dict) else None,
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=422,
        content={
            "code": "VALIDATION_ERROR",
            "message": "Validation failed",
            "details": exc.errors(),
        },
    )

@app.get("/")
def read_root():
    return {"message": "Welcome to the eSports Tournament API"}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket)
