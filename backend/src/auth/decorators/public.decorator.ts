import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Mark a route as public (no JWT required).
 * Use for VNPay IPN, return URL, and other callbacks from external systems.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
