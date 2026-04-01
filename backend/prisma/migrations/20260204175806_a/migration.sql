-- CreateTable
CREATE TABLE `book` (
    `book_id` INTEGER NOT NULL AUTO_INCREMENT,
    `title` VARCHAR(500) NOT NULL,
    `description` TEXT NULL,
    `price` DECIMAL(10, 2) NOT NULL,
    `file_url` VARCHAR(500) NOT NULL,
    `cover_image` VARCHAR(500) NULL,
    `pages` INTEGER NULL,
    `language` VARCHAR(10) NULL DEFAULT 'vi',
    `published_date` DATE NULL,
    `approval_status` ENUM('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'UPDATE_REQUIRED') NULL DEFAULT 'DRAFT',
    `submitted_at` TIMESTAMP(0) NULL,
    `approved_by_id` INTEGER NULL,
    `approved_at` TIMESTAMP(0) NULL,
    `rejection_reason` TEXT NULL,
    `view_count` INTEGER NULL DEFAULT 0,
    `download_count` INTEGER NULL DEFAULT 0,
    `visibility` VARCHAR(20) NULL DEFAULT 'COURSE',
    `is_archived` BOOLEAN NULL DEFAULT false,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `approved_by_id`(`approved_by_id`),
    INDEX `idx_approval_status`(`approval_status`),
    INDEX `idx_created_at`(`created_at`),
    INDEX `idx_price`(`price`),
    INDEX `idx_title`(`title`(100)),
    PRIMARY KEY (`book_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `book_author` (
    `book_author_id` INTEGER NOT NULL AUTO_INCREMENT,
    `lecturer_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `contribution_role` VARCHAR(100) NULL DEFAULT 'Tác giả',

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_lecturer_id`(`lecturer_id`),
    UNIQUE INDEX `unique_lecturer_book`(`lecturer_id`, `book_id`),
    PRIMARY KEY (`book_author_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `book_major` (
    `book_major_id` INTEGER NOT NULL AUTO_INCREMENT,
    `book_id` INTEGER NOT NULL,
    `major_id` INTEGER NOT NULL,
    `is_primary` BOOLEAN NULL DEFAULT true,

    INDEX `idx_is_primary`(`is_primary`),
    INDEX `idx_major_id`(`major_id`),
    UNIQUE INDEX `unique_book_major`(`book_id`, `major_id`),
    PRIMARY KEY (`book_major_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_message` (
    `message_id` INTEGER NOT NULL AUTO_INCREMENT,
    `session_id` INTEGER NOT NULL,
    `sender_type` ENUM('USER', 'AI') NOT NULL,
    `content` TEXT NOT NULL,
    `rag_sources` JSON NULL,
    `confidence_score` DECIMAL(3, 2) NULL,
    `timestamp` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `processing_time_ms` INTEGER NULL,
    `ai_model_version` VARCHAR(50) NULL,

    INDEX `idx_session_id`(`session_id`),
    INDEX `idx_timestamp`(`timestamp`),
    PRIMARY KEY (`message_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `chat_session` (
    `session_id` INTEGER NOT NULL AUTO_INCREMENT,
    `student_id` INTEGER NOT NULL,
    `book_id` INTEGER NULL,
    `title` VARCHAR(255) NULL,
    `started_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `last_activity` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `is_archived` BOOLEAN NULL DEFAULT false,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_last_activity`(`last_activity`),
    INDEX `idx_student_id`(`student_id`),
    PRIMARY KEY (`session_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course` (
    `course_id` INTEGER NOT NULL AUTO_INCREMENT,
    `course_code` VARCHAR(20) NOT NULL,
    `course_name` VARCHAR(255) NOT NULL,
    `lecturer_id` INTEGER NOT NULL,
    `major_id` INTEGER NOT NULL,
    `description` TEXT NULL,
    `credits` INTEGER NULL,
    `semester` VARCHAR(10) NULL,
    `academic_year` VARCHAR(10) NULL,

    UNIQUE INDEX `course_code`(`course_code`),
    INDEX `idx_course_code`(`course_code`),
    INDEX `idx_lecturer_id`(`lecturer_id`),
    INDEX `idx_major_id`(`major_id`),
    PRIMARY KEY (`course_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `course_book` (
    `course_book_id` INTEGER NOT NULL AUTO_INCREMENT,
    `course_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `semester_used` VARCHAR(10) NULL,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_course_id`(`course_id`),
    UNIQUE INDEX `unique_course_book`(`course_id`, `book_id`),
    PRIMARY KEY (`course_book_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `flashcard` (
    `flashcard_id` INTEGER NOT NULL AUTO_INCREMENT,
    `student_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `source_page` INTEGER NULL,
    `source_chapter` VARCHAR(100) NULL,
    `question` TEXT NOT NULL,
    `answer` TEXT NOT NULL,
    `difficulty_level` ENUM('EASY', 'MEDIUM', 'HARD') NULL DEFAULT 'MEDIUM',
    `tags` JSON NULL,
    `review_count` INTEGER NULL DEFAULT 0,
    `correct_count` INTEGER NULL DEFAULT 0,
    `last_review_result` ENUM('CORRECT', 'INCORRECT', 'SKIPPED') NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `last_reviewed` TIMESTAMP(0) NULL,
    `ai_model_version` VARCHAR(50) NULL,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_difficulty_level`(`difficulty_level`),
    INDEX `idx_last_reviewed`(`last_reviewed`),
    INDEX `idx_student_id`(`student_id`),
    PRIMARY KEY (`flashcard_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `lecturer` (
    `user_id` INTEGER NOT NULL,
    `lecturer_code` VARCHAR(20) NOT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `date_of_birth` DATE NULL,
    `phone` VARCHAR(15) NULL,
    `major_id` INTEGER NOT NULL,
    `title` VARCHAR(50) NULL,
    `hire_date` DATE NULL,
    `avatar_url` VARCHAR(500) NULL,
    `is_admin` BOOLEAN NULL DEFAULT false,

    UNIQUE INDEX `lecturer_code`(`lecturer_code`),
    INDEX `idx_is_admin`(`is_admin`),
    INDEX `idx_lecturer_code`(`lecturer_code`),
    INDEX `idx_major_id`(`major_id`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `library` (
    `library_id` INTEGER NOT NULL AUTO_INCREMENT,
    `student_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `purchased_date` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `access_expiry` TIMESTAMP(0) NULL,
    `last_accessed` TIMESTAMP(0) NULL,
    `reading_progress` INTEGER NULL DEFAULT 0,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_purchased_date`(`purchased_date`),
    INDEX `idx_student_id`(`student_id`),
    UNIQUE INDEX `unique_student_book`(`student_id`, `book_id`),
    PRIMARY KEY (`library_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `major` (
    `major_id` INTEGER NOT NULL AUTO_INCREMENT,
    `major_code` VARCHAR(20) NOT NULL,
    `major_name` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `faculty` VARCHAR(100) NULL,
    `is_active` BOOLEAN NULL DEFAULT true,

    UNIQUE INDEX `major_code`(`major_code`),
    INDEX `idx_major_code`(`major_code`),
    INDEX `idx_major_is_active`(`is_active`),
    PRIMARY KEY (`major_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order` (
    `order_id` INTEGER NOT NULL AUTO_INCREMENT,
    `student_id` INTEGER NOT NULL,
    `order_code` VARCHAR(50) NOT NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL,
    `discount_amount` DECIMAL(10, 2) NULL DEFAULT 0.00,
    `total_amount` DECIMAL(10, 2) NOT NULL,
    `status` ENUM('PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED') NULL DEFAULT 'PENDING',
    `payment_method` VARCHAR(50) NULL,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `completed_at` TIMESTAMP(0) NULL,

    UNIQUE INDEX `order_code`(`order_code`),
    INDEX `idx_created_at`(`created_at`),
    INDEX `idx_order_code`(`order_code`),
    INDEX `idx_status`(`status`),
    INDEX `idx_student_id`(`student_id`),
    PRIMARY KEY (`order_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `order_item` (
    `order_item_id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `quantity` INTEGER NULL DEFAULT 1,
    `unit_price` DECIMAL(10, 2) NOT NULL,
    `subtotal` DECIMAL(10, 2) NOT NULL,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_order_id`(`order_id`),
    PRIMARY KEY (`order_item_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `student` (
    `user_id` INTEGER NOT NULL,
    `student_code` VARCHAR(20) NOT NULL,
    `full_name` VARCHAR(255) NOT NULL,
    `date_of_birth` DATE NULL,
    `phone` VARCHAR(15) NULL,
    `major_id` INTEGER NOT NULL,
    `enrollment_year` INTEGER NOT NULL,
    `class_name` VARCHAR(50) NULL,
    `avatar_url` VARCHAR(500) NULL,

    UNIQUE INDEX `student_code`(`student_code`),
    INDEX `idx_enrollment_year`(`enrollment_year`),
    INDEX `idx_major_id`(`major_id`),
    INDEX `idx_student_code`(`student_code`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transaction` (
    `transaction_id` INTEGER NOT NULL AUTO_INCREMENT,
    `order_id` INTEGER NOT NULL,
    `transaction_code` VARCHAR(100) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `transaction_type` ENUM('PAYMENT', 'REFUND') NOT NULL,
    `status` ENUM('PENDING', 'SUCCESS', 'FAILED') NULL DEFAULT 'PENDING',
    `payment_gateway` VARCHAR(50) NULL,
    `gateway_transaction_id` VARCHAR(255) NULL,
    `transaction_date` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `note` TEXT NULL,

    UNIQUE INDEX `transaction_code`(`transaction_code`),
    INDEX `idx_order_id`(`order_id`),
    INDEX `idx_status`(`status`),
    INDEX `idx_transaction_code`(`transaction_code`),
    INDEX `idx_transaction_date`(`transaction_date`),
    PRIMARY KEY (`transaction_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user` (
    `user_id` INTEGER NOT NULL AUTO_INCREMENT,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NULL,
    `google_id` VARCHAR(255) NULL,
    `is_active` BOOLEAN NULL DEFAULT true,
    `created_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `last_login` TIMESTAMP(0) NULL,

    UNIQUE INDEX `email`(`email`),
    UNIQUE INDEX `google_id`(`google_id`),
    INDEX `idx_email`(`email`),
    INDEX `idx_google_id`(`google_id`),
    INDEX `idx_is_active`(`is_active`),
    PRIMARY KEY (`user_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `book_version_history` (
    `version_history_id` INTEGER NOT NULL AUTO_INCREMENT,
    `book_id` INTEGER NOT NULL,
    `version_number` VARCHAR(20) NOT NULL,
    `status` ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'FAILED_APPROVAL') NOT NULL DEFAULT 'PENDING',
    `change_log` TEXT NULL,
    `submitted_at` TIMESTAMP(0) NULL DEFAULT CURRENT_TIMESTAMP(0),
    `reviewed_at` TIMESTAMP(0) NULL,
    `reviewed_by_id` INTEGER NULL,
    `rejection_reason` TEXT NULL,

    INDEX `idx_book_id`(`book_id`),
    INDEX `idx_status`(`status`),
    INDEX `idx_submitted_at`(`submitted_at`),
    INDEX `book_version_history_ibfk_2`(`reviewed_by_id`),
    PRIMARY KEY (`version_history_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `book` ADD CONSTRAINT `book_ibfk_1` FOREIGN KEY (`approved_by_id`) REFERENCES `lecturer`(`user_id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_author` ADD CONSTRAINT `book_author_ibfk_1` FOREIGN KEY (`lecturer_id`) REFERENCES `lecturer`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_author` ADD CONSTRAINT `book_author_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_major` ADD CONSTRAINT `book_major_ibfk_1` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_major` ADD CONSTRAINT `book_major_ibfk_2` FOREIGN KEY (`major_id`) REFERENCES `major`(`major_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `chat_message` ADD CONSTRAINT `chat_message_ibfk_1` FOREIGN KEY (`session_id`) REFERENCES `chat_session`(`session_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `chat_session` ADD CONSTRAINT `chat_session_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `student`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `chat_session` ADD CONSTRAINT `chat_session_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `course` ADD CONSTRAINT `course_ibfk_1` FOREIGN KEY (`lecturer_id`) REFERENCES `lecturer`(`user_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `course` ADD CONSTRAINT `course_ibfk_2` FOREIGN KEY (`major_id`) REFERENCES `major`(`major_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `course_book` ADD CONSTRAINT `course_book_ibfk_1` FOREIGN KEY (`course_id`) REFERENCES `course`(`course_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `course_book` ADD CONSTRAINT `course_book_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `flashcard` ADD CONSTRAINT `flashcard_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `student`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `flashcard` ADD CONSTRAINT `flashcard_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lecturer` ADD CONSTRAINT `lecturer_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `lecturer` ADD CONSTRAINT `lecturer_ibfk_2` FOREIGN KEY (`major_id`) REFERENCES `major`(`major_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `library` ADD CONSTRAINT `library_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `student`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `library` ADD CONSTRAINT `library_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `order` ADD CONSTRAINT `order_ibfk_1` FOREIGN KEY (`student_id`) REFERENCES `student`(`user_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `order_item` ADD CONSTRAINT `order_item_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `order`(`order_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `order_item` ADD CONSTRAINT `order_item_ibfk_2` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `student` ADD CONSTRAINT `student_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `student` ADD CONSTRAINT `student_ibfk_2` FOREIGN KEY (`major_id`) REFERENCES `major`(`major_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `transaction` ADD CONSTRAINT `transaction_ibfk_1` FOREIGN KEY (`order_id`) REFERENCES `order`(`order_id`) ON DELETE RESTRICT ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_version_history` ADD CONSTRAINT `book_version_history_ibfk_1` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `book_version_history` ADD CONSTRAINT `book_version_history_ibfk_2` FOREIGN KEY (`reviewed_by_id`) REFERENCES `lecturer`(`user_id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
