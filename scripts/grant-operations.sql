GRANT SELECT, INSERT, DELETE ON eventora.wishlists TO :"runtime_role";
GRANT SELECT, INSERT, UPDATE ON eventora.reviews TO :"runtime_role";
GRANT INSERT, UPDATE (name, slug, "archivedAt", version) ON eventora.event_categories TO :"runtime_role";
GRANT UPDATE (status, version, "assigneeId", resolution, "resolvedAt") ON eventora.event_reports TO :"runtime_role";
GRANT UPDATE (theme) ON eventora.users TO :"runtime_role";
