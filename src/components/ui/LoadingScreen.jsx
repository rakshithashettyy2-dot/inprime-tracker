export default function LoadingScreen() {
  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#3B0764',
    }}>
      {/* Logo */}
      <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
        <h1 style={{
          color: 'white',
          fontSize: '2rem',
          fontWeight: '800',
          letterSpacing: '-0.02em',
          margin: 0,
        }}>
          InPrime Finserv
        </h1>
        <p style={{
          color: '#C084FC',
          fontSize: '0.875rem',
          marginTop: '0.5rem',
          fontWeight: '500',
          letterSpacing: '0.05em',
        }}>
          BTL & Collateral Tracker
        </p>
      </div>

      {/* Spinner */}
      <div style={{ position: 'relative', width: '56px', height: '56px' }}>
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          border: '3px solid rgba(192, 132, 252, 0.2)',
          position: 'absolute',
        }} />
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '50%',
          border: '3px solid transparent',
          borderTopColor: '#C084FC',
          position: 'absolute',
          animation: 'spin 0.8s linear infinite',
        }} />
        <style>{`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
        `}</style>
      </div>

      {/* Tagline */}
      <p style={{
        color: '#7C3AED',
        fontSize: '0.75rem',
        marginTop: '2rem',
        letterSpacing: '0.1em',
        textTransform: 'uppercase',
      }}>
        Loading your workspace...
      </p>
    </div>
  )
}