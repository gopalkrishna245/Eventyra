GRANT SELECT, INSERT, UPDATE ON eventora.payment_orders, eventora.payments, eventora.refunds, eventora.webhook_receipts TO :"runtime_role";
GRANT UPDATE ("confirmedAt", "expiresAt") ON eventora.bookings TO :"runtime_role";
