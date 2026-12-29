-- Existing appointments are 30 minutes. New remote slots may be 30 or 60.
ALTER TABLE appointment_requests ADD COLUMN duration_minutes INTEGER NOT NULL DEFAULT 30 CHECK(duration_minutes IN (30,60));
-- SQLite serializes writes; overlap prevention is enforced independently of the UI.
CREATE TRIGGER appointment_overlap_insert BEFORE INSERT ON appointment_requests
WHEN NEW.status IN ('confirmed','completed') AND EXISTS (
 SELECT 1 FROM appointment_requests a WHERE a.date=NEW.date AND a.status IN ('confirmed','completed')
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)) <
     (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)+a.duration_minutes)
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)+NEW.duration_minutes) >
     (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER))
)
BEGIN SELECT RAISE(ABORT,'appointment overlap'); END;
CREATE TRIGGER appointment_overlap_update BEFORE UPDATE OF status,date,time,duration_minutes ON appointment_requests
WHEN NEW.status IN ('confirmed','completed') AND EXISTS (
 SELECT 1 FROM appointment_requests a WHERE a.id<>NEW.id AND a.date=NEW.date AND a.status IN ('confirmed','completed')
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)) <
     (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER)+a.duration_minutes)
 AND (CAST(substr(NEW.time,1,2) AS INTEGER)*60+CAST(substr(NEW.time,4,2) AS INTEGER)+NEW.duration_minutes) >
     (CAST(substr(a.time,1,2) AS INTEGER)*60+CAST(substr(a.time,4,2) AS INTEGER))
)
BEGIN SELECT RAISE(ABORT,'appointment overlap'); END;
