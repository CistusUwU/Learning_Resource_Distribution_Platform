-- Migration: Drop tag table (tags are represented by major table via book_major)
-- Created: 2026-01-29

-- Drop tag table if it exists
DROP TABLE IF EXISTS `tag`;

-- Drop tags column from book if it was added by add_tag_table migration
-- (MySQL has no DROP COLUMN IF EXISTS; run manually if column exists: ALTER TABLE book DROP COLUMN tags;)
