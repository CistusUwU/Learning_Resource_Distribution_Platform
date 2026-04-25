-- Xóa toàn bộ dữ liệu nghiệp vụ, giữ nguyên cấu trúc bảng và lịch sử migration Prisma.
-- Không đụng bảng `_prisma_migrations`.
-- Sau khi chạy: DB trống (không user, không ngành...). Muốn tài khoản/sách mẫu như seed: chạy `npm run prisma:seed`.

SET FOREIGN_KEY_CHECKS = 0;

TRUNCATE TABLE `StudioCache`;
TRUNCATE TABLE `chat_message`;
TRUNCATE TABLE `chat_session`;
TRUNCATE TABLE `flashcard`;
TRUNCATE TABLE `library`;
TRUNCATE TABLE `course_book`;
TRUNCATE TABLE `order_item`;
TRUNCATE TABLE `transaction`;
TRUNCATE TABLE `Payment`;
TRUNCATE TABLE `payment_transaction`;
TRUNCATE TABLE `royalty_record`;
TRUNCATE TABLE `order`;
TRUNCATE TABLE `book_author`;
TRUNCATE TABLE `book_major`;
TRUNCATE TABLE `book_version_history`;
TRUNCATE TABLE `book`;
TRUNCATE TABLE `course`;
TRUNCATE TABLE `lecturer`;
TRUNCATE TABLE `student`;
TRUNCATE TABLE `user`;
TRUNCATE TABLE `major`;
TRUNCATE TABLE `payout_batch`;

SET FOREIGN_KEY_CHECKS = 1;
