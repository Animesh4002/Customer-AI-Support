
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


TicketCategory = Literal[
    "orders",
    "products",
    "payments",
    "delivery",
    "technical",
    "other",
]

TicketPriority = Literal["low", "medium", "high"]

TicketStatus = Literal[
    "open",
    "in_progress",
    "resolved",
    "closed",
]


class TicketCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subject: str = Field(min_length=5, max_length=200)
    category: TicketCategory
    description: str = Field(min_length=10, max_length=5000)
    priority: TicketPriority = "medium"
    conversation_id: int | None = Field(default=None, gt=0)


class TicketStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: TicketStatus


class TicketResponse(BaseModel):
    id: int
    ticket_number: str
    customer_id: int
    conversation_id: int | None
    subject: str
    category: str
    description: str
    priority: str
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
