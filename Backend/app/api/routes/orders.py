from decimal import Decimal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.security import (
    get_current_customer,
    get_current_admin,
)
from app.database.session import get_db
from app.models.customer import Customer
from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem
from app.schemas.order import (
    OrderCreate,
    OrderResponse,
    OrderStatusUpdate,
)


router = APIRouter(
    prefix="/orders",
    tags=["Orders"],
)


# Customers can create orders only for themselves
@router.post(
    "/",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    try:
        product_ids = [item.product_id for item in order_data.items]

        # Lock products in a consistent order while checking stock
        products = db.scalars(
            select(Product)
            .where(Product.id.in_(product_ids))
            .order_by(Product.id)
            .with_for_update()
        ).all()

        product_map = {
            product.id: product
            for product in products
        }

        total = Decimal("0.00")

        for item in order_data.items:
            product = product_map.get(item.product_id)

            if product is None or not product.is_active:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product {item.product_id} not found.",
                )

            if product.stock_quantity < item.quantity:
                raise HTTPException(
                    status_code=409,
                    detail=f"Insufficient stock for {product.name}.",
                )

            total += product.price * item.quantity

        # Identity always comes from the authenticated customer
        order = Order(
            order_number=f"ORD-{uuid4().hex[:12].upper()}",
            customer_id=current_customer.id,
            status="pending",
            total_amount=total,
        )

        db.add(order)
        db.flush()

        # Save order items and update stock
        for item in order_data.items:
            product = product_map[item.product_id]

            product.stock_quantity -= item.quantity

            db.add(
                OrderItem(
                    order_id=order.id,
                    product_id=product.id,
                    quantity=item.quantity,
                    unit_price=product.price,
                )
            )

        db.commit()

    except HTTPException:
        db.rollback()
        raise

    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="The order could not be created. Please retry.",
        ) from exc

    # Return the saved order with its items
    saved_order = db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order.id)
    )

    return saved_order


# Customers see only their orders; admins see all orders
@router.get("/", response_model=list[OrderResponse])
def get_orders(
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    statement = (
        select(Order)
        .options(selectinload(Order.items))
        .order_by(Order.id.desc())
        .limit(100)
    )

    if current_customer.role != "admin":
        statement = statement.where(
            Order.customer_id == current_customer.id
        )

    return db.scalars(statement).all()


# Customers can access only their own orders
@router.get("/{order_id}", response_model=OrderResponse)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    statement = (
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )

    if current_customer.role != "admin":
        statement = statement.where(
            Order.customer_id == current_customer.id
        )

    order = db.scalar(statement)

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found.",
        )

    return order


# Only administrators can update order statuses
@router.patch(
    "/{order_id}/status",
    response_model=OrderResponse,
)
def update_order_status(
    order_id: int,
    status_data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    admin: Customer = Depends(get_current_admin),
):
    order = db.get(Order, order_id)

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found.",
        )

    order.status = status_data.status
    db.commit()

    return db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )