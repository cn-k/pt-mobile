-- Only the newest trainer who has lessons: tests share one database.
-- Moves confirmed lessons so that they ended a few minutes ago.
UPDATE sessions SET starts_at = date_trunc('minute', now()) - interval '70 minutes',
                    ends_at = date_trunc('minute', now()) - interval '10 minutes'
 WHERE status IN ('scheduled', 'completed')
   AND trainer_id = (SELECT s.trainer_id FROM sessions s JOIN users u ON u.id = s.trainer_id
                      WHERE u.email LIKE 'hoca-%' ORDER BY u.created_at DESC LIMIT 1);
