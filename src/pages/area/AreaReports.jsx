import { useState, useEffect, useCallback } from 'react'
import { Download, FileSpreadsheet, Calendar, TrendingUp } from 'lucide-react'
import * as XLSX from 'xlsx'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function AreaReports() {
  const { areaOfficeId, user } = useRole()
  const showToast = useToast()

  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })

  const [items, setItems] = useState([])
  const [currentActs, setCurrentActs] = useState([])
  const [loading, setLoading] = useState(true)

  const [archiveMonth, setArchiveMonth] = useState('')
  const [archiveActs, setArchiveActs] = useState([])
  const [archiveStatus, setArchiveStatus] = useState([])
  const [archiveLoading, setArchiveLoading] = useState(false)
  const [archiveLoaded, setArchiveLoaded] = useState(false)

  const fetchCurrent = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const firstDay = `${currentMonth}-01`
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]
    const [itemRes, actRes] = await Promise.all([
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('btl_activities').select('*')
        .eq('area_office_id', areaOfficeId)
        .gte('activity_date', firstDay)
        .lte('activity_date', lastDay)
        .order('activity_date', { ascending: false }),
    ])
    setItems(itemRes.data || [])
    setCurrentActs(actRes.data || [])
    setLoading(false)
  }, [areaOfficeId, currentMonth])

  useEffect(() => { fetchCurrent() }, [fetchCurrent])

  // Current month stats
  const totalLeads = currentActs.reduce((s, a) => s + a.leads_generated, 0)
  const totalDisbs = currentActs.reduce((s, a) => s + a.disbursements_made, 0)
  const totalCollat = currentActs.reduce((s, a) => s + Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0), 0)
  const conversion = totalLeads > 0 ? ((totalDisbs / totalLeads) * 100).toFixed(1) : '0.0'

  // Load archive
  async function loadArchive() {
    if (!archiveMonth || !areaOfficeId) return
    setArchiveLoading(true)
    setArchiveLoaded(false)
    const firstDay = `${archiveMonth}-01`
    const lastDay = new Date(parseInt(archiveMonth.split('-')[0]), parseInt(archiveMonth.split('-')[1]), 0).toISOString().split('T')[0]
    const [actRes, statusRes] = await Promise.all([
      supabase.from('btl_activities').select('*')
        .eq('area_office_id', areaOfficeId)
        .gte('activity_date', firstDay)
        .lte('activity_date', lastDay)
        .order('activity_date', { ascending: false }),
      supabase.from('monthly_status').select('*')
        .eq('area_office_id', areaOfficeId)
        .eq('month_year', archiveMonth)
        .order('report_date', { ascending: false }),
    ])
    setArchiveActs(actRes.data || [])
    setArchiveStatus(statusRes.data || [])
    setArchiveLoaded(true)
    setArchiveLoading(false)
  }

  // Build Excel
  function buildExcel(acts, statusEntries, label) {
    const wb = XLSX.utils.book_new()

    // Sheet 1 — Activities
    const actRows = acts.map(a => {
      const row = {
        'Date': a.activity_date,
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
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(actRows.length ? actRows : [{}]), 'Activities')

    // Sheet 2 — RO Summary
    const roNames = [...new Set(acts.map(a => a.ro_name))]
    const roRows = roNames.map(ro => {
      const roActs = acts.filter(a => a.ro_name === ro)
      const row = { 'RO Name': ro }
      items.forEach(item => {
        row[item.name] = roActs.reduce((s, a) => s + Number((a.items_distributed || {})[item.id] || 0), 0)
      })
      row['Total Items'] = roActs.reduce((s, a) => s + Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0), 0)
      row['Total Leads'] = roActs.reduce((s, a) => s + a.leads_generated, 0)
      row['Total Disbursements'] = roActs.reduce((s, a) => s + a.disbursements_made, 0)
      const leads = row['Total Leads']
      const disbs = row['Total Disbursements']
      row['Conversion Rate'] = leads > 0 ? `${((disbs / leads) * 100).toFixed(1)}%` : '0%'
      return row
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(roRows.length ? roRows : [{}]), 'RO Summary')

    // Sheet 3 — Status Updates
    const statusRows = statusEntries.map(s => {
      const row = {
        'Date': s.report_date,
        'Leads So Far': s.leads_so_far,
        'Disbursements So Far': s.disbursements_so_far,
      }
      items.forEach(item => {
        row[item.name + ' Used'] = Number((s.stock_used || {})[item.id] || 0)
      })
      row['Remarks'] = s.remarks || ''
      return row
    })
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(statusRows.length ? statusRows : [{}]), 'Status Updates')

    XLSX.writeFile(wb, `InPrime_MyReport_${label}.xlsx`)
    showToast(`Report downloaded for ${label}`, 'success')
  }

  const archiveMonthLabel = archiveMonth
    ? new Date(archiveMonth + '-01').toLocaleString('en-IN', { month: 'long', year: 'numeric' })
    : ''

  const archiveLeads = archiveActs.reduce((s, a) => s + a.leads_generated, 0)
  const archiveDisbs = archiveActs.reduce((s, a) => s + a.disbursements_made, 0)
  const archiveConv = archiveLeads > 0 ? ((archiveDisbs / archiveLeads) * 100).toFixed(1) : '0.0'
  const archiveCollat = archiveActs.reduce((s, a) => s + Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0), 0)

  const inputFocus = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Current Month Summary */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: '#3B0764' }}>
            <div>
              <h2 className="text-white font-semibold flex items-center gap-2">
                <TrendingUp size={18} /> {monthLabel} — Current Month
              </h2>
              <p className="text-purple-300 text-xs mt-0.5">Auto-calculated from your logged activities</p>
            </div>
            <button onClick={() => buildExcel(currentActs, [], currentMonth)}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-white transition-all"
              style={{ color: '#6B21A8' }}
              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F3E8FF'}
              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'white'}>
              <Download size={14} /> Download Current Month
            </button>
          </div>
          <div className="p-5">
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[
                  { label: 'Activities', value: currentActs.length },
                  { label: 'Total Leads', value: totalLeads },
                  { label: 'Disbursements', value: totalDisbs },
                  { label: 'Conversion', value: `${conversion}%` },
                  { label: 'Items Distributed', value: totalCollat },
                ].map((k, i) => (
                  <div key={i} className="text-center p-3 rounded-xl" style={{ backgroundColor: '#FAF5FF' }}>
                    <div className="text-2xl font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                    <div className="text-xs text-gray-500 mt-1">{k.label}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Current month activities preview */}
          {!loading && currentActs.length > 0 && (
            <div className="border-t border-gray-100 overflow-x-auto">
              <table className="w-full text-sm">
                <thead style={{ backgroundColor: '#F3E8FF' }}>
                  <tr>
                    {['Date', 'RO Name', 'Type', 'Location', 'Items', 'Leads', 'Disbursements'].map(h => (
                      <th key={h} className="px-4 py-2 text-left text-xs font-semibold text-purple-900">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {currentActs.slice(0, 10).map((a, i) => (
                    <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                      <td className="px-4 py-2">{a.activity_date}</td>
                      <td className="px-4 py-2">{a.ro_name}</td>
                      <td className="px-4 py-2">
                        <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                          {a.activity_type}
                        </span>
                      </td>
                      <td className="px-4 py-2">{a.location}</td>
                      <td className="px-4 py-2">{Object.values(a.items_distributed || {}).reduce((s, v) => s + Number(v), 0)}</td>
                      <td className="px-4 py-2 font-medium" style={{ color: '#6B21A8' }}>{a.leads_generated}</td>
                      <td className="px-4 py-2 font-medium text-green-600">{a.disbursements_made}</td>
                    </tr>
                  ))}
                  {currentActs.length > 10 && (
                    <tr><td colSpan={7} className="px-4 py-2 text-center text-xs text-gray-400">
                      +{currentActs.length - 10} more rows — download Excel for full data
                    </td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Previous Months */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Calendar size={18} /> Download Previous Month Data
            </h2>
          </div>
          <div className="p-6 space-y-5">
            <div className="flex flex-wrap gap-3 items-end">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select Month</label>
                <input type="month" value={archiveMonth}
                  max={currentMonth}
                  onChange={e => { setArchiveMonth(e.target.value); setArchiveLoaded(false) }}
                  className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
                  {...inputFocus} />
              </div>
              <button onClick={loadArchive} disabled={archiveLoading || !archiveMonth}
                className="px-5 py-2.5 rounded-lg text-white text-sm font-medium disabled:opacity-50 flex items-center gap-2 transition-all"
                style={{ backgroundColor: '#6B21A8' }}
                onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                {archiveLoading
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <FileSpreadsheet size={15} />}
                {archiveLoading ? 'Loading...' : 'Load Data'}
              </button>
            </div>

            {archiveLoaded && (
              <div className="space-y-4">
                {/* Archive summary */}
                <div className="border border-purple-100 rounded-xl p-5" style={{ backgroundColor: '#FAF5FF' }}>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <h3 className="font-semibold text-gray-800">{archiveMonthLabel}</h3>
                    <button onClick={() => buildExcel(archiveActs, archiveStatus, archiveMonth)}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-medium transition-all"
                      style={{ backgroundColor: '#6B21A8' }}
                      onMouseEnter={e => e.currentTarget.style.backgroundColor = '#3B0764'}
                      onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                      <Download size={14} /> Download {archiveMonthLabel} Report
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    {[
                      { label: 'Activities', value: archiveActs.length },
                      { label: 'Leads', value: archiveLeads },
                      { label: 'Disbursements', value: archiveDisbs },
                      { label: 'Conversion', value: `${archiveConv}%` },
                    ].map((k, i) => (
                      <div key={i} className="bg-white rounded-lg p-3 text-center border border-purple-100">
                        <div className="text-xl font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{k.label}</div>
                      </div>
                    ))}
                  </div>

                  {/* Archive activities table */}
                  {archiveActs.length > 0 && (
                    <div className="overflow-x-auto rounded-lg border border-purple-100">
                      <table className="w-full text-sm">
                        <thead style={{ backgroundColor: '#3B0764' }}>
                          <tr>
                            {['Date', 'RO Name', 'Type', 'Location', 'Items', 'Leads', 'Disbursements'].map(h => (
                              <th key={h} className="px-4 py-2 text-left text-white text-xs">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {archiveActs.map((a, i) => (
                            <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                              <td className="px-4 py-2">{a.activity_date}</td>
                              <td className="px-4 py-2">{a.ro_name}</td>
                              <td className="px-4 py-2">
                                <span className="px-2 py-0.5 rounded-full text-xs" style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                                  {a.activity_type}
                                </span>
                              </td>
                              <td className="px-4 py-2">{a.location}</td>
                              <td className="px-4 py-2">{Object.values(a.items_distributed || {}).reduce((s, v) => s + Number(v), 0)}</td>
                              <td className="px-4 py-2 font-medium" style={{ color: '#6B21A8' }}>{a.leads_generated}</td>
                              <td className="px-4 py-2 font-medium text-green-600">{a.disbursements_made}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {/* Status timeline */}
                  {archiveStatus.length > 0 && (
                    <div className="mt-4">
                      <h4 className="text-sm font-semibold text-gray-700 mb-3">Status Updates Submitted</h4>
                      <div className="space-y-2">
                        {archiveStatus.map((s, i) => (
                          <div key={s.id} className="bg-white rounded-lg p-3 border border-purple-100 flex flex-wrap gap-4 items-start">
                            <span className="text-xs font-semibold px-2 py-1 rounded-full text-white flex-shrink-0"
                              style={{ backgroundColor: '#6B21A8' }}>{s.report_date}</span>
                            <div className="flex gap-4 text-sm flex-wrap">
                              <span className="text-gray-600">Leads: <strong>{s.leads_so_far}</strong></span>
                              <span className="text-gray-600">Disbursements: <strong>{s.disbursements_so_far}</strong></span>
                            </div>
                            {s.remarks && <p className="w-full text-xs text-gray-500 italic">"{s.remarks}"</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {archiveActs.length === 0 && archiveStatus.length === 0 && (
                    <p className="text-center text-gray-400 text-sm py-4">No data found for {archiveMonthLabel}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </Layout>
  )
}