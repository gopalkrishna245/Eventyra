-- Additive indexes for inventory, public price lookups, ledger and retention queries.
CREATE INDEX IF NOT EXISTS "booking_event_inventory_idx" ON eventora.bookings ("eventId", status, "expiresAt");
CREATE INDEX IF NOT EXISTS "ticket_price_idx" ON eventora.ticket_types ("eventId", "pricePaise");
CREATE INDEX IF NOT EXISTS "ledger_confirmed_idx" ON eventora.bookings ("confirmedAt", "eventId") WHERE "confirmedAt" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "ledger_captured_idx" ON eventora.payments ("capturedAt", "orderId") WHERE "capturedAt" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "ledger_refund_idx" ON eventora.refunds ("completedAt", "paymentId") WHERE status = 'SUCCEEDED';
CREATE INDEX IF NOT EXISTS "ledger_scanned_idx" ON eventora.check_ins ("scannedAt");
CREATE INDEX IF NOT EXISTS "token_expiry_idx" ON eventora.account_tokens ("expiresAt");
CREATE INDEX IF NOT EXISTS "audit_date_idx" ON eventora.audit_logs ("createdAt", id);
-- PostgreSQL's trigram operator class accelerates the catalog's existing ILIKE searches.
-- Supabase may have the extension installed in a separate schema.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA eventora;
DO $$
DECLARE extension_schema text;
BEGIN
  SELECT n.nspname INTO extension_schema FROM pg_extension e JOIN pg_namespace n ON n.oid = e.extnamespace WHERE e.extname = 'pg_trgm';
  EXECUTE format('CREATE INDEX IF NOT EXISTS event_title_trgm_idx ON eventora.events USING gin (title %I.gin_trgm_ops)', extension_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS event_venue_trgm_idx ON eventora.events USING gin (venue %I.gin_trgm_ops)', extension_schema);
  EXECUTE format('CREATE INDEX IF NOT EXISTS event_city_trgm_idx ON eventora.events USING gin (city %I.gin_trgm_ops)', extension_schema);
END $$;
REVOKE ALL ON SCHEMA eventora FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA eventora FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA eventora FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA eventora FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA eventora REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA eventora REVOKE ALL ON FUNCTIONS FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON SCHEMA eventora FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA eventora FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA eventora FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON ALL FUNCTIONS IN SCHEMA eventora FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA eventora REVOKE ALL ON TABLES FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA eventora REVOKE ALL ON FUNCTIONS FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
