import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Mail, Lock, Eye, EyeOff, CheckCircle } from 'lucide-react'
import { supabase, getCurrentUserProfile } from '../../lib/supabase'

export default function Login() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(e) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })

    if (signInError) {
      setError(signInError.message)
      setLoading(false)
      return
    }

    const profile = await getCurrentUserProfile()

    if (!profile) {
      setError('Could not load your profile. Please contact admin.')
      setLoading(false)
      return
    }

    if (profile.role === 'hq_admin') navigate('/hq/dashboard')
    else navigate('/area/stock')
  }

  const features = [
    'Welcome to InPrime Finserv BTL Tracking',
    'BTL activity logging and analytics and complete collateral management',
  ]

  return (
    <div className="min-h-screen flex">
      {/* Left Panel */}
      <div className="hidden md:flex md:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{ background: 'linear-gradient(135deg, #3B0764 0%, #6B21A8 100%)' }}>

        {/* Geometric decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full opacity-10" style={{ backgroundColor: '#A855F7' }} />
          <div className="absolute bottom-0 -left-20 w-80 h-80 rounded-full opacity-10" style={{ backgroundColor: '#7C3AED' }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rounded-full opacity-5" style={{ backgroundColor: '#F3E8FF' }} />
        </div>

        <div className="relative z-10">
          
          <div className="text-white font-bold text-4xl tracking-tight">InPrime Finserv</div>
          <div className="text-purple-200 text-lg mt-2 font-medium">BTL & Collateral Tracker</div>
        </div>

        <div className="relative z-10 space-y-4">
          {features.map((f, i) => (
            <div key={i} className="flex items-start gap-3">
              <CheckCircle size={20} className="text-purple-300 flex-shrink-0 mt-0.5" />
              <span className="text-purple-100 text-sm">{f}</span>
            </div>
          ))}
        </div>

        <div className="relative z-10 text-purple-300 text-xs">
          © 2026 InPrime Finserv. All rights reserved.
        </div>
      </div>

      {/* Right Panel */}
      <div className="w-full md:w-1/2 flex items-center justify-center p-8 bg-white">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
          <div className="md:hidden text-center mb-8">
            <div className="font-bold text-2xl" style={{ color: '#3B0764' }}>InPrime Finserv</div>
            <div className="text-gray-500 text-sm mt-1">BTL & Collateral Tracker</div>
          </div>

          <h2 className="text-3xl font-bold" style={{ color: '#3B0764' }}>Welcome Back</h2>
          <p className="text-gray-500 mt-2 mb-8">Sign in to your account</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@inprimefinserv.com"
                  className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none transition-all"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none transition-all"
                  onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                  onBlur={e => e.target.style.boxShadow = ''}
                />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="text-red-500 text-sm bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-lg text-white font-semibold text-sm transition-all duration-200 flex items-center justify-center gap-2"
              style={{ backgroundColor: loading ? '#7C3AED' : '#6B21A8' }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.backgroundColor = '#3B0764' }}
              onMouseLeave={e => { if (!loading) e.currentTarget.style.backgroundColor = '#6B21A8' }}
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Signing in...
                </>
              ) : 'Sign In'}
            </button>
          </form>

          <p className="text-center text-xs text-gray-400 mt-8">
            Having trouble? Contact your administrator.
          </p>
        </div>
      </div>
    </div>
  )
}