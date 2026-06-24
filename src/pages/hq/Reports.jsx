import { useState, useEffect, useCallback } from 'react'
import { Download, Filter, RotateCcw, FileSpreadsheet, Archive } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'

const STATES = ['All States', 'Karnataka', 'Rajasthan', 'Haryana', 'Uttar Pradesh', 'Uttarakhand', 'Madhya Pradesh']
const REGIONS = ['All Regions', 'North', 'South']

function getFirstDay() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}
function getLastDay() {
  const d = new Date()
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return last.toISOString().split('T')[0]
}

export default function Reports() {
  const [offices, setOffices] = useState([])
  const [items, setItems] = useState([])
  const [activities, setActivities] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [loading, setLoading] = useState(false)

  const [startDate, setStartDate] = useState(getFirstDay())
  const [endDate, setEndDate] = useState(getLastDay())
  const [stateFilter, setStateFilter] = useState('All States')
  const [regionFilter, setRegionFilter] = useState('All Regions')
  const [officeFilter, setOfficeFilter] = useState('')
  const [activityTypeFilter, setActivityTypeFilter] = useState('')
  const [applied, setApplied] = useState(false)

  const [archiveMonth, setArchiveMonth] = useState('')
  const [archiveData, setArchiveData] = useState(null)
  const [archiveLoading, setArchiveLoading] = useState(false)

  useEffect(() => { fetchBase() }, [])

  async function fetchBase() {
    const [offRes, itemRes] = await Promise.all([
      supabase.from('area_offices').select('*').order('name'),
      supabase.from('collateral_items').select('*').order('name'),
    ])
    setOffices(offRes.data || [])
    setItems(itemRes.data || [])
  }

  async function applyFilters() {
    setLoading(true)
    setApplied(true)
    let actQ = supabase.from('btl_activities').select('*')
      .gte('activity_date', startDate).lte('activity_date', endDate)
    let disQ = supabase.from('hq_dispatches').select('*')
      .gte('dispatch_date', startDate).lte('dispatch_date', endDate)

    if (officeFilter) {
      actQ = actQ.eq('area_office_id', officeFilter)
      disQ = disQ.eq('area_office_id', officeFilter)
    }

    const [actRes, disRes] = await Promise.all([actQ, disQ])
    let acts = actRes.data || []
    let disps = disRes.data || []

    // Filter by state
    if (stateFilter !== 'All States') {
      const stateOffices = offices.filter(o => o.state === stateFilter).map(o => o.id)
      acts = acts.filter(a => stateOffices.includes(a.area_office_id))
      disps = disps.filter(d => stateOffices.includes(d.area_office_id))
    }

    // Filter by region
    if (regionFilter !== 'All Regions') {
      const regionOffices = offices.filter(o => o.region === regionFilter).map(o => o.id)
      acts = acts.filter(a => regionOffices.includes(a.area_office_id))
      disps = disps.filter(d => regionOffices.includes(d.area_office_id))
    }

    // Filter by activity type
    if (activityTypeFilter) {
      acts = acts.filter(a => a.activity_type === activityTypeFilter)
    }

    setActivities(acts)
    setDispatches(disps)
    setLoading(false)
  }

  function reset() {
    setStartDate(getFirstDay())
    setEndDate(getLastDay())
    setStateFilter('All States')
    setRegionFilter('All Regions')
    setOfficeFilter('')
    setActivityTypeFilter('')
    setActivities([])
    setDispatches([])
    setApplied(false)
  }

  function getOfficeName(id) { return offices.find(o => o.id === id)?.name || '—' }
  function getOfficeState(id) { return offices.find(o => o.id === id)?.state || '—' }
  function getOfficeRegion(id) { return offices.find(o => o.id === id)?.region || '—' }
  function getItemName(id) { return items.find(i => i.id === id)?.name || '—' }

  // Get unique activity types from loaded activities
  const activityTypes = [...new Set(activities.map(a => a.activity_type))].filter(Boolean)

  function buildExcel(acts, disps, label) {
    const wb = XLSX.utils.book_new()

    // Sheet 1 — Dispatches
    const dispRows = disps.map(d => ({
      'Date': d.dispatch_date,
      'Office Name': getOfficeName(d.area_office_id),
      'Region': getOfficeRegion(d.area_office_id),
      'State': getOfficeState(d.area_office_id),
      'Item': getItemName(d.item_id),
      'Quantity': d.quantity,
      'Notes': d.notes || '',
    }))
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(dispRows.length ? dispRows : [{}]), 'Dispatches')

    // Sheet 2 — BTL Activities
    const actRows = acts.map(a => {
      const row = {
        'Date': a.activity_date,
        'Office': getOfficeName(a.area_office_id),
        'Region': getOfficeRegion(a.area_office_id),
        'State': getOfficeState(a.area_office_id),
        'RO Name': a.ro_name,
        'Activity Type': a.activity_type,
        'Location': a.location,
      }
      items.forEach(item => {
        row[item.name + ' Qty'] = Number((a.items_distributed || {})[item.id] || 0)
      })
      row['Leads'] = a.leads_generated
      row['Disbursements'] = a.disbursements_made
      row['Notes'] = a.notes || ''
      return row
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(actRows.length ? actRows : [{}]), 'BTL Activities')

    // Sheet 3 — Stock Summary
    const stockRows = []
    offices.forEach(office => {
      items.forEach(item => {
        const dispatched = disps.filter(d => d.area_office_id === office.id && d.item_id === item.id).reduce((s, d) => s + d.quantity, 0)
        const distributed = acts.filter(a => a.area_office_id === office.id).reduce((s, a) => s + Number((a.items_distributed || {})[item.id] || 0), 0)
        const remaining = dispatched - distributed
        if (dispatched > 0 || distributed > 0) {
          stockRows.push({
            'Office': office.name,
            'Region': office.region,
            'State': office.state,
            'Item': item.name,
            'Total Dispatched': dispatched,
            'Total Distributed': distributed,
            'Remaining': remaining,
            'Remaining %': dispatched > 0 ? `${Math.round((remaining / dispatched) * 100)}%` : 'N/A',
          })
        }
      })
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(stockRows.length ? stockRows : [{}]), 'Stock Summary')

    // Sheet 4 — Conversion Summary
    const convRows = offices.map(office => {
      const offActs = acts.filter(a => a.area_office_id === office.id)
      const offDisps = disps.filter(d => d.area_office_id === office.id)
      const totalDispatched = offDisps.reduce((s, d) => s + d.quantity, 0)
      const totalDistributed = offActs.reduce((s, a) => s + Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0), 0)
      const totalLeads = offActs.reduce((s, a) => s + a.leads_generated, 0)
      const totalDisbs = offActs.reduce((s, a) => s + a.disbursements_made, 0)
      const convRate = totalLeads > 0 ? `${((totalDisbs / totalLeads) * 100).toFixed(1)}%` : '0%'
      const totalCost = offDisps.reduce((s, d) => {
        const item = items.find(i => i.id === d.item_id)
        return s + (item?.unit_cost || 0) * d.quantity
      }, 0)
      return {
        'Office': office.name,
        'Region': office.region,
        'State': office.state,
        'Total Dispatched': totalDispatched,
        'Total Distributed': totalDistributed,
        'Total Leads': totalLeads,
        'Total Disbursements': totalDisbs,
        'Conversion Rate': convRate,
        'Collateral Cost (₹)': totalCost,
        'Cost Per Lead (₹)': totalLeads > 0 ? (totalCost / totalLeads).toFixed(2) : 'N/A',
      }
    }).filter(r => r['Total Leads'] > 0 || r['Total Dispatched'] > 0)

    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(convRows.length ? convRows : [{}]), 'Conversion Summary')
    XLSX.writeFile(wb, `InPrime_Report_${label}.xlsx`)
  }

  function downloadReport() {
    buildExcel(activities, dispatches, `${startDate}_to_${endDate}`)
  }

  async function loadArchive() {
    if (!archiveMonth) return
    setArchiveLoading(true)
    const first = archiveMonth + '-01'
    const last = new Date(parseInt(archiveMonth.split('-')[0]), parseInt(archiveMonth.split('-')[1]), 0)
      .toISOString().split('T')[0]
    const [actRes, disRes] = await Promise.all([
      supabase.from('btl_activities').select('*').gte('activity_date', first).lte('activity_date', last),
      supabase.from('hq_dispatches').select('*').gte('dispatch_date', first).lte('dispatch_date', last),
    ])
    setArchiveData({ acts: actRes.data || [], disps: disRes.data || [], label: archiveMonth })
    setArchiveLoading(false)
  }

  const filteredOffices = offices.filter(o => {
    const regionMatch = regionFilter === 'All Regions' || o.region === regionFilter
    const stateMatch = stateFilter === 'All States' || o.state === stateFilter
    return regionMatch && stateMatch
  })

  const archiveMonthLabel = archiveMonth
    ? new Date(archiveMonth + '-01').toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    : ''

  const inputFocus = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  const inputClass = "px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none w-full"

  return (
    <Layout>
      <div className="space-y-6">

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Filter size={18} /> Filter Reports
            </h2>
            <p className="text-purple-300 text-xs mt-0.5">Filter by date range, region, state, office or activity type</p>
          </div>
          <div className="p-6 space-y-4">

            {/* Date range */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
                  className={inputClass} {...inputFocus} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
                  className={inputClass} {...inputFocus} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Region</label>
                <select value={regionFilter} onChange={e => setRegionFilter(e.target.value)}
                  className={inputClass} {...inputFocus}>
                  {REGIONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
                <select value={stateFilter} onChange={e => setStateFilter(e.target.value)}
                  className={inputClass} {...inputFocus}>
                  {STATES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Area Office</label>
                <select value={officeFilter} onChange={e => setOfficeFilter(e.target.value)}
                  className={inputClass} {...inputFocus}>
                  <option value="">All Offices</option>
                  {filteredOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Activity Type</label>
                <select value={activityTypeFilter} onChange={e => setActivityTypeFilter(e.target.value)}
                  className={inputClass} {...inputFocus}>
                  <option value="">All Types</option>
                  {['Canopy Marketing', 'Van Branding', 'LF Lead Visit', 'Marketing', 'Referral'].map(t => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick date presets */}
            <div className="flex flex-wrap gap-2">
              <span className="text-xs text-gray-500 self-center">Quick select:</span>
              {[
                { label: 'This Month', start: getFirstDay(), end: getLastDay() },
                { label: 'Last 7 Days', start: new Date(Date.now() - 7*24*60*60*1000).toISOString().split('T')[0], end: new Date().toISOString().split('T')[0] },
                { label: 'Last 30 Days', start: new Date(Date.now() - 30*24*60*60*1000).toISOString().split('T')[0], end: new Date().toISOString().split('T')[0] },
                { label: 'Last 90 Days', start: new Date(Date.now() - 90*24*60*60*1000).toISOString().split('T')[0], end: new Date().toISOString().split('T')[0] },
              ].map(preset => (
                <button key={preset.label}
                  onClick={() => { setStartDate(preset.start); setEndDate(preset.end) }}
                  className="px-3 py-1 rounded-lg text-xs font-medium border transition-all"
                  style={{ borderColor: '#6B21A8', color: '#6B21A8' }}
                  onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F3E8FF'}
                  onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}>
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="flex gap-3 justify-end">
              <button onClick={reset}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm border border-gray-200 text-gray-600 hover:bg-gray-50">
                <RotateCcw size={14} /> Reset
              </button>
              <button onClick={applyFilters} disabled={loading}
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-white text-sm font-medium"
                style={{ backgroundColor: '#6B21A8' }}
                onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                {loading
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Filter size={14} />}
                Apply Filters
              </button>
            </div>
          </div>
        </div>

        {/* Summary stats after applying */}
        {applied && !loading && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Activities', value: activities.length },
              { label: 'Total Leads', value: activities.reduce((s, a) => s + a.leads_generated, 0) },
              { label: 'Total Disbursements', value: activities.reduce((s, a) => s + a.disbursements_made, 0) },
              { label: 'Dispatches', value: dispatches.length },
            ].map((k, i) => (
              <div key={i} className="bg-white rounded-xl p-4 shadow-sm text-center">
                <div className="text-2xl font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                <div className="text-xs text-gray-500 mt-1">{k.label}</div>
                <div className="text-xs text-gray-400 mt-0.5">{startDate} → {endDate}</div>
              </div>
            ))}
          </div>
        )}

        {/* Export */}
        {applied && (
          <div className="bg-white rounded-xl shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                <FileSpreadsheet size={18} style={{ color: '#6B21A8' }} /> Export Report
              </h3>
              <p className="text-sm text-gray-500 mt-0.5">
                {activities.length} activities · {dispatches.length} dispatches · {startDate} to {endDate}
              </p>
            </div>
            <button onClick={downloadReport}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-white font-semibold text-sm transition-all"
              style={{ backgroundColor: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
              <Download size={16} /> Download Excel Report (4 Sheets)
            </button>
          </div>
        )}

        {/* Preview Table */}
        {applied && (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 flex items-center justify-between" style={{ backgroundColor: '#3B0764' }}>
              <h3 className="text-white font-semibold">BTL Activities Preview</h3>
              <span className="text-purple-300 text-sm">{activities.length} rows</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead style={{ backgroundColor: '#F3E8FF' }}>
                  <tr>
                    {['Date', 'Office', 'Region', 'State', 'RO Name', 'Type', 'Location', 'Leads', 'Disbursements'].map(h => (
                      <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        {Array.from({ length: 9 }).map((_, j) => (
                          <td key={j} className="px-4 py-3">
                            <div className="h-4 bg-gray-200 rounded animate-pulse" />
                          </td>
                        ))}
                      </tr>
                    ))
                  ) : activities.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-10 text-center text-gray-400">
                        No activities found for selected filters
                      </td>
                    </tr>
                  ) : activities.slice(0, 50).map((a, i) => {
                    const office = offices.find(o => o.id === a.area_office_id)
                    return (
                      <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                        <td className="px-4 py-2 whitespace-nowrap">{a.activity_date}</td>
                        <td className="px-4 py-2 whitespace-nowrap font-medium">{office?.name || '—'}</td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                            style={{ backgroundColor: office?.region === 'North' ? '#DBEAFE' : '#FCE7F3', color: office?.region === 'North' ? '#1D4ED8' : '#BE185D' }}>
                            {office?.region || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">{office?.state || '—'}</td>
                        <td className="px-4 py-2 whitespace-nowrap">{a.ro_name}</td>
                        <td className="px-4 py-2 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                            {a.activity_type}
                          </span>
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap">{a.location}</td>
                        <td className="px-4 py-2 text-center font-medium" style={{ color: '#6B21A8' }}>{a.leads_generated}</td>
                        <td className="px-4 py-2 text-center font-medium text-green-600">{a.disbursements_made}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              {activities.length > 50 && (
                <p className="text-center text-xs text-gray-400 py-3">
                  Showing first 50 rows. Download Excel for full data.
                </p>
              )}
            </div>
          </div>
        )}

        {/* Archive */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Archive size={18} /> Previous Month Archive
            </h2>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select Month</label>
                <input type="month" value={archiveMonth}
                  onChange={e => { setArchiveMonth(e.target.value); setArchiveData(null) }}
                  className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
                  {...inputFocus} />
              </div>
              <button onClick={loadArchive} disabled={archiveLoading || !archiveMonth}
                className="px-4 py-2.5 rounded-lg text-white text-sm font-medium disabled:opacity-50 flex items-center gap-2 transition-all"
                style={{ backgroundColor: '#6B21A8' }}
                onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                {archiveLoading
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <FileSpreadsheet size={15} />}
                {archiveLoading ? 'Loading...' : 'Load Archive'}
              </button>
            </div>

            {archiveData && (
              <div className="border border-purple-100 rounded-xl p-5 space-y-3" style={{ backgroundColor: '#FAF5FF' }}>
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div>
                    <p className="font-semibold text-gray-800">Archive: {archiveMonthLabel}</p>
                    <p className="text-sm text-gray-500">
                      {archiveData.acts.length} activities · {archiveData.disps.length} dispatches
                    </p>
                  </div>
                  <button onClick={() => buildExcel(archiveData.acts, archiveData.disps, archiveData.label)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
                    style={{ backgroundColor: '#6B21A8' }}
                    onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
                    onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                    <Download size={14} /> Download {archiveMonthLabel}
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Activities', value: archiveData.acts.length },
                    { label: 'Dispatches', value: archiveData.disps.length },
                    { label: 'Total Leads', value: archiveData.acts.reduce((s, a) => s + a.leads_generated, 0) },
                    { label: 'Total Disbursements', value: archiveData.acts.reduce((s, a) => s + a.disbursements_made, 0) },
                  ].map((k, i) => (
                    <div key={i} className="bg-white rounded-lg p-3 text-center border border-purple-100">
                      <div className="text-xl font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{k.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </Layout>
  )
}