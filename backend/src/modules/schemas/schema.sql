-- ============================================================
-- ISOLATED DATABASE SCHEMA FOR EXTENSION MODULES
-- Database: PostgreSQL
-- Modules: Food Ordering System (Module 1) & Group Chat Management System (Module 2)
-- Note: These tables reference existing users(id) without modifying the users table.
-- ============================================================

-- ------------------------------------------------------------
-- MODULE 1: FOOD ORDERING SYSTEM TABLES
-- ------------------------------------------------------------

-- Table: ext_store_sessions
-- Tracks store open/closed sessions managed by the Food Owner
CREATE TABLE IF NOT EXISTS ext_store_sessions (
    id VARCHAR(64) PRIMARY KEY,
    owner_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    is_store_open BOOLEAN NOT NULL DEFAULT FALSE,
    opened_at TIMESTAMP WITH TIME ZONE,
    closed_at TIMESTAMP WITH TIME ZONE,
    session_notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ext_store_sessions_owner ON ext_store_sessions(owner_id);
CREATE INDEX IF NOT EXISTS idx_ext_store_sessions_status ON ext_store_sessions(is_store_open);

-- Table: ext_menu_items
-- Isolated food catalog
CREATE TABLE IF NOT EXISTS ext_menu_items (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    category VARCHAR(100) NOT NULL DEFAULT 'General',
    price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    image_url TEXT,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ext_menu_items_category ON ext_menu_items(category);
CREATE INDEX IF NOT EXISTS idx_ext_menu_items_available ON ext_menu_items(is_available);

-- Table: ext_food_orders
-- Isolated orders placed by employees during active store sessions
CREATE TABLE IF NOT EXISTS ext_food_orders (
    id VARCHAR(64) PRIMARY KEY,
    order_number VARCHAR(64) UNIQUE NOT NULL,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    items JSONB NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING', -- PENDING, ACCEPTED, PREPARING, READY, DELIVERED, CANCELLED
    notes TEXT,
    session_id VARCHAR(64) REFERENCES ext_store_sessions(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ext_food_orders_user ON ext_food_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_ext_food_orders_status ON ext_food_orders(status);
CREATE INDEX IF NOT EXISTS idx_ext_food_orders_session ON ext_food_orders(session_id);


-- ------------------------------------------------------------
-- MODULE 2: GROUP CHAT MANAGEMENT SYSTEM TABLES
-- ------------------------------------------------------------

-- Table: ext_chat_groups
-- Isolated group chat entity managed by a Group Admin
CREATE TABLE IF NOT EXISTS ext_chat_groups (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    admin_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    avatar_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ext_chat_groups_admin ON ext_chat_groups(admin_id);

-- Table: ext_chat_group_members
-- Tracks membership and roles within isolated chat groups
CREATE TABLE IF NOT EXISTS ext_chat_group_members (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL REFERENCES ext_chat_groups(id) ON DELETE CASCADE,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL DEFAULT 'MEMBER', -- 'ADMIN' or 'MEMBER'
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_ext_group_user UNIQUE (group_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_ext_chat_members_group ON ext_chat_group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_ext_chat_members_user ON ext_chat_group_members(user_id);

-- Table: ext_chat_group_messages
-- Messages exchanged inside isolated chat groups
CREATE TABLE IF NOT EXISTS ext_chat_group_messages (
    id VARCHAR(64) PRIMARY KEY,
    group_id VARCHAR(64) NOT NULL REFERENCES ext_chat_groups(id) ON DELETE CASCADE,
    sender_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_ext_chat_messages_group ON ext_chat_group_messages(group_id, created_at);
