-- Migration: Add UPDATE_REQUIRED to book_approval_status enum
-- Run this if your book table's approval_status column doesn't include UPDATE_REQUIRED

ALTER TABLE `book` 
MODIFY COLUMN `approval_status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'UPDATE_REQUIRED') NULL DEFAULT 'DRAFT';
