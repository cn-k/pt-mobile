-- Moves confirmed lessons to two hours from now, inside the default 12 hour cancel window.
UPDATE sessions SET starts_at = date_trunc('hour', now()) + interval '2 hours',
                    ends_at = date_trunc('hour', now()) + interval '3 hours'
 WHERE status = 'scheduled';
