import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import create_app
from extensions import db


class TestConfig:
    TESTING = True
    SECRET_KEY = "test-secret"
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    SQLALCHEMY_TRACK_MODIFICATIONS = False


class RbacTestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app(TestConfig)
        self.client = self.app.test_client()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_roles_permissions_employees_attendance_calendar(self):
        # Seeded roles exist
        roles_res = self.client.get("/api/roles")
        self.assertEqual(roles_res.status_code, 200)
        roles = roles_res.get_json()["roles"]
        self.assertGreaterEqual(len(roles), 4)

        # Register first user (Admin) and second user (Employee)
        res1 = self.client.post(
            "/api/auth/register",
            json={"name": "Admin User", "email": "admin@example.com", "password": "pw"},
        )
        self.assertEqual(res1.status_code, 201)
        admin = res1.get_json()["user"]
        self.assertEqual(admin["role_name"], "Admin")

        res2 = self.client.post(
            "/api/auth/register",
            json={"name": "Bob Employee", "email": "bob@example.com", "password": "pw"},
        )
        self.assertEqual(res2.status_code, 201)
        bob = res2.get_json()["user"]
        self.assertEqual(bob["role_name"], "Employee")

        admin_headers = {"X-User-Id": str(admin["id"])}
        bob_headers = {"X-User-Id": str(bob["id"])}

        # Non-privileged Employee cannot create/delete roles, assign roles, or edit permissions
        self.assertEqual(
            self.client.post(
                "/api/roles",
                json={"name": "UnauthorizedRole"},
                headers=bob_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(
                f"/api/roles/{roles[0]['id']}/permissions",
                json={"add": True, "view": True, "update": True, "delete": True},
                headers=bob_headers,
            ).status_code,
            403,
        )
        self.assertEqual(
            self.client.put(
                f"/api/employees/{bob['id']}/role",
                json={"role_id": roles[0]["id"]},
                headers=bob_headers,
            ).status_code,
            403,
        )

        # Admin can create custom role
        role_res = self.client.post(
            "/api/roles",
            json={"name": "Auditor", "description": "Audit access"},
            headers=admin_headers,
        )
        self.assertEqual(role_res.status_code, 201)
        auditor_role = role_res.get_json()["role"]

        # Admin can edit role name and description
        edit_role_res = self.client.put(
            f"/api/roles/{auditor_role['id']}",
            json={"name": "Lead Auditor", "description": "Updated audit access"},
            headers=admin_headers,
        )
        self.assertEqual(edit_role_res.status_code, 200)
        self.assertEqual(edit_role_res.get_json()["role"]["name"], "Lead Auditor")
        self.assertEqual(
            edit_role_res.get_json()["role"]["description"], "Updated audit access"
        )

        # Bob (without 'update' permission) cannot edit roles
        self.assertEqual(
            self.client.put(
                f"/api/roles/{auditor_role['id']}",
                json={"name": "Nope", "description": "Nope"},
                headers=bob_headers,
            ).status_code,
            403,
        )

        # Admin can assign role to Bob
        assign_res = self.client.put(
            f"/api/employees/{bob['id']}/role",
            json={"role_id": auditor_role["id"]},
            headers=admin_headers,
        )
        self.assertEqual(assign_res.status_code, 200)
        self.assertEqual(assign_res.get_json()["employee"]["role_name"], "Lead Auditor")

        # Admin can update Auditor permissions (grant 'add' and 'view' only)
        perm_res = self.client.put(
            f"/api/roles/{auditor_role['id']}/permissions",
            json={"add": True, "view": True, "update": False, "delete": False},
            headers=admin_headers,
        )
        self.assertEqual(perm_res.status_code, 200)
        self.assertTrue(perm_res.get_json()["role"]["permissions"]["add"])

        # Now Bob (Auditor with 'add' permission) CAN add a calendar event,
        # but CANNOT delete it (no 'delete' permission)
        bob_cal_res = self.client.post(
            "/api/calendar",
            json={"title": "Auditor Event", "event_date": "2026-12-16"},
            headers=bob_headers,
        )
        self.assertEqual(bob_cal_res.status_code, 201)
        bob_event_id = bob_cal_res.get_json()["event"]["id"]
        self.assertEqual(
            self.client.delete(
                f"/api/calendar/{bob_event_id}",
                headers=bob_headers,
            ).status_code,
            403,
        )
        self.client.delete(f"/api/calendar/{bob_event_id}", headers=admin_headers)

        # Grant 'add', 'view', 'update', 'delete' to HR and assign Bob to HR
        hr_role = next(r for r in roles if r["name"] == "HR")
        self.client.put(
            f"/api/roles/{hr_role['id']}/permissions",
            json={"add": True, "view": True, "update": True, "delete": True},
            headers=admin_headers,
        )
        self.client.put(
            f"/api/employees/{bob['id']}/role",
            json={"role_id": hr_role["id"]},
            headers=admin_headers,
        )
        temp_role_res = self.client.post(
            "/api/roles",
            json={"name": "Intern"},
            headers=bob_headers,
        )
        self.assertEqual(temp_role_res.status_code, 201)
        intern_id = temp_role_res.get_json()["role"]["id"]

        # Bob (HR with 'delete' permission) can delete unused role
        del_role_res = self.client.delete(
            f"/api/roles/{intern_id}",
            headers=bob_headers,
        )
        self.assertEqual(del_role_res.status_code, 200)

        # Employees list and userroles table reflect updated role
        emp_res = self.client.get("/api/employees")
        self.assertEqual(emp_res.status_code, 200)
        self.assertEqual(len(emp_res.get_json()["employees"]), 2)

        ur_res = self.client.get("/api/userroles")
        self.assertEqual(ur_res.status_code, 200)
        userroles = ur_res.get_json()["userroles"]
        self.assertEqual(len(userroles), 2)
        bob_ur = next(u for u in userroles if u["email"] == "bob@example.com")
        self.assertEqual(bob_ur["current_role"], "HR")

        # Pages table contains all RBAC pages
        pages_res = self.client.get("/api/pages")
        self.assertEqual(pages_res.status_code, 200)
        page_names = [p["page_name"] for p in pages_res.get_json()["pages"]]
        self.assertIn("Home", page_names)
        self.assertIn("Attendance", page_names)

        # Login records attendance with login_date and login_time
        login_res = self.client.post(
            "/api/auth/login",
            json={"email": "bob@example.com", "password": "pw"},
        )
        self.assertEqual(login_res.status_code, 200)
        attendance_id = login_res.get_json()["attendance_id"]

        att_res = self.client.get("/api/attendance")
        self.assertEqual(att_res.status_code, 200)
        records = att_res.get_json()["attendance"]
        self.assertEqual(len(records), 1)
        self.assertEqual(records[0]["name"], "Bob Employee")
        self.assertTrue(records[0]["login_date"])
        self.assertTrue(records[0]["login_time"])
        self.assertEqual(records[0]["logout_time"], "")

        # Logout records logout_time
        logout_res = self.client.post(
            "/api/auth/logout",
            json={"user_id": bob["id"], "attendance_id": attendance_id},
        )
        self.assertEqual(logout_res.status_code, 200)
        att_res_after = self.client.get("/api/attendance")
        self.assertTrue(att_res_after.get_json()["attendance"][0]["logout_time"])

        # Remove Bob's 'add' permission and verify he gets 403 on calendar POST
        self.client.put(
            f"/api/roles/{hr_role['id']}/permissions",
            json={"add": False, "view": True, "update": False, "delete": False},
            headers=admin_headers,
        )
        forbidden_cal = self.client.post(
            "/api/calendar",
            json={"title": "Team Sync", "event_date": "2026-12-15"},
            headers=bob_headers,
        )
        self.assertEqual(forbidden_cal.status_code, 403)

        # Admin can create, edit, and delete calendar events
        cal_res = self.client.post(
            "/api/calendar",
            json={"title": "Sprint Review", "event_date": "2026-12-15"},
            headers=admin_headers,
        )
        self.assertEqual(cal_res.status_code, 201)
        event_id = cal_res.get_json()["event"]["id"]

        # Bob (without 'update' permission) cannot edit calendar event
        self.assertEqual(
            self.client.put(
                f"/api/calendar/{event_id}",
                json={"title": "Edited", "event_date": "2026-12-16"},
                headers=bob_headers,
            ).status_code,
            403,
        )

        # Admin can edit calendar event
        edit_cal_res = self.client.put(
            f"/api/calendar/{event_id}",
            json={"title": "Sprint Retro", "event_date": "2026-12-16", "description": "Team retro"},
            headers=admin_headers,
        )
        self.assertEqual(edit_cal_res.status_code, 200)
        self.assertEqual(edit_cal_res.get_json()["event"]["title"], "Sprint Retro")

        self.assertEqual(
            self.client.delete(
                f"/api/calendar/{event_id}",
                headers=bob_headers,
            ).status_code,
            403,
        )

        del_res = self.client.delete(
            f"/api/calendar/{event_id}",
            headers=admin_headers,
        )
        self.assertEqual(del_res.status_code, 200)

        # User can update their profile picture
        prof_res = self.client.put(
            "/api/profile",
            json={"profile_picture": "data:image/png;base64,abc123"},
            headers=bob_headers,
        )
        self.assertEqual(prof_res.status_code, 200)
        self.assertEqual(
            prof_res.get_json()["user"]["profile_picture"],
            "data:image/png;base64,abc123",
        )


if __name__ == "__main__":
    unittest.main()
