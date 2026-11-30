import { useState, useMemo } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Mail, Key, Eye, EyeOff, Sparkles, AlertCircle } from 'lucide-react'
import { useAuthStore } from './authStore'

export default function AuthView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const isSignInDefault = searchParams.get('mode') === 'signin'

  const [isSignIn, setIsSignIn] = useState(isSignInDefault)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const { signUpWithEmail, signInWithEmail, signInAsGuest, error, clearError } = useAuthStore()

  // Password strength calculation
  const strength = useMemo(() => {
    const len = password.length
    if (len === 0) return { level: 0, label: '8+ Characters', color: 'text-voca-muted' }
    if (len < 6) return { level: 1, label: 'Fragile', color: 'text-voca-danger' }
    if (len < 8) return { level: 2, label: 'Developing', color: 'text-voca-warning' }
    if (len < 12) return { level: 3, label: 'Resonant', color: 'text-voca-primary' }
    return { level: 4, label: 'Mastery level', color: 'text-voca-primary font-bold' }
  }, [password])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLocalError(null)
    clearError()

    if (!email || !password) {
      setLocalError('Please enter both email and password.')
      return
    }

    if (!isSignIn && password.length < 6) {
      setLocalError('Password should be at least 6 characters.')
      return
    }

    try {
      setIsSubmitting(true)
      if (isSignIn) {
        await signInWithEmail(email, password)
      } else {
        await signUpWithEmail(email, password)
      }
      navigate('/dashboard')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed'
      if (msg.includes('network-request-failed')) {
        setLocalError('Network connection to auth server failed. You can enter instantly using Guest / Judge Demo below.')
      } else {
        setLocalError(msg)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleGuestDemo = async () => {
    setLocalError(null)
    clearError()
    try {
      setIsSubmitting(true)
      await signInAsGuest()
    } catch {
      // Graceful local demo
    } finally {
      setIsSubmitting(false)
      navigate('/dashboard')
    }
  }

  return (
    <div className="bg-voca-canvas text-voca-ink flex-1 min-h-[100dvh] h-[100dvh] flex flex-col justify-between px-5 sm:px-8 py-6 sm:py-8 max-w-md w-full mx-auto select-none overflow-y-auto">
      {/* ========================================================= */}
      {/* TOP SECTION: Header & Inputs (Comfortable Breathing Room) */}
      {/* ========================================================= */}
      <div className="flex flex-col flex-1 min-h-0 justify-start">
        {/* Top Navigation */}
        <div className="flex items-center justify-between shrink-0">
          <button
            onClick={() => navigate('/')}
            className="w-10 h-10 rounded-lg flex items-center justify-center bg-voca-subtle hover:bg-voca-surface-high transition-colors active:scale-95 text-voca-ink cursor-pointer"
            type="button"
            aria-label="Return to previous screen"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-10 h-10" />
        </div>

        {/* Editorial Header */}
        <div className="mt-5 sm:mt-7 mb-6 sm:mb-8 flex flex-col gap-1.5 shrink-0">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-voca-ink tracking-tight leading-tight">
            {isSignIn ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="text-sm text-voca-muted font-body">
            {isSignIn ? 'Continue your deliberate vocal practice.' : 'Step into your deliberate vocal practice.'}
          </p>
        </div>

        {/* Error Notification */}
        {(localError || error) && (
          <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-voca-danger/20 text-voca-danger text-xs leading-relaxed flex items-start gap-2.5 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{localError || error}</span>
          </div>
        )}

        {/* Form Inputs (Spaced out with comfortable touch targets) */}
        <form id="auth-form" onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
          {/* Email Input */}
          <div className="flex flex-col gap-2">
            <label className="text-xs font-bold text-voca-ink font-display" htmlFor="email-field">
              Email address
            </label>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-voca-muted pointer-events-none flex items-center">
                <Mail className="w-4 h-4" />
              </span>
              <input
                id="email-field"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="speaker@domain.com"
                className="w-full h-13 pl-11 pr-4 rounded-2xl bg-voca-surface text-voca-ink text-sm border border-voca-border placeholder:text-voca-muted-subtle/60 outline-none transition-all focus:border-voca-tangerine focus:shadow-[0_0_0_3px_rgba(244,123,69,0.2)] shadow-xs"
              />
            </div>
          </div>

          {/* Password Input */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-voca-ink font-display" htmlFor="password-field">
                Password
              </label>
              {!isSignIn && (
                <span className={`text-[10px] uppercase tracking-wider font-display ${strength.color}`}>
                  {strength.label}
                </span>
              )}
            </div>
            <div className="relative flex items-center">
              <span className="absolute left-4 text-voca-muted pointer-events-none flex items-center">
                <Key className="w-4 h-4" />
              </span>
              <input
                id="password-field"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-13 pl-11 pr-11 rounded-2xl bg-voca-surface text-voca-ink text-sm border border-voca-border placeholder:text-voca-muted-subtle/60 outline-none transition-all focus:border-voca-tangerine focus:shadow-[0_0_0_3px_rgba(244,123,69,0.2)] shadow-xs"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3.5 w-8 h-8 flex items-center justify-center text-voca-muted hover:text-voca-ink cursor-pointer"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Password Strength Meter (Sign-up only) */}
            {!isSignIn && (
              <div className="flex items-center gap-1.5 pt-1.5 px-1">
                {[1, 2, 3, 4].map((step) => (
                  <div
                    key={step}
                    className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                      strength.level >= step ? 'bg-voca-tangerine' : 'bg-voca-surface-high'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </form>
      </div>

      {/* ========================================================= */}
      {/* BOTTOM SECTION: Actions Pushed Cleanly to the Lower View  */}
      {/* ========================================================= */}
      <div className="mt-auto space-y-3.5 pt-6 shrink-0">
        {/* Submit Action */}
        <button
          form="auth-form"
          type="submit"
          disabled={isSubmitting}
          className="w-full h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
        >
          <span>{isSubmitting ? 'Please wait...' : isSignIn ? 'Sign in' : 'Continue'}</span>
          <ArrowRight className="w-4 h-4" />
        </button>

        {/* Divider */}
        <div className="relative flex items-center justify-center py-1">
          <div className="w-full h-[1px] bg-voca-border" />
          <span className="absolute px-3 bg-voca-canvas text-[10px] font-bold text-voca-muted uppercase tracking-widest font-display">
            or try instantly
          </span>
        </div>

        {/* Demo / Guest Access Button */}
        <button
          onClick={handleGuestDemo}
          disabled={isSubmitting}
          type="button"
          className="w-full h-12 sm:h-13 px-6 rounded-xl bg-voca-surface hover:bg-voca-surface-high border border-voca-border text-voca-ink font-display font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-2xs transition-all active:scale-[0.99] cursor-pointer"
        >
          <Sparkles className="w-4 h-4 text-voca-tangerine" />
          <span>Enter as Guest / Judge Demo</span>
        </button>

        {/* Switch Sign-in / Sign-up Mode */}
        <div className="flex items-center justify-center gap-1.5 text-center text-xs sm:text-sm pt-1">
          <span className="text-voca-muted">
            {isSignIn ? "Don't have an account?" : 'Already have an account?'}
          </span>
          <button
            type="button"
            onClick={() => {
              setIsSignIn(!isSignIn)
              setLocalError(null)
              clearError()
            }}
            className="font-bold text-voca-primary hover:underline cursor-pointer font-display"
          >
            {isSignIn ? 'Create account' : 'Sign in'}
          </button>
        </div>

        {/* Compliance / Privacy Footnote */}
        <p className="text-[10px] text-voca-muted-subtle text-center leading-relaxed max-w-xs mx-auto pt-1">
          By continuing, you agree to Voca's Terms of Service and Privacy Policy. Audio recordings stay private on your device by default.
        </p>
      </div>
    </div>
  )
}
