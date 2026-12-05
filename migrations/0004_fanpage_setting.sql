INSERT INTO settings(key,value)
VALUES('fanpage_url','')
ON CONFLICT(key) DO NOTHING;

DELETE FROM settings WHERE key IN ('address','phone','email');
