import type { NavItem } from './sidebarNav';

export const studentNavItems: NavItem[] = [
  {
    path: '/student',
    label: 'Thống kê hoạt động',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012
           2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0
           012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0
           01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012
           2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"
        />
      </svg>
    ),
  },
  {
    path: '/student/store',
    label: 'Thư viện sách',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 6.253v13m0-13C10.832 5.477 9.246 5
           7.5 5S4.168 5.477 3 6.253v13C4.168 18.477
           5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168
           5.477 14.754 5 16.5 5c1.747 0 3.332.477
           4.5 1.253v13C19.832 18.477 18.247 18 16.5
           18c-1.746 0-3.332.477-4.5 1.253"
        />
      </svg>
    ),
  },
  {
    path: '/student/my-books',
    label: 'Sách của tôi',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0
           110 4M5 8v10a2 2 0 002 2h10a2 2 0
           002-2V8m-9 4h4"
        />
      </svg>
    ),
  },
  {
    path: '/student/purchase-history',
    label: 'Đơn hàng / Thanh toán',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M9 5H7a2 2 0 00-2 2v12a2 2 0
           002 2h10a2 2 0 002-2V7a2 2 0
           00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0
           002-2M9 5a2 2 0 012-2h2a2 2 0
           012 2m-3 7h3m-3 4h3m-6-4h.01M9
           16h.01"
        />
      </svg>
    ),
  },
];

