-- Apply only to a new isolated APPOINTMENTS_DB after explicit approval.
CREATE TABLE appointment_requests (
  id TEXT PRIMARY KEY NOT NULL,
  request_id TEXT UNIQUE NOT NULL,
  fingerprint TEXT NOT NULL,
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('office','online','phone')),
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','confirmed','declined','cancelled','completed')),
  consent_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  actor_id TEXT NOT NULL
);
-- One lawyer, one half-hour slot. A pending request does not reserve anything.
CREATE UNIQUE INDEX appointment_confirmed_slot ON appointment_requests(date,time) WHERE status IN ('confirmed','completed');
CREATE INDEX appointment_status_date ON appointment_requests(status,date,time,id);
CREATE TABLE appointment_audit (
  event_id INTEGER PRIMARY KEY,
  appointment_id TEXT NOT NULL REFERENCES appointment_requests(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  actor_id TEXT NOT NULL,
  occurred_at TEXT NOT NULL
);
CREATE TRIGGER appointment_created AFTER INSERT ON appointment_requests
BEGIN
  INSERT INTO appointment_audit(appointment_id,from_status,to_status,actor_id,occurred_at)
  VALUES(NEW.id,NULL,NEW.status,NEW.actor_id,NEW.created_at);
END;
CREATE TRIGGER appointment_state_guard BEFORE UPDATE OF status ON appointment_requests
WHEN OLD.status <> NEW.status AND NOT (
  (OLD.status='requested' AND NEW.status IN ('confirmed','declined','cancelled')) OR
  (OLD.status='confirmed' AND NEW.status IN ('cancelled','completed'))
)
BEGIN
  SELECT RAISE(ABORT,'invalid appointment transition');
END;
CREATE TRIGGER appointment_changed AFTER UPDATE OF status ON appointment_requests WHEN OLD.status<>NEW.status
BEGIN
  INSERT INTO appointment_audit(appointment_id,from_status,to_status,actor_id,occurred_at)
  VALUES(NEW.id,OLD.status,NEW.status,NEW.actor_id,NEW.updated_at);
END;
