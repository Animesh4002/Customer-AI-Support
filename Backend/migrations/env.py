
import os
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine

from app.database.connection import engine
from app.database.base import Base

# Register every database model
from app.models.customer import Customer
from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.conversation import Conversation
from app.models.message import Message
from app.models.ticket import Ticket


# Use Neon direct connection for migrations when configured.
# Otherwise, fall back to the application database engine.
migration_host = os.getenv("MIGRATION_DB_HOST")

migration_engine = (
    create_engine(
        engine.url.set(host=migration_host),
        pool_pre_ping=True,
    )
    if migration_host
    else engine
)


config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)


target_metadata = Base.metadata


def run_migrations_offline():
    url = migration_engine.url.render_as_string(hide_password=False)

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online():
    with migration_engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
