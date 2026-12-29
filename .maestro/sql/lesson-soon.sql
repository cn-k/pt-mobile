-- Moves confirmed lessons to two hours from now, inside the default 12 hour cancel window.
UPDATE sessions SET starts_at = date_trunc('hour', now()) + interval '2 hours',
                    ends_at = date_trunc('hour', now()) + interval '3 hours'
 WHERE status = 'scheduled'
   AND trainer_id = (SELECT id FROM users WHERE email LIKE 'hoca-%' ORDER BY created_at DESC LIMIT 1);
