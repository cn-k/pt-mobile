-- Moves confirmed lessons so that they ended a few minutes ago.
UPDATE sessions SET starts_at = date_trunc('minute', now()) - interval '70 minutes',
                    ends_at = date_trunc('minute', now()) - interval '10 minutes'
 WHERE status IN ('scheduled', 'completed')
   AND trainer_id = (SELECT id FROM users WHERE email LIKE 'hoca-%' ORDER BY created_at DESC LIMIT 1);
