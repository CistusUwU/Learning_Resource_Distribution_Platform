-- AlterTable
ALTER TABLE `royalty_record` ADD COLUMN `student_id` INTEGER NULL;

-- CreateIndex
CREATE INDEX `idx_royalty_student` ON `royalty_record`(`student_id`);

-- AddForeignKey
ALTER TABLE `royalty_record` ADD CONSTRAINT `royalty_record_student_id_fkey` FOREIGN KEY (`student_id`) REFERENCES `student`(`user_id`) ON DELETE SET NULL ON UPDATE NO ACTION;
