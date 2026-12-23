
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.security import get_current_customer
from app.database.session import get_db
from app.models.customer import Customer
from app.models.product import Product
from app.models.order import Order
from app.models.ticket import Ticket
from app.schemas.product import ProductCreate
from app.schemas.order import OrderStatusUpdate
from app.schemas.ticket import TicketStatusUpdate


router = APIRouter(
    prefix="/admin",
    tags=["Admin Dashboard"],
)


class AdminProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    sku: str | None = Field(default=None, min_length=1, max_length=50)
    description: str | None = Field(default=None, max_length=5000)
    price: Decimal | None = Field(default=None, gt=0)
    stock_quantity: int | None = Field(default=None, ge=0)
    is_active: bool | None = None

    model_config = ConfigDict(extra="forbid")


def check_admin(customer: Customer):
    if customer.role != "admin":
        raise HTTPException(
            status_code=403,
            detail="Admin access required.",
        )


@router.get("/dashboard")
def get_dashboard(
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    check_admin(customer)

    total_customers = db.scalar(
        select(func.count()).select_from(Customer)
    ) or 0

    total_products = db.scalar(
        select(func.count()).select_from(Product).where(
            Product.is_active.is_(True)
        )
    ) or 0

    total_orders = db.scalar(
        select(func.count()).select_from(Order)
    ) or 0

    total_tickets = db.scalar(
        select(func.count()).select_from(Ticket)
    ) or 0

    open_tickets = db.scalar(
        select(func.count()).select_from(Ticket).where(
            Ticket.status.in_(["open", "in_progress"])
        )
    ) or 0

    total_revenue = db.scalar(
        select(func.coalesce(func.sum(Order.total_amount), 0)).where(
            Order.status != "cancelled"
        )
    ) or 0

    customers = db.scalars(
        select(Customer).order_by(Customer.id.desc()).limit(100)
    ).all()

    products = db.scalars(
        select(Product).order_by(Product.id.desc()).limit(100)
    ).all()

    orders = db.scalars(
        select(Order)
        .options(selectinload(Order.customer))
        .order_by(Order.created_at.desc())
        .limit(100)
    ).all()

    tickets = db.scalars(
        select(Ticket)
        .options(selectinload(Ticket.customer))
        .order_by(Ticket.created_at.desc())
        .limit(100)
    ).all()

    return {
        "stats": {
            "total_customers": total_customers,
            "total_products": total_products,
            "total_orders": total_orders,
            "total_tickets": total_tickets,
            "open_tickets": open_tickets,
            "total_revenue": str(total_revenue),
        },
        "customers": [
            {
                "id": item.id,
                "full_name": item.full_name,
                "email": item.email,
                "phone": item.phone,
                "role": item.role,
                "created_at": item.created_at,
            }
            for item in customers
        ],
        "products": [
            {
                "id": item.id,
                "name": item.name,
                "sku": item.sku,
                "price": str(item.price),
                "stock_quantity": item.stock_quantity,
                "is_active": item.is_active,
            }
            for item in products
        ],
        "orders": [
            {
                "id": item.id,
                "order_number": item.order_number,
                "customer_id": item.customer_id,
                "customer_name": (
                    item.customer.full_name
                    if item.customer else "Unknown"
                ),
                "status": item.status,
                "total_amount": str(item.total_amount),
                "created_at": item.created_at,
            }
            for item in orders
        ],
        "tickets": [
            {
                "id": item.id,
                "ticket_number": item.ticket_number,
                "customer_id": item.customer_id,
                "customer_name": (
                    item.customer.full_name
                    if item.customer else "Unknown"
                ),
                "subject": item.subject,
                "category": item.category,
                "priority": item.priority,
                "status": item.status,
                "created_at": item.created_at,
            }
            for item in tickets
        ],
    }


@router.post("/products", status_code=status.HTTP_201_CREATED)
def admin_create_product(
    product_data: ProductCreate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    check_admin(customer)

    product = Product(**product_data.model_dump())
    db.add(product)

    try:
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This product SKU already exists.",
        ) from exc

    return {
        "message": "Product created successfully.",
        "product_id": product.id,
    }


# NEW: Edit product information and inventory
@router.patch("/products/{product_id}")
def admin_update_product(
    product_id: int,
    product_data: AdminProductUpdate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    check_admin(customer)

    product = db.get(Product, product_id)

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found.",
        )

    changes = product_data.model_dump(exclude_unset=True)

    if not changes:
        raise HTTPException(
            status_code=400,
            detail="No product changes were provided.",
        )

    for field in (
        "name",
        "sku",
        "price",
        "stock_quantity",
        "is_active",
    ):
        if field in changes and changes[field] is None:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be null.",
            )

    if "name" in changes:
        changes["name"] = changes["name"].strip()

    if "sku" in changes:
        changes["sku"] = changes["sku"].strip()

    for field in ("name", "sku"):
        if field in changes and not changes[field]:
            raise HTTPException(
                status_code=422,
                detail=f"{field} cannot be empty.",
            )

    for field, value in changes.items():
        setattr(product, field, value)

    try:
        db.commit()
        db.refresh(product)
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This product SKU may already be in use.",
        ) from exc

    return {
        "message": "Product updated successfully.",
        "product": {
            "id": product.id,
            "name": product.name,
            "sku": product.sku,
            "price": str(product.price),
            "stock_quantity": product.stock_quantity,
            "is_active": product.is_active,
        },
    }


@router.patch("/tickets/{ticket_id}/status")
def admin_update_ticket(
    ticket_id: int,
    status_data: TicketStatusUpdate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    check_admin(customer)

    ticket = db.get(Ticket, ticket_id)

    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found.",
        )

    ticket.status = status_data.status
    db.commit()

    return {"message": "Ticket status updated successfully."}


@router.patch("/orders/{order_id}/status")
def admin_update_order(
    order_id: int,
    status_data: OrderStatusUpdate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    check_admin(customer)

    order = db.get(Order, order_id)

    if order is None:
        raise HTTPException(
            status_code=404,
            detail="Order not found.",
        )

    order.status = status_data.status
    db.commit()

    return {"message": "Order status updated successfully."}


@router.get("/analytics")
def get_admin_analytics(
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    from datetime import date, timedelta
    from app.models.order_item import OrderItem

    check_admin(customer)

    start_date = date.today() - timedelta(days=6)

    # Prepare seven dates, including days with no activity.
    daily = {}

    for offset in range(7):
        day = start_date + timedelta(days=offset)
        daily[day.isoformat()] = {
            "date": day.isoformat(),
            "orders": 0,
            "revenue": 0.0,
            "customers": 0,
            "tickets": 0,
        }

    # Daily orders and revenue (cancelled orders excluded).
    order_date = func.date(Order.created_at)

    order_rows = db.execute(
        select(
            order_date,
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_amount), 0),
        )
        .where(
            order_date >= start_date,
            Order.status != "cancelled",
        )
        .group_by(order_date)
    ).all()

    for day, count, revenue in order_rows:
        key = day.isoformat()

        if key in daily:
            daily[key]["orders"] = int(count)
            daily[key]["revenue"] = float(revenue or 0)

    # Daily new customers.
    customer_date = func.date(Customer.created_at)

    customer_rows = db.execute(
        select(customer_date, func.count(Customer.id))
        .where(customer_date >= start_date)
        .group_by(customer_date)
    ).all()

    for day, count in customer_rows:
        key = day.isoformat()

        if key in daily:
            daily[key]["customers"] = int(count)

    # Daily support tickets.
    ticket_date = func.date(Ticket.created_at)

    ticket_rows = db.execute(
        select(ticket_date, func.count(Ticket.id))
        .where(ticket_date >= start_date)
        .group_by(ticket_date)
    ).all()

    for day, count in ticket_rows:
        key = day.isoformat()

        if key in daily:
            daily[key]["tickets"] = int(count)

    # Order status breakdown.
    order_status_rows = db.execute(
        select(Order.status, func.count(Order.id))
        .group_by(Order.status)
    ).all()

    order_statuses = [
        {"status": status, "count": int(count)}
        for status, count in order_status_rows
    ]

    # Ticket status breakdown.
    ticket_status_rows = db.execute(
        select(Ticket.status, func.count(Ticket.id))
        .group_by(Ticket.status)
    ).all()

    ticket_statuses = [
        {"status": status, "count": int(count)}
        for status, count in ticket_status_rows
    ]

    # Ticket category breakdown.
    category_rows = db.execute(
        select(Ticket.category, func.count(Ticket.id))
        .group_by(Ticket.category)
    ).all()

    ticket_categories = [
        {"category": category, "count": int(count)}
        for category, count in category_rows
    ]

    # Top five products by units sold, excluding cancelled orders.
    top_product_rows = db.execute(
        select(
            Product.name,
            func.coalesce(func.sum(OrderItem.quantity), 0),
        )
        .join(OrderItem, OrderItem.product_id == Product.id)
        .join(Order, Order.id == OrderItem.order_id)
        .where(Order.status != "cancelled")
        .group_by(Product.id, Product.name)
        .order_by(func.sum(OrderItem.quantity).desc())
        .limit(5)
    ).all()

    top_products = [
        {"name": name, "units_sold": int(quantity)}
        for name, quantity in top_product_rows
    ]

    # Financial summary, excluding cancelled orders.
    revenue_total = db.scalar(
        select(func.coalesce(func.sum(Order.total_amount), 0))
        .where(Order.status != "cancelled")
    ) or 0

    order_count = db.scalar(
        select(func.count(Order.id))
        .where(Order.status != "cancelled")
    ) or 0

    average_order_value = (
        float(revenue_total) / order_count
        if order_count
        else 0
    )

    # Inventory summary.
    low_stock_count = db.scalar(
        select(func.count(Product.id))
        .where(
            Product.is_active.is_(True),
            Product.stock_quantity <= 5,
        )
    ) or 0

    inventory_units = db.scalar(
        select(func.coalesce(func.sum(Product.stock_quantity), 0))
        .where(Product.is_active.is_(True))
    ) or 0

    return {
        "period_days": 7,
        "daily": list(daily.values()),
        "order_statuses": order_statuses,
        "ticket_statuses": ticket_statuses,
        "ticket_categories": ticket_categories,
        "top_products": top_products,
        "summary": {
            "total_revenue": float(revenue_total),
            "average_order_value": average_order_value,
            "low_stock_products": int(low_stock_count),
            "inventory_units": int(inventory_units),
        },
    }
