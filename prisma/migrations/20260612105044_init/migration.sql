-- CreateTable
CREATE TABLE `SensorReading` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `temperature` DOUBLE NOT NULL,
    `humidity` DOUBLE NOT NULL,
    `ammonia` DOUBLE NOT NULL,
    `thiValue` DOUBLE NOT NULL,
    `thiStatus` VARCHAR(191) NOT NULL,
    `tempStatus` VARCHAR(191) NOT NULL,
    `humidityStatus` VARCHAR(191) NOT NULL,
    `ammoniaStatus` VARCHAR(191) NOT NULL,
    `overallStatus` VARCHAR(191) NOT NULL,
    `deviceId` VARCHAR(191) NOT NULL DEFAULT 'ESP32-01',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `SensorReading_createdAt_idx`(`createdAt`),
    INDEX `SensorReading_deviceId_idx`(`deviceId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Notification` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `readingId` INTEGER NOT NULL,
    `type` VARCHAR(191) NOT NULL,
    `message` TEXT NOT NULL,
    `isSent` BOOLEAN NOT NULL DEFAULT false,
    `sentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Notification_readingId_idx`(`readingId`),
    INDEX `Notification_createdAt_idx`(`createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `User` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `username` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `role` ENUM('ADMIN', 'PETUGAS') NOT NULL DEFAULT 'PETUGAS',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `User_username_key`(`username`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Notification` ADD CONSTRAINT `Notification_readingId_fkey` FOREIGN KEY (`readingId`) REFERENCES `SensorReading`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
