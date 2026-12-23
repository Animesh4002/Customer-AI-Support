
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import (
    customers,
    products,
    orders,
    chat,
    conversations,
    auth,
    tickets,
    admin,
)


app = FastAPI(
    title="Customer AI Agent",
    description="Spotie - AI-powered customer support system",
    version="1.0.0",
)


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "https://spotie.vercel.app",
],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def home():
    return {
        "message": "Spotie Customer Support AI is running!",
        "status": "success",
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


app.include_router(auth.router)
app.include_router(customers.router)
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(chat.router)
app.include_router(conversations.router)
app.include_router(tickets.router)
app.include_router(admin.router)
