'use client'

import { useState, FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import ThemeToggle from '@/components/ThemeToggle'
import { login, setAuthToken } from '@/lib/api'

export default function LoginPage() {
  const router = useRouter()
  const [mssv, setMssv] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [loginTab, setLoginTab] = useState<'student' | 'staff'>('student')

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setIsLoading(true)

    try {
      const response = await login({
        mssv: mssv.trim(),
        password,
        role: loginTab === 'student' ? 'STUDENT' : 'STAFF',
      })
      setAuthToken(response.access_token)
      router.push(loginTab === 'staff' ? '/staff' : '/student')
    } catch (err: any) {
      setError(err.message || 'Đăng nhập thất bại. Vui lòng thử lại.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="h-screen w-screen overflow-hidden bg-white dark:bg-slate-900 flex">
      {/* Left Side - Branding */}
      <div className="hidden lg:flex w-7/12 bg-[#0F172A] relative flex-col justify-between p-16 overflow-hidden">
        <div className="absolute top-[-10%] right-[-10%] w-[600px] h-[600px] bg-blue-600/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-[-10%] left-[-10%] w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-3xl"></div>

        <div className="relative z-10 flex items-center gap-3">
          <div className="bg-blue-600 p-2.5 rounded-xl shadow-lg shadow-blue-500/20">
            <svg className="text-white w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <span className="font-bold text-3xl tracking-tight text-white">
            MedEd <span className="text-blue-500">Hub</span>
          </span>
        </div>

        <div className="relative z-10 max-w-2xl">
          <h1 className="text-5xl font-extrabold text-white leading-tight mb-6">
            Nền tảng học tập <br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-indigo-400">
              Chất lượng cao
            </span>
          </h1>
          <p className="text-slate-400 text-lg leading-relaxed">
            Đăng nhập để truy cập lộ trình học tập cá nhân hóa, ngân hàng câu hỏi trắc nghiệm và trợ lý AI thông minh hỗ trợ 24/7.
          </p>
        </div>

        <div className="relative z-10 text-slate-500 text-sm font-medium">
          &copy; 2026 MedEd Hub Platform.
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-5/12 bg-white dark:bg-slate-800 flex flex-col items-center justify-center p-8 lg:p-16 relative shadow-2xl shadow-slate-200 dark:shadow-slate-900/50 z-20">
        <div className="absolute top-8 right-8 flex items-center gap-2">
          <ThemeToggle />
        </div>
        <div className="lg:hidden absolute top-8 left-8 flex items-center gap-2">
          <div className="bg-blue-600 p-2 rounded-lg">
            <svg className="text-white w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <span className="font-bold text-xl text-slate-900 dark:text-slate-200">MedEd Hub</span>
        </div>

        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <h2 className="text-3xl font-bold text-slate-900 dark:text-slate-100 mb-3">Đăng nhập</h2>
            <p className="text-slate-500 dark:text-slate-400 text-sm min-h-5 leading-5 overflow-hidden text-ellipsis whitespace-nowrap">
              {loginTab === 'student' ? 'Chào mừng sinh viên quay trở lại!' : 'Chào mừng cán bộ quay trở lại!'}
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm rounded-xl">
              {error}
            </div>
          )}

          <div className="mb-6 rounded-2xl bg-slate-50 dark:bg-slate-700/50 border border-slate-200 dark:border-slate-600 p-1 flex">
            <button
              type="button"
              onClick={() => setLoginTab('student')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-extrabold transition-all ${
                loginTab === 'student'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-600'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              aria-pressed={loginTab === 'student'}
            >
              Sinh viên
            </button>
            <button
              type="button"
              onClick={() => setLoginTab('staff')}
              className={`flex-1 py-2.5 rounded-xl text-sm font-extrabold transition-all ${
                loginTab === 'staff'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-600'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
              aria-pressed={loginTab === 'staff'}
            >
              Cán bộ
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 ml-1">
                {loginTab === 'student' ? 'Mã số sinh viên' : 'Mã số cán bộ'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  </svg>
                </div>
                <input
                  type="text"
                  id="mssv"
                  required
                  value={mssv}
                  onChange={(e) => setMssv(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-900 dark:text-slate-100 text-sm rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-offset-2 dark:focus:ring-offset-slate-800 block pl-12 p-3.5 transition-all font-semibold placeholder:font-normal placeholder-slate-400 dark:placeholder-slate-500"
                  placeholder={loginTab === 'student' ? 'Ví dụ: SV0001' : 'Ví dụ: CB0001'}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2 ml-1">Mật khẩu</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <svg className="h-5 w-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-900 dark:text-slate-100 text-sm rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:border-blue-500 dark:focus:border-blue-400 focus:ring-offset-2 dark:focus:ring-offset-slate-800 block pl-12 p-3.5 pr-12 transition-all font-semibold placeholder:font-normal placeholder-slate-400 dark:placeholder-slate-500"
                  placeholder="••••••••"
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center cursor-pointer text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                >
                  <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {showPassword ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    )}
                  </svg>
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 dark:focus-visible:ring-blue-500/50 font-bold rounded-2xl text-sm px-5 py-4 text-center shadow-lg shadow-blue-500/30 transition-all active:scale-[0.98] flex items-center justify-center gap-2 disabled:opacity-80 disabled:cursor-wait"
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span>Đang xác thực...</span>
                </>
              ) : (
                <>
                  <span>Đăng nhập</span>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                  </svg>
                </>
              )}
            </button>
          </form>

          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 text-center leading-relaxed">
            Thông tin tài khoản được quản lý bởi hệ thống nhà trường. Vui lòng liên hệ quản trị viên nếu quên mật khẩu.
          </p>

            <div className="relative flex py-2 items-center my-6">
            <div className="flex-grow border-t border-slate-200 dark:border-slate-600"></div>
            <span className="flex-shrink-0 mx-4 text-slate-400 dark:text-slate-500 text-xs font-semibold uppercase">
              Hoặc đăng nhập bằng Google
            </span>
            <div className="flex-grow border-t border-slate-200 dark:border-slate-600"></div>
          </div>

          <a
            href={`${(process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '')}/api/auth/google`}
            className="w-full flex items-center justify-center gap-3 bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:bg-slate-50 dark:hover:bg-slate-600 hover:border-slate-300 dark:hover:border-slate-500 text-slate-700 dark:text-slate-200 font-bold py-3.5 rounded-2xl transition-all duration-200 group shadow-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:focus-visible:ring-blue-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-800"
          >
            <img
              src="https://www.svgrepo.com/show/475656/google-color.svg"
              loading="lazy"
              className="w-6 h-6 group-hover:scale-110 transition-transform"
              alt="Google Logo"
            />
            <span>Đăng nhập bằng Google</span>
          </a>

        </div>
      </div>
    </div>
  )
}
