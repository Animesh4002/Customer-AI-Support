
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from agents import Runner

from app.ai.agent import customer_support_agent
from app.ai.context import SupportContext
from app.core.security import get_current_customer
from app.database.session import get_db
from app.models.conversation import Conversation
from app.models.customer import Customer
from app.models.message import Message
from app.schemas.chat import ChatRequest, ChatResponse
import logging

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/chat",
    tags=["AI Chat"]
)


@router.post("/", response_model=ChatResponse)
async def chat_with_ai(
    request: ChatRequest,
    db: Session = Depends(get_db),
    current_customer: Customer = Depends(get_current_customer),
):
    message_text = request.message.strip()

    if not message_text:
        raise HTTPException(
            status_code=422,
            detail="Message cannot be empty."
        )

    # Verify conversation ownership or create a new conversation
    if request.conversation_id is not None:
        conversation = db.scalar(
            select(Conversation).where(
                Conversation.id == request.conversation_id,
                Conversation.customer_id == current_customer.id,
            )
        )

        if conversation is None:
            raise HTTPException(
                status_code=404,
                detail="Conversation not found."
            )
    else:
        conversation = Conversation(
            customer_id=current_customer.id,
            title=message_text[:60] or "New conversation"
        )

        db.add(conversation)
        db.flush()

    conversation_id = conversation.id

    # Save customer message
    user_message = Message(
        conversation_id=conversation_id,
        role="user",
        content=message_text
    )

    conversation.updated_at = datetime.now(timezone.utc)

    db.add(user_message)
    db.commit()

    # Retrieve conversation context
    history_statement = (
        select(Message)
        .where(Message.conversation_id == conversation_id)
        .order_by(Message.id.desc())
        .limit(20)
    )

    history_messages = list(
        db.scalars(history_statement).all()
    )

    history_messages.reverse()

    agent_input = [
        {
            "role": message.role,
            "content": message.content
        }
        for message in history_messages
    ]

    # Run Spotie with authenticated customer context
    try:
        result = await Runner.run(
            customer_support_agent,
            agent_input,
            context=SupportContext(
                customer_id=current_customer.id
            )
        )

        assistant_reply = str(result.final_output)

    except Exception as exc:
        logger.exception(
            "Spotie AI execution failed for customer_id=%s conversation_id=%s",
            current_customer.id,
            conversation_id,
        )

        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Spotie could not generate a response. Please try again."
        ) from exc
    
    # Save assistant response
    assistant_message = Message(
        conversation_id=conversation_id,
        role="assistant",
        content=assistant_reply
    )

    conversation.updated_at = datetime.now(timezone.utc)

    db.add(assistant_message)
    db.commit()

    return ChatResponse(
        reply=assistant_reply,
        conversation_id=conversation_id
    )
