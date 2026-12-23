
from dataclasses import dataclass


@dataclass(frozen=True)
class SupportContext:
    customer_id: int
