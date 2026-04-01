'use client';

import type { User } from '@/lib/api';
import { AppSidebar } from './AppSidebar';
import { studentNavItems } from './studentNavItems';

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
  return (
    <aside className="fixed top-16 left-0 z-40 h-[calc(100vh-4rem)] w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shadow-xl flex flex-col justify-between overflow-hidden">
      <AppSidebar
        role="student"
        navItems={studentNavItems}
        user={user}
        collapsed={collapsed}
        onClose={onClose}
        onLogout={onLogout}
      />
    </aside>
  );
}

