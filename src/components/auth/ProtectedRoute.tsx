import { Navigate, Outlet } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/authStore'
import { RefreshCw } from 'lucide-react'

export default function ProtectedRoute() {
  const { user, initialized } = useAuthStore()

  if (!initialized) {
    return (
      <div className="bg-voca-canvas text-voca-ink min-h-screen min-h-[100dvh] flex flex-col items-center justify-center">
        <div className="relative w-12 h-12 flex items-center justify-center">
          <RefreshCw className="w-8 h-8 text-voca-tangerine animate-spin" />
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
