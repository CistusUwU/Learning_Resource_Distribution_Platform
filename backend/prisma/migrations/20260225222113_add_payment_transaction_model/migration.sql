-- CreateTable
CREATE TABLE `payment_transaction` (
    `id` VARCHAR(191) NOT NULL,
    `transactionCode` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `transactionType` ENUM('PAYMENT', 'REFUND') NOT NULL DEFAULT 'PAYMENT',
    `status` ENUM('PENDING', 'SUCCESS', 'FAILED') NOT NULL DEFAULT 'PENDING',
    `paymentGateway` VARCHAR(191) NULL,
    `gatewayTransactionId` VARCHAR(191) NULL,
    `bankCode` VARCHAR(191) NULL,
    `cardType` VARCHAR(191) NULL,
    `payDate` VARCHAR(191) NULL,
    `responseCode` VARCHAR(191) NULL,
    `note` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `payment_transaction_transactionCode_key`(`transactionCode`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `payment_transaction` ADD CONSTRAINT `payment_transaction_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `order`(`order_code`) ON DELETE RESTRICT ON UPDATE CASCADE;
