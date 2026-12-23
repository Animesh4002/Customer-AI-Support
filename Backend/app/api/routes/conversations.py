
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.security import get_current_customer
from app.database.session import get_db
from app.models.conversation import Conversation
from app.models.customer import Customer
from app.schemas.conversation import (
    ConversationSummary,
    ConversationDetail,
)


router = APIRouter(
    prefix="/conversations",
    tags=["Conversations"]
)


# Get conversations belonging only to the logged-in customer
@router.get("/", response_model=list[ConversationSummary])
def get_conversations(
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    statement = (
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(
            Conversation.customer_id == current_customer.id
        )
        .order_by(Conversation.updated_at.desc())
        .limit(50)
    )

    conversations = db.scalars(statement).all()

    results = []

    for conversation in conversations:
        preview = (
            conversation.messages[-1].content[:120]
            if conversation.messages
            else "No messages yet"
        )

        results.append(
            ConversationSummary(
                id=conversation.id,
                title=conversation.title,
                created_at=conversation.created_at,
                updated_at=conversation.updated_at,
                preview=preview,
            )
        )

    return results


# Open a conversation only if it belongs to the logged-in customer
@router.get(
    "/{conversation_id}",
    response_model=ConversationDetail
)
def get_conversation(
    conversation_id: int,
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    statement = (
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(
            Conversation.id == conversation_id,
            Conversation.customer_id == current_customer.id,
        )
    )

    conversation = db.scalar(statement)

    if conversation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Conversation not found."
        )

    return conversation
