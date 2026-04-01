/**
 * VNPay request parameters for building payment URL
 */
export interface VnpayParams {
  vnp_Version: string;
  vnp_Command: string;
  vnp_TmnCode: string;
  vnp_Amount: number;
  vnp_CurrCode: string;
  vnp_TxnRef: string;
  vnp_OrderInfo: string;
  vnp_OrderType: string;
  vnp_ReturnUrl: string;
  vnp_IpAddr: string;
  vnp_CreateDate: string;
  vnp_ExpireDate?: string;
  vnp_Locale: string;
  vnp_BankCode?: string;
}

/**
 * Query params returned by VNPay on return URL / IPN callback
 */
export interface VnpayReturnParams {
  vnp_Amount: string;
  vnp_BankCode: string;
  vnp_BankTranNo: string;
  vnp_CardType: string;
  vnp_OrderInfo: string;
  vnp_PayDate: string;
  vnp_ResponseCode: string;
  vnp_TmnCode: string;
  vnp_TransactionNo: string;
  vnp_TransactionStatus: string;
  vnp_TxnRef: string;
  vnp_SecureHash: string;
}

/**
 * Result of verifying VNPay callback signature and parsing response
 */
export interface VnpayVerifyResult {
  isValid: boolean;
  isSuccess: boolean;
  txnRef: string;
  responseCode: string;
  amount: number;
  bankCode: string;
  transactionNo: string;
}

/**
 * Parameters for creating a VNPay payment URL (QR or ATM)
 */
export interface CreatePaymentUrlParams {
  orderId: string;
  amount: number;
  orderInfo: string;
  ipAddr: string;
  bankCode?: string;
}
