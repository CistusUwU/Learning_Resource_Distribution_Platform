import * as crypto from 'crypto';
import * as qs from 'qs';

/**
 * Sort object keys alphabetically theo chuẩn VNPay (giống code mẫu VNPay).
 * Keys sort theo bảng chữ cái (dùng encodeURIComponent để sort đúng).
 * Values PHẢI encode và thay %20 bằng "+" — VNPay yêu cầu khoảng trắng là "+" trong chuỗi ký.
 * @param obj - Object chứa các VNPay params
 * @returns Object mới: key = encoded key (sort), value = encodeURIComponent(val).replace(/%20/g, '+')
 */
export function sortObject(
  obj: Record<string, string | number>,
): Record<string, string> {
  const sorted: Record<string, string> = {};
  const encodedKeys: string[] = [];
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      encodedKeys.push(encodeURIComponent(key));
    }
  }
  encodedKeys.sort();
  for (let i = 0; i < encodedKeys.length; i++) {
    const decodedKey = decodeURIComponent(encodedKeys[i]);
    const val = obj[decodedKey];
    sorted[encodedKeys[i]] = encodeURIComponent(String(val)).replace(/%20/g, '+');
  }
  return sorted;
}

/**
 * Tạo HMAC-SHA512 hash từ secret key và data string
 * @param secret - VNPay Hash Secret từ .env
 * @param data - Chuỗi đã được sort và stringify
 * @returns Hex string của hash
 */
export function createHmacSHA512(secret: string, data: string): string {
  return crypto
    .createHmac('sha512', secret)
    .update(Buffer.from(data, 'utf-8'))
    .digest('hex');
}

/**
 * Build VNPay query string hoàn chỉnh kèm secure hash
 *
 * Thứ tự thực hiện (PHẢI đúng thứ tự này):
 * 1. Sort tất cả keys theo alphabet
 * 2. Stringify thành query string (encode: false)
 * 3. Tạo HMAC-SHA512 từ query string đó
 * 4. Append &vnp_SecureHash=<hash> vào cuối
 *
 * @param params - Object chứa tất cả VNPay params (chưa có SecureHash)
 * @param secret - VNPay Hash Secret từ .env
 * @returns Query string hoàn chỉnh đã có SecureHash, sẵn sàng append vào URL
 */
export function buildVnpayQueryString(
  params: Record<string, string | number>,
  secret: string,
): string {
  const sorted = sortObject(params);
  const signData = qs.stringify(sorted, { encode: false });
  const secureHash = createHmacSHA512(secret, signData);
  return signData + '&vnp_SecureHash=' + secureHash;
}

/**
 * Verify chữ ký từ VNPay IPN/Return callback
 * @param params - Toàn bộ query params nhận được từ VNPay (bao gồm cả vnp_SecureHash)
 * @param secret - VNPay Hash Secret từ .env
 * @returns true nếu chữ ký hợp lệ, false nếu bị giả mạo hoặc sai
 */
export function verifyVnpaySignature(
  params: Record<string, string>,
  secret: string,
): boolean {
  const { vnp_SecureHash, vnp_SecureHashType, ...rest } = params;

  if (!vnp_SecureHash) return false;

  const sorted = sortObject(rest as Record<string, string | number>);
  const signData = qs.stringify(sorted, { encode: false });
  const checkHash = createHmacSHA512(secret, signData);

  // So sánh case-insensitive để tránh lỗi uppercase/lowercase
  return checkHash.toLowerCase() === vnp_SecureHash.toLowerCase();
}
