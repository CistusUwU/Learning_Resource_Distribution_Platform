-- Migration: Add visibility and is_archived to book
-- Run manually: mysql -u user -p your_db < prisma/migrations/add_book_visibility_archived.sql
-- Or: npx prisma db execute --file prisma/migrations/add_book_visibility_archived.sql

ALTER TABLE `book` ADD COLUMN `visibility` VARCHAR(20) NULL DEFAULT 'COURSE' AFTER `download_count`;
ALTER TABLE `book` ADD COLUMN `is_archived` TINYINT(1) NULL DEFAULT 0 AFTER `visibility`;
