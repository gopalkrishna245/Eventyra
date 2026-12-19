CREATE TYPE eventora."Role" AS ENUM ('CUSTOMER', 'ORGANIZER', 'ADMIN');
CREATE TYPE eventora."UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED');
CREATE TYPE eventora."TokenPurpose" AS ENUM ('VERIFY', 'RESET');
CREATE TYPE eventora."ApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');
CREATE TABLE eventora.users (
  id uuid PRIMARY KEY, email text UNIQUE NOT NULL, name text NOT NULL, "passwordHash" text NOT NULL,
  "verifiedAt" timestamptz(3), role eventora."Role" NOT NULL DEFAULT 'CUSTOMER',
  status eventora."UserStatus" NOT NULL DEFAULT 'ACTIVE', "sessionVersion" integer NOT NULL DEFAULT 0,
  "mfaSecret" text, "lastMfaStep" integer NOT NULL DEFAULT -1,
  "createdAt" timestamptz(3) NOT NULL DEFAULT now(), "updatedAt" timestamptz(3) NOT NULL
);
CREATE TABLE eventora.account_tokens (
  id uuid PRIMARY KEY, "userId" uuid NOT NULL REFERENCES eventora.users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  digest text UNIQUE NOT NULL, purpose eventora."TokenPurpose" NOT NULL,
  "expiresAt" timestamptz(3) NOT NULL, "consumedAt" timestamptz(3),
  "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX ON eventora.account_tokens ("userId", purpose);
CREATE TABLE eventora.organizer_profiles (
  id uuid PRIMARY KEY, "userId" uuid UNIQUE NOT NULL REFERENCES eventora.users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  "businessName" text NOT NULL, contact text NOT NULL,
  status eventora."ApplicationStatus" NOT NULL DEFAULT 'PENDING',
  version integer NOT NULL DEFAULT 0, "decisionById" uuid REFERENCES eventora.users(id) ON DELETE RESTRICT ON UPDATE CASCADE, reason text,
  "createdAt" timestamptz(3) NOT NULL DEFAULT now(), "updatedAt" timestamptz(3) NOT NULL
);
CREATE INDEX ON eventora.organizer_profiles (status, "createdAt");
CREATE INDEX ON eventora.organizer_profiles ("decisionById");
CREATE TABLE eventora.audit_logs (
  id uuid PRIMARY KEY, "actorId" uuid REFERENCES eventora.users(id) ON DELETE RESTRICT ON UPDATE CASCADE, action text NOT NULL,
  "targetId" uuid NOT NULL, reason text NOT NULL, "createdAt" timestamptz(3) NOT NULL DEFAULT now()
);
CREATE INDEX ON eventora.audit_logs ("targetId", "createdAt");
CREATE INDEX ON eventora.audit_logs ("actorId");
CREATE TABLE eventora.rate_limit_buckets (
  key text PRIMARY KEY, count integer NOT NULL, "expiresAt" timestamptz(3) NOT NULL
);
CREATE INDEX ON eventora.rate_limit_buckets ("expiresAt");
-- Identity is served exclusively through the private Eventora schema.
REVOKE ALL ON eventora.users, eventora.account_tokens, eventora.organizer_profiles,
  eventora.audit_logs, eventora.rate_limit_buckets FROM PUBLIC;
