from sqlalchemy import (
    Boolean,
    CheckConstraint,
    ForeignKey,
    Integer,
    Index,
    String,
    Text,
    text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class Pharmacy(Base):
    __tablename__ = "pharmacies"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    owner_name: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    address: Mapped[str | None] = mapped_column(Text)
    latitude: Mapped[float | None]
    longitude: Mapped[float | None]
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class MedicineInventory(Base):
    __tablename__ = "medicine_inventory"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    pharmacy_id: Mapped[int] = mapped_column(
        ForeignKey("pharmacies.id"), nullable=False
    )
    medicine_name: Mapped[str] = mapped_column(Text, nullable=False)
    available: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )
    quantity: Mapped[int] = mapped_column(
        Integer, default=0, server_default=text("0")
    )
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (Index("uq_users_email_role", text("lower(email)"), "role", unique=True),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    email: Mapped[str] = mapped_column(Text, nullable=False)
    phone: Mapped[str | None] = mapped_column(Text)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    role: Mapped[str] = mapped_column(
        String(32), nullable=False, default="patient", server_default=text("'patient'")
    )
    org_name: Mapped[str | None] = mapped_column(Text)
    ref_id: Mapped[int | None]
    status: Mapped[str | None] = mapped_column(
        String(32), default="Active", server_default=text("'Active'")
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class AdminAuthorization(Base):
    __tablename__ = "admin_authorizations"

    email: Mapped[str] = mapped_column(Text, primary_key=True)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    authorized_by: Mapped[int | None]
    previous_role: Mapped[str | None] = mapped_column(String(32))
    previous_status: Mapped[str | None] = mapped_column(String(32))


class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    location: Mapped[str | None] = mapped_column(Text)
    type: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(
        String(32), default="Active", server_default=text("'Active'")
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class Doctor(Base):
    __tablename__ = "doctors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    specialty: Mapped[str | None] = mapped_column(Text)
    hospital: Mapped[str | None] = mapped_column(Text)
    phone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(
        String(32), default="Active", server_default=text("'Active'")
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class Appointment(Base):
    __tablename__ = "appointments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int | None]
    patient_name: Mapped[str | None] = mapped_column(Text)
    doctor_name: Mapped[str | None] = mapped_column(Text)
    hospital: Mapped[str | None] = mapped_column(Text)
    date: Mapped[str | None] = mapped_column(Text)
    time: Mapped[str | None] = mapped_column(Text)
    reason: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(
        String(32), default="Pending", server_default=text("'Pending'")
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_name: Mapped[str | None] = mapped_column(Text)
    pharmacy_id: Mapped[int | None]
    pharmacy_name: Mapped[str | None] = mapped_column(Text)
    medicine: Mapped[str | None] = mapped_column(Text)
    quantity: Mapped[str | None] = mapped_column(Text)
    total: Mapped[int] = mapped_column(
        Integer, default=0, server_default=text("0")
    )
    status: Mapped[str | None] = mapped_column(
        String(32), default="Pending", server_default=text("'Pending'")
    )
    date: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    patient_id: Mapped[int | None]


class HealthRecord(Base):
    __tablename__ = "health_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    patient_id: Mapped[int | None]
    patient_name: Mapped[str | None] = mapped_column(Text)
    title: Mapped[str | None] = mapped_column(Text)
    record_type: Mapped[str | None] = mapped_column(Text)
    date: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    hospital_org: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str | None] = mapped_column(Text)
    message: Mapped[str | None] = mapped_column(Text)
    type: Mapped[str | None] = mapped_column(Text)
    date: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(
        String(32), default="Unread", server_default=text("'Unread'")
    )
    target_role: Mapped[str | None] = mapped_column(
        String(32), default="all", server_default=text("'all'")
    )
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    target_user_id: Mapped[int | None]
    target_org: Mapped[str | None] = mapped_column(Text)
    target_ref: Mapped[int | None]


class NotificationUserState(Base):
    __tablename__ = "notification_user_states"

    notification_id: Mapped[int] = mapped_column(
        ForeignKey("notifications.id", ondelete="CASCADE"), primary_key=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    status: Mapped[str] = mapped_column(String(32), nullable=False)
    updated_at: Mapped[str] = mapped_column(Text, nullable=False)


class Scheme(Base):
    __tablename__ = "schemes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str | None] = mapped_column(Text)
    description: Mapped[str | None] = mapped_column(Text)
    eligibility: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)


class FacilityReport(Base):
    __tablename__ = "facility_reports"
    __table_args__ = (
        UniqueConstraint("osm_key", "reporter", name="uq_facility_reports_osm_reporter"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    osm_key: Mapped[str] = mapped_column(Text, nullable=False)
    name: Mapped[str | None] = mapped_column(Text)
    reporter: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str | None] = mapped_column(Text)


class FacilityReview(Base):
    __tablename__ = "facility_reviews"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'hidden', 'dismissed')",
            name="ck_facility_reviews_status",
        ),
    )

    osm_key: Mapped[str] = mapped_column(Text, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False)
    reviewed_report_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default=text("0")
    )
    reported_at: Mapped[str] = mapped_column(Text, nullable=False)
    reviewed_at: Mapped[str | None] = mapped_column(Text)
    reviewed_by: Mapped[int | None]
    notification_id: Mapped[int | None]


class SmsLog(Base):
    __tablename__ = "sms_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    to_number: Mapped[str | None] = mapped_column(Text)
    text: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(String(32))
    detail: Mapped[str | None] = mapped_column(Text)
    created_at: Mapped[str | None] = mapped_column(Text)


class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int | None]
    name: Mapped[str | None] = mapped_column(Text)
    role: Mapped[str | None] = mapped_column(String(32))
    subject: Mapped[str | None] = mapped_column(Text)
    message: Mapped[str | None] = mapped_column(Text)
    status: Mapped[str | None] = mapped_column(
        String(32), default="Open", server_default=text("'Open'")
    )
    created_at: Mapped[str | None] = mapped_column(Text)


class TriageReview(Base):
    __tablename__ = "triage_reviews"
    __table_args__ = (
        CheckConstraint(
            "status IN ('pending', 'reviewed')",
            name="ck_triage_reviews_status",
        ),
        CheckConstraint(
            "label IS NULL OR label IN ('low', 'consultation', 'urgent')",
            name="ck_triage_reviews_label",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    symptom_text: Mapped[str] = mapped_column(Text, nullable=False)
    language: Mapped[str] = mapped_column(String(32), nullable=False)
    status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", server_default=text("'pending'")
    )
    label: Mapped[str | None] = mapped_column(String(32))
    consented_at: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[str] = mapped_column(Text, nullable=False)
    reviewed_at: Mapped[str | None] = mapped_column(Text)
    reviewer_id: Mapped[int | None]
    clinician_reviewed: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=text("false")
    )
