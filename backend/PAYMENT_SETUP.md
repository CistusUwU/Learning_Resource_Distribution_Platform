# VNPay Thanh Toán — Checklist Cấu Hình

## 1. Cấu hình .env (bắt buộc)

Mở `backend/.env` và thay giá trị thật từ VNPay Sandbox:

```env
VNPAY_TMN_CODE=<mã TMN Sandbox của bạn>
VNPAY_HASH_SECRET=<Hash Secret Sandbox của bạn>
```

- Đăng ký Sandbox: https://sandbox.vnpayment.vn/
- Lấy **TMN Code** và **Hash Secret** trong tài khoản Sandbox.

Các biến còn lại có thể giữ mặc định:

- `VNPAY_URL` — giữ `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`
- `VNPAY_RETURN_URL` — `http://localhost:3000/payment/vnpay-return` (user quay về frontend)
- `VNPAY_IPN_URL` — chỉ cần khi test IPN (xem mục 3)
- `VNPAY_LOCALE=vn`, `VNPAY_CURRENCY=VND`

---

## 2. Chạy dự án và test nhanh

1. **Backend**: `cd backend` → `npm run start:dev`
2. **Frontend**: `cd frontend` → `npm run dev`
3. Đăng nhập (student) → Thêm sách vào giỏ → **Thanh toán ngay** → Chọn QR hoặc ATM → Chuyển sang VNPay Sandbox.
4. Sau khi thanh toán, VNPay redirect về `/payment/vnpay-return` → frontend gọi backend xác thực → redirect sang `/payment/success` hoặc `/payment/failed`.

**Thẻ test NCB (Sandbox):**

- Số thẻ: `9704198526191432198`
- Tên: `NGUYEN VAN A`
- Ngày phát hành: `07/15`
- OTP: `123456`

---

## 3. Test IPN (tùy chọn — khi demo đầy đủ)

IPN là request VNPay gửi về server của bạn để xác nhận thanh toán. Local không nhận được từ VNPay nên cần expose backend:

1. Chạy: `ngrok http 3001`
2. Copy URL dạng `https://xxxx.ngrok.io`
3. Trong `.env` đặt:

   ```env
   VNPAY_IPN_URL=https://xxxx.ngrok.io/payment/vnpay-ipn
   ```

   (NestJS mount tại root nên path là `/payment/vnpay-ipn`, không có `/api`.)

4. Restart backend sau khi sửa `.env`.

---

## 4. Luồng đã có trong code

- **Giỏ hàng** → "Thanh toán ngay" → tạo đơn **PENDING** (POST `/orders/pending`) → redirect `/payment/checkout?orderId=...&amount=...`
- Trang **Checkout** → chọn QR/ATM → gọi `/api/payment/create` → redirect sang VNPay
- **Return**: VNPay về `/payment/vnpay-return` → frontend gọi backend → redirect success/failed
- **IPN**: Backend nhận IPN → cập nhật Payment + Order COMPLETED + thêm sách vào **library**

Nếu không cấu hình IPN, user vẫn thấy success/failed qua return URL; IPN dùng để đồng bộ chắc chắn phía server.
