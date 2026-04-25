# Nền tảng phân phối tài nguyên học tập

Ứng dụng web quản lý **giáo trình điện tử** trong trường: cửa hàng cho sinh viên, nội dung do giảng viên biên soạn, duyệt bản thảo ở admin, thanh toán **VNPay (sandbox)** và khu vực học tập **Studio** (flashcard, quiz, mind map, chat) gắn với PDF — có tích hợp tùy chọn **Gradio**, lưu file **local** hoặc **Cloudinary / Supabase Storage**.

---

## Kiến trúc tổng quan

| Thành phần | Công nghệ | Vai trò |
|------------|-----------|---------|
| **Backend** | NestJS 10, Prisma 5, MySQL | REST API toàn cục prefix `/api`, JWT, Passport (Google OAuth), upload PDF/bìa, thanh toán, cache Studio |
| **Frontend** | Next.js 14 (App Router), React 18, Tailwind, axios | Giao diện sinh viên / staff / admin, đọc PDF (react-pdf / pdfjs), proxy `/uploads` sang backend |
| **CSDL** | MySQL 8 | Schema trong `backend/prisma/schema.prisma` |
| **Thanh toán** | VNPay Sandbox | Tạo URL thanh toán, return URL (frontend), IPN (backend hoặc proxy Next) |
| **Studio (AI)** | Gradio (tùy chọn) | Backend gọi HTTP tới app Gradio; PDF phải truy cập được từ internet (public URL) |
| **Lưu trữ tệp (tùy chọn)** | Cloudinary, Supabase Storage | URL công khai cho PDF/ảnh; nếu không cấu hình, dùng `backend/uploads/` + static `/uploads/` |

**Port mặc định:** backend `3001`, frontend `3000`.

---

## Vai trò người dùng & luồng nghiệp vụ

- **Sinh viên** — Xem cửa hàng, giỏ hàng, đặt hàng và thanh toán VNPay; sách đã mua vào **thư viện cá nhân**; đọc PDF; dùng **Studio** khi đã có quyền sách.
- **Giảng viên (Staff)** — Khóa học, giáo trình, upload PDF/bìa, gắn khóa học — nguyên tắc, nộp duyệt; thống kê; nhận sách từ thư viện toàn cục (theo chức năng đã triển khai).
- **Quản trị viên** — Duyệt / từ chối giáo trình, tag, báo cáo; quản lý giao dịch và doanh thu / royalty (theo module `admin`, `revenue`, `transaction`).

**Lưu ý Studio:** Khi admin **duyệt** sách, hệ thống **không** đẩy PDF lên Gradio trước. Gradio chỉ được gọi khi có thao tác Studio thực tế; PDF phải tải được qua URL công khai (`BACKEND_PUBLIC_URL`, Cloudinary raw URL, v.v.).

---

## Yêu cầu môi trường

- **Node.js** 18.x hoặc 20.x (LTS)
- **npm** 9+
- **MySQL** 8.0+
- **Git**

---

## Cài đặt nhanh

```bash
# 1. Backend
cd backend
cp .env.example .env
# Chỉnh DATABASE_URL, JWT_SECRET, (tuỳ chọn) VNPay, Gradio, Cloudinary, Supabase

npm install
npx prisma generate
npx prisma migrate dev
npm run prisma:seed
npm run start:dev

# 2. Frontend (terminal khác)
cd frontend
npm install
# Tuỳ chọn: tạo .env.local — xem mục Frontend
npm run dev
```

- API: `http://localhost:3001/api/...`
- Web: `http://localhost:3000`

---

## Backend (`backend/`)

### Biến môi trường

Tạo `backend/.env` từ `backend/.env.example`. Các nhóm chính:

| Nhóm | Biến | Ý nghĩa |
|------|------|---------|
| Bắt buộc | `DATABASE_URL` | Chuỗi kết nối MySQL, ví dụ `mysql://USER:PASS@localhost:3306/learning_platform` |
| Bắt buộc | `JWT_SECRET`, `JWT_EXPIRES_IN` | Ký và hết hạn access token |
| Server | `PORT`, `NODE_ENV` | Mặc định `3001`, `development` |
| CORS / OAuth | `FRONTEND_URL` | Origin frontend (redirect Google, CORS). Có thể thêm `CORS_ALLOWED_ORIGINS` (danh sách origin, phân tách dấu phẩy) |
| Google | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Để trống → dev có thể dùng mock Google |
| VNPay | `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_URL`, `VNPAY_RETURN_URL`, `VNPAY_IPN_URL`, … | Chi tiết luồng và thẻ test: `backend/PAYMENT_SETUP.md` |
| Studio | `BACKEND_PUBLIC_URL`, `GRADIO_API_URL`, `STUDIO_ALLOW_MOCK_FALLBACK` (tuỳ chọn), `GRADIO_CHAT_*_TIMEOUT_MS`, `HTTP_REQUEST_TIMEOUT_MS` | `BACKEND_PUBLIC_URL` = URL công khai tới backend (ngrok…) để Gradio GET PDF; không dùng `http://localhost` cho Gradio ngoài máy bạn |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Tuỳ chọn; để trống → lưu local `uploads/` |
| Supabase | `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `SUPABASE_BUCKET` | Bucket public / secret cho storage (tuỳ chọn) |

**PDF cho Gradio qua tunnel chỉ `/api`:** Controller `PublicUploadsController` phục vụ PDF tại `GET /api/uploads/books/:filename` để tunnel reverse-proxy chỉ mở `/api` vẫn stream được file.

### Cơ sở dữ liệu

1. Tạo database:

```sql
CREATE DATABASE learning_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. `npm run prisma:generate` — sinh Prisma Client.  
3. `npm run prisma:migrate` — áp migration dev (hoặc `npx prisma db push` chỉ khi dev và chấp nhận rủi ro).  
4. `npm run prisma:seed` — dữ liệu mẫu (xem mục Seed bên dưới).

**Script SQL / npm hữu ích:**

| Lệnh | Mô tả |
|------|--------|
| `npm run reset:library` | Xóa dữ liệu thư viện người dùng, giữ user/sách (`scripts/reset-library.sql`) |
| `npm run db:truncate-data` | Xóa toàn bộ dữ liệu nghiệp vụ (`scripts/truncate-all-data.sql`) — dùng cẩn thận |
| `npm run db:fresh-seed` | Truncate + seed lại |
| `npm run clear:studio-cache` | Xóa cache Studio trong DB (`scripts/clear-studio-cache.sql`) |
| `npm run prisma:studio` | GUI Prisma Studio |
| `npm run start:ngrok` | Hỗ trợ tunnel (kèm script trong `scripts/`) |

### Chạy production build

```bash
npm run build
npm run start:prod
```

---

## Frontend (`frontend/`)

### Biến môi trường (`.env.local`)

| Biến | Mô tả |
|------|--------|
| `NEXT_PUBLIC_API_URL` | Base URL backend, mặc định `http://localhost:3001`. Client gọi API dạng `${NEXT_PUBLIC_API_URL}/api/...` |
| `BACKEND_INTERNAL_URL` | Dùng trong `next.config.js` cho rewrite `/uploads/*` → backend (mặc định `http://127.0.0.1:3001`) |

Ảnh bìa / đường dẫn `/uploads/...` trong DB được frontend resolve qua cùng origin (rewrite) hoặc qua base API — xem `frontend/lib/publicUrl.ts`.

### Lưu ý dev

- `reactStrictMode` đang tắt trong `next.config.js` để tránh race khi mount PDF.js / react-pdf trong dev.

---

## API & đường dẫn quan trọng

- Toàn bộ route NestJS có **prefix** `api` (cấu hình trong `main.ts`).
- Ví dụ: đăng nhập `POST /api/auth/login`, đăng ký dev `POST /api/auth/register`, mock Google `POST /api/auth/google/mock`.
- Trạng thái Studio (không cần đăng nhập để kiểm tra nhanh): `GET /api/studio/ai-status`.

**Ví dụ đăng ký tài khoản test (dev):**

```bash
curl -X POST http://localhost:3001/api/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"email\":\"student@school.edu.vn\",\"password\":\"password123\",\"full_name\":\"Nguyen Van A\",\"role\":\"STUDENT\",\"student_code\":\"SV999\"}"
```

(Dùng `\` thay `^` nếu shell bash.)

---

## Thanh toán VNPay

- **Return URL** trỏ về **Next.js**: ví dụ `http://localhost:3000/payment/vnpay-return` (người dùng quay lại trình duyệt).
- **IPN** — hai cách phổ biến:
  1. Trỏ thẳng backend (cần URL công khai, ví dụ ngrok): `https://xxx.ngrok-free.app/api/payment/vnpay-ipn`
  2. Trỏ tunnel **frontend** tới route proxy: `https://yyy.ngrok-free.app/api/payment/vnpay-ipn` (Next sẽ forward sang Nest — xem `frontend/app/api/payment/vnpay-ipn/route.ts`)

Checklist chi tiết: **`backend/PAYMENT_SETUP.md`**.

---

## Studio (AI) & Gradio

| Yêu cầu | Giải thích |
|--------|------------|
| `GRADIO_API_URL` | URL gốc app Gradio; backend gọi các endpoint kiểu `/call/...` tương thích với `backend/src/studio/ai.service.ts` |
| PDF công khai | Gradio (thường trên cloud) phải **GET** được file PDF — dùng `BACKEND_PUBLIC_URL` + `/api/uploads/books/...`, hoặc URL Cloudinary/Supabase public |
| `STUDIO_ALLOW_MOCK_FALLBACK` | Điều chỉnh hành vi mock khi Gradio lỗi (dev vs production — xem comment trong `.env.example`) |
| Cache | Bảng `StudioCache` (Prisma); xóa khi đổi nội dung PDF hoặc đổi pipeline AI (`npm run clear:studio-cache` hoặc API admin tương ứng nếu có) |

---

## Seed dữ liệu mẫu

```bash
cd backend
npm run prisma:seed
```

Seed tạo ngành, admin, giảng viên, sinh viên, khóa học, sách mẫu (idempotent / upsert). **Mật khẩu mặc định:** `password123`.

Tài khoản tham chiếu (email / mã đăng nhập):

| Vai trò | Email | Mã (dùng như MSSV khi login STUDENT/STAFF) |
|---------|-------|---------------------------------------------|
| Admin | admin@school.edu.vn | ADMIN001 |
| Giảng viên | gv1@school.edu.vn … gv3@school.edu.vn | GV001 … GV003 |
| Sinh viên | sv001@school.edu.vn … sv004@school.edu.vn | SV001 … SV004 |

Mock Google: chỉ email **@school.edu.vn** — `POST /api/auth/google/mock` với JSON `email`, `full_name`.

---

## Cấu trúc thư mục (rút gọn)

```
CODE/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── seed.ts
│   │   └── migrations/
│   ├── scripts/          # SQL tiện ích, ngrok, batch dev
│   ├── src/
│   │   ├── auth/
│   │   ├── admin/
│   │   ├── staff/
│   │   ├── books/
│   │   ├── categories/
│   │   ├── orders/
│   │   ├── payment/
│   │   ├── transaction/
│   │   ├── revenue/
│   │   ├── user-library/
│   │   ├── studio/
│   │   ├── cloudinary/
│   │   ├── storage/
│   │   ├── public-uploads.controller.ts
│   │   └── ...
│   └── uploads/          # PDF, ảnh bìa (local)
├── frontend/
│   ├── app/              # App Router: student, staff, payment, api/...
│   ├── components/       # UI, reader PDF, Studio tools
│   └── lib/              # api client, publicUrl, ...
└── README.md
```

---

## Script npm thường dùng

**Backend:** `start:dev`, `build`, `start:prod`, `prisma:generate`, `prisma:migrate`, `prisma:seed`, `prisma:studio`, `reset:library`, `db:truncate-data`, `db:fresh-seed`, `clear:studio-cache`, `start:ngrok`.

**Frontend:** `dev`, `build`, `start`, `lint`.

---

## Xử lý sự cố

- **Không kết nối được MySQL** — Kiểm tra service MySQL, tên DB, user/pass; ký tự đặc biệt trong mật khẩu phải **URL-encode** trong `DATABASE_URL`.
- **CORS** — Dev cho phép `localhost` / `127.0.0.1` và một số host ngrok; production cần `FRONTEND_URL` / `CORS_ALLOWED_ORIGINS` khớp origin thật.
- **Prisma lệch migration** — Dev có thể thử `npx prisma db push`; `migrate reset` xóa toàn bộ dữ liệu.
- **Studio / Gradio** — Kiểm tra `GET /api/studio/ai-status`; kiểm tra URL PDF từ máy ngoài; tunnel `BACKEND_PUBLIC_URL`.
- **Trùng port** — Đổi `PORT` trong `.env` backend hoặc `npm run dev -- -p <port>` cho Next.

---

## Tài liệu liên quan trong repo

- `backend/.env.example` — mẫu biến môi trường đầy đủ  
- `backend/PAYMENT_SETUP.md` — VNPay sandbox, IPN, thẻ test  

---

## Giấy phép

Backend `package.json` ghi nhận **MIT** (tuỳ chỉnh theo yêu cầu luận văn / tổ chức của bạn).
