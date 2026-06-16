-- CreateTable
CREATE TABLE `threshold_config` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `tempMin` DOUBLE NOT NULL DEFAULT 18,
    `tempMax` DOUBLE NOT NULL DEFAULT 25,
    `humidityMin` DOUBLE NOT NULL DEFAULT 60,
    `humidityMax` DOUBLE NOT NULL DEFAULT 70,
    `ammoniaSafe` DOUBLE NOT NULL DEFAULT 10,
    `ammoniaWarning` DOUBLE NOT NULL DEFAULT 25,
    `updatedAt` DATETIME(3) NOT NULL,
    `updatedBy` VARCHAR(191) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
