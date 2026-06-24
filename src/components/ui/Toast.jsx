import { createContext, useContext, useState, useCallback } from 'react'
import { CheckCircle, XCircle, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const icons = { success: CheckCircle, error: XCircle, info: Info }
const colors = { success: '#16a34a', error: '#dc2626', info: '#2563eb' }

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])

  const showToast = useCallback((message, type = 'info') => {
    const id = Date.now()
    setToasts(t => [...t, { id, message, type }])
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3000)
  }, [])

  const remove = id => setToasts(t => t.filter(x => x.id !== id))

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
        {toasts.map(({ id, message, type }) => {
          const Icon = icons[type]
          return (
            <div key={id}
              className="flex items-start gap-3 bg-white rounded-lg shadow-lg px-4 py-3 min-w-64 max-w-sm"
              style={{ borderLeft: `4px solid ${colors[type]}`, animation: 'slideIn 0.2s ease-out' }}>
              <style>{`@keyframes slideIn { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }`}</style>
              <Icon size={18} style={{ color: colors[type], flexShrink: 0, marginTop: 1 }} />
              <p className="text-sm text-gray-700 flex-1">{message}</p>
              <button onClick={() => remove(id)} className="text-gray-400 hover:text-gray-600 flex-shrink-0">
                <X size={14} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}