ALTER TABLE events ADD COLUMN end_date TEXT NOT NULL DEFAULT '';

UPDATE events
SET end_date = event_date
WHERE end_date = '';

CREATE INDEX IF NOT EXISTS idx_events_range
ON events(event_date DESC,end_date DESC);
