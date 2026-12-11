from datetime import datetime, timezone
from werkzeug.security import check_password_hash, generate_password_hash

from extensions import db


class Role(db.Model):
    __tablename__ = "roles"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(80), unique=True, nullable=False)
    description = db.Column(db.String(255), nullable=True)

    permissions = db.relationship(
        "RolePermission",
        back_populates="role",
        uselist=False,
        cascade="all, delete-orphan",
    )
    users = db.relationship("User", back_populates="role")

    def to_dict(self) -> dict:
        perms = self.permissions
        return {
            "id": self.id,
            "name": self.name,
            "description": self.description or "",
            "permissions": perms.to_dict()
            if perms
            else {"add": False, "view": False, "update": False, "delete": False},
        }


class RolePermission(db.Model):
    __tablename__ = "role_permissions"

    id = db.Column(db.Integer, primary_key=True)
    role_id = db.Column(
        db.Integer, db.ForeignKey("roles.id"), unique=True, nullable=False
    )
    can_add = db.Column(db.Boolean, default=False, nullable=False)
    can_view = db.Column(db.Boolean, default=True, nullable=False)
    can_update = db.Column(db.Boolean, default=False, nullable=False)
    can_delete = db.Column(db.Boolean, default=False, nullable=False)

    role = db.relationship("Role", back_populates="permissions")

    def to_dict(self) -> dict:
        return {
            "add": self.can_add,
            "view": self.can_view,
            "update": self.can_update,
            "delete": self.can_delete,
        }


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role_id = db.Column(db.Integer, db.ForeignKey("roles.id"), nullable=True)
    profile_picture = db.Column(db.Text, nullable=True)
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    role = db.relationship("Role", back_populates="users")
    attendances = db.relationship(
        "Attendance", back_populates="user", cascade="all, delete-orphan"
    )

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        return check_password_hash(self.password_hash, password)

    def to_dict(self) -> dict:
        role_data = self.role.to_dict() if self.role else None
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role_id": self.role_id,
            "role_name": role_data["name"] if role_data else "Unassigned",
            "permissions": role_data["permissions"]
            if role_data
            else {"add": False, "view": False, "update": False, "delete": False},
            "profile_picture": self.profile_picture or "",
            "created_at": self.created_at.isoformat(),
        }


class UserRole(db.Model):
    """Stores each user's name, email, and current assigned role."""

    __tablename__ = "userroles"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), unique=True, nullable=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(255), unique=True, nullable=False, index=True)
    current_role = db.Column(db.String(80), nullable=False, default="Employee")

    user = db.relationship("User")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "email": self.email,
            "current_role": self.current_role,
            "profile_picture": self.user.profile_picture if self.user else "",
        }


class Page(db.Model):
    """Stores all pages available in the RBAC system."""

    __tablename__ = "pages"

    id = db.Column(db.Integer, primary_key=True)
    page_name = db.Column(db.String(80), unique=True, nullable=False)
    route_path = db.Column(db.String(120), unique=True, nullable=False)

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "page_name": self.page_name,
            "route_path": self.route_path,
        }


class Attendance(db.Model):
    """Stores employee login attendance with user_name, login_date, and login_time."""

    __tablename__ = "attendance"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)
    user_name = db.Column(db.String(120), nullable=False)
    login_date = db.Column(db.String(20), nullable=False)
    login_time = db.Column(db.String(20), nullable=False)
    logout_time = db.Column(db.String(20), nullable=True)

    user = db.relationship("User", back_populates="attendances")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.user_name,
            "profile_picture": self.user.profile_picture if self.user else "",
            "login_date": self.login_date,
            "login_time": self.login_time,
            "logout_time": self.logout_time or "",
            "date": self.login_date,
            "time": self.login_time,
        }


class CalendarEvent(db.Model):
    __tablename__ = "calendar_events"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(160), nullable=False)
    event_date = db.Column(db.String(10), nullable=False)  # YYYY-MM-DD
    description = db.Column(db.String(255), nullable=True)
    created_by_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True)
    created_at = db.Column(
        db.DateTime,
        default=lambda: datetime.now(timezone.utc),
        nullable=False,
    )

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "title": self.title,
            "event_date": self.event_date,
            "description": self.description or "",
            "created_by_id": self.created_by_id,
        }
