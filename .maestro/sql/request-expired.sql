-- Moves unanswered requests two days into the past.
UPDATE sessions SET starts_at = date_trunc('hour', now()) - interval '48 hours',
                    ends_at = date_trunc('hour', now()) - interval '47 hours'
 WHERE status = 'requested';
