'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import DashboardLayout from '@/components/DashboardLayout'
import { PendingPaymentBanner } from '@/components/PendingPaymentBanner'
import { 
  getCurrentUser, 
  getDashboardStats, 
  getDashboardProgress, 
  getDashboardSchedule, 
  getDashboardAchievements,
  getAuthToken,
  removeAuthToken,
  type User,
  type DashboardStats,
  type DashboardProgress,
  type ScheduleItem,
  type Achievement
} from '@/lib/api'

export default function StudentDashboardPage() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [progress, setProgress] = useState<DashboardProgress | null>(null)
  const [schedule, setSchedule] = useState<ScheduleItem[]>([])
  const [achievements, setAchievements] = useState<Achievement[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      router.push('/login')
      return
    }

    const loadData = async () => {
      try {
        setIsLoading(true)
        const [userData, statsData, progressData, scheduleData, achievementsData] = await Promise.all([
          getCurrentUser(),
          getDashboardStats(),
          getDashboardProgress(),
          getDashboardSchedule(),
          getDashboardAchievements(),
        ])
        setUser(userData)
        setStats(statsData)
        setProgress(progressData)
        setSchedule(scheduleData)
        setAchievements(achievementsData)
      } catch (error) {
        console.error('Error loading dashboard:', error)
        removeAuthToken()
        router.push('/login')
      } finally {
        setIsLoading(false)
      }
    }

    loadData()
  }, [router])

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Chào buổi sáng'
    if (hour < 18) return 'Chào buổi chiều'
    return 'Chào buổi tối'
  }

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-slate-600 dark:text-slate-400">Đang tải...</p>
        </div>
      </div>
    )
  }

  if (!user || !stats) {
    return null
  }

  return (
    <DashboardLayout>
      <div className="p-4 lg:p-10">
          <div className="space-y-8 pb-10">
            <PendingPaymentBanner />
            {/* Hero Section */}
            <div className="hero-gradient p-10 rounded-[3rem] text-white flex flex-col md:flex-row justify-between items-center shadow-2xl relative overflow-hidden">
              <div className="relative z-10 space-y-6">
                <div className="inline-flex items-center gap-2 bg-white/10 px-4 py-1.5 rounded-full backdrop-blur-md border border-white/20 text-xs font-bold uppercase tracking-wider">
                  <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                  Mục tiêu học kỳ II
                </div>
                <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight">
                  {getGreeting()},<br />
                  {user.full_name.split(' ')[user.full_name.split(' ').length - 1]}! 👋
                </h1>
                <p className="text-slate-300 max-w-md font-medium leading-relaxed text-sm">
                  Bạn đã hoàn thành 75% lộ trình. Hãy tiếp tục để hoàn thành chương IV nhé.
                </p>
                <div className="flex gap-4">
                  <a
                    href="#"
                    className="bg-blue-600 hover:bg-blue-700 text-white px-8 py-3.5 rounded-2xl font-black text-sm transition-all shadow-xl shadow-blue-900/40 active:scale-95 inline-block"
                  >
                    Tiếp tục học
                  </a>
                </div>
              </div>
              <div className="hidden md:block relative z-10 text-center">
                <div className="w-44 h-44 rounded-full border-[14px] border-blue-500/30 flex items-center justify-center text-4xl font-black bg-slate-800/80 backdrop-blur-xl shadow-2xl">
                  75%
                </div>
                <p className="mt-4 text-xs font-black uppercase tracking-widest text-blue-400">Tổng tiến độ</p>
              </div>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="bg-white dark:bg-slate-800 p-7 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl transition-all group cursor-pointer active:scale-95">
                <div className="bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 w-12 h-12 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-widest">Giáo trình</p>
                <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{stats.total_books}</p>
              </div>
              <div className="bg-white dark:bg-slate-800 p-7 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl transition-all group cursor-pointer active:scale-95">
                <div className="bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 w-12 h-12 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-widest">Thời gian</p>
                <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{stats.study_hours}h</p>
              </div>
              <div className="bg-white dark:bg-slate-800 p-7 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl transition-all group cursor-pointer active:scale-95">
                <div className="bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 w-12 h-12 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                  </svg>
                </div>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-widest">Thành tích</p>
                <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{stats.achievements}</p>
              </div>
              <div className="bg-white dark:bg-slate-800 p-7 rounded-[2.5rem] border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-xl transition-all group cursor-pointer active:scale-95">
                <div className="bg-rose-50 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 w-12 h-12 rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform shadow-sm">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <p className="text-slate-400 dark:text-slate-500 text-[10px] font-black uppercase tracking-widest">Ghi chú AI</p>
                <p className="text-3xl font-black text-slate-900 dark:text-slate-100 mt-1">{stats.ai_notes}</p>
              </div>
            </div>

            {/* Chart and Schedule */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 space-y-8">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm h-full min-h-[400px]">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 text-xl mb-8 tracking-tight">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
                    </svg>
                    Năng suất học tập
                  </h3>
                  <div className="h-[300px] w-full flex items-center justify-center text-slate-400 dark:text-slate-500">
                    {progress ? (
                      <div className="text-center">
                        <p className="text-sm mb-4">Biểu đồ sẽ được hiển thị ở đây</p>
                        <p className="text-xs">Labels: {progress.labels.join(', ')}</p>
                        <p className="text-xs">Data: {progress.data.join(', ')}</p>
                      </div>
                    ) : (
                      <p>Đang tải dữ liệu...</p>
                    )}
                  </div>
                </div>
              </div>
              <div className="space-y-8">
                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-6 flex items-center gap-2 text-lg tracking-tight">
                    <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Lịch hôm nay
                  </h3>
                  <div className="space-y-5">
                    {schedule.length > 0 ? (
                      schedule.map((item, index) => (
                        <div key={index} className="flex items-center gap-4">
                          <span className="text-[10px] font-black text-slate-400 dark:text-slate-500 w-10 uppercase">{item.time}</span>
                          <div
                            className={`flex-1 p-3.5 rounded-2xl border font-bold text-xs shadow-sm ${
                              item.type === 'class'
                                ? 'bg-blue-50 dark:bg-blue-900/30 border-blue-100 dark:border-blue-800 text-blue-600 dark:text-blue-400'
                                : 'bg-amber-50 dark:bg-amber-900/30 border-amber-100 dark:border-amber-800 text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {item.title}
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400 dark:text-slate-500 text-sm">Không có lịch hôm nay</p>
                    )}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-slate-200 dark:border-slate-700 shadow-sm">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 mb-6 tracking-tight">Thành tích mới</h3>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    {achievements.length > 0 ? (
                      achievements.map((achievement) => (
                        <div key={achievement.id} className="p-3 bg-slate-50 dark:bg-slate-700/50 rounded-2xl border border-slate-100 dark:border-slate-600 shadow-sm">
                          <svg className={`w-6 h-6 mx-auto text-${achievement.color}-600`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                          </svg>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400 dark:text-slate-500 text-sm col-span-3">Chưa có thành tích</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
      </div>
    </DashboardLayout>
  )
}
