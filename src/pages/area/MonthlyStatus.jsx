import { useState, useEffect, useCallback } from 'react'
import { Calendar, TrendingUp, CheckCircle, Clock, Pencil, Trash2, Check, X } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function MonthlyStatus() {
  const { areaOfficeId } = useRole()
  const showToast = useToast()

  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })
  const firstDay = `${currentMonth}-01`
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0]
  const today = now.toISOString().split('T')[0]

  const [items, setItems] = useState([])
  const [activities, setActivities] = useState([])
  const [statusEntries, setStatusEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [editingEntry, setEditingEntry] = useState(null)

  const emptyForm = {
    report_date: today,
    leads_so_far: '',
    disbursements_so_far: '',
    stock_used: {},
    remarks: ''
  }
  const [form, setForm] = useState(emptyForm)

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [itemRes, actRes, statusRes] = await Promise.all([
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('btl_activities').select('*')
        .eq('area_office_id', areaOfficeId)
        .gte('activity_date', firstDay)
        .lte('activity_date', lastDay),
      supabase.from('monthly_status').select('*')
        .eq('area_office_id', areaOfficeId)
        .eq('month_year', currentMonth)
        .order('report_date', { ascending: false }),
    ])
    setItems(itemRes.data || [])
    setActivities(actRes.data || [])
    setStatusEntries(statusRes.data || [])
    setLoading(false)
  }, [areaOfficeId, currentMonth, firstDay, lastDay])

  useEffect(() => { fetchData() }, [fetchData])

  // Auto-calculated from activities
  const autoLeads = activities.reduce((s, a) => s + a.leads_generated, 0)
  const autoDisbs = activities.reduce((s, a) => s + a.disbursements_made, 0)
  const autoConversion = autoLeads > 0 ? ((autoDisbs / autoLeads) * 100).toFixed(1) : '0.0'

  function openEdit(entry) {
    setEditingEntry(entry)
    setForm({
      report_date: entry.report_date,
      leads_so_far: String(entry.leads_so_far),
      disbursements_so_far: String(entry.disbursements_so_far),
      stock_used: entry.stock_used || {},
      remarks: entry.remarks || ''
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function cancelEdit() {
    setEditingEntry(null)
    setForm(emptyForm)
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this update? This cannot be undone.')) return
    const { error } = await supabase.from('monthly_status').delete().eq('id', id)
    if (error) showToast(error.message, 'error')
    else { showToast('Update deleted', 'info'); fetchData() }
  }

  async function handleSubmit(e) {
    e.preventDefault()

    // Validate — block only if everything is empty/blank
    if (form.leads_so_far === '' && form.disbursements_so_far === '') {
      showToast('Please enter at least leads or disbursements (can be 0)', 'error')
      return
    }
    if (form.report_date < firstDay || form.report_date > today) {
      showToast('Report date must be within current month and not in the future', 'error')
      return
    }
    const leads = Number(form.leads_so_far) || 0
    const disbs = Number(form.disbursements_so_far) || 0
    if (disbs > leads && leads > 0) {
      showToast('Disbursements cannot exceed leads', 'error')
      return
    }

    setSubmitting(true)
    const payload = {
      area_office_id: areaOfficeId,
      report_date: form.report_date,
      leads_so_far: leads,
      disbursements_so_far: disbs,
      stock_used: form.stock_used,
      remarks: form.remarks || null,
      month_year: currentMonth,
    }

    const { error } = editingEntry
      ? await supabase.from('monthly_status').update(payload).eq('id', editingEntry.id)
      : await supabase.from('monthly_status').insert([payload])

    if (error) showToast(error.message, 'error')
    else {
      showToast(editingEntry ? 'Update saved!' : 'Progress update submitted!', 'success')
      setEditingEntry(null)
      setForm(emptyForm)
      fetchData()
    }
    setSubmitting(false)
  }

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
  const focusStyle = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = ''
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Month Header */}
        <div className="rounded-xl p-6 text-white relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #3B0764 0%, #7C3AED 100%)' }}>
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full opacity-10 bg-white" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-purple-200 text-sm mb-1">
              <Calendar size={16} /> Current Reporting Period
            </div>
            <h2 className="text-3xl font-bold">{monthLabel}</h2>
            <p className="text-purple-200 mt-1 text-sm">Submit your progress updates for this month below.</p>
            <p className="text-purple-300 text-xs mt-2">
              💡 Previous month data can be downloaded from My Reports.
            </p>
          </div>
        </div>

        {/* Auto-calculated Summary */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-3 flex items-center gap-2" style={{ backgroundColor: '#F3E8FF' }}>
            <CheckCircle size={16} style={{ color: '#6B21A8' }} />
            <span className="text-sm font-semibold" style={{ color: '#3B0764' }}>
              Auto-calculated from logged activities
            </span>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total Activities', value: activities.length },
              { label: 'Total Leads', value: autoLeads },
              { label: 'Total Disbursements', value: autoDisbs },
              { label: 'Conversion Rate', value: `${autoConversion}%` },
            ].map((k, i) => (
              <div key={i} className="text-center p-3 rounded-xl" style={{ backgroundColor: '#FAF5FF' }}>
                <div className="text-2xl font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                <div className="text-xs text-gray-500 mt-1">{k.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Status Form */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <TrendingUp size={18} />
              {editingEntry ? 'Edit Progress Update' : 'Submit Progress Update'}
            </h2>
            {editingEntry && (
              <p className="text-purple-300 text-xs mt-0.5">
                Editing entry for {editingEntry.report_date}
              </p>
            )}
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-6">

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Report Date</label>
                <input type="date" value={form.report_date}
                  min={firstDay} max={today}
                  onChange={e => setForm(f => ({ ...f, report_date: e.target.value }))}
                  className={inputClass} {...focusStyle} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Leads So Far This Month
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.leads_so_far}
                  onChange={e => {
                    const v = e.target.value
                    if (v === '' || /^\d+$/.test(v)) setForm(f => ({ ...f, leads_so_far: v }))
                  }}
                  placeholder="Enter 0 if none"
                  className={inputClass}
                  {...focusStyle}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Disbursements So Far
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.disbursements_so_far}
                  onChange={e => {
                    const v = e.target.value
                    if (v === '' || /^\d+$/.test(v)) setForm(f => ({ ...f, disbursements_so_far: v }))
                  }}
                  placeholder="Enter 0 if none"
                  className={inputClass}
                  {...focusStyle}
                />
              </div>
            </div>

            {/* Stock Used */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                Stock Used This Month (optional — leave blank if unknown)
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {items.map(item => (
                  <div key={item.id} className="border border-gray-100 rounded-xl p-3">
                    <p className="text-xs font-semibold text-gray-600 mb-2">{item.name}</p>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={form.stock_used[item.id] ?? ''}
                      onChange={e => {
                        const v = e.target.value
                        if (v === '' || /^\d+$/.test(v)) {
                          setForm(f => ({
                            ...f,
                            stock_used: { ...f.stock_used, [item.id]: v }
                          }))
                        }
                      }}
                      placeholder="0"
                      className="w-full px-2 py-1.5 border border-gray-200 rounded-lg text-sm text-center focus:outline-none"
                      onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                      onBlur={e => e.target.style.boxShadow = ''}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Remarks */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Remarks (optional)</label>
              <textarea
                value={form.remarks}
                onChange={e => setForm(f => ({ ...f, remarks: e.target.value }))}
                rows={3}
                placeholder="Challenges faced, highlights, notes for HQ..."
                className={`${inputClass} resize-none`}
                {...focusStyle}
              />
            </div>

            <div className="flex justify-end gap-3">
              {editingEntry && (
                <button type="button" onClick={cancelEdit}
                  className="px-5 py-3 rounded-xl text-sm font-semibold border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center gap-2">
                  <X size={15} /> Cancel Edit
                </button>
              )}
              <button type="submit" disabled={submitting}
                className="px-8 py-3 rounded-xl text-white font-semibold text-sm flex items-center gap-2 transition-all"
                style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                {submitting
                  ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <Check size={16} />}
                {submitting ? 'Saving...' : editingEntry ? 'Save Changes' : 'Submit Update'}
              </button>
            </div>
          </form>
        </div>

        {/* Progress Timeline */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Clock size={18} /> Progress Timeline — {monthLabel}
            </h2>
            <p className="text-purple-300 text-xs mt-0.5">
              {statusEntries.length} update{statusEntries.length !== 1 ? 's' : ''} submitted
            </p>
          </div>
          <div className="p-6">
            {loading ? (
              <div className="space-y-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-24 bg-gray-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : statusEntries.length === 0 ? (
              <div className="text-center py-10 text-gray-400">
                <Clock size={32} className="mx-auto mb-2 opacity-30" />
                <p>No updates submitted yet this month.</p>
                <p className="text-sm mt-1">Submit your first update above.</p>
              </div>
            ) : (
              <div className="relative">
                <div className="absolute left-6 top-0 bottom-0 w-0.5"
                  style={{ backgroundColor: '#E9D5FF' }} />
                <div className="space-y-4">
                  {statusEntries.map((entry, i) => (
                    <div key={entry.id} className="relative flex gap-4 pl-14">
                      <div className="absolute left-4 w-4 h-4 rounded-full border-2 border-white flex-shrink-0 mt-4"
                        style={{ backgroundColor: i === 0 ? '#6B21A8' : '#C084FC' }} />
                      <div className={`flex-1 rounded-xl p-4 border ${i === 0 ? 'border-purple-200' : 'border-gray-100'}`}
                        style={{ backgroundColor: i === 0 ? '#FAF5FF' : 'white' }}>

                        {/* Header */}
                        <div className="flex items-start justify-between flex-wrap gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full text-white"
                              style={{ backgroundColor: '#6B21A8' }}>
                              {entry.report_date}
                            </span>
                            {i === 0 && (
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                                style={{ backgroundColor: '#dcfce7', color: '#16a34a' }}>
                                Latest
                              </span>
                            )}
                          </div>
                          {/* Edit & Delete buttons */}
                          <div className="flex gap-2">
                            <button
                              onClick={() => openEdit(entry)}
                              className="p-1.5 rounded-lg transition-colors"
                              style={{ color: '#6B21A8' }}
                              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#F3E8FF'}
                              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                              title="Edit this update">
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => handleDelete(entry.id)}
                              className="p-1.5 rounded-lg transition-colors text-red-400"
                              onMouseEnter={e => e.currentTarget.style.backgroundColor = '#FEE2E2'}
                              onMouseLeave={e => e.currentTarget.style.backgroundColor = 'transparent'}
                              title="Delete this update">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-3">
                          {[
                            { label: 'Leads', value: entry.leads_so_far },
                            { label: 'Disbursements', value: entry.disbursements_so_far },
                            {
                              label: 'Conversion',
                              value: entry.leads_so_far > 0
                                ? `${((entry.disbursements_so_far / entry.leads_so_far) * 100).toFixed(1)}%`
                                : '0%'
                            },
                            {
                              label: 'Items Used',
                              value: Object.values(entry.stock_used || {})
                                .reduce((s, v) => s + Number(v), 0)
                            },
                          ].map((k, j) => (
                            <div key={j} className="text-center bg-white rounded-lg p-2 border border-purple-50">
                              <div className="text-lg font-bold" style={{ color: '#3B0764' }}>{k.value}</div>
                              <div className="text-xs text-gray-400">{k.label}</div>
                            </div>
                          ))}
                        </div>

                        {/* Stock used chips */}
                        {Object.keys(entry.stock_used || {}).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-2">
                            {items.map(item => {
                              const qty = Number((entry.stock_used || {})[item.id] || 0)
                              if (!qty) return null
                              return (
                                <span key={item.id} className="text-xs px-2 py-0.5 rounded-full"
                                  style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                                  {item.name}: {qty}
                                </span>
                              )
                            })}
                          </div>
                        )}

                        {entry.remarks && (
                          <p className="text-sm text-gray-600 italic border-t border-gray-100 pt-2 mt-2">
                            "{entry.remarks}"
                          </p>
                        )}
                      </div>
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