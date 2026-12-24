-- Moves confirmed lessons so that they started 10 minutes ago.
UPDATE sessions SET starts_at = date_trunc('minute', now()) - interval '10 minutes',
                    ends_at = date_trunc('minute', now()) + interval '50 minutes'
 WHERE status = 'scheduled';
