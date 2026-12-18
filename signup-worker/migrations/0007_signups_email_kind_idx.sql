-- The signup lookup uses topic IS ?3, so neither partial unique index
-- covers both branches of that lookup. Keep both uniqueness constraints.
CREATE INDEX IF NOT EXISTS signups_email_kind_lookup ON signups (email, kind);
