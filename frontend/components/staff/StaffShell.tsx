'use client';

import { ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ThemeToggle from '@/components/ThemeToggle';
import { AppSidebar } from '@/components/AppSidebar';
import { teacherNavItems } from '@/components/teacherNavItems';
import { adminNavItems } from '@/components/adminNavItems';
import { getAuthToken, getCurrentUser, removeAuthToken, type User } from '@/lib/api';

export default function StaffShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      router.push('/login');
      return;
    }

    const run = async () => {
      try {
        setLoading(true);
        const u = await getCurrentUser();
        if (u.role !== 'STAFF') {
          router.push('/');
          return;
        }
        setUser(u);
      } catch {
        removeAuthToken();
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [router]);

  const isAdmin = !!user?.isAdmin;

  const navItems = useMemo(
    () => (isAdmin ? adminNavItems : teacherNavItems),
    [isAdmin],
  );

  const initials = (name: string) =>
    name
      .split(' ')
      .filter(Boolean)
      .map((n) => n[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-semibold">Đang tải...</p>
        </div>
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-slate-100 flex flex-col">
      <header className="h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between px-4 sm:px-6 sticky top-0 z-40 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileNavOpen((v) => !v)}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg lg:hidden transition-colors"
          >
            <svg className="w-5 h-5 text-slate-700 dark:text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <Link href="/staff" className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-lg">
            <div className="bg-blue-600 p-2 rounded-xl shadow-lg shadow-blue-500/20">
              <svg className="text-white w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <span className="font-bold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-slate-200">
              MedEd <span className="text-blue-600">Hub</span>
              <span className="ml-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">Cán bộ</span>
            </span>
          </Link>
        </div>

        <div className="hidden md:block flex-1 max-w-lg mx-6">
          <div className="relative">
            <input
              type="text"
              placeholder="Tìm sách, nhãn, tác giả..."
              className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 rounded-full py-2.5 pl-10 pr-4 focus:outline-none focus:ring-4 focus:ring-blue-500/10 focus:border-blue-500 transition-all text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500"
            />
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle ariaLabelLight="Chuyển sang giao diện sáng" ariaLabelDark="Chuyển sang giao diện tối" />
          {user.isAdmin && (
            <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900 dark:bg-slate-700 text-white text-[10px] font-extrabold uppercase tracking-widest">
              Quản trị viên
            </span>
          )}
          <div className="flex items-center gap-3 bg-white dark:bg-slate-800 p-1 pr-3 rounded-full border border-slate-200 dark:border-slate-600">
            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 flex items-center justify-center text-white text-xs font-extrabold">
              {initials(user.full_name)}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-extrabold text-slate-900 dark:text-slate-200">{user.full_name}</p>
              <p className="text-[9px] text-slate-500 dark:text-slate-400 font-semibold uppercase">{user.university_id || 'GIANG_VIEN'}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              removeAuthToken()
              router.push('/login')
            }}
            className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
            title="Đăng xuất"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {mobileNavOpen && (
          <button
            type="button"
            aria-label="Đóng menu"
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          />
        )}

        <aside
          className={`fixed lg:static inset-y-0 left-0 z-50 lg:z-0 w-64 bg-white dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700 shadow-xl lg:shadow-none transition-transform ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="lg:hidden flex items-center justify-between p-4 mb-0 border-b border-slate-200 dark:border-slate-700">
            <p className="text-xs font-extrabold uppercase tracking-widest text-slate-400">Điều hướng</p>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="p-2 rounded-xl hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto scrollbar-thin">
            <AppSidebar
              role={isAdmin ? 'admin' : 'teacher'}
              navItems={navItems}
              user={user}
              collapsed={false}
              onClose={() => setMobileNavOpen(false)}
              onLogout={() => {
                removeAuthToken();
                router.push('/login');
              }}
            />
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto bg-white dark:bg-slate-900">
          <div className="px-4 sm:px-6 lg:px-10 py-6 lg:py-10">{children}</div>
        </main>
      </div>
    </div>
  );
}

