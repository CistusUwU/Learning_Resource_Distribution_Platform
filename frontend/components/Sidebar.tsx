'use client';

import { useEffect, useMemo, useState } from 'react';
import { usePathname } from 'next/navigation';
import { getAuthToken, getStudentOrders, type User } from '@/lib/api';
import { AppSidebar } from './AppSidebar';
import { studentNavItems } from './studentNavItems';
import type { NavItem } from './sidebarNav';

interface SidebarProps {
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onClose?: () => void;
  /** User to show at bottom-left of sidebar */
  user?: User | null;
  onLogout?: () => void;
}

export default function Sidebar({
  collapsed = false,
  onToggleCollapse, // kept for compatibility
  onClose,
  user,
  onLogout,
}: SidebarProps) {
  const pathname = usePathname();
  const [pendingPayCount, setPendingPayCount] = useState(0);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setPendingPayCount(0);
      return;
    }
    getStudentOrders()
      .then((orders) => setPendingPayCount(orders.filter((o) => o.status === 'PENDING').length))
      .catch(() => setPendingPayCount(0));
  }, [pathname]);

  const navItems: NavItem[] = useMemo(
    () =>
      studentNavItems.map((item) =>
        item.path === '/student/purchase-history' && pendingPayCount > 0
          ? { ...item, badge: pendingPayCount }
          : item,
      ),
    [pendingPayCount],
  );

  return (
    <aside className="fixed top-16 left-0 z-40 h-[calc(100vh-4rem)] w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shadow-xl flex flex-col justify-between overflow-hidden">
      <AppSidebar
        role="student"
        navItems={navItems}
        user={user}
        collapsed={collapsed}
        onClose={onClose}
        onLogout={onLogout}
      />
    </aside>
  );
}
