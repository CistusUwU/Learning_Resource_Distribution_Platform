const BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
const API_URL = `${BASE}/api`;

export interface LoginRequest {
  mssv: string;
  password: string;
  role?: 'STUDENT' | 'STAFF';
}

export interface LoginResponse {
  access_token: string;
  user: {
    id: number;
    university_id: string;
    full_name: string;
    email: string;
    role: string;
  };
}

export async function login(credentials: LoginRequest): Promise<LoginResponse> {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(credentials),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Đăng nhập thất bại');
  }

  return response.json();
}

export function setAuthToken(token: string) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('auth_token', token);
  }
}

export function getAuthToken(): string | null {
  if (typeof window !== 'undefined') {
    return localStorage.getItem('auth_token');
  }
  return null;
}

export function removeAuthToken() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('auth_token');
  }
}

export interface User {
  id: number;
  university_id?: string;
  full_name: string;
  email: string;
  role: string;
  isAdmin?: boolean;
  wallet_balance?: number;
  avatar_url?: string;
  major?: {
    id: number;
    code: string;
    name: string;
  } | null;
  current_semester?: number;
}

function assertIsStaff(user: User) {
  if (user.role !== 'STAFF' && !user.isAdmin) {
    throw new Error('Unauthorized: STAFF only');
  }
}

// ============================================================================
// STAFF (Teacher/Admin) APIs
// NOTE: Backend not implemented here. These functions call presumed endpoints
// in production. In development + dev-mock auth, they return mock data.
// ============================================================================

export type StaffBookApprovalStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'UPDATE_REQUIRED';

export interface VersionHistory {
  version_number: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'FAILED_APPROVAL';
  change_log?: string;
  submitted_at?: string;
  reviewed_at?: string;
  rejection_reason?: string;
}

export interface StaffBook {
  id: number;
  title: string;
  author: string;
  tags: string[];
  version: string; // 'v1', 'v2'
  approval_status: StaffBookApprovalStatus;
  last_updated: string; // ISO
  courses_used_in: { id: number; course_code: string }[];
  price_vnd?: number;
  download_count?: number;
  visibility?: 'PRIVATE' | 'COURSE' | 'GLOBAL';
  is_archived?: boolean;
  new_version_available?: string; // e.g. 'v2'
  description?: string;
  rejection_reason?: string; // Reason for rejection or requested changes
  approval_conditions?: string; // Conditions for conditional approval
  file_url?: string;
  cover_image?: string;
  version_history?: VersionHistory[];
}

export interface StaffAnalyticsSummary {
  most_accessed: { book_id: number; title: string; count: number }[];
  least_accessed: { book_id: number; title: string; count: number }[];
  weekly_trends: { week_label: string; accesses: number }[];
}

export interface AdminApprovalQueueItem {
  id: number;
  book: { id: number; title: string; version: string; price_vnd: number; author: string; type: string; tags: string[]; description?: string; cover_image?: string };
  teacher: { id: number; name: string; department?: string };
  course?: { id: number; code: string };
  status: 'PENDING';
  submitted_at: string; // ISO
  indicators: { copyright_flag?: boolean; is_new_book?: boolean; replaces_version?: string };
  change_log?: string;
}

export interface AdminTag {
  id: number;
  name: string;
  type: 'subject' | 'skill' | 'level';
  usage_count: number;
  status: 'active' | 'deprecated';
}

export interface AdminCategoryNode {
  id: number;
  name: string;
  children?: AdminCategoryNode[];
}

export interface AdminStaffRow {
  id: number;
  name: string;
  department?: string;
  system_role: 'NORMAL' | 'ADMIN';
  status: 'active' | 'suspended';
  courses_managed: number;
  books_owned: number;
}

export interface AdminAuditLogEntry {
  id: number;
  timestamp: string; // ISO
  actor: { id: number; name: string; role: 'Teacher' | 'Admin' };
  action: string;
  target: string;
  before?: string;
  after?: string;
}


async function staffFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');

  const response = await fetch(`${API_URL}${path}`, {
    ...(init || {}),
    headers: {
      ...(init?.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'API request failed');
  }
  return response.json();
}

export async function getStaffDashboardWidgets(): Promise<{
  my_courses: number;
  my_books: number;
  pending_approvals?: number;
  system_alerts?: number;
  recently_published?: number;
  department_reports?: number;
}> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/dashboard/widgets');
}

export async function getStaffBooks(): Promise<StaffBook[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/books');
}

export async function getGlobalLibraryBooks(): Promise<StaffBook[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/global-library');
}

export async function getApprovedBooksForAdoption(): Promise<StaffBook[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/approved-books');
}

export async function getStaffAnalytics(): Promise<StaffAnalyticsSummary> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/analytics');
}

export async function getAdminApprovalQueue(): Promise<AdminApprovalQueueItem[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch('/admin/approvals');
}

export async function getAdminTagsAndCategories(): Promise<{ tags: AdminTag[]; categories: AdminCategoryNode[] }> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch('/admin/tags');
}

export async function getAdminStaffList(): Promise<AdminStaffRow[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch('/admin/staff');
}

export async function getAdminAuditLogs(): Promise<AdminAuditLogEntry[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch('/admin/audit-logs');
}

// Admin transactions (sao kê)
export interface AdminTransactionItem {
  id: string;
  transactionCode: string;
  orderId: string;
  amount: number;
  transactionType: string;
  status: string;
  paymentGateway: string | null;
  gatewayTransactionId: string | null;
  bankCode: string | null;
  cardType: string | null;
  payDate: string | null;
  responseCode: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  order: { order_id: number; order_code: string; status: string | null; created_at: string | null };
}

export interface AdminTransactionsResponse {
  data: AdminTransactionItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AdminTransactionStatistics {
  totalRevenue: number;
  totalTransactions: number;
  successCount: number;
  failedCount: number;
  pendingCount: number;
  successRate: number;
  revenueByDay: { date: string; revenue: number; count: number }[];
  revenueByBank: { bankCode: string; revenue: number; count: number }[];
}

export async function getAdminTransactions(query?: {
  status?: string;
  type?: string;
  bankCode?: string;
  fromDate?: string;
  toDate?: string;
  keyword?: string;
  page?: number;
  limit?: number;
}): Promise<AdminTransactionsResponse> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  const params = new URLSearchParams();
  if (query?.status) params.append('status', query.status);
  if (query?.type) params.append('type', query.type);
  if (query?.bankCode) params.append('bankCode', query.bankCode);
  if (query?.fromDate) params.append('fromDate', query.fromDate);
  if (query?.toDate) params.append('toDate', query.toDate);
  if (query?.keyword) params.append('keyword', query.keyword);
  if (query?.page) params.append('page', String(query.page));
  if (query?.limit) params.append('limit', String(query.limit));
  return staffFetch(`/admin/transactions?${params.toString()}`);
}

export async function getAdminTransactionStatistics(fromDate?: string, toDate?: string): Promise<AdminTransactionStatistics> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  const params = new URLSearchParams();
  if (fromDate) params.append('fromDate', fromDate);
  if (toDate) params.append('toDate', toDate);
  return staffFetch(`/admin/transactions/statistics?${params.toString()}`);
}

export async function getAdminTransactionById(id: string): Promise<AdminTransactionItem> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch(`/admin/transactions/${id}`);
}

export async function downloadAdminTransactionsCSV(query?: {
  status?: string;
  type?: string;
  bankCode?: string;
  fromDate?: string;
  toDate?: string;
  keyword?: string;
}): Promise<void> {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  const params = new URLSearchParams();
  if (query?.status) params.append('status', query.status);
  if (query?.type) params.append('type', query.type);
  if (query?.bankCode) params.append('bankCode', query.bankCode);
  if (query?.fromDate) params.append('fromDate', query.fromDate);
  if (query?.toDate) params.append('toDate', query.toDate);
  if (query?.keyword) params.append('keyword', query.keyword);
  const res = await fetch(`${API_URL}/admin/transactions/export?${params.toString()}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `transactions_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// Admin revenue (phân chia doanh thu)
export interface RevenueLecturerStat {
  lecturer: { user_id: number; full_name: string; lecturer_code: string };
  totalEarned: number;
  totalPending: number;
  totalPaid: number;
  bookCount: number;
}

export interface PayoutBatchItem {
  id: string;
  month: number;
  year: number;
  total_amount: number;
  status: string;
  _count?: { royalty_record: number };
}

export async function getRevenueStats(params?: { month?: number; year?: number; status?: string }) {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  const q = new URLSearchParams();
  if (params?.month) q.set('month', String(params.month));
  if (params?.year) q.set('year', String(params.year));
  if (params?.status) q.set('status', params.status);
  return staffFetch<RevenueLecturerStat[]>(`/admin/revenue/stats?${q.toString()}`);
}

export async function getPayoutBatches() {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch<PayoutBatchItem[]>('/admin/revenue/payouts');
}

export async function createPayoutBatch(month: number, year: number, note?: string) {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch<PayoutBatchItem>('/admin/revenue/payouts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ month, year, ...(note != null && note.trim() !== '' && { note: note.trim() }) }),
  });
}

export interface PayoutDetail {
  id: string;
  month: number;
  year: number;
  total_amount: number;
  status: string;
  note?: string | null;
  breakdown: Array<{
    lecturer: { user_id: number; full_name: string; lecturer_code: string };
    amount: number;
    bookTitles: string[];
  }>;
}

export async function getPayoutDetail(id: string) {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch<PayoutDetail>(`/admin/revenue/payouts/${id}`);
}

export async function confirmPayout(id: string, body?: { note?: string }) {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch(`/admin/revenue/payouts/${id}/confirm`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body ?? {}),
  });
}

export async function downloadPayoutCSV(id: string) {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  const res = await fetch(`${API_URL}/admin/revenue/payouts/${id}/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Export failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `payout_${id.slice(0, 8)}_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export interface LecturerRevenueResponse {
  totalEarned: number;
  totalPending: number;
  totalPaid: number;
  records: Array<{
    id: string;
    earned_amount: number;
    share_percent: number;
    status: string;
    created_at: string;
    student_id?: number | null;
    book: { book_id: number; title: string; cover_image?: string };
    student?: { user_id: number; student_code: string; full_name: string } | null;
    payout_batch?: {
      id: string;
      month: number;
      year: number;
      status: string;
      note: string | null;
      processed_at: string | null;
    };
  }>;
}

export async function getLecturerOwnRevenue() {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch<LecturerRevenueResponse>('/lecturer/revenue/me');
}

export async function createTag(name: string, type?: 'SUBJECT' | 'SKILL' | 'LEVEL', description?: string): Promise<AdminTag> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch('/admin/tags', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, type, description }),
  });
}

export async function updateTag(tagId: number, name?: string, description?: string): Promise<AdminTag> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  return staffFetch(`/admin/tags/${tagId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
}

export async function deprecateTag(tagId: number): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch(`/admin/tags/${tagId}/deprecate`, {
    method: 'POST',
  });
}

export async function mergeTags(fromTag: string, toTag: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch('/admin/tags/merge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: fromTag, to: toTag }),
  });
}

export async function getAllActiveTags(): Promise<AdminTag[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  // Use staff endpoint (no admin required) to fetch tags for book creation
  return staffFetch<AdminTag[]>('/staff/tags');
}

export async function approveBook(bookId: number): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch(`/admin/approvals/${bookId}/approve`, {
    method: 'POST',
  });
}

export async function batchApproveBooks(ids: number[], note?: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch('/admin/approvals/batch-approve', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ids, note }),
  });
}

export async function rejectBook(bookId: number, reason: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch(`/admin/approvals/${bookId}/reject`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
}

export async function requestChangesBook(bookId: number, message: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch(`/admin/approvals/${bookId}/request-changes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message }),
  });
}

export async function approveBookWithConditions(bookId: number, conditions: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  if (!user.isAdmin) throw new Error('Unauthorized: ADMIN only');
  await staffFetch(`/admin/approvals/${bookId}/approve-with-conditions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ conditions }),
  });
}

export interface Lecturer {
  id: number;
  name: string;
  lecturer_code: string;
}

export async function getLecturers(): Promise<Lecturer[]> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch<Lecturer[]>('/staff/lecturers');
}

export interface CreateBookRequest {
  title: string;
  author_ids: number[];
  tags: string[];
  type: string;
  price_vnd: number;
  description?: string;
  file_url?: string;
  cover_image?: string;
}

export async function createBook(data: CreateBookRequest): Promise<StaffBook> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch('/staff/books', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export interface UpdateBookRequest {
  title?: string;
  tags?: string[];
  description?: string;
  file_url?: string;
  cover_image?: string;
  price_vnd?: number;
  visibility?: 'PRIVATE' | 'COURSE' | 'GLOBAL';
  is_archived?: boolean;
}

export async function updateBook(bookId: number, data: UpdateBookRequest): Promise<StaffBook> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  return staffFetch(`/staff/books/${bookId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

export async function submitBookForApproval(bookId: number, changeLog: string): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  await staffFetch(`/staff/books/${bookId}/submit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ change_log: changeLog }),
  });
}

export async function cancelBookSubmission(bookId: number): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  await staffFetch(`/staff/books/${bookId}/cancel-submission`, {
    method: 'POST',
  });
}

export async function cancelBookPublication(bookId: number): Promise<void> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  await staffFetch(`/staff/books/${bookId}/cancel-publication`, {
    method: 'POST',
  });
}

export interface UploadResult {
  file_url?: string;
  cover_image?: string;
  file_name: string;
  file_size: number;
}

export async function uploadBookPdf(file: File): Promise<UploadResult> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  
  const formData = new FormData();
  formData.append('file', file);
  
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  
  const response = await fetch(`${API_URL}/staff/upload/pdf`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to upload PDF');
  }
  
  return response.json();
}

export async function uploadBookCover(file: File): Promise<UploadResult> {
  const user = await getCurrentUser();
  assertIsStaff(user);
  
  const formData = new FormData();
  formData.append('file', file);
  
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  
  const response = await fetch(`${API_URL}/staff/upload/cover`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Failed to upload cover image');
  }
  
  return response.json();
}

export interface DashboardStats {
  total_books: number;
  study_hours: number;
  achievements: number;
  ai_notes: number;
}

export interface DashboardProgress {
  labels: string[];
  data: number[];
}

export interface ScheduleItem {
  time: string;
  title: string;
  type: string;
}

export interface Achievement {
  id: number;
  icon: string;
  color: string;
}

export async function getCurrentUser(): Promise<User> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/users/me`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    removeAuthToken();
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    throw new Error('Failed to get user');
  }

  return response.json();
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/dashboard/stats`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get dashboard stats');
  }

  return response.json();
}

export async function getDashboardProgress(): Promise<DashboardProgress> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/dashboard/progress`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get dashboard progress');
  }

  return response.json();
}

export async function getDashboardSchedule(): Promise<ScheduleItem[]> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/dashboard/schedule`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get dashboard schedule');
  }

  return response.json();
}

export async function getDashboardAchievements(): Promise<Achievement[]> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/dashboard/achievements`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get dashboard achievements');
  }

  return response.json();
}

// Books API
export interface Book {
  id: number;
  title: string;
  description?: string;
  thumbnail_url?: string;
  file_path?: string;
  price: number;
  version?: string;
  category?: {
    id: number;
    name: string;
    slug?: string;
  } | null;
  subject?: {
    id: number;
    code: string;
    name: string;
  } | null;
  author: string;
  views: number;
  rating: number;
  total_pages?: number;
  created_at?: string;
}

export interface BooksResponse {
  books: Book[];
  total: number;
  page: number;
  limit: number;
}

export interface Category {
  id: number;
  name: string;
  slug?: string;
  bookCount: number;
}

export async function getBooks(query?: {
  categoryId?: number;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<BooksResponse> {
  const params = new URLSearchParams();
  if (query?.categoryId) params.append('categoryId', query.categoryId.toString());
  if (query?.search) params.append('search', query.search);
  if (query?.page) params.append('page', query.page.toString());
  if (query?.limit) params.append('limit', query.limit.toString());

  const response = await fetch(`${API_URL}/books?${params.toString()}`);
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || `Failed to get books: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

export async function getBook(id: number): Promise<Book> {
  const response = await fetch(`${API_URL}/books/${id}`);
  if (!response.ok) {
    throw new Error('Failed to get book');
  }
  return response.json();
}

export async function getCategories(): Promise<Category[]> {
  const response = await fetch(`${API_URL}/categories`);
  if (!response.ok) {
    throw new Error('Failed to get categories');
  }
  return response.json();
}

// User Library API
export interface UserLibraryItem {
  id: number;
  book: {
    id: number;
    title: string;
    thumbnail_url?: string;
    file_path?: string;
    category?: {
      id: number;
      name: string;
    } | null;
    author: string;
    total_pages?: number;
  };
  progress: number;
  last_read_page: number;
  purchase_date?: string;
}

export async function getUserLibrary(): Promise<UserLibraryItem[]> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/user-library`, {
    headers: {
      'Authorization': `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    throw new Error('Failed to get user library');
  }

  return response.json();
}

export async function updateReadingProgress(bookId: number, page: number): Promise<void> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/user-library/progress`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ bookId, page }),
  });

  if (!response.ok) {
    throw new Error('Failed to update reading progress');
  }
}

// Orders API
export interface StudentOrderItem {
  order_item_id: number;
  book_id: number;
  unit_price: string | number;
  subtotal: string | number;
  quantity: number | null;
  book: { book_id: number; title: string; cover_image: string | null };
}

export interface StudentOrder {
  order_id: number;
  order_code: string;
  status: string | null;
  total_amount: string | number;
  subtotal: string | number;
  created_at: string | null;
  order_item: StudentOrderItem[];
}

/** Đường dẫn trang thanh toán VNPay cho đơn PENDING (order_code + số tiền). */
export function getStudentCheckoutPath(orderCode: string, totalAmount: string | number): string {
  const n = typeof totalAmount === 'string' ? parseFloat(totalAmount) : Number(totalAmount);
  const amount = Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
  const q = new URLSearchParams();
  q.set('orderId', orderCode);
  q.set('amount', String(amount));
  return `/payment/checkout?${q.toString()}`;
}

export async function getStudentOrders(): Promise<StudentOrder[]> {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  const response = await fetch(`${API_URL}/orders`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    removeAuthToken();
    throw new Error('Unauthorized');
  }
  if (!response.ok) throw new Error('Failed to load orders');
  return response.json();
}

export async function createOrder(bookIds: number[]): Promise<any> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
    },
    body: JSON.stringify({ bookIds }),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to create order');
  }

  return response.json();
}

/** Create PENDING order for VNPay; returns order with order_code and total_amount */
export async function createPendingOrder(bookIds: number[]): Promise<{
  order_code: string;
  total_amount: string | number;
  order_id: number;
}> {
  const token = getAuthToken();
  if (!token) {
    throw new Error('No authentication token');
  }

  const response = await fetch(`${API_URL}/orders/pending`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ bookIds }),
  });

  if (response.status === 401) {
    removeAuthToken();
    throw new Error('Unauthorized');
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const msg = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new Error(msg || 'Tạo đơn hàng thất bại. Vui lòng thử lại.');
  }

  return data;
}

// ============================================================================
// STUDENT STUDIO APIs
// ============================================================================

export interface StudioMindmapNode {
  id: string;
  label: string;
  parentId: string | null;
  level: number;
}

export interface StudioMindmapResponse {
  root?: { id: string; label: string };
  nodes?: StudioMindmapNode[];
  html?: string;
  source: 'outline' | 'text_parse' | 'database' | 'mock' | 'gradio';
}

export interface StudioFlashcard {
  id: string;
  front: string;
  back: string;
}

export interface StudioFlashcardResponse {
  cards: StudioFlashcard[];
}

export interface StudioFlashcardStreamEvent {
  type: 'status' | 'card' | 'done' | 'error';
  message?: string;
  data?: StudioFlashcard;
  total?: number;
  current?: number;
}

export interface StudioQuizQuestion {
  id: string;
  question: string;
  type: 'multiple_choice' | 'essay';
  options?: string[];
  answer: string;
  explanation?: string;
}

export interface StudioQuizResponse {
  questions: StudioQuizQuestion[];
}

export interface StudioChatResponse {
  reply: string;
}

async function studioFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');

  const response = await fetch(`${API_URL}${path}`, {
    ...(init || {}),
    headers: {
      ...(init?.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || 'Studio API request failed');
  }

  return response.json();
}

export async function getStudioMindmap(bookId: number): Promise<StudioMindmapResponse> {
  return studioFetch(`/studio/mindmap?bookId=${bookId}`);
}

export async function createStudioFlashcards(bookId: number): Promise<StudioFlashcardResponse> {
  return studioFetch('/studio/flashcards', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId }),
  });
}

export async function clearStudioCache(bookId: number): Promise<{ deleted: boolean }> {
  return studioFetch(`/studio/cache/${bookId}`, {
    method: 'DELETE',
  });
}

export interface StudioCacheStatusEntry {
  ready: boolean;
  cachedAt: string | null;
}

export interface StudioCacheStatusResponse {
  flashcard: StudioCacheStatusEntry;
  quiz: StudioCacheStatusEntry;
}

export async function prefetchStudio(bookId: number): Promise<{ status: 'processing' }> {
  return studioFetch('/studio/prefetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId }),
  });
}

export async function getStudioCacheStatus(bookId: number): Promise<StudioCacheStatusResponse> {
  return studioFetch(`/studio/cache-status?bookId=${bookId}`);
}

export function getStudioFlashcardsStreamUrl(bookId: number): string {
  const token = getAuthToken();
  if (!token) throw new Error('No authentication token');
  return `${API_URL}/studio/flashcards/stream?bookId=${bookId}&token=${encodeURIComponent(token)}`;
}

export async function createStudioQuiz(
  bookId: number,
  count: number,
  type: 'multiple_choice' | 'essay',
): Promise<StudioQuizResponse> {
  return studioFetch('/studio/quiz', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, count, type }),
  });
}

export async function createStudioChat(
  bookId: number,
  message: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
): Promise<StudioChatResponse> {
  return studioFetch('/studio/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bookId, message, history }),
  });
}
