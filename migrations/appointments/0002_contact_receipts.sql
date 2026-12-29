-- Apply only to the isolated appointment database following 0001.
-- This is an operator's acknowledgement, not proof of delivery.
CREATE TABLE appointment_contact_receipts (
  appointment_id TEXT NOT NULL REFERENCES appointment_requests(id) ON DELETE CASCADE,
  appointment_status TEXT NOT NULL CHECK (appointment_status IN ('confirmed','declined','cancelled')),
  channel TEXT NOT NULL CHECK (channel IN ('email','phone')),
  contacted_at TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  PRIMARY KEY (appointment_id, appointment_status)
);
CREATE TRIGGER appointment_contact_guard BEFORE INSERT ON appointment_contact_receipts
WHEN NOT EXISTS (
  SELECT 1 FROM appointment_requests a WHERE a.id=NEW.appointment_id
    AND a.status=NEW.appointment_status
    AND ((NEW.channel='email' AND a.email IS NOT NULL AND length(trim(a.email))>0)
      OR (NEW.channel='phone' AND a.phone IS NOT NULL AND length(trim(a.phone))>0))
)
BEGIN
  SELECT RAISE(ABORT,'invalid appointment contact receipt');
END;
