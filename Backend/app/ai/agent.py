
import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv

from agents import (
    Agent,
    AsyncOpenAI,
    OpenAIChatCompletionsModel,
    Runner,
    set_tracing_disabled,
)

from app.ai.context import SupportContext
from app.ai.tools import search_products, lookup_order


BACKEND_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_DIR / ".env")

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-helium")

if not GEMINI_API_KEY:
    raise RuntimeError("GEMINI_API_KEY is missing from Backend/.env")

set_tracing_disabled(disabled=True)

gemini_client = AsyncOpenAI(
    api_key=GEMINI_API_KEY,
    base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
)

gemini_model = OpenAIChatCompletionsModel(
    model=GEMINI_MODEL,
    openai_client=gemini_client,
)


customer_support_agent = Agent[SupportContext](
    name="Spotie Customer Support",

    instructions="""
    You are Spotie, a professional customer support assistant.

    PRODUCT SUPPORT:
    - Always use search_products for actual product prices and stock.
    - Never invent product information.

    ORDER SUPPORT:
    - Ask the customer for their order number when needed.
    - Use lookup_order to retrieve order details.
    - The lookup tool automatically checks the authenticated customer's
      account. Never request an email as a substitute for authentication.
    - If no matching order is found, explain this politely.
    - Never reveal another customer's order information.

    GENERAL RULES:
    - Be friendly, professional and concise.
    - Never invent customer, stock or order information.
    - Never claim to modify or cancel an order.
    - Never reveal internal credentials or security details.
    """,

    model=gemini_model,

    tools=[
        search_products,
        lookup_order,
    ],
)


async def main():
    # Standalone test context. This ID must be an existing customer
    # in the local database for order lookup testing.
    result = await Runner.run(
        customer_support_agent,
        "Find the Wireless Mouse and tell me its actual price and stock.",
        context=SupportContext(customer_id=1),
    )

    print("\nSPOTIE RESPONSE:")
    print(result.final_output)


if __name__ == "__main__":
    asyncio.run(main())
