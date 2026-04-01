import type { NavItem } from './sidebarNav';

export const teacherNavItems: NavItem[] = [
  {
    path: '/staff',
    label: 'Tổng quan',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 12l2-2m0 0l7-7 7 7M5
           10v10a1 1 0 001 1h3m10-11l2
           2m-2-2v10a1 1 0 01-1 1h-3m-6
           0a1 1 0 001-1v-4a1 1 0
           011-1h2a1 1 0 011 1v4a1 1 0
           001 1m-6 0h6"
        />
      </svg>
    ),
  },
  {
    path: '/staff/books',
    label: 'Sách của tôi',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M4 6h16M4 10h16M6 14h10M6
           18h8"
        />
      </svg>
    ),
  },
  {
    path: '/staff/revenue',
    label: 'Doanh thu của tôi',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 8c-2.21 0-4 1.343-4
           3s1.79 3 4 3 4 1.343 4
           3-1.79 3-4 3m0-12c2.21 0 4
           -1.343 4-3s-1.79-3-4-3-4
           1.343-4 3 1.79 3 4 3z"
        />
      </svg>
    ),
  },
  {
    path: '/staff/analytics',
    label: 'Thống kê',
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M11 19V6m4 13V10M7 19v-6M5 21h14"
        />
      </svg>
    ),
  },
];

