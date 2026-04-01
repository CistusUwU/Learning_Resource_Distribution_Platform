-- AlterTable
ALTER TABLE `book_author` ADD COLUMN `revenue_share_percent` DECIMAL(5, 2) NULL DEFAULT 0;

-- CreateTable
CREATE TABLE `royalty_record` (
    `id` VARCHAR(191) NOT NULL,
    `lecturer_id` INTEGER NOT NULL,
    `book_id` INTEGER NOT NULL,
    `order_item_id` INTEGER NOT NULL,
    `order_id` VARCHAR(100) NOT NULL,
    `gross_amount` INTEGER NOT NULL,
    `share_percent` DECIMAL(5, 2) NOT NULL,
    `earned_amount` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'PAID') NOT NULL DEFAULT 'PENDING',
    `paid_at` TIMESTAMP(0) NULL,
    `payout_id` VARCHAR(36) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL,

    INDEX `idx_royalty_lecturer`(`lecturer_id`),
    INDEX `idx_royalty_book`(`book_id`),
    INDEX `idx_royalty_payout`(`payout_id`),
    INDEX `idx_royalty_created`(`created_at`),
    INDEX `idx_royalty_status`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payout_batch` (
    `id` VARCHAR(191) NOT NULL,
    `month` INTEGER NOT NULL,
    `year` INTEGER NOT NULL,
    `total_amount` INTEGER NOT NULL,
    `status` ENUM('PENDING', 'PROCESSING', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
    `note` TEXT NULL,
    `processed_at` TIMESTAMP(0) NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` TIMESTAMP(0) NOT NULL,

    INDEX `idx_payout_year`(`year`),
    UNIQUE INDEX `unique_payout_month_year`(`month`, `year`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `royalty_record` ADD CONSTRAINT `royalty_record_lecturer_id_fkey` FOREIGN KEY (`lecturer_id`) REFERENCES `lecturer`(`user_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `royalty_record` ADD CONSTRAINT `royalty_record_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `royalty_record` ADD CONSTRAINT `royalty_record_payout_id_fkey` FOREIGN KEY (`payout_id`) REFERENCES `payout_batch`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;
