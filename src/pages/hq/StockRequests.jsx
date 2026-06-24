import { useState, useEffect, useCallback } from 'react'
import { ShoppingCart, CheckCircle, XCircle, Clock } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function StockRequests() {
  const showToast = useToast()
  const [requests, setRequests] = useState([])
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('pending')
  const [actioningId, setActioningId] = useState(null)
  const [hqNotes, setHqNotes] = useState({})

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [reqRes, itemRes] = await Promise.all([
      supabase.from('stock_requests')
        .select('*, area_offices(name, state), collateral_items(name, unit_cost)')
        .order('created_at', { ascending: false }),
      supabase.from('collateral_items').select('*'),
    ])
    setRequests(reqRes.data || [])
    setItems(itemRes.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleAction(req, actionType) {
    setActioningId(req.id)
    const hqNote = hqNotes[req.id] || ''

    const { error: updateError } = await supabase.from('stock_requests').update({
      status: actionType,
      hq_note: hqNote || null,
      actioned_at: new Date().toISOString(),
    }).eq('id', req.id)

    if (updateError) {
      showToast(updateError.message, 'error')
      setActioningId(null)
      return
    }

    if (actionType === 'approved') {
      const { error: dispatchError } = await supabase.from('hq_dispatches').insert([{
        area_office_id: req.area_office_id,
        item_id: req.item_id,
        quantity: req.quantity_requested,
        dispatch_date: new Date().toISOString().split('T')[0],
        notes: `Auto-dispatched from approved stock request. ${hqNote}`.trim(),
      }])
      if (dispatchError) showToast('Approved but dispatch failed: ' + dispatchError.message, 'error')
      else showToast(`✅ Approved & dispatched ${req.quantity_requested} units to ${req.area_offices?.name}`, 'success')
    } else {
      showToast('Request rejected', 'info')
    }

    setActioningId(null)
    fetchData()
  }

  const filtered = requests.filter(r => statusFilter === 'all' || r.status === statusFilter)
  const pendingCount = requests.filter(r => r.status === 'pending').length

  function statusBadge(status) {
    const styles = {
      pending:  { backgroundColor: '#FEF9C3', color: '#CA8A04' },
      approved: { backgroundColor: '#DCFCE7', color: '#16A34A' },
      rejected: { backgroundColor: '#FEE2E2', color: '#DC2626' },
    }
    const icons = { pending: Clock, approved: CheckCircle, rejected: XCircle }
    const Icon = icons[status]
    return (
      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
        style={styles[status]}>
        <Icon size={12} /> {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    )
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3"
            style={{ backgroundColor: '#3B0764' }}>
            <div>
              <h2 className="text-white font-semibold flex items-center gap-2">
                <ShoppingCart size={18} /> Stock Requests
              </h2>
              <p className="text-purple-300 text-xs mt-0.5">
                {pendingCount} pending request{pendingCount !== 1 ? 's' : ''}
              </p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {['pending', 'approved', 'rejected', 'all'].map(s => (
                <button key={s} onClick={() => setStatusFilter(s)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all capitalize"
                  style={{
                    backgroundColor: statusFilter === s ? 'white' : 'rgba(255,255,255,0.1)',
                    color: statusFilter === s ? '#6B21A8' : 'white'
                  }}>
                  {s}
                  {s === 'pending' && pendingCount > 0 && (
                    <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-white text-xs"
                      style={{ backgroundColor: '#dc2626' }}>{pendingCount}</span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center text-gray-400">
              No {statusFilter === 'all' ? '' : statusFilter} requests
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filtered.map((r) => (
                <div key={r.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    {/* Left info */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-gray-800">{r.area_offices?.name}</span>
                        <span className="text-xs text-gray-400">{r.area_offices?.state}</span>
                        {statusBadge(r.status)}
                      </div>
                      <p className="text-sm text-gray-600">
                        <span className="font-medium">{r.collateral_items?.name}</span>
                        {' — '}{r.quantity_requested} units requested
                      </p>
                      {r.request_note && (
                        <p className="text-xs text-gray-400 italic">"{r.request_note}"</p>
                      )}
                      <p className="text-xs text-gray-400">{r.created_at?.split('T')[0]}</p>
                      {r.hq_note && r.status !== 'pending' && (
                        <p className="text-xs text-purple-600">HQ note: {r.hq_note}</p>
                      )}
                    </div>

                    {/* Right actions — only for pending */}
                    {r.status === 'pending' && (
                      <div className="flex flex-col gap-2 min-w-48">
                        <input
                          value={hqNotes[r.id] || ''}
                          onChange={e => setHqNotes(n => ({ ...n, [r.id]: e.target.value }))}
                          placeholder="Add note (optional)..."
                          className="px-3 py-2 border border-gray-200 rounded-lg text-xs focus:outline-none"
                          onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                          onBlur={e => e.target.style.boxShadow = ''}
                        />
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAction(r, 'approved')}
                            disabled={actioningId === r.id}
                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-white transition-all disabled:opacity-50"
                            style={{ backgroundColor: '#16a34a' }}
                            onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#15803d' }}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#16a34a'}>
                            {actioningId === r.id
                              ? <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              : <CheckCircle size={12} />}
                            Approve & Dispatch
                          </button>
                          <button
                            onClick={() => handleAction(r, 'rejected')}
                            disabled={actioningId === r.id}
                            className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-semibold text-white transition-all disabled:opacity-50"
                            style={{ backgroundColor: '#dc2626' }}
                            onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#b91c1c' }}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = '#dc2626'}>
                            <XCircle size={12} /> Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  )
}