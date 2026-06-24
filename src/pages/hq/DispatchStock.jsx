import { useState, useEffect } from 'react'
import { Download, Trash2, Send, Plus, X } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import DataTable from '../../components/ui/DataTable'
import { useToast } from '../../components/ui/Toast'

export default function DispatchStock() {
  const showToast = useToast()
  const [offices, setOffices] = useState([])
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [officeStock, setOfficeStock] = useState({})
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  const today = new Date().toISOString().split('T')[0]
  const thisMonth = today.slice(0, 7)

  const [selectedOffice, setSelectedOffice] = useState('')
  const [dispatchDate, setDispatchDate] = useState(today)
  const [dispatchType, setDispatchType] = useState('Non-Request')
  const [notes, setNotes] = useState('')
  const [rows, setRows] = useState([{ item_id: '', quantity: '' }])

  const [dateFrom, setDateFrom] = useState(thisMonth + '-01')
  const [dateTo, setDateTo] = useState(today)
  const [typeFilter, setTypeFilter] = useState('')

  useEffect(() => { fetchAll() }, [])

  async function fetchAll() {
    setLoading(true)
    const [offRes, itemRes, disRes] = await Promise.all([
      supabase.from('area_offices').select('*').eq('is_active', true).order('name'),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('hq_dispatches')
        .select('*, area_offices(name, state), collateral_items(name)')
        .order('dispatch_date', { ascending: false }),
    ])
    setOffices(offRes.data || [])
    setItems(itemRes.data || [])
    setDispatches(disRes.data || [])
    setLoading(false)
  }

  async function fetchOfficeStock(officeId) {
    if (!officeId) { setOfficeStock({}); return }
    const [disRes, actRes] = await Promise.all([
      supabase.from('hq_dispatches').select('*').eq('area_office_id', officeId),
      supabase.from('btl_activities').select('*').eq('area_office_id', officeId),
    ])
    const disps = disRes.data || []
    const acts = actRes.data || []
    const stock = {}
    items.forEach(item => {
      const received = disps.filter(d => d.item_id === item.id).reduce((s, d) => s + d.quantity, 0)
      const used = acts.reduce((s, a) => s + Number((a.items_distributed || {})[item.id] || 0), 0)
      stock[item.id] = received - used
    })
    setOfficeStock(stock)
  }

  async function handleOfficeChange(officeId) {
    setSelectedOffice(officeId)
    await fetchOfficeStock(officeId)
  }

  function addRow() {
    setRows(r => [...r, { item_id: '', quantity: '' }])
  }

  function removeRow(index) {
    setRows(r => r.filter((_, i) => i !== index))
  }

  function updateRow(index, field, value) {
    setRows(r => r.map((row, i) => i === index ? { ...row, [field]: value } : row))
  }

  function getAvailableItems(currentIndex) {
    const selectedIds = rows.map((r, i) => i !== currentIndex ? r.item_id : null).filter(Boolean)
    return items.filter(item => !selectedIds.includes(item.id))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (!selectedOffice) { showToast('Please select an office', 'error'); return }
    const validRows = rows.filter(r => r.item_id && Number(r.quantity) > 0)
    if (validRows.length === 0) { showToast('Add at least one item with quantity', 'error'); return }

    setSubmitting(true)
    const office = offices.find(o => o.id === selectedOffice)
    const insertRows = validRows.map(r => ({
      area_office_id: selectedOffice,
      item_id: r.item_id,
      quantity: Number(r.quantity),
      dispatch_date: dispatchDate,
      dispatch_type: dispatchType,
      notes: notes || null,
    }))

    const { error } = await supabase.from('hq_dispatches').insert(insertRows)
    if (error) showToast('Failed: ' + error.message, 'error')
    else {
      showToast(`${validRows.length} item(s) dispatched to ${office?.name}`, 'success')
      setSelectedOffice('')
      setRows([{ item_id: '', quantity: '' }])
      setNotes('')
      setDispatchDate(today)
      setDispatchType('Non-Request')
      setOfficeStock({})
      fetchAll()
    }
    setSubmitting(false)
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this dispatch record?')) return
    const { error } = await supabase.from('hq_dispatches').delete().eq('id', id)
    if (error) showToast('Delete failed', 'error')
    else { showToast('Record deleted', 'info'); fetchAll() }
  }

  const monthDispatches = dispatches.filter(d => d.dispatch_date?.startsWith(thisMonth))
  const itemTotals = items.map(item => ({
    ...item,
    total: monthDispatches.filter(d => d.item_id === item.id).reduce((s, d) => s + d.quantity, 0)
  }))

  const filtered = dispatches.filter(d => {
    const dateOk = d.dispatch_date >= dateFrom && d.dispatch_date <= dateTo
    const typeOk = !typeFilter || d.dispatch_type === typeFilter
    return dateOk && typeOk
  })
  const totalQty = filtered.reduce((s, d) => s + d.quantity, 0)

  const tableData = [
    ...filtered.map(d => ({
      id: d.id,
      office: d.area_offices?.name || '—',
      state: d.area_offices?.state || '—',
      item: d.collateral_items?.name || '—',
      quantity: d.quantity,
      type: d.dispatch_type || 'Non-Request',
      date: d.dispatch_date,
      notes: d.notes || '—',
    })),
    { id: '__total__', office: 'TOTAL', state: '', item: '', quantity: totalQty, type: '', date: '', notes: '' }
  ]

  const columns = [
    { key: 'office', label: 'Office Name' },
    { key: 'state', label: 'State' },
    { key: 'item', label: 'Item' },
    { key: 'quantity', label: 'Quantity', render: (v, row) => <span className={row.id === '__total__' ? 'font-bold text-purple-900' : ''}>{v}</span> },
    { key: 'type', label: 'Dispatch Type', render: v => v ? (
      <span className="px-2 py-0.5 rounded-full text-xs font-medium"
        style={{ backgroundColor: v === 'Against Request' ? '#DCFCE7' : '#F3E8FF', color: v === 'Against Request' ? '#16a34a' : '#6B21A8' }}>
        {v}
      </span>
    ) : null },
    { key: 'date', label: 'Dispatch Date' },
    { key: 'notes', label: 'Notes' },
    { key: 'id', label: 'Actions', render: (v, row) => row.id === '__total__' ? null : (
      <button onClick={() => handleDelete(v)}
        className="p-1.5 rounded-lg text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors">
        <Trash2 size={14} />
      </button>
    )},
  ]

  function exportExcel() {
    const exportRows = filtered.map(d => ({
      'Office Name': d.area_offices?.name,
      'State': d.area_offices?.state,
      'Item': d.collateral_items?.name,
      'Quantity': d.quantity,
      'Dispatch Type': d.dispatch_type || 'Non-Request',
      'Dispatch Date': d.dispatch_date,
      'Notes': d.notes || '',
    }))
    exportRows.push({ 'Office Name': 'TOTAL', 'Quantity': totalQty })
    const ws = XLSX.utils.json_to_sheet(exportRows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Dispatches')
    XLSX.writeFile(wb, `InPrime_Dispatches_${dateFrom}_to_${dateTo}.xlsx`)
  }

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
  const focusStyle = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Dispatch Form */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold text-lg flex items-center gap-2">
              <Send size={18} /> Dispatch Collateral to Area Office
            </h2>
            <p className="text-purple-300 text-xs mt-0.5">Dispatch multiple items in one go</p>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-5">

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Office */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Area Office *</label>
                <select value={selectedOffice} onChange={e => handleOfficeChange(e.target.value)}
                  className={inputClass} {...focusStyle}>
                  <option value="">Select office...</option>
                  {offices.map(o => (
                    <option key={o.id} value={o.id}>{o.name} — {o.state}</option>
                  ))}
                </select>
              </div>

              {/* Dispatch Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dispatch Type *</label>
                <select value={dispatchType} onChange={e => setDispatchType(e.target.value)}
                  className={inputClass} {...focusStyle}>
                  <option value="Non-Request">Non-Request</option>
                  <option value="Against Request">Against Request</option>
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Dispatch Date</label>
                <input type="date" value={dispatchDate}
                  onChange={e => setDispatchDate(e.target.value)}
                  className={inputClass} {...focusStyle} />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
                <input value={notes} onChange={e => setNotes(e.target.value)}
                  placeholder="Any remarks..."
                  className={inputClass} {...focusStyle} />
              </div>
            </div>

            {/* Office existing stock */}
            {selectedOffice && Object.keys(officeStock).length > 0 && (
              <div className="rounded-xl p-4 border border-purple-100" style={{ backgroundColor: '#FAF5FF' }}>
                <p className="text-xs font-semibold text-purple-700 mb-3">
                  📦 Current Stock at {offices.find(o => o.id === selectedOffice)?.name}
                </p>
                <div className="flex flex-wrap gap-2">
                  {items.map(item => (
                    <div key={item.id} className="px-3 py-1.5 rounded-lg text-xs font-medium"
                      style={{
                        backgroundColor: (officeStock[item.id] || 0) < 10 ? '#FEE2E2' : '#F3E8FF',
                        color: (officeStock[item.id] || 0) < 10 ? '#DC2626' : '#6B21A8'
                      }}>
                      {item.name}: <strong>{officeStock[item.id] || 0}</strong>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Multi-item rows */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium text-gray-700">Items to Dispatch *</label>
                <button type="button" onClick={addRow}
                  disabled={rows.length >= items.length}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all disabled:opacity-40"
                  style={{ borderColor: '#6B21A8', color: '#6B21A8' }}
                  onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#F3E8FF' }}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                  <Plus size={13} /> Add Item
                </button>
              </div>
              <div className="space-y-3">
                {rows.map((row, index) => (
                  <div key={index} className="flex gap-3 items-start">
                    <div className="flex-1">
                      <select value={row.item_id}
                        onChange={e => updateRow(index, 'item_id', e.target.value)}
                        className={inputClass} {...focusStyle}>
                        <option value="">Select item...</option>
                        {getAvailableItems(index).map(item => (
                          <option key={item.id} value={item.id}>
                            {item.name}{selectedOffice && officeStock[item.id] !== undefined
                              ? ` (has: ${officeStock[item.id]})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="w-32">
                      <input type="text" inputMode="numeric" value={row.quantity}
                        onChange={e => { const v = e.target.value; if (v === '' || /^\d+$/.test(v)) updateRow(index, 'quantity', v) }}
                        placeholder="Qty" className={inputClass} {...focusStyle} />
                    </div>
                    {rows.length > 1 && (
                      <button type="button" onClick={() => removeRow(index)}
                        className="mt-1 p-2 rounded-lg text-red-400 hover:bg-red-50 transition-colors">
                        <X size={16} />
                      </button>
                    )}
                  </div>
                ))}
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
                  : <Send size={15} />}
                {submitting ? 'Dispatching...' : 'Dispatch Stock'}
              </button>
            </div>
          </form>
        </div>

        {/* Summary Cards */}
        <div>
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
            This Month — Items Dispatched
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
            {itemTotals.map(item => (
              <div key={item.id} className="bg-white rounded-xl p-4 shadow-sm text-center"
                style={{ borderTop: '3px solid #6B21A8' }}>
                <div className="text-2xl font-bold" style={{ color: '#3B0764' }}>{item.total}</div>
                <div className="text-xs text-gray-500 mt-1 leading-tight">{item.name}</div>
              </div>
            ))}
          </div>
        </div>

        {/* History Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700">Dispatch History</h3>
            <div className="flex flex-wrap items-center gap-3">
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none">
                <option value="">All Types</option>
                <option value="Against Request">Against Request</option>
                <option value="Non-Request">Non-Request</option>
              </select>
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <label>From:</label>
                <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                  className="px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none" />
                <label>To:</label>
                <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                  className="px-2 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none" />
              </div>
              <button onClick={exportExcel}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
                style={{ backgroundColor: '#6B21A8' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                <Download size={14} /> Export Excel
              </button>
            </div>
          </div>
          <DataTable columns={columns} data={tableData} loading={loading}
            searchable searchPlaceholder="Search dispatches..." />
        </div>

      </div>
    </Layout>
  )
}