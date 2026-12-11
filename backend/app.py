from flask import Flask, jsonify
from flask_cors import CORS
from sqlalchemy import inspect, text
from sqlalchemy.exc import OperationalError, SQLAlchemyError

from config import Config
from extensions import db
import models  # noqa: F401
from models import Page, Role, RolePermission, User, UserRole
from routes.auth import auth_bp
from routes.rbac import rbac_bp

DEFAULT_ROLES = [
    ("Admin", "Full system access", True, True, True, True),
    ("Manager", "Manage team operations", True, True, True, False),
    ("HR", "Manage employee records and attendance", True, True, True, False),
    ("Employee", "Standard employee access", False, True, False, False),
]

DEFAULT_PAGES = [
    ("Home", "/home"),
    ("Roles", "/roles"),
    ("Permissions", "/permissions"),
    ("Employees", "/employees"),
    ("Attendance", "/attendance"),
    ("Calendar", "/calendar"),
    ("My Profile", "/profile"),
]


def _ensure_schema_and_seed():
    db.create_all()

    inspector = inspect(db.engine)
    tables = set(inspector.get_table_names())

    # Add missing columns to existing users table
    if "users" in tables:
        user_cols = {col["name"] for col in inspector.get_columns("users")}
        if "role_id" not in user_cols:
            db.session.execute(
                text("ALTER TABLE users ADD COLUMN role_id INTEGER REFERENCES roles(id)")
            )
            db.session.commit()
        if "profile_picture" not in user_cols:
            db.session.execute(
                text("ALTER TABLE users ADD COLUMN profile_picture TEXT")
            )
            db.session.commit()

    # Ensure attendance table has login_date/login_time and drop removed columns
    if "attendance" in tables:
        att_cols = {col["name"] for col in inspector.get_columns("attendance")}
        changed_att = False
        if "login_date" not in att_cols:
            db.session.execute(
                text("ALTER TABLE attendance ADD COLUMN login_date VARCHAR(20)")
            )
            changed_att = True
        if "login_time" not in att_cols:
            db.session.execute(
                text("ALTER TABLE attendance ADD COLUMN login_time VARCHAR(20)")
            )
            changed_att = True
        if "logout_time" not in att_cols:
            db.session.execute(
                text("ALTER TABLE attendance ADD COLUMN logout_time VARCHAR(20)")
            )
            changed_att = True
        if "name" in att_cols:
            db.session.execute(text("ALTER TABLE attendance DROP COLUMN name"))
            changed_att = True
        if "login_at" in att_cols:
            db.session.execute(text("ALTER TABLE attendance DROP COLUMN login_at"))
            changed_att = True
        if changed_att:
            db.session.commit()

    # Seed default roles if empty
    if Role.query.count() == 0:
        for name, desc, can_add, can_view, can_update, can_delete in DEFAULT_ROLES:
            role = Role(name=name, description=desc)
            role.permissions = RolePermission(
                can_add=can_add,
                can_view=can_view,
                can_update=can_update,
                can_delete=can_delete,
            )
            db.session.add(role)
        db.session.commit()

    # Seed all RBAC pages into the pages table
    existing_pages = {p.page_name for p in Page.query.all()}
    for page_name, route_path in DEFAULT_PAGES:
        if page_name not in existing_pages:
            db.session.add(Page(page_name=page_name, route_path=route_path))
    db.session.commit()

    # Ensure every user has a role assigned
    unassigned_users = User.query.filter(User.role_id.is_(None)).order_by(User.id.asc()).all()
    if unassigned_users:
        admin_role = Role.query.filter_by(name="Admin").first()
        employee_role = Role.query.filter_by(name="Employee").first()
        has_admin = (
            admin_role is not None
            and User.query.filter_by(role_id=admin_role.id).count() > 0
        )
        for index, user in enumerate(unassigned_users):
            if not has_admin and index == 0 and admin_role:
                user.role_id = admin_role.id
                has_admin = True
            elif employee_role:
                user.role_id = employee_role.id
        db.session.commit()

    # Sync userroles table with all registered users
    all_users = User.query.order_by(User.id.asc()).all()
    for user in all_users:
        role_name = user.role.name if user.role else "Employee"
        ur = UserRole.query.filter_by(user_id=user.id).first()
        if not ur:
            db.session.add(
                UserRole(
                    user_id=user.id,
                    name=user.name,
                    email=user.email,
                    current_role=role_name,
                )
            )
        else:
            ur.name = user.name
            ur.email = user.email
            ur.current_role = role_name
    if all_users:
        db.session.commit()


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app)
    db.init_app(app)
    app.register_blueprint(auth_bp)
    app.register_blueprint(rbac_bp)

    with app.app_context():
        try:
            _ensure_schema_and_seed()
        except Exception as exc:
            app.logger.warning("Skipping DB initialization on startup: %s", exc)

    @app.get("/api/health")
    def health_check():
        db_status = "disconnected"
        try:
            db.session.execute(text("SELECT 1"))
            db_status = "connected"
        except Exception as exc:
            db_status = f"error: {exc.__class__.__name__}"

        return jsonify({"status": "ok", "database": db_status}), 200

    @app.errorhandler(OperationalError)
    def handle_db_operational_error(exc):
        app.logger.error("Database operational error: %s", exc)
        return (
            jsonify(
                {
                    "error": (
                        "Database connection failed. Verify DATABASE_URL in backend/.env "
                        "and ensure PostgreSQL and the 'rbac system' database exist."
                    )
                }
            ),
            500,
        )

    @app.errorhandler(SQLAlchemyError)
    def handle_sqlalchemy_error(exc):
        app.logger.error("Database error: %s", exc)
        return jsonify({"error": "Database error occurred."}), 500

    @app.errorhandler(500)
    def handle_internal_error(exc):
        app.logger.error("Internal server error: %s", exc)
        return jsonify({"error": "Internal server error."}), 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True, port=5000)
