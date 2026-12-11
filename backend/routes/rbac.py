from flask import Blueprint, jsonify, request
from sqlalchemy.exc import IntegrityError

from extensions import db
from models import Attendance, CalendarEvent, Page, Role, RolePermission, User, UserRole

rbac_bp = Blueprint("rbac", __name__, url_prefix="/api")


def _get_acting_user():
    # Read the current user's ID from the request header
    raw_id = request.headers.get("X-User-Id")
    if not raw_id:
        data = request.get_json(silent=True) or {}
        raw_id = data.get("acting_user_id")
    if raw_id is None:
        return None
    try:
        user_id = int(raw_id)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def _user_has_permission(user, perm_key):
    # Admin always has full access; other roles depend on their granted permissions
    if not user or not user.role:
        return False
    if user.role.name.strip().lower() == "admin":
        return True
    perms = user.role.permissions
    if not perms:
        return False
    mapping = {
        "add": perms.can_add,
        "view": perms.can_view,
        "update": perms.can_update,
        "delete": perms.can_delete,
    }
    return bool(mapping.get(perm_key, False))


def _require_permission(perm_key):
    # Verify the user is logged in and has the required permission (add/view/update/delete)
    user = _get_acting_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401
    if not _user_has_permission(user, perm_key):
        return (
            jsonify(
                {
                    "error": f"Permission denied. You do not have '{perm_key}' permission."
                }
            ),
            403,
        )
    return None


@rbac_bp.get("/roles")
def list_roles():
    roles = Role.query.order_by(Role.id.asc()).all()
    return jsonify({"roles": [role.to_dict() for role in roles]}), 200


@rbac_bp.post("/roles")
def create_role():
    # Requires 'add' permission
    auth_error = _require_permission("add")
    if auth_error:
        return auth_error

    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    description = (data.get("description") or "").strip()

    if not name:
        return jsonify({"error": "Role name is required."}), 400

    if Role.query.filter(db.func.lower(Role.name) == name.lower()).first():
        return jsonify({"error": "Role already exists."}), 409

    perms_data = data.get("permissions") or {}
    role = Role(name=name, description=description)
    role.permissions = RolePermission(
        can_add=bool(perms_data.get("add", False)),
        can_view=bool(perms_data.get("view", True)),
        can_update=bool(perms_data.get("update", False)),
        can_delete=bool(perms_data.get("delete", False)),
    )

    try:
        db.session.add(role)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Role already exists."}), 409

    return jsonify({"role": role.to_dict()}), 201


@rbac_bp.put("/roles/<int:role_id>")
def update_role(role_id):
    # Requires 'update' permission to edit a role's name or description
    auth_error = _require_permission("update")
    if auth_error:
        return auth_error

    role = db.session.get(Role, role_id)
    if not role:
        return jsonify({"error": "Role not found."}), 404

    data = request.get_json(silent=True) or {}
    new_name = (data.get("name") or "").strip()
    new_description = (data.get("description") or "").strip()

    if not new_name:
        return jsonify({"error": "Role name is required."}), 400

    # Keep the built-in Admin role name protected
    if role.name.strip().lower() == "admin" and new_name.lower() != "admin":
        return jsonify({"error": "Cannot rename the Admin role."}), 400

    existing = Role.query.filter(
        db.func.lower(Role.name) == new_name.lower(),
        Role.id != role.id,
    ).first()
    if existing:
        return jsonify({"error": "Another role with this name already exists."}), 409

    role.name = new_name
    role.description = new_description
    # Keep userroles.current_role in sync when a role is renamed
    for assigned_user in role.users:
        ur = UserRole.query.filter_by(user_id=assigned_user.id).first()
        if ur:
            ur.current_role = new_name
    db.session.commit()
    return jsonify({"role": role.to_dict()}), 200


@rbac_bp.delete("/roles/<int:role_id>")
def delete_role(role_id):
    # Requires 'delete' permission
    auth_error = _require_permission("delete")
    if auth_error:
        return auth_error

    role = db.session.get(Role, role_id)
    if not role:
        return jsonify({"error": "Role not found."}), 404

    if role.name.strip().lower() == "admin":
        return jsonify({"error": "Cannot delete the Admin role."}), 400

    if User.query.filter_by(role_id=role.id).count() > 0:
        return (
            jsonify(
                {
                    "error": (
                        "Cannot delete a role currently assigned to employees. "
                        "Reassign those employees first."
                    )
                }
            ),
            409,
        )

    db.session.delete(role)
    db.session.commit()
    return jsonify({"message": "Role deleted."}), 200


@rbac_bp.put("/roles/<int:role_id>/permissions")
def update_role_permissions(role_id):
    # Requires 'update' permission
    auth_error = _require_permission("update")
    if auth_error:
        return auth_error

    role = db.session.get(Role, role_id)
    if not role:
        return jsonify({"error": "Role not found."}), 404

    data = request.get_json(silent=True) or {}
    if not role.permissions:
        role.permissions = RolePermission(role_id=role.id)

    role.permissions.can_add = bool(data.get("add", role.permissions.can_add))
    role.permissions.can_view = bool(data.get("view", role.permissions.can_view))
    role.permissions.can_update = bool(data.get("update", role.permissions.can_update))
    role.permissions.can_delete = bool(data.get("delete", role.permissions.can_delete))

    db.session.commit()
    return jsonify({"role": role.to_dict()}), 200


@rbac_bp.get("/employees")
def list_employees():
    users = User.query.order_by(User.id.asc()).all()
    return jsonify({"employees": [user.to_dict() for user in users]}), 200


@rbac_bp.put("/employees/<int:user_id>/role")
def assign_employee_role(user_id):
    # Requires 'update' permission
    auth_error = _require_permission("update")
    if auth_error:
        return auth_error

    user = db.session.get(User, user_id)
    if not user:
        return jsonify({"error": "Employee not found."}), 404

    data = request.get_json(silent=True) or {}
    role_id = data.get("role_id")
    if role_id is None:
        return jsonify({"error": "role_id is required."}), 400

    role = db.session.get(Role, role_id)
    if not role:
        return jsonify({"error": "Role not found."}), 404

    user.role_id = role.id
    # Keep userroles table updated with the user's current role
    ur = UserRole.query.filter_by(user_id=user.id).first()
    if ur:
        ur.current_role = role.name
    else:
        db.session.add(
            UserRole(
                user_id=user.id,
                name=user.name,
                email=user.email,
                current_role=role.name,
            )
        )
    db.session.commit()
    return jsonify({"employee": user.to_dict()}), 200


@rbac_bp.get("/userroles")
def list_user_roles():
    # Return all rows from the userroles table
    rows = UserRole.query.order_by(UserRole.id.asc()).all()
    return jsonify({"userroles": [row.to_dict() for row in rows]}), 200


@rbac_bp.get("/pages")
def list_pages():
    # Return all RBAC pages stored in the pages table
    pages = Page.query.order_by(Page.id.asc()).all()
    return jsonify({"pages": [page.to_dict() for page in pages]}), 200


@rbac_bp.get("/attendance")
def list_attendance():
    records = Attendance.query.order_by(Attendance.id.desc()).all()
    return jsonify({"attendance": [record.to_dict() for record in records]}), 200


@rbac_bp.get("/calendar")
def list_calendar_events():
    events = CalendarEvent.query.order_by(
        CalendarEvent.event_date.asc(), CalendarEvent.id.asc()
    ).all()
    return jsonify({"events": [event.to_dict() for event in events]}), 200


@rbac_bp.post("/calendar")
def create_calendar_event():
    # Requires 'add' permission
    auth_error = _require_permission("add")
    if auth_error:
        return auth_error

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    event_date = (data.get("event_date") or "").strip()
    description = (data.get("description") or "").strip()
    created_by_id = data.get("created_by_id")

    if not title or not event_date:
        return jsonify({"error": "Title and event date are required."}), 400

    event = CalendarEvent(
        title=title,
        event_date=event_date,
        description=description,
        created_by_id=created_by_id,
    )
    db.session.add(event)
    db.session.commit()
    return jsonify({"event": event.to_dict()}), 201


@rbac_bp.put("/calendar/<int:event_id>")
def update_calendar_event(event_id):
    # Requires 'update' permission to edit a calendar event
    auth_error = _require_permission("update")
    if auth_error:
        return auth_error

    event = db.session.get(CalendarEvent, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    data = request.get_json(silent=True) or {}
    title = (data.get("title") or "").strip()
    event_date = (data.get("event_date") or "").strip()
    description = (data.get("description") or "").strip()

    if not title or not event_date:
        return jsonify({"error": "Title and event date are required."}), 400

    event.title = title
    event.event_date = event_date
    event.description = description
    db.session.commit()
    return jsonify({"event": event.to_dict()}), 200


@rbac_bp.delete("/calendar/<int:event_id>")
def delete_calendar_event(event_id):
    # Requires 'delete' permission
    auth_error = _require_permission("delete")
    if auth_error:
        return auth_error

    event = db.session.get(CalendarEvent, event_id)
    if not event:
        return jsonify({"error": "Event not found."}), 404

    db.session.delete(event)
    db.session.commit()
    return jsonify({"message": "Event deleted."}), 200


@rbac_bp.get("/profile")
def get_my_profile():
    # Fetch fresh user details (role and permissions) from the database
    user = _get_acting_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401
    return jsonify({"user": user.to_dict()}), 200


@rbac_bp.put("/profile")
def update_my_profile():
    # Allow the currently logged-in user to update their profile picture or name
    user = _get_acting_user()
    if not user:
        return jsonify({"error": "Authentication required."}), 401

    data = request.get_json(silent=True) or {}
    if "name" in data:
        new_name = (data.get("name") or "").strip()
        if not new_name:
            return jsonify({"error": "Name cannot be empty."}), 400
        user.name = new_name
        ur = UserRole.query.filter_by(user_id=user.id).first()
        if ur:
            ur.name = new_name

    if "profile_picture" in data:
        user.profile_picture = data.get("profile_picture") or ""

    db.session.commit()
    return jsonify({"user": user.to_dict()}), 200
