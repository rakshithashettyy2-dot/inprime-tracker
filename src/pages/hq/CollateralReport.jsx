import { useState, useEffect, useCallback } from 'react'
import { Download, FileSpreadsheet, RefreshCw } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'

const STATES = ['All States', 'Karnataka', 'Rajasthan', 'Haryana', 'Uttar Pradesh', 'Uttarakhand', 'Madhya Pradesh']
const REGIONS = ['All Regions', 'North', 'South']

export default function CollateralReport() {
  const [offices, setOffices] = useState([])
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [requests, setRequests] = useState([])
  const [loading, setLoading] = useState(true)

  const [stateFilter, setStateFilter] = useState('All States')
  const [regionFilter, setRegionFilter] = useState('All Regions')
  const [typeFilter, setTypeFilter] = useState('All Types')
  const [officeFilter, setOfficeFilter] = useState('')

  const today = new Date()
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`
  const [selectedMonth, setSelectedMonth] = useState(currentMonth)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [offRes, itemRes, disRes, reqRes] = await Promise.all([
      supabase.from('area_offices').select('*').order('name'),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('hq_dispatches').select('*').order('dispatch_date', { ascending: false }),
      supabase.from('stock_requests').select('*').order('created_at', { ascending: false }),
    ])
    setOffices(offRes.data || [])
    setItems(itemRes.data || [])
    setDispatches(disRes.data || [])
    setRequests(reqRes.data || [])
    setLoading(false)
  }, [])

  useEffect(() => { fetchData() }, [fetchData])

  function getCurrentStock(officeId, itemId) {
    const received = dispatches
      .filter(d => d.area_office_id === officeId && d.item_id === itemId)
      .reduce((s, d) => s + d.quantity, 0)
    return received
  }

  function getDispatchedQty(officeId, itemId, type) {
    return dispatches
      .filter(d =>
        d.area_office_id === officeId &&
        d.item_id === itemId &&
        d.dispatch_date?.startsWith(selectedMonth) &&
        (type === 'All Types' || d.dispatch_type === type)
      )
      .reduce((s, d) => s + d.quantity, 0)
  }

  function getRequestedQty(officeId, itemId) {
    return requests
      .filter(r => r.area_office_id === officeId && r.item_id === itemId)
      .reduce((s, r) => s + r.quantity_requested, 0)
  }

  function getRequestStatus(officeId) {
    const officeReqs = requests.filter(r => r.area_office_id === officeId)
    if (officeReqs.length === 0) return '—'
    if (officeReqs.some(r => r.status === 'pending')) return 'pending'
    if (officeReqs.every(r => r.status === 'approved')) return 'approved'
    if (officeReqs.every(r => r.status === 'rejected')) return 'rejected'
    return 'partial'
  }

  const filteredOffices = offices.filter(o => {
    const regionMatch = regionFilter === 'All Regions' || o.region === regionFilter
    const stateMatch = stateFilter === 'All States' || o.state === stateFilter
    const officeMatch = !officeFilter || o.id === officeFilter
    return regionMatch && stateMatch && officeMatch
  })

  function exportExcel() {
    const wsData = []
    const monthDate = new Date(selectedMonth + '-01')
    const monthLabel = monthDate.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    const totalCols = 3 + items.length * 2

    // Title row
    const titleRow = [`${monthLabel} Marketing Tools Requirement`]
    for (let i = 1; i < totalCols; i++) titleRow.push('')
    wsData.push(titleRow)

    // Header row 1
    const h1 = ['Sr.', 'AO name', 'State']
    items.forEach(item => { h1.push(item.name, '') })
    wsData.push(h1)

    // Header row 2
    const h2 = ['', '', '']
    items.forEach(() => { h2.push('Available Qty', 'Required Qty') })
    wsData.push(h2)

    // Data rows
    filteredOffices.forEach((office, idx) => {
      const row = [idx + 1, office.name, office.state]
      items.forEach(item => {
        row.push(
          getCurrentStock(office.id, item.id),
          getRequestedQty(office.id, item.id)
        )
      })
      wsData.push(row)
    })

    // Total row
    const totalRow = ['', 'Total', '']
    items.forEach(item => {
      totalRow.push(
        filteredOffices.reduce((s, o) => s + getCurrentStock(o.id, item.id), 0),
        filteredOffices.reduce((s, o) => s + getRequestedQty(o.id, item.id), 0)
      )
    })
    wsData.push(totalRow)

    // Empty row
    wsData.push(Array(totalCols).fill(''))

    // Summary rows
    items.forEach(item => {
      const row = Array(totalCols).fill('')
      row[0] = item.name
      row[1] = filteredOffices.reduce((s, o) => s + getCurrentStock(o.id, item.id), 0)
      row[2] = filteredOffices.reduce((s, o) => s + getRequestedQty(o.id, item.id), 0)
      wsData.push(row)
    })

    const ws = XLSX.utils.aoa_to_sheet(wsData)

    ws['!merges'] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } },
      { s: { r: 1, c: 0 }, e: { r: 2, c: 0 } },
      { s: { r: 1, c: 1 }, e: { r: 2, c: 1 } },
      { s: { r: 1, c: 2 }, e: { r: 2, c: 2 } },
      { s: { r: 3 + filteredOffices.length, c: 0 }, e: { r: 3 + filteredOffices.length, c: 2 } },
      ...items.map((_, i) => ({
        s: { r: 1, c: 3 + i * 2 },
        e: { r: 1, c: 3 + i * 2 + 1 }
      }))
    ]

    ws['!cols'] = [
      { wch: 5 }, { wch: 22 }, { wch: 15 },
      ...items.flatMap(() => [{ wch: 14 }, { wch: 14 }])
    ]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Collateral Report')
    XLSX.writeFile(wb, `InPrime_CollateralReport_${selectedMonth}.xlsx`)
  }

  function statusBadge(status) {
    const styles = {
      pending:  { backgroundColor: '#FEF9C3', color: '#CA8A04' },
      approved: { backgroundColor: '#DCFCE7', color: '#16A34A' },
      rejected: { backgroundColor: '#FEE2E2', color: '#DC2626' },
      partial:  { backgroundColor: '#FEE2E2', color: '#DC2626' },
      '—':      { backgroundColor: '#F3F4F6', color: '#6B7280' },
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-xs font-medium capitalize"
        style={styles[status] || styles['—']}>
        {status}
      </span>
    )
  }

  const inputClass = "px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none w-full"
  const focusStyle = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <FileSpreadsheet size={18} /> Collateral Report
            </h2>
            <button onClick={fetchData}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium bg-white"
              style={{ color: '#6B21A8' }}>
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Month</label>
              <input type="month" value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                className={inputClass} {...focusStyle} />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Region</label>
              <select value={regionFilter} onChange={e => setRegionFilter(e.target.value)}
                className={inputClass} {...focusStyle}>
                {REGIONS.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">State</label>
              <select value={stateFilter} onChange={e => setStateFilter(e.target.value)}
                className={inputClass} {...focusStyle}>
                {STATES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Office</label>
              <select value={officeFilter} onChange={e => setOfficeFilter(e.target.value)}
                className={inputClass} {...focusStyle}>
                <option value="">All Offices</option>
                {offices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Dispatch Type</label>
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
                className={inputClass} {...focusStyle}>
                <option value="All Types">All Types</option>
                <option value="Against Request">Against Request</option>
                <option value="Non-Request">Non-Request</option>
              </select>
            </div>
          </div>
        </div>

        {/* Report Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex items-center justify-between border-b border-gray-100">
            <h3 className="font-semibold text-gray-700">
              {new Date(selectedMonth + '-01').toLocaleString('en-IN', { month: 'long', year: 'numeric' })} — Collateral Status
            </h3>
            <button onClick={exportExcel}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
              style={{ backgroundColor: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
              <Download size={14} /> Export Excel
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr style={{ backgroundColor: '#3B0764' }}>
                  <th className="px-3 py-3 text-left text-white text-xs font-semibold">Sr.</th>
                  <th className="px-4 py-3 text-left text-white text-xs font-semibold">AO Name</th>
                  <th className="px-4 py-3 text-left text-white text-xs font-semibold">State</th>
                  <th className="px-4 py-3 text-left text-white text-xs font-semibold">Region</th>
                  <th className="px-4 py-3 text-left text-white text-xs font-semibold">Status</th>
                  {items.map(item => (
                    <th key={item.id} colSpan={3}
                      className="px-4 py-3 text-center text-white text-xs font-semibold border-l border-purple-600">
                      {item.name}
                    </th>
                  ))}
                </tr>
                <tr style={{ backgroundColor: '#F3E8FF' }}>
                  <th className="px-3 py-2" />
                  <th className="px-4 py-2" />
                  <th className="px-4 py-2" />
                  <th className="px-4 py-2" />
                  <th className="px-4 py-2" />
                  {items.map(item => (
                    <>
                      <th key={`${item.id}-e`} className="px-3 py-2 text-center text-xs font-semibold text-purple-700 border-l border-purple-200">Available</th>
                      <th key={`${item.id}-r`} className="px-3 py-2 text-center text-xs font-semibold text-purple-700">Required</th>
                      <th key={`${item.id}-f`} className="px-3 py-2 text-center text-xs font-semibold text-purple-700">Final</th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 5 + items.length * 3 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-gray-200 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : filteredOffices.length === 0 ? (
                  <tr>
                    <td colSpan={5 + items.length * 3} className="px-4 py-10 text-center text-gray-400">
                      No offices found
                    </td>
                  </tr>
                ) : filteredOffices.map((office, i) => (
                  <tr key={office.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                    <td className="px-3 py-3 text-gray-500 text-center">{i + 1}</td>
                    <td className="px-4 py-3 font-semibold text-gray-800 whitespace-nowrap">{office.name}</td>
                    <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{office.state}</td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                        style={{ backgroundColor: office.region === 'North' ? '#DBEAFE' : '#FCE7F3', color: office.region === 'North' ? '#1D4ED8' : '#BE185D' }}>
                        {office.region}
                      </span>
                    </td>
                    <td className="px-4 py-3">{statusBadge(getRequestStatus(office.id))}</td>
                    {items.map(item => {
                      const existing = getCurrentStock(office.id, item.id)
                      const given = getDispatchedQty(office.id, item.id, typeFilter)
                      const requested = getRequestedQty(office.id, item.id)
                      const finalCount = existing + given
                      return (
                        <>
                          <td key={`${item.id}-e`} className="px-3 py-3 text-center text-gray-600 border-l border-purple-50">{existing}</td>
                          <td key={`${item.id}-r`} className="px-3 py-3 text-center">
                            <div className="font-medium text-gray-700">{given}</div>
                            {requested > 0 && <div className="text-xs text-gray-400">req: {requested}</div>}
                          </td>
                          <td key={`${item.id}-f`} className="px-3 py-3 text-center font-bold" style={{ color: '#3B0764' }}>{finalCount}</td>
                        </>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
              {!loading && filteredOffices.length > 0 && (
                <tfoot>
                  <tr style={{ backgroundColor: '#3B0764' }}>
                    <td className="px-3 py-3 text-white font-bold text-center" colSpan={5}>TOTAL</td>
                    {items.map(item => {
                      const totalExisting = filteredOffices.reduce((s, o) => s + getCurrentStock(o.id, item.id), 0)
                      const totalGiven = filteredOffices.reduce((s, o) => s + getDispatchedQty(o.id, item.id, typeFilter), 0)
                      const totalFinal = totalExisting + totalGiven
                      return (
                        <>
                          <td key={`${item.id}-te`} className="px-3 py-3 text-center text-white font-semibold border-l border-purple-600">{totalExisting}</td>
                          <td key={`${item.id}-tg`} className="px-3 py-3 text-center text-white font-semibold">{totalGiven}</td>
                          <td key={`${item.id}-tf`} className="px-3 py-3 text-center text-white font-bold">{totalFinal}</td>
                        </>
                      )
                    })}
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

      </div>
    </Layout>
  )
}