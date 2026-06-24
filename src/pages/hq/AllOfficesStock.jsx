import { useState, useEffect, useCallback } from 'react'
import { RefreshCw, Download, X, AlertTriangle, TrendingDown, CheckCircle } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import Modal from '../../components/ui/Modal'
import StatCard from '../../components/ui/StatCard'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

const STATES = ['All States', 'Karnataka', 'Rajasthan', 'Haryana', 'Uttar Pradesh', 'Uttarakhand', 'Madhya Pradesh']

function cellStyle(remaining, dispatched) {
  if (dispatched === 0) return { backgroundColor: '#F3F4F6', color: '#9CA3AF' }
  const pct = (remaining / dispatched) * 100
  if (pct > 50) return { backgroundColor: '#DCFCE7', color: '#16A34A' }
  if (pct >= 20) return { backgroundColor: '#FEF9C3', color: '#CA8A04' }
  return { backgroundColor: '#FEE2E2', color: '#DC2626' }
}

export default function AllOfficesStock() {
  const [offices, setOffices] = useState([])
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [activities, setActivities] = useState([])
  const [loading, setLoading] = useState(true)
  const [stateFilter, setStateFilter] = useState('All States')
  const [search, setSearch] = useState('')
  const [selectedOffice, setSelectedOffice] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)

  const today = new Date()
  const [selectedMonth, setSelectedMonth] = useState(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
  )

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [offRes, itemRes, disRes, actRes] = await Promise.all([
      supabase.from('area_offices').select('*').eq('is_active', true).order('name'),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('hq_dispatches').select('*'),
      supabase.from('btl_activities').select('*'),
    ])
    setOffices(offRes.data || [])
    setItems(itemRes.data || [])
    setDispatches(disRes.data || [])
    setActivities(actRes.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  function getStock(officeId, itemId) {
    const dispatched = dispatches
      .filter(d => d.area_office_id === officeId && d.item_id === itemId)
      .reduce((s, d) => s + d.quantity, 0)
    const distributed = activities
      .filter(a => a.area_office_id === officeId)
      .reduce((s, a) => {
        const items_dist = a.items_distributed || {}
        return s + (Number(items_dist[itemId]) || 0)
      }, 0)
    return { dispatched, distributed, remaining: dispatched - distributed }
  }

  function getOfficeHealth(officeId) {
    let critical = 0, low = 0, healthy = 0
    items.forEach(item => {
      const { dispatched, remaining } = getStock(officeId, item.id)
      if (dispatched === 0) return
      const pct = (remaining / dispatched) * 100
      if (pct > 50) healthy++
      else if (pct >= 20) low++
      else critical++
    })
    return { critical, low, healthy }
  }

  const filteredOffices = offices
    .filter(o => stateFilter === 'All States' || o.state === stateFilter)
    .filter(o => o.name.toLowerCase().includes(search.toLowerCase()))

  // Summary cards
  const criticalCount = filteredOffices.filter(o => getOfficeHealth(o.id).critical > 0).length
  const lowCount = filteredOffices.filter(o => {
    const h = getOfficeHealth(o.id)
    return h.critical === 0 && h.low > 0
  }).length
  const healthyCount = filteredOffices.filter(o => {
    const h = getOfficeHealth(o.id)
    return h.critical === 0 && h.low === 0 && h.healthy > 0
  }).length

  // Modal data
  const officeDispatches = selectedOffice
    ? dispatches.filter(d => d.area_office_id === selectedOffice.id).sort((a, b) => new Date(b.dispatch_date) - new Date(a.dispatch_date))
    : []
  const officeActivities = selectedOffice
    ? activities.filter(a => a.area_office_id === selectedOffice.id && a.activity_date?.startsWith(selectedMonth)).sort((a, b) => new Date(b.activity_date) - new Date(a.activity_date))
    : []

  // Timeline chart data for selected office
  const timelineData = selectedOffice ? (() => {
    const days = []
    const daysInMonth = new Date(parseInt(selectedMonth.split('-')[0]), parseInt(selectedMonth.split('-')[1]), 0).getDate()
    let running = dispatches.filter(d => d.area_office_id === selectedOffice.id).reduce((s, d) => s + d.quantity, 0)
    for (let i = 1; i <= daysInMonth; i++) {
      const dateStr = `${selectedMonth}-${String(i).padStart(2, '0')}`
      const used = activities
        .filter(a => a.area_office_id === selectedOffice.id && a.activity_date === dateStr)
        .reduce((s, a) => s + Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0), 0)
      running -= used
      days.push({ day: i, stock: Math.max(0, running) })
    }
    return days
  })() : []

  function exportExcel() {
    const rows = []
    filteredOffices.forEach(office => {
      items.forEach(item => {
        const { dispatched, distributed, remaining } = getStock(office.id, item.id)
        rows.push({
          'Office': office.name,
          'State': office.state,
          'Item': item.name,
          'Dispatched': dispatched,
          'Distributed': distributed,
          'Remaining': remaining,
          'Health %': dispatched > 0 ? `${Math.round((remaining / dispatched) * 100)}%` : 'N/A'
        })
      })
    })
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Stock Status')
    XLSX.writeFile(wb, `InPrime_Stock_${selectedMonth}.xlsx`)
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard title="Critical Stock" value={criticalCount} subtitle="Offices below 20%" icon={AlertTriangle} bgColor="#FFF1F2" />
          <StatCard title="Low Stock" value={lowCount} subtitle="Offices at 20–50%" icon={TrendingDown} bgColor="#FFFBEB" />
          <StatCard title="Healthy Stock" value={healthyCount} subtitle="Offices above 50%" icon={CheckCircle} bgColor="#F0FDF4" />
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm flex flex-wrap gap-3 items-center justify-between">
          <div className="flex flex-wrap gap-3 items-center">
            <select value={stateFilter} onChange={e => setStateFilter(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none">
              {STATES.map(s => <option key={s}>{s}</option>)}
            </select>
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search office name..."
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none w-48" />
            <input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none" />
          </div>
          <div className="flex gap-2">
            <button onClick={fetchData}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-gray-200 text-gray-600 hover:bg-gray-50 transition-all">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button onClick={exportExcel}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
              style={{ backgroundColor: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
              <Download size={14} /> Export Excel
            </button>
          </div>
        </div>

        {/* Main Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold">Stock Status — All Offices</h2>
            <p className="text-purple-300 text-xs mt-0.5">Click any row to view full history</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: '#F3E8FF' }}>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-purple-900 sticky left-0 bg-purple-50 z-10">Office Name</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-purple-900">State</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-purple-900">Manager</th>
                  {items.map(item => (
                    <th key={item.id} className="px-4 py-3 text-center text-xs font-semibold text-purple-900 whitespace-nowrap">{item.name}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 3 + items.length }).map((_, j) => (
                        <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse" /></td>
                      ))}
                    </tr>
                  ))
                ) : filteredOffices.length === 0 ? (
                  <tr><td colSpan={3 + items.length} className="px-4 py-10 text-center text-gray-400">No offices found</td></tr>
                ) : filteredOffices.map((office, i) => (
                  <tr key={office.id}
                    className={`cursor-pointer transition-colors ${i % 2 === 0 ? 'bg-white' : 'bg-purple-50'} hover:bg-purple-100`}
                    onClick={() => { setSelectedOffice(office); setModalOpen(true) }}>
                    <td className="px-4 py-3 font-semibold text-gray-800 sticky left-0 bg-inherit">{office.name}</td>
                    <td className="px-4 py-3 text-gray-600">{office.state}</td>
                    <td className="px-4 py-3 text-gray-600">{office.manager_name}</td>
                    {items.map(item => {
                      const { dispatched, remaining } = getStock(office.id, item.id)
                      const style = cellStyle(remaining, dispatched)
                      return (
                        <td key={item.id} className="px-4 py-3 text-center">
                          <span className="px-2 py-1 rounded-lg text-xs font-semibold" style={style}>
                            {dispatched === 0 ? '—' : `${remaining}/${dispatched}`}
                          </span>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Office Detail Modal */}
      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)}
        title={selectedOffice ? `${selectedOffice.name} — Full History` : ''} size="xl">
        {selectedOffice && (
          <div className="space-y-6 max-h-[70vh] overflow-y-auto">

            {/* Stock Timeline Chart */}
            <div>
              <h4 className="font-semibold text-gray-700 mb-3 text-sm">Stock Timeline — {selectedMonth}</h4>
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={timelineData}>
                  <defs>
                    <linearGradient id="stockGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6B21A8" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6B21A8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="stock" stroke="#6B21A8" fill="url(#stockGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            {/* Dispatch History */}
            <div>
              <h4 className="font-semibold text-gray-700 mb-2 text-sm">Dispatch History</h4>
              <div className="overflow-x-auto rounded-lg border border-gray-100">
                <table className="w-full text-sm">
                  <thead style={{ backgroundColor: '#3B0764' }}>
                    <tr>{['Date', 'Item', 'Quantity', 'Notes'].map(h =>
                      <th key={h} className="px-4 py-2 text-left text-white text-xs">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {officeDispatches.length === 0 ? (
                      <tr><td colSpan={4} className="px-4 py-6 text-center text-gray-400">No dispatches yet</td></tr>
                    ) : officeDispatches.map((d, i) => {
                      const item = items.find(it => it.id === d.item_id)
                      return (
                        <tr key={d.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                          <td className="px-4 py-2">{d.dispatch_date}</td>
                          <td className="px-4 py-2">{item?.name || '—'}</td>
                          <td className="px-4 py-2 font-semibold">{d.quantity}</td>
                          <td className="px-4 py-2 text-gray-500">{d.notes || '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* BTL Activities */}
            <div>
              <h4 className="font-semibold text-gray-700 mb-2 text-sm">BTL Activities — {selectedMonth}</h4>
              <div className="overflow-x-auto rounded-lg border border-gray-100">
                <table className="w-full text-sm">
                  <thead style={{ backgroundColor: '#3B0764' }}>
                    <tr>{['Date', 'RO Name', 'Type', 'Location', 'Leads', 'Disbursements'].map(h =>
                      <th key={h} className="px-4 py-2 text-left text-white text-xs">{h}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {officeActivities.length === 0 ? (
                      <tr><td colSpan={6} className="px-4 py-6 text-center text-gray-400">No activities this month</td></tr>
                    ) : officeActivities.map((a, i) => (
                      <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                        <td className="px-4 py-2">{a.activity_date}</td>
                        <td className="px-4 py-2">{a.ro_name}</td>
                        <td className="px-4 py-2">{a.activity_type}</td>
                        <td className="px-4 py-2">{a.location}</td>
                        <td className="px-4 py-2">{a.leads_generated}</td>
                        <td className="px-4 py-2">{a.disbursements_made}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  )
}