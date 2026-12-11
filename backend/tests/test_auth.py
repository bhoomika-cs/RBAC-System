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


class AuthTestCase(unittest.TestCase):
    def setUp(self):
        self.app = create_app(TestConfig)
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_register_and_login_flow(self):
        # Missing fields
        res = self.client.post("/api/auth/register", json={"name": "Alice"})
        self.assertEqual(res.status_code, 400)

        # Successful registration
        res = self.client.post(
            "/api/auth/register",
            json={
                "name": "Alice",
                "email": "alice@example.com",
                "password": "secret123",
            },
        )
        self.assertEqual(res.status_code, 201)
        data = res.get_json()
        self.assertEqual(data["user"]["name"], "Alice")
        self.assertEqual(data["user"]["email"], "alice@example.com")
        self.assertNotIn("password_hash", data["user"])

        # Duplicate email
        res = self.client.post(
            "/api/auth/register",
            json={
                "name": "Alice 2",
                "email": "alice@example.com",
                "password": "secret123",
            },
        )
        self.assertEqual(res.status_code, 409)

        # Wrong password
        res = self.client.post(
            "/api/auth/login",
            json={"email": "alice@example.com", "password": "wrong"},
        )
        self.assertEqual(res.status_code, 401)
        self.assertIn("Wrong credentials", res.get_json()["error"])

        # Non-existent email
        res = self.client.post(
            "/api/auth/login",
            json={"email": "nobody@example.com", "password": "secret123"},
        )
        self.assertEqual(res.status_code, 401)
        self.assertIn("Wrong credentials", res.get_json()["error"])

        # Successful login
        res = self.client.post(
            "/api/auth/login",
            json={"email": "alice@example.com", "password": "secret123"},
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.get_json()["user"]["email"], "alice@example.com")


if __name__ == "__main__":
    unittest.main()
