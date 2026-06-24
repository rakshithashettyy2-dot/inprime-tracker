import { useNavigate } from 'react-router-dom'
import { Lock, LogOut, ArrowRight } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'

export default function NotAuthorized() {
  const navigate = useNavigate()
  const { role } = useRole()

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  function handleDashboard() {
    if (role === 'hq_admin') navigate('/hq/dashboard')
    else if (role === 'area_officer') navigate('/area/stock')
    else navigate('/login')
  }

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FAF5FF',
      padding: '2rem',
      textAlign: 'center',
    }}>
      {/* Lock icon circle */}
      <div style={{
        width: '96px',
        height: '96px',
        borderRadius: '50%',
        backgroundColor: '#F3E8FF',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: '1.5rem',
        border: '3px solid #E9D5FF',
      }}>
        <Lock size={40} style={{ color: '#6B21A8' }} />
      </div>

      {/* 403 */}
      <h1 style={{
        fontSize: '5rem',
        fontWeight: '900',
        color: '#6B21A8',
        margin: '0',
        lineHeight: '1',
        letterSpacing: '-0.04em',
      }}>
        403
      </h1>

      {/* Heading */}
      <h2 style={{
        fontSize: '1.5rem',
        fontWeight: '700',
        color: '#3B0764',
        margin: '0.75rem 0 0.5rem',
      }}>
        Access Denied
      </h2>

      {/* Message */}
      <p style={{
        fontSize: '0.9rem',
        color: '#6B7280',
        maxWidth: '360px',
        lineHeight: '1.6',
        margin: '0 0 2rem',
      }}>
        You do not have permission to view this page.
        Please contact your administrator.
      </p>

      {/* Buttons */}
      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={handleDashboard}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.625rem 1.25rem',
            backgroundColor: '#6B21A8',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            fontSize: '0.875rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'background-color 0.2s',
          }}
          onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
          <ArrowRight size={16} /> Go to Dashboard
        </button>

        <button onClick={handleLogout}
          style={{
            display: 'flex', alignItems: 'center', gap: '0.5rem',
            padding: '0.625rem 1.25rem',
            backgroundColor: 'white',
            color: '#6B21A8',
            border: '2px solid #6B21A8',
            borderRadius: '0.5rem',
            fontSize: '0.875rem',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => { e.currentTarget.style.backgroundColor = '#F3E8FF' }}
          onMouseLeave={e => { e.currentTarget.style.backgroundColor = 'white' }}>
          <LogOut size={16} /> Logout
        </button>
      </div>

      {/* Decorative bottom */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0,
        height: '4px',
        background: 'linear-gradient(90deg, #3B0764, #6B21A8, #A855F7)',
      }} />
    </div>
  )
}