-- DeskMate PostgreSQL + pgvector Schema & Least-Privilege Role

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS employees (
    employee_id VARCHAR(16) PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(120) NOT NULL UNIQUE,
    department VARCHAR(80) NOT NULL,
    role VARCHAR(100) NOT NULL,
    location VARCHAR(80) NOT NULL,
    manager_id VARCHAR(16),
    joined_date DATE NOT NULL
);

CREATE TABLE IF NOT EXISTS leave_balances (
    employee_id VARCHAR(16) PRIMARY KEY REFERENCES employees(employee_id) ON DELETE CASCADE,
    annual_total INT NOT NULL CHECK (annual_total >= 0),
    annual_used INT NOT NULL CHECK (annual_used >= 0),
    annual_remaining INT GENERATED ALWAYS AS (annual_total - annual_used) STORED,
    sick_total INT NOT NULL CHECK (sick_total >= 0),
    sick_used INT NOT NULL CHECK (sick_used >= 0),
    wfh_weekly_limit INT NOT NULL DEFAULT 2 CHECK (wfh_weekly_limit >= 0)
);

CREATE TABLE IF NOT EXISTS it_assets (
    asset_id VARCHAR(24) PRIMARY KEY,
    employee_id VARCHAR(16) NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    asset_type VARCHAR(50) NOT NULL,
    model VARCHAR(120) NOT NULL,
    serial_number VARCHAR(64) NOT NULL UNIQUE,
    assigned_date DATE NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS tickets (
    ticket_id VARCHAR(24) PRIMARY KEY,
    employee_id VARCHAR(16) NOT NULL REFERENCES employees(employee_id) ON DELETE CASCADE,
    category VARCHAR(32) NOT NULL CHECK (category IN ('HR', 'IT', 'Security', 'Facilities', 'Other')),
    summary TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS policy_chunks (
    id SERIAL PRIMARY KEY,
    document VARCHAR(120) NOT NULL,
    section VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    embedding vector(768) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (document, section, content)
);

-- Least-privilege role for the MCP server
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mcp_reader') THEN
        CREATE ROLE mcp_reader WITH LOGIN PASSWORD 'mcp_reader_pw';
    END IF;
END
$$;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO mcp_reader;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM mcp_reader;
GRANT SELECT ON employees, leave_balances, it_assets TO mcp_reader;
GRANT SELECT, INSERT ON tickets TO mcp_reader;
