-- Store screenshots: moves tomorrow's seeded lessons to today.
UPDATE sessions SET starts_at = starts_at - interval '1 day', ends_at = ends_at - interval '1 day';
