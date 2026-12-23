
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_customer
from app.database.session import get_db
from app.models.customer import Customer
from app.models.conversation import Conversation
from app.models.ticket import Ticket
from app.schemas.ticket import (
    TicketCreate,
    TicketResponse,
    TicketStatusUpdate,
)


router = APIRouter(
    prefix="/tickets",
    tags=["Support Tickets"],
)


def require_admin(customer: Customer):
    if customer.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator access required.",
        )


# Create a ticket for the logged-in customer
@router.post(
    "/",
    response_model=TicketResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_ticket(
    ticket_data: TicketCreate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    if ticket_data.conversation_id is not None:
        conversation = db.scalar(
            select(Conversation).where(
                Conversation.id == ticket_data.conversation_id,
                Conversation.customer_id == customer.id,
            )
        )

        if conversation is None:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found.",
            )

    ticket = Ticket(
        ticket_number=f"TKT-{uuid4().hex[:12].upper()}",
        customer_id=customer.id,
        conversation_id=ticket_data.conversation_id,
        subject=ticket_data.subject,
        category=ticket_data.category,
        description=ticket_data.description,
        priority=ticket_data.priority,
        status="open",
    )

    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    return ticket


# Get tickets belonging to the logged-in customer
@router.get("/", response_model=list[TicketResponse])
def get_my_tickets(
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    statement = (
        select(Ticket)
        .where(Ticket.customer_id == customer.id)
        .order_by(Ticket.created_at.desc())
    )

    return db.scalars(statement).all()


# Admin route: get every support ticket
# Keep this before /{ticket_id}
@router.get("/admin/all", response_model=list[TicketResponse])
def get_all_tickets(
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    require_admin(customer)

    statement = select(Ticket).order_by(Ticket.created_at.desc())

    return db.scalars(statement).all()


# Get one ticket belonging to the customer
@router.get("/{ticket_id}", response_model=TicketResponse)
def get_ticket(
    ticket_id: int,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    ticket = db.scalar(
        select(Ticket).where(
            Ticket.id == ticket_id,
            Ticket.customer_id == customer.id,
        )
    )

    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found.",
        )

    return ticket


# Admin route: update ticket status
@router.patch(
    "/{ticket_id}/status",
    response_model=TicketResponse,
)
def update_ticket_status(
    ticket_id: int,
    status_data: TicketStatusUpdate,
    db: Session = Depends(get_db),
    customer: Customer = Depends(get_current_customer),
):
    require_admin(customer)

    ticket = db.get(Ticket, ticket_id)

    if ticket is None:
        raise HTTPException(
            status_code=404,
            detail="Ticket not found.",
        )

    ticket.status = status_data.status

    db.commit()
    db.refresh(ticket)

    return ticket
