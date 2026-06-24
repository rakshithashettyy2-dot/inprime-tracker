import { useState, useEffect, useCallback } from 'react'
import { ShoppingCart, Clock, CheckCircle, XCircle, Plus } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function StockRequest() {
  const { areaOfficeId } = useRole()
  const showToast = useToast()

  const [items, setItems] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [itemId, setItemId] = useState('')
  const [quantity, setQuantity] = useState('')
  const [note, setNote] = useState('')

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [itemRes, reqRes] = await Promise.all([
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('stock_requests')
        .select('*, collateral_items(name)')
        .eq('area_office_id', areaOfficeId)
        .order('created_at', { ascending: false }),
    ])
    setItems(itemRes.data || [])
    setRequests(reqRes.data || [])
    setLoading(false)
  }, [areaOfficeId])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleSubmit(e) {
    e.preventDefault()
    if (!itemId) { showToast('Please select an item', 'error'); return }
    if (!quantity || Number(quantity) < 1) { showToast('Enter a valid quantity', 'error'); return }
    setSubmitting(true)
    const { error } = await supabase.from('stock_requests').insert([{
      area_office_id: areaOfficeId,
      item_id: itemId,
      quantity_requested: Number(quantity),
      request_note: note || null,
      status: 'pending',
    }])
    if (error) showToast(error.message, 'error')
    else {
      showToast('Stock request submitted! HQ will review it.', 'success')
      setItemId('')
      setQuantity('')
      setNote('')
      fetchData()
    }
    setSubmitting(false)
  }

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
  const focusStyle = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  function statusBadge(status) {
    const styles = {
      pending:  { backgroundColor: '#FEF9C3', color: '#CA8A04' },
      approved: { backgroundColor: '#DCFCE7', color: '#16A34A' },
      rejected: { backgroundColor: '#FEE2E2', color: '#DC2626' },
    }
    const icons = { pending: Clock, approved: CheckCircle, rejected: XCircle }
    const Icon = icons[status]
    return (
      <span className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold w-fit"
        style={styles[status]}>
        <Icon size={12} /> {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    )
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <ShoppingCart size={18} /> Request Stock from HQ
            </h2>
            <p className="text-purple-300 text-xs mt-0.5">HQ will approve or reject your request</p>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Collateral Item *</label>
                <select value={itemId} onChange={e => setItemId(e.target.value)}
                  className={inputClass} {...focusStyle}>
                  <option value="">Select item...</option>
                  {items.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Quantity Needed *</label>
                <input
                  type="text" inputMode="numeric" value={quantity}
                  onChange={e => { const v = e.target.value; if (v === '' || /^\d+$/.test(v)) setQuantity(v) }}
                  placeholder="e.g. 100" className={inputClass} {...focusStyle} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Note (optional)</label>
                <input value={note} onChange={e => setNote(e.target.value)}
                  placeholder="Reason for request..." className={inputClass} {...focusStyle} />
              </div>
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={submitting}
                className="px-6 py-2.5 rounded-lg text-white font-semibold text-sm flex items-center gap-2 transition-all"
                style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                {submitting
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Plus size={15} />}
                {submitting ? 'Submitting...' : 'Submit Request'}
              </button>
            </div>
          </form>
        </div>

        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold">My Stock Requests</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: '#F3E8FF' }}>
                <tr>
                  {['Date', 'Item', 'Qty Requested', 'Status', 'HQ Note'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i}>{Array.from({ length: 5 }).map((_, j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse" /></td>
                    ))}</tr>
                  ))
                ) : requests.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-10 text-center text-gray-400">No requests submitted yet</td></tr>
                ) : requests.map((r, i) => (
                  <tr key={r.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                    <td className="px-4 py-3">{r.created_at?.split('T')[0]}</td>
                    <td className="px-4 py-3 font-medium">{r.collateral_items?.name}</td>
                    <td className="px-4 py-3">{r.quantity_requested}</td>
                    <td className="px-4 py-3">{statusBadge(r.status)}</td>
                    <td className="px-4 py-3 text-gray-500">{r.hq_note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </Layout>
  )
}