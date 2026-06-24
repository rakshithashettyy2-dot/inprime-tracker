export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '3rem 1.5rem',
      textAlign: 'center',
    }}>
      {Icon && (
        <div style={{
          width: '72px',
          height: '72px',
          borderRadius: '50%',
          backgroundColor: '#F3E8FF',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.25rem',
        }}>
          <Icon size={32} style={{ color: '#6B21A8' }} />
        </div>
      )}

      <h3 style={{
        fontSize: '1rem',
        fontWeight: '700',
        color: '#3B0764',
        margin: '0 0 0.5rem 0',
      }}>
        {title}
      </h3>

      {description && (
        <p style={{
          fontSize: '0.875rem',
          color: '#9CA3AF',
          margin: '0 0 1.5rem 0',
          maxWidth: '300px',
          lineHeight: '1.5',
        }}>
          {description}
        </p>
      )}

      {actionLabel && onAction && (
        <button
          onClick={onAction}
          style={{
            padding: '0.625rem 1.5rem',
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
          {actionLabel}
        </button>
      )}
    </div>
  )
}