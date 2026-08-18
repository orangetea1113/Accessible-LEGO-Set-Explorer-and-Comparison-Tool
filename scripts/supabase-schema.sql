-- Run this in Supabase → SQL Editor to create the custom_sets table
-- After running, go to Table Editor → custom_sets → set RLS policies (see below)

CREATE TABLE IF NOT EXISTS custom_sets (
    id         BIGSERIAL PRIMARY KEY,
    set_id     TEXT UNIQUE NOT NULL,
    name        TEXT NOT NULL,
    image_url   TEXT,
    alt         TEXT,
    theme       TEXT,
    theme_key   TEXT,
    difficulty  TEXT,
    difficulty_key TEXT,
    build_time  TEXT,
    time_key    TEXT,
    accessibility TEXT,
    created_at  TIMESTAMPTZ DEFAULT NOW(),
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (allow public read/write for demo)
-- For production, you'd want authentication, but for this demo we'll allow public access:
ALTER TABLE custom_sets ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Public read access" ON custom_sets
    FOR SELECT USING (true);

-- Allow public insert/update access
CREATE POLICY "Public insert access" ON custom_sets
    FOR INSERT WITH CHECK (true);

-- Allow public update access
CREATE POLICY "Public update access" ON custom_sets
    FOR UPDATE USING (true) WITH CHECK (true);

-- Allow public delete access
CREATE POLICY "Public delete access" ON custom_sets
    FOR DELETE USING (true);

-- Grant access to anon role (important!)
GRANT SELECT, INSERT, UPDATE, DELETE ON custom_sets TO anon;
GRANT USAGE, SELECT ON SEQUENCE custom_sets_id_seq TO anon;

-- Optional: create an index on set_id for faster lookups
CREATE INDEX IF NOT EXISTS idx_custom_sets_set_id ON custom_sets(set_id);
