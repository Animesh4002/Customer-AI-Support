
from sqlalchemy import select, or_, func
from sqlalchemy.orm import selectinload

from agents import function_tool, RunContextWrapper

from app.ai.context import SupportContext
from app.database.session import SessionLocal
from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem


@function_tool
def search_products(
    ctx: RunContextWrapper[SupportContext],
    query: str
) -> str:
    """Search active products by name or SKU.

    Returns product names, descriptions, prices and stock quantities.
    Use for product availability, pricing and product questions.
    """
    search_term = query.strip()

    if not search_term:
        return "Please provide a product name or SKU."

    if len(search_term) > 100:
        return "The product search term is too long."

    pattern = f"%{search_term}%"

    with SessionLocal() as db:
        statement = (
            select(Product)
            .where(
                Product.is_active.is_(True),
                or_(
                    Product.name.ilike(pattern),
                    Product.sku.ilike(pattern)
                )
            )
            .order_by(Product.name)
            .limit(10)
        )

        products = db.scalars(statement).all()

        if not products:
            return f"No active products found for '{search_term}'."

        results = ["Products found:"]

        for product in products:
            availability = (
                "In stock"
                if product.stock_quantity > 0
                else "Out of stock"
            )

            results.append(
                f"Name: {product.name}\n"
                f"SKU: {product.sku}\n"
                f"Price: {product.price:.2f}\n"
                f"Available quantity: {product.stock_quantity}\n"
                f"Availability: {availability}\n"
                f"Description: {product.description or 'Not available'}"
            )

        return "\n\n".join(results)


@function_tool
def lookup_order(
    ctx: RunContextWrapper[SupportContext],
    order_number: str
) -> str:
    """Look up an order belonging to the authenticated customer.

    Requires an order number. The customer's identity is obtained
    securely from the application context, not from model arguments.
    Use this tool for order tracking questions.
    """
    order_number = order_number.strip()

    if not order_number:
        return "Please provide your order number."

    if len(order_number) > 30:
        return "The order number is invalid."

    with SessionLocal() as db:
        statement = (
            select(Order)
            .where(
                func.lower(Order.order_number) == order_number.lower(),
                Order.customer_id == ctx.context.customer_id
            )
            .options(
                selectinload(Order.items).selectinload(
                    OrderItem.product
                )
            )
        )

        order = db.scalar(statement)

        if order is None:
            return (
                "No order with that number was found in your account. "
                "Please check the order number."
            )

        details = [
            f"Order number: {order.order_number}",
            f"Status: {order.status}",
            f"Order date: {order.created_at}",
            f"Total amount: {order.total_amount}",
            "Purchased products:",
            (
                "Delivery tracking limitation: Courier name, tracking number, "
                "tracking URL, estimated delivery date and live shipment location "
                "are not stored in the current database."
            ),
        ]

        for item in order.items:
            product_name = (
                item.product.name
                if item.product
                else f"Product ID {item.product_id}"
            )

            details.append(
                f"- {product_name}, "
                f"Quantity: {item.quantity}, "
                f"Unit price: {item.unit_price}"
            )

        return "\n".join(details)
