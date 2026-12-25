-- Supabase can serve the tables of "public" through its Data API. With row level security on and
-- no policy, its roles read and write nothing; the app connects as the owner, which is not subject to it.
-- A later migration that creates a table enables it there (a test checks).
DO $$
DECLARE t record;
BEGIN
    FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = current_schema() LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.tablename);
    END LOOP;
END $$;
