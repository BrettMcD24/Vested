from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .db import Base, SessionLocal, engine
from .reminders import generate_tasks
from .routers import admin, donors, letters, parish, public

app = FastAPI(title="Vested API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(parish.router)
app.include_router(admin.router)
app.include_router(donors.router)
app.include_router(letters.router)
app.include_router(public.router)


@app.on_event("startup")
def startup():
    Base.metadata.create_all(engine)
    # Stand-in for the nightly job: refresh reminders whenever the API starts.
    with SessionLocal() as db:
        generate_tasks(db)


@app.get("/")
def root():
    return {"message": "Vested API is running. Open http://localhost:3000 for the app.", "docs": "/docs"}


@app.get("/api/health")
def health():
    return {"ok": True}
