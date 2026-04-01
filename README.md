# Learning Resource Distribution Platform

Nền tảng phân phối tài nguyên học tập (giáo trình, khóa học) cho sinh viên — phục vụ quản lý xuất bản nội bộ, thư viện cá nhân, thanh toán và học tập có hỗ trợ AI (Studio).

**Stack:** **NestJS** (REST API, Prisma, MySQL) · **Next.js 14** (App Router, Tailwind) · **VNPay** (sandbox) · **Gradio** (tùy chọn — flashcard, đề, mindmap, chat qua LLM).

---

## Tổng quan dự án

| Thành phần | Mô tả ngắn |
|------------|------------|
| **Sinh viên** | Xem cửa hàng giáo trình, mua (đơn hàng + VNPay), đọc PDF trong thư viện, dùng **Studio** (ôn tập) với giáo trình đã có quyền. |
| **Giảng viên / Staff** | Soạn giáo trình, gắn khóa học, nộp duyệt; thống kê; nhận sách từ thư viện toàn cục. |
| **Quản trị viên** | Duyệt / từ chối giáo trình, gắn tag, báo cáo; quản lý giao dịch & doanh thu chia sẻ (revenue). |
| **Hệ thống** | JWT + Google OAuth (hoặc mock khi dev); file PDF/bìa lưu `backend/uploads/`; cache Studio theo giáo trình (Prisma `studio_cache`). |

### Tính năng chính (backend modules)

- **Auth** — Đăng ký/đăng nhập, JWT, Google OAuth, mock Google (dev).
- **Books / Categories** — Danh mục, chi tiết sách, upload file.
- **Orders + Payment** — Đơn chờ thanh toán, luồng VNPay (return URL + IPN).
- **User library** — Sách đã mua / được gán, đọc PDF.
- **Staff** — Khóa học, giáo trình, nộp duyệt, thư viện toàn cục, analytics.
- **Admin** — Hàng chờ duyệt, tag, dashboard admin.
- **Transaction / Revenue** — Lịch sử giao dịch, royalty / payout (theo schema hiện tại).
- **Studio** — Flashcard, quiz, mindmap, chat: gọi dịch vụ **Gradio** với URL PDF công khai; có fallback mock **chỉ khi** cấu hình cho phép (xem dưới).

**Lưu ý:** Khi admin **duyệt** giáo trình, hệ thống **không** đẩy PDF lên Gradio trước. Gradio được gọi **khi sinh viên (hoặc API) dùng Studio**; PDF phải tải được qua URL công khai (`BACKEND_PUBLIC_URL` / ngrok nếu Gradio chạy ngoài máy bạn).

---

## Prerequisites

Before you begin, ensure you have the following installed:

| Tool | Version | Purpose |
|------|---------|---------|
| **Node.js** | 18.x or 20.x (LTS) | Runtime for both backend and frontend |
| **npm** | 9.x+ | Package manager |
| **MySQL** | 8.0+ | Database |
| **Git** | Latest | Version control |

---

## Quick Start

```bash
# 1. Clone the repository (if not already)
git clone https://github.com/CistusUwU/Learning_Resource_Distribution_Platform.git
cd CODE   # hoặc tên thư mục sau khi clone

# 2. Setup backend
cd backend
cp .env.example .env    # Create .env from template (see Backend Setup)
npm install
npx prisma generate     # Tạo Prisma Client từ schema (không đổi DB)
npx prisma migrate dev  # Tạo/áp migration lên DB dev + generate (đặt tên migration khi được hỏi)
npx prisma db seed     # Seed sample data (majors, admin, students, etc.)
npm run start:dev

# 3. Setup frontend (in a new terminal)
cd frontend
npm install
npm run dev
```

- **Backend**: http://localhost:3001  
- **Frontend**: http://localhost:3000  

---

## Backend Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Variables

Create a `.env` file in the `backend` directory:

```env
# Database (required)
DATABASE_URL="mysql://USER:PASSWORD@localhost:3306/learning_platform"

# JWT (required for auth)
JWT_SECRET="your-super-secret-jwt-key-change-in-production"
JWT_EXPIRES_IN="7d"

# Server
PORT=3001
NODE_ENV=development

# Frontend URL (for OAuth redirects and CORS)
FRONTEND_URL="http://localhost:3000"

# Google OAuth (optional - for Google login)
# Leave empty to use mock Google login in development
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GOOGLE_CALLBACK_URL="http://localhost:3001/api/auth/google/callback"

# VNPay (sandbox — xem .env.example đầy đủ)
VNPAY_TMN_CODE=""
VNPAY_HASH_SECRET=""
VNPAY_URL="https://sandbox.vnpayment.vn/paymentv2/vpcpay.html"
VNPAY_RETURN_URL="http://localhost:3000/payment/vnpay-return"
VNPAY_IPN_URL="http://YOUR_PUBLIC_URL/api/payment/vnpay-ipn"

# Studio / Gradio (tùy chọn — bỏ trống GRADIO_API_URL thì Studio dùng mock ở dev hoặc lỗi 503 ở production)
# BACKEND_PUBLIC_URL="https://xxxx.ngrok-free.app"
# STUDIO_ALLOW_MOCK_FALLBACK=   # true | false | để trống (dev: cho phép mock nếu lỗi; production: không mock)
GRADIO_API_URL=""
```

Replace `USER`, `PASSWORD`, and `learning_platform` with your MySQL credentials and database name. Chi tiết VNPay và Studio: xem `backend/.env.example` và mục [Studio (AI) & Gradio](#studio-ai--gradio).

### 3. Database Setup

1. **Create the database** in MySQL:

```sql
CREATE DATABASE learning_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

2. **Generate Prisma Client** (`prisma generate` — cập nhật client/types từ `schema.prisma`, **không** sửa bảng trong DB):

```bash
npm run prisma:generate
```

3. **Run migrations** (`prisma migrate dev` — so sánh schema với DB, tạo file SQL mới nếu có thay đổi, **áp migration** lên database dev):

```bash
npm run prisma:migrate
```

If you encounter migration issues, you can push the schema directly (development only):

```bash
npx prisma db push
```

4. **Seed the database** (recommended for development):

   ```bash
   npm run prisma:seed
   ```

   This creates majors, an admin, teachers, students, courses, books, and sample data. All accounts use password `password123`. See [Database Seeding](#database-seeding) for details.

5. **(Optional) Apply additional SQL migrations**  
   Thư mục `prisma/migrations/` chứa lịch sử migration chuẩn của Prisma. Nếu có script SQL tùy chỉnh cũ, chạy tay vào DB khi cần.

6. **Chỉ xóa dữ liệu thư viện người dùng (giữ user/sách)** — dev:

   ```bash
   npm run reset:library
   ```

### 4. Start the Backend

```bash
npm run start:dev
```

API: **http://localhost:3001** (global prefix `/api` — ví dụ auth: `/api/auth/...`).

---

## Frontend Setup

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Environment Variables

Create a `.env.local` file in the `frontend` directory (optional; defaults work for local dev):

```env
NEXT_PUBLIC_API_URL="http://localhost:3001"
```

Backend dùng prefix **`/api`** cho hầu hết route (ví dụ `/api/auth/login`). Đảm bảo client frontend trỏ đúng base URL này.

### 3. Start the Frontend

```bash
npm run dev
```

The app will be available at **http://localhost:3000**.

---

## Studio (AI) & Gradio

Studio cho phép sinh viên (đã có quyền sách) tạo **flashcard**, **đề trắc nghiệm/tự luận**, **mindmap**, **chat** dựa trên nội dung PDF.

| Yêu cầu | Giải thích |
|--------|------------|
| `GRADIO_API_URL` | URL gốc app Gradio (ví dụ `https://....gradio.live/`). Backend gọi API kiểu `/call/handle_create_flashcards`, `go_next`, `handle_create_quiz`, `handle_create_mindmap`. App Gradio phải khớp tên hàm / định dạng trả về mà `backend/src/studio/ai.service.ts` mong đợi. |
| PDF **công khai** | Gradio (thường chạy trên máy khác, vd. Kaggle) phải **tải được** file PDF. Đặt `BACKEND_PUBLIC_URL` (hoặc tunnel ngrok — backend có thể đọc URL từ API ngrok local) thay vì chỉ `http://localhost:3001`. |
| `STUDIO_ALLOW_MOCK_FALLBACK` | `true` / `false` / để trống. Để trống: **development** có thể trả dữ liệu mẫu nếu Gradio lỗi; **production** mặc định **không** dùng mock (trả lỗi 503 rõ ràng). |
| Duyệt giáo trình | Admin duyệt **không** đưa PDF vào Gradio. PDF chỉ được gửi sang Gradio **khi** có lần gọi Studio thực tế. |
| Cache | Kết quả có thể lưu trong `studio_cache`. Sau khi đổi PDF hoặc sửa Gradio, dùng API xóa cache Studio theo sách nếu cần. |

Kiểm tra nhanh (không cần đăng nhập): `GET http://localhost:3001/api/studio/ai-status` — `connected`, `gradio_url`, `mock_fallback_allowed`.

---

## Thanh toán (VNPay)

- Cấu hình sandbox trong `.env`: `VNPAY_TMN_CODE`, `VNPAY_HASH_SECRET`, `VNPAY_RETURN_URL` (frontend), `VNPAY_IPN_URL` (URL **công khai** để VNPay gọi server bạn — thường cần ngrok khi dev).
- Chi tiết tích hợp: `backend/PAYMENT_SETUP.md` (nếu có trong repo).

---

## Database Seeding

Run the seed script to populate the database with sample data:

```bash
cd backend
npm run prisma:seed
```

### What gets created

| Type | Count | Details |
|------|-------|---------|
| **Majors** | 3 | CNTT, KT, QTKD |
| **Admin** | 1 | `admin@school.edu.vn` / `ADMIN001` |
| **Teachers** | 3 | GV001, GV002, GV003 |
| **Students** | 4 | SV001–SV004 |
| **Courses** | 4 | CS101, CS201, KT101, QT101 |
| **Books** | 4 | Linked to courses and majors |

### Login credentials (password: `password123`)

| Role | Email | Code (use as `mssv` when logging in) |
|------|-------|--------------------------------------|
| Admin | admin@school.edu.vn | ADMIN001 |
| Teacher | gv1@school.edu.vn | GV001 |
| Teacher | gv2@school.edu.vn | GV002 |
| Teacher | gv3@school.edu.vn | GV003 |
| Student | sv001@school.edu.vn | SV001 |
| Student | sv002@school.edu.vn | SV002 |
| Student | sv003@school.edu.vn | SV003 |
| Student | sv004@school.edu.vn | SV004 |

The seed is idempotent: running it multiple times will upsert existing records without duplicating data.

---

## Creating Test Accounts

### Option 1: Register via API

Use the `/auth/register` endpoint (development only):

```bash
# Register a student
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "student@school.edu.vn",
    "password": "password123",
    "full_name": "Nguyen Van A",
    "role": "STUDENT",
    "student_code": "SV001"
  }'

# Register a staff/lecturer (major_id required - use 1 if you seeded the default major)
curl -X POST http://localhost:3001/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "lecturer@school.edu.vn",
    "password": "password123",
    "full_name": "Tran Thi B",
    "role": "STAFF",
    "lecturer_code": "GV001",
    "major_id": 1
  }'
```

### Option 2: Mock Google Login

For development without real Google OAuth, use the mock endpoint:

```bash
curl -X POST http://localhost:3001/auth/google/mock \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@school.edu.vn",
    "full_name": "Test User"
  }'
```

**Note:** Only `@school.edu.vn` emails are accepted.

### Option 3: Login

- **Students**: Use `mssv` (student code) + password at `/login` with `role: "STUDENT"`
- **Staff**: Use `mssv` (lecturer code) + password at `/login` with `role: "STAFF"`

---

## Project Structure

```
CODE/   # hoặc tên repo sau khi clone
├── backend/                 # NestJS API
│   ├── prisma/
│   │   ├── schema.prisma    # Database schema
│   │   ├── seed.ts          # Dữ liệu mẫu
│   │   └── migrations/      # Migration Prisma (SQL)
│   ├── scripts/             # reset-library.sql, start-ngrok.js, ...
│   ├── src/
│   │   ├── auth/            # JWT, Google OAuth, guards
│   │   ├── admin/           # Duyệt giáo trình, tag, dashboard
│   │   ├── staff/           # Khóa học, giáo trình, analytics
│   │   ├── books/           # Cửa hàng / chi tiết sách
│   │   ├── categories/
│   │   ├── orders/          # Đơn hàng (kèm pending order cho thanh toán)
│   │   ├── payment/         # VNPay
│   │   ├── transaction/     # Tra cứu giao dịch
│   │   ├── revenue/         # Doanh thu / chia sẻ (theo schema)
│   │   ├── user-library/    # Thư viện người dùng
│   │   ├── studio/          # AI: Gradio + PDF outline / cache
│   │   ├── dashboard/
│   │   └── users/
│   └── uploads/             # PDF giáo trình, ảnh bìa
│
├── frontend/                # Next.js 14 (App Router)
│   ├── app/
│   │   ├── login/
│   │   ├── staff/           # Giảng viên
│   │   ├── admin/           # Quản trị (nếu có route)
│   │   ├── books/           # Cửa hàng & đọc PDF
│   │   ├── my-books/
│   │   ├── payment/         # VNPay return
│   │   └── ...
│   └── lib/
│
├── khonlammadoicoan.ipynb   # (tùy chọn) notebook Kaggle + Gradio — tham chiếu khi deploy AI
└── README.md
```

---

## Available Scripts

### Backend

| Command | Description |
|---------|-------------|
| `npm run start:dev` | Start with hot-reload |
| `npm run build` | Build for production |
| `npm run start:prod` | Run production build |
| `npm run prisma:generate` | Generate Prisma Client |
| `npm run prisma:migrate` | Run database migrations |
| `npm run prisma:seed` | Seed database with sample data |
| `npm run prisma:studio` | Open Prisma Studio (DB GUI) |
| `npm run reset:library` | Xóa dữ liệu thư viện user (`scripts/reset-library.sql`) |
| `npm run start:ngrok` | Tunnel công khai (hỗ trợ VNPay IPN / PDF cho Gradio) |

### Frontend

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run start` | Run production build |

---

## Troubleshooting

### Database connection fails

- Ensure MySQL is running and the database exists
- Check `DATABASE_URL` format: `mysql://user:password@host:port/database`
- For special characters in password, URL-encode them

### CORS errors

- Backend allows `http://localhost:*` and `http://127.0.0.1:*` in development
- Ensure `FRONTEND_URL` matches your frontend URL

### Prisma migration errors

- If migrations are out of sync, try `npx prisma db push` (dev only)
- Or reset: `npx prisma migrate reset` (⚠️ drops all data)

### Studio / Gradio không tạo được flashcard

- Kiểm tra `GRADIO_API_URL`, Gradio đang chạy, và tên API khớp backend.
- Đảm bảo PDF mở được từ URL công khai (`BACKEND_PUBLIC_URL` hoặc ngrok).
- Production: có thể cần `STUDIO_ALLOW_MOCK_FALLBACK=true` tạm thời khi debug (không nên để vậy lâu).

### Port already in use

- Backend default: `3001` (override with `PORT` in `.env`)
- Frontend default: `3000` (override with `npm run dev -- -p 3002`)

---

## Google OAuth (Optional)

To enable real Google login:

1. Create a project at [Google Cloud Console](https://console.cloud.google.com/)
2. Enable **Google+ API** (or People API)
3. Create **OAuth 2.0 credentials** (Web application)
4. Add authorized redirect URI: `http://localhost:3001/api/auth/google/callback`
5. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in backend `.env`

Without these, use the mock endpoint (`/auth/google/mock`) for development.
