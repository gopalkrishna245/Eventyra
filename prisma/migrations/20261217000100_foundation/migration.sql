CREATE SCHEMA IF NOT EXISTS eventora;
REVOKE ALL ON SCHEMA eventora FROM PUBLIC;

CREATE TABLE eventora.foundation (
  id integer PRIMARY KEY CHECK (id = 1),
  "createdAt" timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO eventora.foundation (id) VALUES (1);
ALTER TABLE eventora.foundation ENABLE ROW LEVEL SECURITY;
CREATE POLICY foundation_read ON eventora.foundation FOR SELECT USING (true);
REVOKE ALL ON eventora.foundation FROM PUBLIC;
