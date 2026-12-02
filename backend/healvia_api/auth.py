import os
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, sessionmaker
from werkzeug.security import check_password_hash, generate_password_hash

from .database import get_db
from .models import AdminAuthorization, User

router = APIRouter(prefix="/api")
DatabaseSession = Annotated[Session, Depends(get_db)]

VALID_ROLES = {"patient", "pharmacy", "hospital", "admin"}


class LoginRequest(BaseModel):
    email: str = Field(default="", max_length=320)
    password: str = Field(default="", max_length=1024)
    role: str | None = Field(default=None, max_length=32)


class RegisterRequest(BaseModel):
    name: str = Field(default="", max_length=200)
    email: str = Field(default="", max_length=320)
    password: str = Field(default="", max_length=1024)
    role: str = Field(default="patient", max_length=32)
    phone: str = Field(default="", max_length=50)
    org_name: str | None = Field(default=None, max_length=200)


class ProfileUpdateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    phone: str = Field(default="", max_length=50)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=1024)
    new_password: str = Field(min_length=6, max_length=1024)


def public_user(user: User | None) -> dict[str, object] | None:
    if user is None:
        return None
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "phone": user.phone,
        "role": user.role,
        "org_name": user.org_name,
        "ref_id": user.ref_id,
        "status": user.status,
    }


def seed_configured_admin(session_factory: sessionmaker[Session]) -> None:
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    if not email and not password:
        return
    if not email or len(password) < 6 or "@" not in email:
        raise RuntimeError(
            "Set a valid ADMIN_EMAIL and an ADMIN_PASSWORD with at least 6 characters."
        )
    with session_factory() as db:
        existing = db.scalar(select(User).where(func.lower(User.email) == email))
        if existing is not None:
            if existing.role != "admin":
                raise RuntimeError(
                    "ADMIN_EMAIL belongs to a non-admin account. Choose a different configured Admin email."
                )
            return
        account = User(
            name=email.split("@", 1)[0],
            email=email,
            phone="",
            password_hash=generate_password_hash(password),
            role="admin",
            status="Active",
            created_at=datetime.now().isoformat(timespec="seconds"),
        )
        db.add(account)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            existing = db.scalar(select(User).where(func.lower(User.email) == email))
            if existing is None or existing.role != "admin":
                raise RuntimeError(
                    "Could not safely create the configured Healvia Admin account."
                )


def is_admin_account_authorized(email: str, db: Session) -> bool:
    normalized_email = email.strip().lower()
    configured_admins = {
        os.getenv("ADMIN_EMAIL", "").strip().lower(),
        os.getenv("HEALVIA_ADMIN_EMAIL", "").strip().lower(),
    }
    if normalized_email and normalized_email in configured_admins:
        return True
    if (
        os.getenv("DEMO_MODE", "").strip().lower() == "true"
        and normalized_email == "admin@example.com"
    ):
        return True
    return (
        db.scalar(
            select(AdminAuthorization.email).where(
                func.lower(AdminAuthorization.email) == normalized_email
            )
        )
        is not None
    )


def current_user(request: Request, db: Session) -> User | None:
    user_id = request.session.get("user_id")
    if not isinstance(user_id, int):
        return None
    user = db.get(User, user_id)
    if user is not None and user.role == "admin":
        if not is_admin_account_authorized(user.email, db):
            return None
    return user


def require_roles(*roles: str):
    def dependency(
        request: Request,
        db: DatabaseSession,
    ) -> User:
        user = current_user(request, db)
        if user is None:
            raise HTTPException(status_code=401, detail="Please login first.")
        if roles and user.role not in roles:
            raise HTTPException(
                status_code=403,
                detail="Not allowed for your role.",
            )
        return user

    return dependency


def _failure(status_code: int, message: str) -> JSONResponse:
    return JSONResponse(
        status_code=status_code,
        content={"success": False, "message": message},
    )


@router.post("/auth/login")
def login(
    payload: LoginRequest,
    request: Request,
    db: DatabaseSession,
) -> JSONResponse:
    email = payload.email.strip().lower()
    password = payload.password
    requested_role = (payload.role or "").strip().lower()
    if requested_role and requested_role not in VALID_ROLES:
        return _failure(400, "Please choose a valid account type.")

    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if user is None or not check_password_hash(user.password_hash, password):
        return _failure(
            401,
            "Invalid email or password. If you are new, please register first.",
        )
    if user.status == "Pending":
        return _failure(
            403,
            "Your account is waiting for Admin approval. Please try again after the Admin approves your registration.",
        )
    if user.status in {"Rejected", "Suspended"}:
        return _failure(
            403,
            "Your account was not approved. Please contact the Admin.",
        )
    if user.role == "admin" and not is_admin_account_authorized(user.email, db):
        return _failure(
            403,
            "This Admin account is not authorized. Contact an Admin.",
        )
    if requested_role == "admin" and user.role != "admin":
        return _failure(
            403,
            "This account does not have Admin access. Use the authorized Google account or contact an Admin.",
        )
    if requested_role and requested_role != user.role:
        return _failure(
            403,
            f"This email belongs to a {user.role} account. Choose that account type instead.",
        )

    request.session["user_id"] = user.id
    return JSONResponse(
        content={"success": True, "user": public_user(user)},
    )


@router.post("/auth/register")
def register(
    payload: RegisterRequest,
    request: Request,
    db: DatabaseSession,
) -> JSONResponse:
    name = payload.name.strip()
    email = payload.email.strip().lower()
    password = payload.password
    role = payload.role
    if role == "admin":
        return _failure(
            403,
            "Admin registration is restricted. Contact an Admin.",
        )
    if role not in {"patient", "pharmacy", "hospital"}:
        role = "patient"
    if not name or not email or len(password) < 6:
        return _failure(
            400,
            "Name, email and a 6+ character password are required.",
        )
    if db.scalar(select(User.id).where(func.lower(User.email) == email)) is not None:
        return _failure(409, "Email already registered. Please login.")

    status = "Active" if role == "patient" else "Pending"
    user = User(
        name=name,
        email=email,
        phone=payload.phone,
        password_hash=generate_password_hash(password),
        role=role,
        org_name=(payload.org_name or name).strip(),
        status=status,
        created_at=datetime.now().isoformat(timespec="seconds"),
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        if db.scalar(select(User.id).where(func.lower(User.email) == email)) is not None:
            return _failure(409, "Email already registered. Please login.")
        raise
    db.refresh(user)

    if status == "Pending":
        return JSONResponse(
            content={
                "success": True,
                "pending": True,
                "message": (
                    f"Registration received! Your {role} account is waiting for "
                    "Admin approval. You can login after the Admin approves it."
                ),
            }
        )

    request.session["user_id"] = user.id
    return JSONResponse(
        content={"success": True, "user": public_user(user)},
    )


@router.post("/auth/logout")
def logout(request: Request) -> dict[str, bool]:
    request.session.clear()
    return {"success": True}


@router.get("/me")
def me(request: Request, db: DatabaseSession) -> dict[str, object]:
    return {"success": True, "user": public_user(current_user(request, db))}


@router.post("/auth/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    user: Annotated[User, Depends(require_roles("patient", "pharmacy", "hospital", "admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Enter your name.")
    user.name = name
    user.phone = payload.phone.strip()
    db.commit()
    db.refresh(user)
    return {"success": True, "user": public_user(user)}


@router.post("/auth/change-password")
def change_password(
    payload: PasswordChangeRequest,
    user: Annotated[User, Depends(require_roles("patient", "pharmacy", "hospital", "admin"))],
    db: DatabaseSession,
) -> dict[str, bool]:
    if not check_password_hash(user.password_hash, payload.current_password):
        raise HTTPException(status_code=400, detail="Current password is incorrect.")
    user.password_hash = generate_password_hash(payload.new_password)
    db.commit()
    return {"success": True}
