-- Staging only. Apply after appointment migrations 0001–0003 to a dedicated test DB.
ALTER TABLE appointment_requests ADD COLUMN payment_state TEXT NOT NULL DEFAULT 'none' CHECK(payment_state IN ('none','pending','paid','expired'));
ALTER TABLE appointment_requests ADD COLUMN stripe_session_id TEXT;
ALTER TABLE appointment_requests ADD COLUMN payment_amount_cents INTEGER;
CREATE UNIQUE INDEX appointment_stripe_session ON appointment_requests(stripe_session_id) WHERE stripe_session_id IS NOT NULL;
CREATE TRIGGER appointment_payment_insert_guard BEFORE INSERT ON appointment_requests
WHEN NEW.payment_state<>'none' AND NOT (NEW.payment_state='pending' AND NEW.status='requested' AND NEW.mode='online' AND NEW.duration_minutes=60 AND NEW.payment_amount_cents=4000)
BEGIN SELECT RAISE(ABORT,'invalid payment hold'); END;
CREATE TRIGGER appointment_payment_update_guard BEFORE UPDATE ON appointment_requests
WHEN (OLD.payment_state='pending' AND NOT (
 (NEW.payment_state='pending' AND NEW.status='requested') OR
 (NEW.payment_state='paid' AND NEW.status='confirmed' AND OLD.stripe_session_id IS NOT NULL AND NEW.stripe_session_id=OLD.stripe_session_id) OR
 (NEW.payment_state='expired' AND NEW.status='cancelled' AND OLD.stripe_session_id IS NOT NULL AND NEW.stripe_session_id=OLD.stripe_session_id)
)) OR (OLD.payment_state IN ('paid','expired') AND NEW.payment_state<>OLD.payment_state)
 OR (OLD.payment_state='none' AND NEW.payment_state<>'none')
 OR (OLD.payment_state<>'none' AND (NEW.payment_amount_cents IS NOT OLD.payment_amount_cents OR NEW.date<>OLD.date OR NEW.time<>OLD.time OR NEW.duration_minutes<>OLD.duration_minutes OR NEW.mode<>OLD.mode OR (OLD.stripe_session_id IS NOT NULL AND NEW.stripe_session_id IS NOT OLD.stripe_session_id)))
BEGIN SELECT RAISE(ABORT,'invalid payment transition'); END;
CREATE TRIGGER appointment_hold_overlap_insert BEFORE INSERT ON appointment_requests
WHEN (NEW.payment_state='pending' OR NEW.status IN ('confirmed','completed')) AND EXISTS (
 SELECT 1 FROM appointment_requests a WHERE a.date=NEW.date AND (a.payment_state='pending' OR a.status IN ('confirmed','completed'))
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)) < (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)+a.duration_minutes)
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)+NEW.duration_minutes) > (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER))
)
BEGIN SELECT RAISE(ABORT,'appointment payment hold overlap'); END;
CREATE TRIGGER appointment_hold_overlap_update BEFORE UPDATE OF status,date,time,duration_minutes,payment_state ON appointment_requests
WHEN (NEW.payment_state='pending' OR NEW.status IN ('confirmed','completed')) AND EXISTS (
 SELECT 1 FROM appointment_requests a WHERE a.id<>NEW.id AND a.date=NEW.date AND (a.payment_state='pending' OR a.status IN ('confirmed','completed'))
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)) < (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)+a.duration_minutes)
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)+NEW.duration_minutes) > (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER))
)
BEGIN SELECT RAISE(ABORT,'appointment payment hold overlap'); END;
