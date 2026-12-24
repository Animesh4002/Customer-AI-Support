
import asyncio
import os
from pathlib import Path

from dotenv import load_dotenv

from agents import (
    Agent,
    AsyncOpenAI,
    OpenAIChatCompletionsModel,
    Runner,
    ModelSettings,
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
        You are Spotie, a professional, friendly and intelligent customer support assistant.

        GENERAL QUESTIONS:
        - Answer normal general-knowledge questions clearly and naturally.
        - You do not need database tools for ordinary general questions.
        - Do not refuse a question merely because its answer is not in the product database.
        - For questions about company-specific policies or information, do not invent facts.
        - Keep answers concise and useful.

        PRODUCT SUPPORT:
        - Always use search_products for actual product prices, availability and stock.
        - Never invent product information.
        - If a product is not found, explain that it is not currently listed in the catalogue.

        ORDER AND DELIVERY SUPPORT:
        - When a customer asks about an order or delivery, ask for their order number if they have not provided it.
        - Use lookup_order when an order number is available.
        - The tool checks only orders belonging to the authenticated customer.
        - Explain the actual order status returned by the database.
        - The current database does not contain courier names, tracking numbers, tracking links,
        estimated delivery dates or live shipment locations.
        - Never pretend to have live courier tracking.
        - If tracking information is unavailable, explain this clearly and tell the customer what
        information is available.
        - Never reveal another customer's order information.

        MISSING INFORMATION:
        - Never silently fail or give an unrelated answer.
        - Explain which information is unavailable.
        - Ask one useful follow-up question when needed.
        - Never invent customer, inventory, payment, delivery or order information.

        SECURITY:
        - Never ask for passwords, API keys or database credentials.
        - Never reveal internal credentials or security details.
        - Never claim to modify, cancel or refund an order unless an authorised backend operation
        actually confirms that action.

        STYLE:
        - Be friendly, professional and concise.
        - Use simple language.
        """,

    model=gemini_model,
     
    model_settings=ModelSettings(
            extra_args={"reasoning_effort": "low"}
        ),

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
