-- Only the newest trainer who has lessons: tests share one database.
-- Moves confirmed lessons to two hours from now, inside the default 12 hour cancel window.
UPDATE sessions SET starts_at = date_trunc('hour', now()) + interval '2 hours',
                    ends_at = date_trunc('hour', now()) + interval '3 hours'
 WHERE status = 'scheduled'
   AND trainer_id = (SELECT s.trainer_id FROM sessions s JOIN users u ON u.id = s.trainer_id
                      WHERE u.email LIKE 'hoca-%' ORDER BY u.created_at DESC LIMIT 1);
