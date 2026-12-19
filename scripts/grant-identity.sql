-- Run with psql -v runtime_role=your_runtime_role after deploying migrations.
GRANT USAGE ON SCHEMA eventora TO :"runtime_role";
GRANT SELECT ON eventora.foundation TO :"runtime_role";
GRANT SELECT ON eventora.users TO :"runtime_role";
GRANT INSERT (id, email, name, "passwordHash", "createdAt", "updatedAt")
  ON eventora.users TO :"runtime_role";
GRANT UPDATE ("passwordHash", "verifiedAt", role, status, "sessionVersion", "lastMfaStep", "updatedAt")
  ON eventora.users TO :"runtime_role";
GRANT SELECT, INSERT, UPDATE ON eventora.account_tokens, eventora.organizer_profiles TO :"runtime_role";
GRANT SELECT, INSERT ON eventora.audit_logs TO :"runtime_role";
GRANT SELECT, INSERT, UPDATE ON eventora.rate_limit_buckets TO :"runtime_role";
