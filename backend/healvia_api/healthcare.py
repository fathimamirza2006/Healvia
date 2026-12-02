import json
import math
import re
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError
from werkzeug.security import generate_password_hash

from .auth import require_roles
from .database import get_db
from .integrations import send_automatic_admin_sms, send_automatic_sms
from .models import (
    AdminAuthorization,
    Appointment,
    Doctor,
    FacilityReport,
    FacilityReview,
    HealthRecord,
    Hospital,
    MedicineInventory,
    Notification,
    NotificationUserState,
    Order,
    Pharmacy,
    Scheme,
    SupportTicket,
    User,
)

router = APIRouter(prefix="/api")
DatabaseSession = Annotated[Session, Depends(get_db)]
PatientUser = Annotated[User, Depends(require_roles("patient"))]
AdminUser = Annotated[User, Depends(require_roles("admin"))]
AuthenticatedUser = Annotated[
    User, Depends(require_roles("patient", "pharmacy", "hospital", "admin"))
]


class InventoryUpdate(BaseModel):
    pharmacy_id: int = Field(gt=0)
    medicine_name: str = Field(min_length=1, max_length=200)
    available: bool
    quantity: int = Field(ge=0, le=100000)


class AppointmentCreate(BaseModel):
    doctor_id: int | None = Field(default=None, gt=0)
    doctor_name: str = Field(min_length=1, max_length=200)
    hospital: str = Field(default="", max_length=200)
    date: str = Field(min_length=1, max_length=30)
    time: str = Field(default="", max_length=30)
    reason: str = Field(default="", max_length=2000)


class OrderCreate(BaseModel):
    pharmacy_id: int = Field(gt=0)
    medicine: str = Field(min_length=1, max_length=200)
    quantity: int = Field(default=1, ge=1, le=100)


class StatusUpdate(BaseModel):
    status: str = Field(min_length=1, max_length=32)


class DoctorCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    specialty: str = Field(default="", max_length=200)
    hospital: str = Field(default="", max_length=200)
    phone: str = Field(default="", max_length=50)
    email: str = Field(default="", max_length=320)


class HospitalCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    location: str = Field(default="", max_length=500)
    type: str = Field(default="Hospital", max_length=100)
    phone: str = Field(default="", max_length=50)
    email: str = Field(default="", max_length=320)


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(default="user1234", min_length=6, max_length=1024)
    phone: str = Field(default="", max_length=50)
    role: str = Field(default="patient", max_length=32)


class SchemeCreate(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=4000)
    eligibility: str = Field(default="", max_length=2000)


class HealthRecordCreate(BaseModel):
    patient_id: int = Field(gt=0)
    title: str = Field(min_length=1, max_length=200)
    record_type: str = Field(default="", max_length=100)
    date: str = Field(default="", max_length=30)
    notes: str = Field(default="", max_length=4000)


class SupportTicketCreate(BaseModel):
    subject: str = Field(min_length=1, max_length=120)
    message: str = Field(min_length=1, max_length=2000)


class NotificationCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    message: str = Field(default="", max_length=2000)
    type: str = Field(default="Info", max_length=32)
    target_role: str = Field(default="all", max_length=32)


class FacilityReportRequest(BaseModel):
    osm_key: str = Field(min_length=3, max_length=100)
    name: str = Field(default="Healthcare facility", max_length=200)


class FacilityReviewUpdate(BaseModel):
    osm_key: str = Field(min_length=3, max_length=100)
    status: str = Field(min_length=1, max_length=16)


def _now() -> str:
    return datetime.now().isoformat(timespec="seconds")


def _notify(
    db: Session,
    title: str,
    message: str,
    kind: str,
    *,
    role: str = "all",
    user_id: int | None = None,
    org: str | None = None,
    ref: int | None = None,
) -> None:
    now = _now()
    db.add(
        Notification(
            title=title,
            message=message,
            type=kind,
            date=now.replace("T", " "),
            status="Unread",
            target_role=role,
            target_user_id=user_id,
            target_org=org,
            target_ref=ref,
            created_at=now,
        )
    )


def _user_payload(user: User) -> dict[str, object]:
    return {
        "id": user.id,
        "name": user.name,
        "role": user.role,
        "org_name": user.org_name,
        "ref_id": user.ref_id,
    }


def _appointment_payload(appointment: Appointment) -> dict[str, object]:
    return {
        "id": appointment.id,
        "patient_id": appointment.patient_id,
        "patient_code": f"HV-P-{appointment.patient_id:06d}" if appointment.patient_id is not None else None,
        "patient_name": appointment.patient_name,
        "doctor_name": appointment.doctor_name,
        "hospital": appointment.hospital,
        "date": appointment.date,
        "time": appointment.time,
        "reason": appointment.reason,
        "status": appointment.status,
        "created_at": appointment.created_at,
    }


def _order_payload(order: Order) -> dict[str, object]:
    return {
        "id": order.id,
        "patient_id": order.patient_id,
        "patient_name": order.patient_name,
        "pharmacy_id": order.pharmacy_id,
        "pharmacy_name": order.pharmacy_name,
        "medicine": order.medicine,
        "quantity": order.quantity,
        "total": order.total,
        "status": order.status,
        "date": order.date,
        "created_at": order.created_at,
    }


def _distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    radius = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    d_phi = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    value = (
        math.sin(d_phi / 2) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(d_lng / 2) ** 2
    )
    return radius * 2 * math.atan2(math.sqrt(value), math.sqrt(1 - value))


def _looks_closed(tags: dict[str, object]) -> bool:
    normalized = {
        str(key).lower(): str(value).strip().lower()
        for key, value in tags.items()
    }
    if normalized.get("access") in {"no", "private"} or normalized.get("closed") == "yes":
        return True
    if any(
        normalized.get(key) not in (None, "", "no")
        for key in ("disused", "abandoned", "demolished", "razed")
    ):
        return True
    if any(
        key in normalized
        for key in (
            "disused:amenity",
            "abandoned:amenity",
            "was:amenity",
            "end_date",
            "closed_date",
        )
    ):
        return True
    if normalized.get("opening_hours") in ("off", "closed") or normalized.get(
        "operational_status"
    ) in ("closed", "defunct", "demolished"):
        return True
    name = normalized.get("name", "")
    return any(
        phrase in name
        for phrase in (
            "(closed",
            "closed)",
            "permanently closed",
            "closed down",
            "defunct",
            "shut down",
            "(demolished",
        )
    )


@router.get("/overview")
def overview(user: AuthenticatedUser, db: DatabaseSession) -> dict[str, object]:
    return {
        "success": True,
        "users": db.scalar(select(func.count()).select_from(User)) or 0,
        "doctors": db.scalar(select(func.count()).select_from(Doctor)) or 0,
        "hospitals": db.scalar(select(func.count()).select_from(Hospital)) or 0,
        "pharmacies": db.scalar(select(func.count()).select_from(Pharmacy)) or 0,
        "appointments": db.scalar(select(func.count()).select_from(Appointment)) or 0,
        "medicines": db.scalar(
            select(func.count(func.distinct(func.lower(MedicineInventory.medicine_name))))
        )
        or 0,
        "orders": db.scalar(select(func.count()).select_from(Order)) or 0,
        "sales": db.scalar(
            select(func.coalesce(func.sum(Order.total), 0)).where(
                Order.status != "Cancelled"
            )
        )
        or 0,
    }


@router.get("/hospitals")
def hospitals(
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(select(Hospital).order_by(Hospital.name)).all()
    return {
        "success": True,
        "hospitals": [
            {
                "id": row.id,
                "name": row.name,
                "location": row.location,
                "type": row.type,
                "phone": row.phone,
                "email": row.email,
                "status": row.status,
            }
            for row in rows
        ],
    }


@router.get("/doctors")
def doctors(
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(select(Doctor).order_by(Doctor.name)).all()
    return {
        "success": True,
        "doctors": [
            {
                "id": row.id,
                "name": row.name,
                "specialty": row.specialty,
                "hospital": row.hospital,
                "phone": row.phone,
                "email": row.email,
                "status": row.status,
            }
            for row in rows
        ],
    }


@router.get("/pharmacies")
def pharmacies(db: DatabaseSession) -> dict[str, object]:
    rows = db.scalars(select(Pharmacy).order_by(Pharmacy.name)).all()
    return {
        "success": True,
        "count": len(rows),
        "pharmacies": [
            {
                "id": row.id,
                "name": row.name,
                "owner_name": row.owner_name,
                "phone": row.phone,
                "address": row.address,
                "latitude": row.latitude,
                "longitude": row.longitude,
            }
            for row in rows
        ],
    }


@router.get("/pharmacy/search")
def search_medicine(
    medicine: Annotated[str, Query(min_length=1, max_length=200)],
    db: DatabaseSession,
    lat: float | None = Query(default=None, ge=-90, le=90),
    lng: float | None = Query(default=None, ge=-180, le=180),
) -> dict[str, object]:
    needle = medicine.strip()
    if not needle:
        raise HTTPException(status_code=400, detail="Please enter a medicine name.")

    rows = db.execute(
        select(MedicineInventory, Pharmacy)
        .join(Pharmacy, Pharmacy.id == MedicineInventory.pharmacy_id)
        .where(MedicineInventory.medicine_name.ilike(f"%{needle}%"))
    ).all()
    results: list[dict[str, object]] = []
    for inventory, pharmacy in rows:
        distance = None
        if (
            lat is not None
            and lng is not None
            and pharmacy.latitude is not None
            and pharmacy.longitude is not None
        ):
            distance = round(
                _distance_km(lat, lng, pharmacy.latitude, pharmacy.longitude), 1
            )
        results.append(
            {
                "pharmacy_id": pharmacy.id,
                "pharmacy_name": pharmacy.name,
                "owner_name": pharmacy.owner_name,
                "phone": pharmacy.phone,
                "address": pharmacy.address,
                "latitude": pharmacy.latitude,
                "longitude": pharmacy.longitude,
                "medicine_name": inventory.medicine_name,
                "available": bool(inventory.available),
                "quantity": inventory.quantity,
                "updated_at": inventory.updated_at,
                "distance_km": distance,
            }
        )
    results.sort(
        key=lambda item: (
            0 if item["available"] and (item["quantity"] or 0) > 0 else 1,
            item["distance_km"]
            if item["distance_km"] is not None
            else float("inf"),
        )
    )
    return {
        "success": True,
        "medicine": needle,
        "count": len(results),
        "pharmacies": results,
    }


@router.get("/pharmacy/{pharmacy_id}/inventory")
def pharmacy_inventory(
    pharmacy_id: int,
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(
        select(MedicineInventory)
        .where(MedicineInventory.pharmacy_id == pharmacy_id)
        .order_by(MedicineInventory.medicine_name)
    ).all()
    return {
        "success": True,
        "pharmacy_id": pharmacy_id,
        "count": len(rows),
        "inventory": [
            {
                "id": row.id,
                "medicine_name": row.medicine_name,
                "available": bool(row.available),
                "quantity": row.quantity,
                "updated_at": row.updated_at,
            }
            for row in rows
        ],
    }


@router.get("/medicines/all")
def all_medicines(
    user: Annotated[User, Depends(require_roles("admin", "pharmacy", "hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.execute(
        select(MedicineInventory, Pharmacy)
        .join(Pharmacy, Pharmacy.id == MedicineInventory.pharmacy_id)
        .order_by(MedicineInventory.medicine_name)
    ).all()
    return {
        "success": True,
        "medicines": [
            {
                "id": inventory.id,
                "pharmacy_id": pharmacy.id,
                "pharmacy_name": pharmacy.name,
                "medicine_name": inventory.medicine_name,
                "available": bool(inventory.available),
                "quantity": inventory.quantity,
                "updated_at": inventory.updated_at,
            }
            for inventory, pharmacy in rows
        ],
    }


@router.post("/pharmacy/inventory")
def update_inventory(
    payload: InventoryUpdate,
    user: Annotated[User, Depends(require_roles("pharmacy", "admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    if user.role == "pharmacy" and user.ref_id != payload.pharmacy_id:
        raise HTTPException(status_code=403, detail="You can only update your own pharmacy.")

    pharmacy = db.get(Pharmacy, payload.pharmacy_id)
    if pharmacy is None:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")

    medicine_name = payload.medicine_name.strip()
    if not medicine_name:
        raise HTTPException(status_code=400, detail="Medicine name is required.")

    item = db.scalar(
        select(MedicineInventory).where(
            MedicineInventory.pharmacy_id == payload.pharmacy_id,
            func.lower(MedicineInventory.medicine_name) == medicine_name.lower(),
        )
    )
    updated_at = _now()
    if item is None:
        item = MedicineInventory(
            pharmacy_id=payload.pharmacy_id,
            medicine_name=medicine_name,
            available=int(payload.available),
            quantity=payload.quantity,
            updated_at=updated_at,
        )
        db.add(item)
    else:
        item.medicine_name = medicine_name
        item.available = int(payload.available)
        item.quantity = payload.quantity
        item.updated_at = updated_at
    db.commit()
    return {
        "success": True,
        "message": "Medicine availability updated successfully.",
        "medicine": medicine_name,
        "available": payload.available,
        "quantity": payload.quantity,
        "updated_at": updated_at,
    }


@router.get("/appointments")
def list_appointments(
    user: Annotated[User, Depends(require_roles("patient", "hospital", "admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    query = select(Appointment)
    if user.role == "patient":
        query = query.where(Appointment.patient_id == user.id)
    elif user.role == "hospital":
        query = query.where(
            func.lower(func.trim(Appointment.hospital))
            == (user.org_name or "").strip().lower()
        )
    rows = db.scalars(
        query.order_by(Appointment.date.desc(), Appointment.id.desc())
    ).all()
    return {
        "success": True,
        "appointments": [_appointment_payload(row) for row in rows],
    }


@router.post("/appointments")
def create_appointment(
    payload: AppointmentCreate,
    user: PatientUser,
    db: DatabaseSession,
) -> dict[str, object]:
    doctor_name = payload.doctor_name.strip()
    hospital_name = payload.hospital.strip()
    if payload.doctor_id is not None:
        doctor = db.get(Doctor, payload.doctor_id)
        if doctor is None or (doctor.status or "Active") != "Active":
            raise HTTPException(status_code=404, detail="Selected doctor was not found or is inactive.")
        doctor_name = doctor.name.strip()
        hospital_name = (doctor.hospital or "").strip()
    if not doctor_name:
        raise HTTPException(status_code=400, detail="Doctor and date are required.")
    if not hospital_name:
        raise HTTPException(status_code=400, detail="Choose a doctor associated with a hospital.")
    appointment = Appointment(
        patient_id=user.id,
        patient_name=user.name,
        doctor_name=doctor_name,
        hospital=hospital_name,
        date=payload.date.strip(),
        time=payload.time.strip(),
        reason=payload.reason.strip(),
        status="Pending",
        created_at=_now(),
    )
    db.add(appointment)
    _notify(
        db,
        "New appointment request",
        f"{user.name} requested {doctor_name} on {payload.date} {payload.time}".strip(),
        "Appointment",
        role="hospital",
        org=hospital_name,
    )
    if hospital_name:
        hospital_phone = db.scalar(
            select(User.phone).where(
                User.role == "hospital",
                func.lower(User.org_name) == hospital_name.lower(),
                User.phone.is_not(None),
                User.phone != "",
            )
        )
        if not hospital_phone:
            hospital_phone = db.scalar(
                select(Hospital.phone).where(
                    func.lower(Hospital.name) == hospital_name.lower(),
                    Hospital.phone.is_not(None),
                    Hospital.phone != "",
                )
            )
        if hospital_phone:
            send_automatic_sms(
                db,
                hospital_phone,
                f"Healvia: New appointment request from {user.name} for {payload.date} {payload.time}. Please review your dashboard.",
            )
    db.commit()
    return {
        "success": True,
        "message": "Appointment booked. The hospital has been notified.",
        "appointment": _appointment_payload(appointment),
    }


@router.patch("/appointments/{appointment_id}/status")
def update_appointment_status(
    appointment_id: int,
    payload: StatusUpdate,
    user: Annotated[User, Depends(require_roles("hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    status = payload.status.strip().title()
    if status not in {"Confirmed", "Rejected"}:
        raise HTTPException(status_code=400, detail="Choose Confirmed or Rejected.")
    appointment = db.get(Appointment, appointment_id)
    if appointment is None:
        raise HTTPException(status_code=404, detail="Appointment not found.")
    if (appointment.hospital or "").strip().casefold() != (user.org_name or "").strip().casefold():
        raise HTTPException(status_code=403, detail="You can only update your hospital's appointments.")
    if appointment.status != "Pending":
        raise HTTPException(status_code=409, detail="Only pending appointments can be reviewed.")
    appointment.status = status
    if appointment.patient_id is not None:
        patient = db.get(User, appointment.patient_id)
        _notify(
            db,
            f"Appointment {status.lower()}",
            f"Your appointment with {appointment.doctor_name} on {appointment.date} {appointment.time or ''} was {status.lower()}.",
            "Appointment",
            role="patient",
            user_id=appointment.patient_id,
        )
        if patient is not None and patient.phone:
            send_automatic_sms(
                db,
                patient.phone,
                f"Healvia: Your appointment with {appointment.doctor_name} on {appointment.date} {appointment.time or ''} was {status.lower()}.",
            )
    db.commit()
    return {"success": True, "appointment": _appointment_payload(appointment)}


@router.get("/orders")
def list_orders(
    user: Annotated[User, Depends(require_roles("patient", "pharmacy", "admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    query = select(Order)
    if user.role == "patient":
        query = query.where(Order.patient_id == user.id)
    elif user.role == "pharmacy":
        query = query.where(Order.pharmacy_id == user.ref_id)
    rows = db.scalars(query.order_by(Order.id.desc())).all()
    return {"success": True, "orders": [_order_payload(row) for row in rows]}


@router.post("/orders")
def create_order(
    payload: OrderCreate,
    user: PatientUser,
    db: DatabaseSession,
) -> dict[str, object]:
    pharmacy = db.get(Pharmacy, payload.pharmacy_id)
    if pharmacy is None:
        raise HTTPException(status_code=404, detail="Pharmacy not found.")
    medicine_name = payload.medicine.strip()
    if not medicine_name:
        raise HTTPException(status_code=400, detail="Medicine is required.")
    item = db.scalar(
        select(MedicineInventory).where(
            MedicineInventory.pharmacy_id == pharmacy.id,
            func.lower(MedicineInventory.medicine_name) == medicine_name.lower(),
        )
    )
    if item is None or not item.available or item.quantity < payload.quantity:
        raise HTTPException(
            status_code=409,
            detail="This pharmacy does not have enough of that medicine in stock.",
        )
    item.quantity -= payload.quantity
    if item.quantity == 0:
        item.available = 0
    item.updated_at = _now()
    order = Order(
        patient_name=user.name,
        patient_id=user.id,
        pharmacy_id=pharmacy.id,
        pharmacy_name=pharmacy.name,
        medicine=item.medicine_name,
        quantity=str(payload.quantity),
        total=0,
        status="Pending",
        date=datetime.now().date().isoformat(),
        created_at=_now(),
    )
    db.add(order)
    _notify(
        db,
        "New medicine order",
        f"{user.name} ordered {payload.quantity} of {item.medicine_name}.",
        "Order",
        role="pharmacy",
        ref=pharmacy.id,
    )
    if pharmacy.phone:
        send_automatic_sms(
            db,
            pharmacy.phone,
            f"Healvia: New medicine order from {user.name} for {payload.quantity} of {item.medicine_name}.",
        )
    db.commit()
    return {
        "success": True,
        "message": "Order placed. The pharmacy has been notified.",
        "order": _order_payload(order),
    }


@router.patch("/orders/{order_id}/status")
def update_order_status(
    order_id: int,
    payload: StatusUpdate,
    user: Annotated[User, Depends(require_roles("admin", "pharmacy"))],
    db: DatabaseSession,
) -> dict[str, object]:
    status = payload.status.strip().title()
    valid_statuses = {"Confirmed", "Processing", "Shipped", "Delivered", "Cancelled"}
    if status not in valid_statuses:
        raise HTTPException(status_code=400, detail="Choose a valid order status.")
    order = db.get(Order, order_id)
    if order is None:
        raise HTTPException(status_code=404, detail="Order not found.")
    if user.role == "pharmacy" and order.pharmacy_id != user.ref_id:
        raise HTTPException(status_code=403, detail="You can only update your pharmacy's orders.")
    was_cancelled = order.status == "Cancelled"
    will_be_cancelled = status == "Cancelled"
    if was_cancelled != will_be_cancelled:
        inventory = db.scalar(
            select(MedicineInventory).where(
                MedicineInventory.pharmacy_id == order.pharmacy_id,
                func.lower(MedicineInventory.medicine_name)
                == (order.medicine or "").lower(),
            )
        )
        try:
            order_quantity = int(order.quantity or "0")
        except ValueError:
            order_quantity = 0
        if inventory is not None and order_quantity > 0:
            if will_be_cancelled:
                inventory.quantity += order_quantity
                inventory.available = 1
            else:
                if inventory.quantity < order_quantity:
                    raise HTTPException(
                        status_code=409,
                        detail="There is not enough stock to reopen this cancelled order.",
                    )
                inventory.quantity -= order_quantity
                inventory.available = int(inventory.quantity > 0)
            inventory.updated_at = _now()
        elif not will_be_cancelled:
            raise HTTPException(
                status_code=409,
                detail="Inventory is unavailable, so this cancelled order cannot be reopened.",
            )
    order.status = status
    if order.patient_id is not None:
        patient = db.get(User, order.patient_id)
        _notify(
            db,
            f"Order {status.lower()}",
            f"Your order for {order.medicine} from {order.pharmacy_name} is now {status.lower()}.",
            "Order",
            role="patient",
            user_id=order.patient_id,
        )
        if patient is not None and patient.phone:
            send_automatic_sms(
                db,
                patient.phone,
                f"Healvia: Your order for {order.medicine} from {order.pharmacy_name} is now {status.lower()}.",
            )
    db.commit()
    return {"success": True, "order": _order_payload(order)}


@router.get("/users")
def list_users(
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(select(User).order_by(User.id.desc())).all()
    return {
        "success": True,
        "users": [
            {
                "id": row.id,
                "name": row.name,
                "email": row.email,
                "phone": row.phone,
                "role": row.role,
                "org_name": row.org_name,
                "ref_id": row.ref_id,
                "status": row.status,
                "created_at": row.created_at,
            }
            for row in rows
        ],
    }


@router.post("/users")
def create_user(
    payload: UserCreate,
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    email = payload.email.strip().lower()
    role = payload.role.strip().lower()
    if "@" not in email or any(character.isspace() for character in email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")
    if role not in {"patient", "pharmacy", "hospital"}:
        raise HTTPException(status_code=400, detail="Choose a valid non-admin account type.")
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Enter a name.")
    if db.scalar(
        select(User.id).where(func.lower(User.email) == email, User.role == role)
    ) is not None:
        raise HTTPException(status_code=409, detail=f"A {role.title()} account already exists for this email.")
    now = _now()
    organization = payload.name.strip()
    facility_id = None
    if role == "pharmacy":
        pharmacy = Pharmacy(
            name=organization,
            owner_name=organization,
            phone=payload.phone.strip(),
            address="",
            created_at=now,
        )
        db.add(pharmacy)
        db.flush()
        facility_id = pharmacy.id
    elif role == "hospital":
        hospital = Hospital(
            name=organization,
            location="",
            type="Hospital",
            phone=payload.phone.strip(),
            email=email,
            status="Active",
            created_at=now,
        )
        db.add(hospital)
        db.flush()
        facility_id = hospital.id
    account = User(
        name=payload.name.strip(),
        email=email,
        phone=payload.phone.strip(),
        password_hash=generate_password_hash(payload.password),
        role=role,
        org_name=organization if role in {"pharmacy", "hospital"} else None,
        ref_id=facility_id,
        status="Active",
        created_at=now,
    )
    db.add(account)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail=f"A {role.title()} account already exists for this email.")
    return {
        "success": True,
        "user": {
            "id": account.id,
            "name": account.name,
            "email": account.email,
            "role": account.role,
            "status": account.status,
        },
    }


@router.patch("/users/{user_id}/approve")
def approve_user(
    user_id: int,
    actor: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    account = db.get(User, user_id)
    if account is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if account.role == "admin":
        raise HTTPException(status_code=409, detail="Admin accounts cannot use provider approval.")
    now = _now()
    organization = (account.org_name or account.name).strip()
    if account.role == "pharmacy" and account.ref_id is None:
        pharmacy = Pharmacy(
            name=organization,
            owner_name=account.name,
            phone=account.phone,
            address="",
            created_at=now,
        )
        db.add(pharmacy)
        db.flush()
        account.ref_id = pharmacy.id
    elif account.role == "hospital":
        hospital = db.scalar(
            select(Hospital).where(func.lower(Hospital.name) == organization.lower())
        )
        if hospital is None:
            db.add(
                Hospital(
                    name=organization,
                    location="",
                    type="Hospital",
                    phone=account.phone,
                    email=account.email,
                    created_at=now,
                )
            )
    account.status = "Active"
    db.commit()
    return {
        "success": True,
        "message": f"{account.name} approved.",
        "user": {"id": account.id, "status": account.status, "ref_id": account.ref_id},
    }


@router.patch("/users/{user_id}/reject")
def reject_user(
    user_id: int,
    actor: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    account = db.get(User, user_id)
    if account is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if account.role == "admin":
        raise HTTPException(status_code=409, detail="Admin accounts cannot be rejected here.")
    account.status = "Rejected"
    db.commit()
    return {"success": True, "message": "Registration rejected."}


@router.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    actor: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, bool]:
    account = db.get(User, user_id)
    if account is None:
        raise HTTPException(status_code=404, detail="User not found.")
    if account.id == actor.id or account.role == "admin":
        raise HTTPException(status_code=409, detail="Admin accounts cannot be deleted here.")
    db.delete(account)
    db.commit()
    return {"success": True}


@router.post("/doctors")
def create_doctor(
    payload: DoctorCreate,
    user: Annotated[User, Depends(require_roles("admin", "hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Doctor name is required.")
    hospital_name = payload.hospital.strip()
    if user.role == "hospital":
        hospital_name = user.org_name or ""
    doctor = Doctor(
        name=payload.name.strip(),
        specialty=payload.specialty.strip(),
        hospital=hospital_name,
        phone=payload.phone.strip(),
        email=payload.email.strip().lower(),
        status="Active",
        created_at=_now(),
    )
    db.add(doctor)
    db.commit()
    return {
        "success": True,
        "doctor": {
            "id": doctor.id,
            "name": doctor.name,
            "specialty": doctor.specialty,
            "hospital": doctor.hospital,
        },
    }


@router.post("/hospitals")
def create_hospital(
    payload: HospitalCreate,
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Hospital name is required.")
    hospital = Hospital(
        name=payload.name.strip(),
        location=payload.location.strip(),
        type=payload.type.strip(),
        phone=payload.phone.strip(),
        email=payload.email.strip().lower(),
        status="Active",
        created_at=_now(),
    )
    db.add(hospital)
    db.commit()
    return {
        "success": True,
        "hospital": {"id": hospital.id, "name": hospital.name},
    }


@router.get("/schemes")
def list_schemes(
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    rows = db.scalars(select(Scheme).order_by(Scheme.id)).all()
    return {
        "success": True,
        "schemes": [
            {
                "id": row.id,
                "name": row.name,
                "description": row.description,
                "eligibility": row.eligibility,
            }
            for row in rows
        ],
    }


@router.post("/schemes")
def create_scheme(
    payload: SchemeCreate,
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, object]:
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Scheme name is required.")
    scheme = Scheme(
        name=payload.name.strip(),
        description=payload.description.strip(),
        eligibility=payload.eligibility.strip(),
        created_at=_now(),
    )
    db.add(scheme)
    db.commit()
    return {"success": True, "scheme": {"id": scheme.id, "name": scheme.name}}


@router.get("/records")
def list_health_records(
    user: Annotated[User, Depends(require_roles("patient", "hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    query = select(HealthRecord)
    if user.role == "patient":
        query = query.where(HealthRecord.patient_id == user.id)
    else:
        query = query.where(
            func.lower(func.trim(HealthRecord.hospital_org))
            == (user.org_name or "").strip().lower()
        )
    rows = db.scalars(query.order_by(HealthRecord.id.desc())).all()
    return {
        "success": True,
        "records": [
            {
                "id": row.id,
                "patient_id": row.patient_id,
                "patient_code": f"HV-P-{row.patient_id:06d}" if row.patient_id is not None else None,
                "patient_name": row.patient_name,
                "title": row.title,
                "record_type": row.record_type,
                "date": row.date,
                "notes": row.notes,
                "hospital": row.hospital_org,
            }
            for row in rows
        ],
    }


@router.get("/records/patients")
def list_hospital_record_patients(
    user: Annotated[User, Depends(require_roles("hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    organization = (user.org_name or "").strip().lower()
    appointment_match = (
        select(Appointment.id)
        .where(
            func.lower(func.trim(Appointment.hospital)) == organization,
            or_(
                Appointment.patient_id == User.id,
                and_(
                    Appointment.patient_id.is_(None),
                    func.lower(func.trim(Appointment.patient_name))
                    == func.lower(func.trim(User.name)),
                ),
            ),
        )
        .exists()
    )
    record_match = (
        select(HealthRecord.id)
        .where(
            HealthRecord.patient_id == User.id,
            func.lower(func.trim(HealthRecord.hospital_org)) == organization,
        )
        .exists()
    )
    patients = db.scalars(
        select(User)
        .where(User.role == "patient", User.status == "Active")
        .where(or_(appointment_match, record_match))
        .order_by(User.name)
    ).all()
    return {
        "success": True,
        "patients": [
            {
                "id": patient.id,
                "name": patient.name,
                "patient_code": f"HV-P-{patient.id:06d}",
            }
            for patient in patients
        ],
    }


@router.post("/records")
def create_health_record(
    payload: HealthRecordCreate,
    user: Annotated[User, Depends(require_roles("hospital"))],
    db: DatabaseSession,
) -> dict[str, object]:
    patient = db.scalar(
        select(User).where(
            User.id == payload.patient_id,
            User.role == "patient",
            User.status == "Active",
        )
    )
    if patient is None:
        raise HTTPException(status_code=404, detail="Patient not found.")
    organization = (user.org_name or "").strip()
    has_relationship = db.scalar(
        select(Appointment.id)
        .where(
            func.lower(func.trim(Appointment.hospital)) == organization.lower(),
            or_(
                Appointment.patient_id == patient.id,
                and_(
                    Appointment.patient_id.is_(None),
                    func.lower(func.trim(Appointment.patient_name))
                    == func.lower(func.trim(patient.name)),
                ),
            ),
        )
        .limit(1)
    )
    has_existing_record = db.scalar(
        select(HealthRecord.id)
        .where(
            HealthRecord.patient_id == patient.id,
            func.lower(func.trim(HealthRecord.hospital_org)) == organization.lower(),
        )
        .limit(1)
    )
    if not has_relationship and not has_existing_record:
        raise HTTPException(status_code=403, detail="You can only record care for your hospital's patients.")
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="Record title is required.")
    record = HealthRecord(
        patient_id=patient.id,
        patient_name=patient.name,
        title=title,
        record_type=payload.record_type.strip(),
        date=payload.date.strip(),
        notes=payload.notes.strip(),
        hospital_org=organization,
        created_at=_now(),
    )
    db.add(record)
    _notify(
        db,
        "New health record",
        f"{organization} added a health record to your account: {title}.",
        "Health record",
        role="patient",
        user_id=patient.id,
    )
    db.commit()
    return {"success": True, "record_id": record.id}


@router.get("/notifications")
def list_notifications(
    user: AuthenticatedUser,
    db: DatabaseSession,
    all_history: bool = Query(default=False, alias="all"),
) -> dict[str, object]:
    query = select(Notification)
    if user.role != "admin":
        audience = [
            Notification.target_role.is_(None),
            Notification.target_role.in_(["all", ""]),
            Notification.target_user_id == user.id,
        ]
        if user.role == "patient":
            audience.append(Notification.target_role.in_(["user", "patient"]))
        elif user.role == "hospital":
            audience.append(
                (Notification.target_role == "hospital")
                & or_(
                    Notification.target_org.is_(None),
                    func.trim(Notification.target_org) == "",
                    func.lower(func.trim(Notification.target_org))
                    == (user.org_name or "").strip().lower(),
                )
            )
        elif user.role == "pharmacy":
            audience.append(
                (Notification.target_role == "pharmacy")
                & or_(
                    Notification.target_ref.is_(None),
                    Notification.target_ref == user.ref_id,
                )
            )
        query = query.where(
            or_(*audience)
        )
    ordered_query = query.order_by(Notification.id.desc())
    if not all_history:
        ordered_query = ordered_query.limit(100)
    rows = db.scalars(ordered_query).all()
    states = {
        state.notification_id: state.status
        for state in db.scalars(
            select(NotificationUserState).where(
                NotificationUserState.user_id == user.id,
                NotificationUserState.status == "Dismissed",
            )
        ).all()
    }
    visible_rows = [row for row in rows if states.get(row.id) != "Dismissed"]
    state_rows = db.scalars(
        select(NotificationUserState).where(
            NotificationUserState.user_id == user.id,
            NotificationUserState.notification_id.in_([row.id for row in visible_rows]),
        )
    ).all() if visible_rows else []
    read_states = {state.notification_id: state.status for state in state_rows}
    return {
        "success": True,
        "notifications": [
            {
                "id": row.id,
                "title": row.title,
                "message": row.message,
                "type": row.type,
                "date": row.date,
                "status": read_states.get(row.id, "Unread"),
            }
            for row in visible_rows
        ],
    }


@router.post("/notifications")
def create_notification(
    payload: NotificationCreate,
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, bool]:
    if payload.target_role not in {"all", "patient", "hospital", "pharmacy"}:
        raise HTTPException(status_code=400, detail="Choose a valid notification audience.")
    _notify(
        db,
        payload.title.strip(),
        payload.message.strip(),
        payload.type.strip(),
        role=payload.target_role,
    )
    db.commit()
    return {"success": True}


def _notification_is_visible(notification: Notification, user: User) -> bool:
    if user.role == "admin":
        return True
    role_visible = notification.target_role in {None, "", "all"}
    if user.role == "patient" and notification.target_role in {"user", "patient"}:
        role_visible = True
    if user.role == "hospital" and notification.target_role == "hospital":
        target_org = (notification.target_org or "").strip()
        role_visible = not target_org or target_org.casefold() == (user.org_name or "").strip().casefold()
    if user.role == "pharmacy" and notification.target_role == "pharmacy":
        role_visible = notification.target_ref is None or notification.target_ref == user.ref_id
    return role_visible or notification.target_user_id == user.id


def _set_notification_state(
    notification_id: int, status: str, user: User, db: Session
) -> dict[str, bool]:
    notification = db.get(Notification, notification_id)
    if notification is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if not _notification_is_visible(notification, user):
        raise HTTPException(status_code=403, detail="You cannot update this notification.")
    state = db.get(NotificationUserState, (notification_id, user.id))
    if state is None:
        state = NotificationUserState(
            notification_id=notification_id,
            user_id=user.id,
            status=status,
            updated_at=_now(),
        )
        db.add(state)
    else:
        state.status = status
        state.updated_at = _now()
    db.commit()
    return {"success": True}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, bool]:
    return _set_notification_state(notification_id, "Read", user, db)


@router.delete("/notifications/{notification_id}")
def dismiss_notification(
    notification_id: int,
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, bool]:
    return _set_notification_state(notification_id, "Dismissed", user, db)


@router.get("/support")
def list_support_tickets(
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    query = select(SupportTicket)
    if user.role != "admin":
        query = query.where(SupportTicket.user_id == user.id)
    rows = db.scalars(query.order_by(SupportTicket.id.desc())).all()
    return {
        "success": True,
        "tickets": [
            {
                "id": row.id,
                "user_id": row.user_id,
                "name": row.name,
                "role": row.role,
                "subject": row.subject,
                "message": row.message,
                "status": row.status,
                "created_at": row.created_at,
            }
            for row in rows
        ],
    }


@router.post("/support")
def create_support_ticket(
    payload: SupportTicketCreate,
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    subject, message = payload.subject.strip(), payload.message.strip()
    if not subject or not message:
        raise HTTPException(
            status_code=400,
            detail="Please enter a subject and a message.",
        )
    ticket = SupportTicket(
        user_id=user.id,
        name=user.name,
        role=user.role,
        subject=subject,
        message=message,
        status="Open",
        created_at=_now(),
    )
    db.add(ticket)
    _notify(
        db,
        "New support ticket",
        f"{user.name} ({user.role}): {ticket.subject}",
        "Support",
        role="admin",
    )
    send_automatic_admin_sms(
        db,
        f"Healvia: New support ticket from {user.name} ({user.role}). Review it in Admin > Support.",
    )
    db.commit()
    return {"success": True, "ticket_id": ticket.id}


@router.patch("/support/{ticket_id}/resolve")
def resolve_support_ticket(
    ticket_id: int,
    user: Annotated[User, Depends(require_roles("admin"))],
    db: DatabaseSession,
) -> dict[str, bool]:
    ticket = db.get(SupportTicket, ticket_id)
    if ticket is None:
        raise HTTPException(status_code=404, detail="Support ticket not found.")
    ticket.status = "Resolved"
    if ticket.user_id is not None:
        _notify(
            db,
            "Support ticket resolved",
            f'Your ticket "{ticket.subject}" was marked resolved.',
            "Support",
            role="patient",
            user_id=ticket.user_id,
        )
    db.commit()
    return {"success": True}


@router.post("/facility/report")
def report_facility_closed(
    payload: FacilityReportRequest,
    user: AuthenticatedUser,
    db: DatabaseSession,
) -> dict[str, object]:
    osm_key = payload.osm_key.strip()
    if not re.fullmatch(r"(?:node|way|relation|healvia_pharmacy)/\d+", osm_key):
        raise HTTPException(status_code=400, detail="Invalid facility identifier.")
    report = FacilityReport(
        osm_key=osm_key,
        name=payload.name.strip() or "Healthcare facility",
        reporter=str(user.id),
        created_at=_now(),
    )
    db.add(report)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="You have already reported this facility.",
        )

    report_count = db.scalar(
        select(func.count()).select_from(FacilityReport).where(
            FacilityReport.osm_key == osm_key
        )
    ) or 0
    review = db.get(FacilityReview, osm_key)
    should_notify_admin = False
    if report_count >= 2 and (review is None or review.status != "hidden"):
        if review is None:
            review = FacilityReview(
                osm_key=osm_key,
                name=report.name,
                status="pending",
                reviewed_report_count=0,
                reported_at=_now(),
            )
            db.add(review)
            should_notify_admin = True
        elif (
            review.status != "pending"
            and report_count > review.reviewed_report_count
        ):
            review.name = report.name
            review.status = "pending"
            review.reported_at = _now()
            should_notify_admin = True
        if should_notify_admin:
            _notify(
                db,
                "Facility closure needs review",
                f"{report.name} has been reported closed by two or more users.",
                "Facility",
                role="admin",
            )
            send_automatic_admin_sms(
                db,
                f"Healvia: {report.name} has multiple reports as closed. Review it in Admin > Facility reports.",
            )
    db.commit()
    return {
        "success": True,
        "report_count": report_count,
        "review_pending": bool(review and review.status == "pending"),
        "message": (
            "This facility is awaiting Admin review."
            if review and review.status == "pending"
            else "Thank you. Your report was recorded."
        ),
    }


@router.get("/admin/facility-reports")
def list_facility_reports(
    user: AdminUser,
    db: DatabaseSession,
) -> dict[str, object]:
    reviews = db.scalars(
        select(FacilityReview).order_by(FacilityReview.reported_at.desc())
    ).all()
    results = []
    for review in reviews:
        report_count = db.scalar(
            select(func.count()).select_from(FacilityReport).where(
                FacilityReport.osm_key == review.osm_key
            )
        ) or 0
        results.append(
            {
                "osm_key": review.osm_key,
                "name": review.name,
                "status": review.status,
                "report_count": report_count,
                "reported_at": review.reported_at,
                "reviewed_at": review.reviewed_at,
            }
        )
    return {"success": True, "reports": results}


@router.patch("/admin/facility-reports")
def review_facility_report(
    payload: FacilityReviewUpdate,
    user: AdminUser,
    db: DatabaseSession,
) -> dict[str, object]:
    if payload.status not in {"hidden", "dismissed"}:
        raise HTTPException(
            status_code=400,
            detail="Choose hidden or dismissed.",
        )
    review = db.get(FacilityReview, payload.osm_key)
    if review is None:
        raise HTTPException(status_code=404, detail="Facility review not found.")
    report_count = db.scalar(
        select(func.count()).select_from(FacilityReport).where(
            FacilityReport.osm_key == payload.osm_key
        )
    ) or 0
    review.status = payload.status
    review.reviewed_report_count = report_count
    review.reviewed_at = _now()
    review.reviewed_by = user.id
    db.commit()
    return {"success": True, "status": review.status}


@router.get("/nearby")
def nearby_facilities(
    db: DatabaseSession,
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    radius: int = Query(default=5000, ge=1000, le=50000),
) -> dict[str, object]:
    query = f"""[out:json][timeout:25];
(
  nwr(around:{radius},{lat},{lng})[amenity=hospital];
  nwr(around:{radius},{lat},{lng})[amenity=clinic];
  nwr(around:{radius},{lat},{lng})[amenity=pharmacy];
  nwr(around:{radius},{lat},{lng})[amenity=doctors];
);
out center tags;"""
    body = urllib.parse.urlencode({"data": query}).encode()
    mirrors = (
        "https://overpass-api.de/api/interpreter",
        "https://overpass.kumi.systems/api/interpreter",
        "https://overpass.private.coffee/api/interpreter",
    )
    last_error: Exception | None = None
    for endpoint in mirrors:
        request = urllib.request.Request(
            endpoint,
            data=body,
            headers={
                "Content-Type": "application/x-www-form-urlencoded",
                "User-Agent": "Healvia/1.0 (rural-health-app)",
                "Accept": "application/json",
            },
        )
        try:
            with urllib.request.urlopen(request, timeout=8) as response:
                data = json.loads(response.read().decode("utf-8", "replace"))
            elements = []
            for element in data.get("elements", []):
                tags = element.get("tags") or {}
                if tags.get("amenity") == "doctors":
                    tags["amenity"] = "clinic"
                if _looks_closed(tags):
                    continue
                position = element.get("center") or element
                element_lat, element_lng = position.get("lat"), position.get("lon")
                if element_lat is None or element_lng is None:
                    continue
                element["lat"], element["lon"] = element_lat, element_lng
                element["key"] = f"{element.get('type')}/{element.get('id')}"
                element["distance_km"] = round(
                    _distance_km(lat, lng, float(element_lat), float(element_lng)), 1
                )
                elements.append(element)
            elements.sort(key=lambda item: item["distance_km"])
            hidden_keys = set(
                db.scalars(
                    select(FacilityReview.osm_key).where(FacilityReview.status == "hidden")
                ).all()
            )
            elements = [
                element for element in elements if element["key"] not in hidden_keys
            ]
            return {
                "success": True,
                "elements": elements,
                "count": len(elements),
                "source": endpoint,
            }
        except (urllib.error.URLError, TimeoutError, ValueError, KeyError) as error:
            last_error = error
    pharmacies = db.scalars(
        select(Pharmacy).where(
            Pharmacy.latitude.is_not(None),
            Pharmacy.longitude.is_not(None),
        )
    ).all()
    hidden_keys = set(
        db.scalars(
            select(FacilityReview.osm_key).where(FacilityReview.status == "hidden")
        ).all()
    )
    local_elements = []
    for pharmacy in pharmacies:
        key = f"healvia_pharmacy/{pharmacy.id}"
        if key in hidden_keys:
            continue
        local_elements.append(
            {
                "type": "healvia_pharmacy",
                "id": pharmacy.id,
                "key": key,
                "lat": pharmacy.latitude,
                "lon": pharmacy.longitude,
                "distance_km": round(
                    _distance_km(lat, lng, pharmacy.latitude, pharmacy.longitude), 1
                ),
                "tags": {
                    "amenity": "pharmacy",
                    "name": pharmacy.name,
                    "phone": pharmacy.phone or "",
                },
            }
        )
    local_elements.sort(key=lambda item: item["distance_km"])
    if local_elements:
        return {
            "success": True,
            "elements": local_elements[:15],
            "count": min(len(local_elements), 15),
            "source": "healvia-database",
            "note": "The live map service is unavailable; showing Healvia pharmacies.",
        }
    raise HTTPException(
        status_code=502,
        detail=f"Nearby service is unavailable. Please try again shortly. ({last_error})",
    )


@router.get("/geocode")
def geocode_location(
    query: Annotated[str, Query(min_length=2, max_length=100)],
) -> dict[str, object]:
    location_query = query.strip()
    if len(location_query) < 2:
        raise HTTPException(status_code=400, detail="Enter a town or place name.")
    parameters = urllib.parse.urlencode(
        {"q": location_query, "format": "jsonv2", "limit": 1}
    )
    request = urllib.request.Request(
        f"https://nominatim.openstreetmap.org/search?{parameters}",
        headers={
            "User-Agent": "Healvia/1.0 (rural-health-app)",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            results = json.loads(response.read().decode("utf-8", "replace"))
    except (urllib.error.URLError, TimeoutError, ValueError) as error:
        raise HTTPException(
            status_code=502,
            detail="Place search is temporarily unavailable. Please try again.",
        ) from error
    if not results:
        return {"success": True, "locations": []}
    result = results[0]
    return {
        "success": True,
        "locations": [
            {
                "name": result.get("display_name", location_query),
                "lat": float(result["lat"]),
                "lng": float(result["lon"]),
            }
        ],
    }
