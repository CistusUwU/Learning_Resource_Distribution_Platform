-- CreateTable
CREATE TABLE `Payment` (
    `id` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `txnRef` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `method` ENUM('VNPAY_QR', 'VNPAY_ATM') NOT NULL,
    `status` ENUM('PENDING', 'SUCCESS', 'FAILED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    `vnpayTxnNo` VARCHAR(191) NULL,
    `vnpayBankCode` VARCHAR(191) NULL,
    `vnpayCardType` VARCHAR(191) NULL,
    `vnpayPayDate` VARCHAR(191) NULL,
    `vnpayResponseCode` VARCHAR(191) NULL,
    `qrCode` TEXT NULL,
    `expiredAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Payment_orderId_key`(`orderId`),
    UNIQUE INDEX `Payment_txnRef_key`(`txnRef`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Payment` ADD CONSTRAINT `Payment_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `order`(`order_code`) ON DELETE RESTRICT ON UPDATE CASCADE;
