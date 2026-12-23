from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.database.session import get_db
from app.models.customer import Customer
from app.models.product import Product
from app.schemas.product import ProductCreate, ProductResponse


router = APIRouter(
    prefix="/products",
    tags=["Products"],
)


# Only administrators can add products
@router.post(
    "/",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_product(
    product_data: ProductCreate,
    db: Session = Depends(get_db),
    admin: Customer = Depends(get_current_admin),
):
    product = Product(**product_data.model_dump())
    db.add(product)

    try:
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="A product with this SKU already exists.",
        ) from exc

    return product


# Public product catalogue
@router.get("/", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    statement = (
        select(Product)
        .where(Product.is_active.is_(True))
        .order_by(Product.id)
    )

    return db.scalars(statement).all()


# Public product search
@router.get("/search", response_model=list[ProductResponse])
def search_products(
    q: str,
    db: Session = Depends(get_db),
):
    if not q.strip() or len(q) > 100:
        raise HTTPException(
            status_code=422,
            detail="Enter a valid product search term.",
        )

    pattern = f"%{q.strip()}%"

    statement = (
        select(Product)
        .where(
            Product.is_active.is_(True),
            or_(
                Product.name.ilike(pattern),
                Product.sku.ilike(pattern),
            ),
        )
        .order_by(Product.id)
    )

    return db.scalars(statement).all()


@router.get("/{product_id}", response_model=ProductResponse)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)

    if product is None or not product.is_active:
        raise HTTPException(
            status_code=404,
            detail="Product not found.",
        )

    return product