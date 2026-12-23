from alembic import op


revision = "20261220role1"
down_revision = "16e27b0e8cfb"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
        DO $$
        BEGIN
            IF NOT EXISTS (
                SELECT 1
                FROM pg_constraint
                WHERE conname = 'check_customer_role'
                  AND conrelid = 'customers'::regclass
            ) THEN
                ALTER TABLE customers
                ADD CONSTRAINT check_customer_role
                CHECK (role IN ('customer', 'admin'));
            END IF;
        END
        $$;
    """)


def downgrade():
    op.execute("""
        ALTER TABLE customers
        DROP CONSTRAINT IF EXISTS check_customer_role;
    """)