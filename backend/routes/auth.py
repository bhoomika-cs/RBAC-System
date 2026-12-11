from datetime import datetime, timedelta, timezone
from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import Attendance, Role, User, UserRole

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

# Indian Standard Time (UTC + 05:30)
IST = timezone(timedelta(hours=5, minutes=30))


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400

    if User.query.filter_by(email=email).first():
        return jsonify({"error": "An account with this email already exists."}), 409

    is_first_user = User.query.count() == 0
    default_role_name = "Admin" if is_first_user else "Employee"
    default_role = Role.query.filter_by(name=default_role_name).first()

    user = User(
        name=name,
        email=email,
        role_id=default_role.id if default_role else None,
    )
    user.set_password(password)

    try:
        db.session.add(user)
        db.session.flush()
        # Also store the new employee in the userroles table
        db.session.add(
            UserRole(
                user_id=user.id,
                name=user.name,
                email=user.email,
                current_role=default_role.name if default_role else default_role_name,
            )
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "An account with this email already exists."}), 409

    return jsonify({"message": "Registration successful.", "user": user.to_dict()}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    user = User.query.filter_by(email=email).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Wrong credentials."}), 401

    now_ist = datetime.now(IST)

    # Store attendance in Indian Standard Time (IST)
    attendance = Attendance(
        user_id=user.id,
        user_name=user.name,
        login_date=now_ist.strftime("%Y-%m-%d"),
        login_time=now_ist.strftime("%I:%M:%S %p"),
    )
    db.session.add(attendance)
    db.session.commit()

    return (
        jsonify(
            {
                "message": "Login successful.",
                "user": user.to_dict(),
                "attendance_id": attendance.id,
            }
        ),
        200,
    )


@auth_bp.post("/logout")
def logout():
    # Record logout time in Indian Standard Time (IST) on the user's attendance row
    data = request.get_json(silent=True) or {}
    attendance_id = data.get("attendance_id")
    user_id = data.get("user_id") or request.headers.get("X-User-Id")

    record = None
    if attendance_id:
        record = db.session.get(Attendance, attendance_id)
    elif user_id:
        record = (
            Attendance.query.filter_by(user_id=int(user_id), logout_time=None)
            .order_by(Attendance.id.desc())
            .first()
        )

    if record:
        record.logout_time = datetime.now(IST).strftime("%I:%M:%S %p")
        db.session.commit()

    return jsonify({"message": "Logout recorded."}), 200
