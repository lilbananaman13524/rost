CREATE TABLE IF NOT EXISTS copies (
  sequence INTEGER PRIMARY KEY,
  owner TEXT NOT NULL,
  id TEXT NOT NULL,
  sent INTEGER NOT NULL,
  token TEXT NOT NULL,
  UNIQUE(owner, id)
);
CREATE INDEX IF NOT EXISTS recent_copies ON copies(owner, sequence DESC);

CREATE TRIGGER IF NOT EXISTS keep_three AFTER INSERT ON copies
BEGIN
  DELETE FROM copies WHERE owner = NEW.owner AND sequence < (
    SELECT sequence FROM copies WHERE owner = NEW.owner
    ORDER BY sequence DESC LIMIT 1 OFFSET 2
  );
END;
