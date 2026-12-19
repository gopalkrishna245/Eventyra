GRANT SELECT, INSERT ON eventora.bookings, eventora.booking_items, eventora.booking_guests,
  eventora.digital_tickets, eventora.check_ins, eventora.notifications, eventora.outbox_jobs TO :"runtime_role";
GRANT UPDATE (status, "cancelledAt") ON eventora.bookings TO :"runtime_role";
GRANT UPDATE ("voidedAt") ON eventora.digital_tickets TO :"runtime_role";
GRANT UPDATE ("readAt") ON eventora.notifications TO :"runtime_role";
GRANT UPDATE (state, attempts, "nextRunAt", "leaseUntil", "leaseToken", "lastErrorCode") ON eventora.outbox_jobs TO :"runtime_role";
GRANT UPDATE (name, "bookingEmails") ON eventora.users TO :"runtime_role";
