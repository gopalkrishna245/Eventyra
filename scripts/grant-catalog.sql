-- Apply after the catalog migration with psql -v runtime_role=your_runtime_role.
GRANT SELECT ON eventora.event_categories TO :"runtime_role";
GRANT SELECT, INSERT, UPDATE ON eventora.events TO :"runtime_role";
GRANT SELECT, INSERT, UPDATE, DELETE ON eventora.event_images, eventora.ticket_types TO :"runtime_role";
GRANT SELECT, INSERT ON eventora.event_reports TO :"runtime_role";
