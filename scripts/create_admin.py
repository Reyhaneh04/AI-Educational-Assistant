import re
import sys
from pathlib import Path
from getpass import getpass

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from dotenv import load_dotenv
load_dotenv(ROOT / ".env")

from pwdlib import PasswordHash
from sqlalchemy.exc import IntegrityError

from database import SessionLocal
from models import User


def main():
    db = SessionLocal()

    try:
        existing_admin = db.query(User).filter(
            User.role == "admin"
        ).first()

        if existing_admin:
            print("An administrator already exists. Operation refused.")
            return

        print("========== CREATE FIRST ADMIN ==========")

        email = input("Admin email: ").strip().lower()

        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
            print("Invalid email address.")
            return

        first_name = input("First name: ").strip()
        last_name = input("Last name: ").strip()

        if not first_name or not last_name:
            print("First name and last name are required.")
            return

        existing_user = db.query(User).filter(
            (User.email == email) | (User.username == email)
        ).first()

        if existing_user:
            print("This email already belongs to an account.")
            print("No account was changed.")
            return

        password = getpass("Admin password (minimum 12 characters): ")
        confirmation = getpass("Confirm admin password: ")

        if len(password) < 12:
            print("Password must contain at least 12 characters.")
            return

        if password != confirmation:
            print("Passwords do not match.")
            return

        hasher = PasswordHash.recommended()

        admin = User(
            username=email,
            email=email,
            first_name=first_name,
            last_name=last_name,
            password_hash=hasher.hash(password),
            role="admin",
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        print("\nSUCCESS: Administrator account created.")
        print("Email:", admin.email)
        print("Role:", admin.role)
        print("User ID:", admin.user_id)
        print("Password was hashed and was not displayed.")

    except IntegrityError:
        db.rollback()
        print("Database rejected the account due to a uniqueness conflict.")

    except Exception as exc:
        db.rollback()
        print("Operation failed:", type(exc).__name__)
        print("No successful creation was confirmed.")

    finally:
        db.close()


if __name__ == "__main__":
    main()