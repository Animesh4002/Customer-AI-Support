
from sqlalchemy import select, func

from app.database.session import SessionLocal
from app.models.customer import Customer


def main():
    email = input(
        "Enter the email of your Spotie account: "
    ).strip().lower()

    if not email:
        print("Email cannot be empty.")
        return

    with SessionLocal() as db:
        customer = db.scalar(
            select(Customer).where(
                func.lower(Customer.email) == email
            )
        )

        if customer is None:
            print("Customer account not found.")
            return

        customer.role = "admin"
        db.commit()

        print("Admin account configured successfully.")
        print("Account:", customer.email)


if __name__ == "__main__":
    main()
