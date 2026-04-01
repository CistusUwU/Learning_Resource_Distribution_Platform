-- Migration: Add book_version_history table
-- Created: 2026-01-29

-- Create book_version_status enum if it doesn't exist
-- Note: MySQL doesn't support CREATE TYPE, so we'll use ENUM directly in the table

-- Create book_version_history table
CREATE TABLE IF NOT EXISTS `book_version_history` (
  `version_history_id` INT NOT NULL AUTO_INCREMENT,
  `book_id` INT NOT NULL,
  `version_number` VARCHAR(20) NOT NULL,
  `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'FAILED_APPROVAL') NOT NULL DEFAULT 'PENDING',
  `change_log` TEXT NULL,
  `submitted_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP,
  `reviewed_at` TIMESTAMP(0) NULL,
  `reviewed_by_id` INT NULL,
  `rejection_reason` TEXT NULL,
  PRIMARY KEY (`version_history_id`),
  INDEX `idx_book_id` (`book_id`),
  INDEX `idx_status` (`status`),
  INDEX `idx_submitted_at` (`submitted_at`),
  CONSTRAINT `book_version_history_ibfk_1` FOREIGN KEY (`book_id`) REFERENCES `book` (`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `book_version_history_ibfk_2` FOREIGN KEY (`reviewed_by_id`) REFERENCES `lecturer` (`user_id`) ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
