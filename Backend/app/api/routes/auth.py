
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.customer import Customer
from app.schemas.auth import (
    RegisterRequest,
    LoginRequest,
    AuthResponse,
)
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
)


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


# Register a new customer
@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED
)
def register_customer(
    request: RegisterRequest,
    db: Session = Depends(get_db)
):
    email = str(request.email).strip().lower()

    # Prevent duplicate accounts, including case differences
    existing_customer = db.scalar(
        select(Customer).where(
            func.lower(Customer.email) == email
        )
    )

    if existing_customer is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists."
        )

    customer = Customer(
        full_name=request.full_name.strip(),
        email=email,
        phone=request.phone,
        password_hash=hash_password(request.password),
    )

    db.add(customer)

    try:
        db.commit()
        db.refresh(customer)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists."
        )

    access_token = create_access_token(customer.id)

    return AuthResponse(
        access_token=access_token,
        customer_id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
    )


# Log in an existing customer
@router.post(
    "/login",
    response_model=AuthResponse
)
def login_customer(
    request: LoginRequest,
    db: Session = Depends(get_db)
):
    email = str(request.email).strip().lower()

    customer = db.scalar(
        select(Customer).where(
            func.lower(Customer.email) == email
        )
    )

    # Existing customers without a password hash must register
    # through a separate verified account-claim process.
    if (
        customer is None
        or customer.password_hash is None
        or not verify_password(
            request.password,
            customer.password_hash
        )
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    access_token = create_access_token(customer.id)

    return AuthResponse(
        access_token=access_token,
        customer_id=customer.id,
        full_name=customer.full_name,
        email=customer.email,
    )
