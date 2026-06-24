import { useState, useEffect, useCallback } from 'react'
import { ClipboardList } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import DataTable from '../../components/ui/DataTable'
import { useToast } from '../../components/ui/Toast'
import { Key, BookOpen, Smartphone, BookMarked, Tag, Image, PenLine, Package } from 'lucide-react'

const BUILT_IN_TYPES = ['Canopy Marketing', 'Van Branding', 'LF Lead Visit', 'Marketing', 'Referral']

const ITEM_ICONS = {
  'Keychain': Key, 'Brochure': BookOpen, 'Phone Stand': Smartphone,
  'Diary': BookMarked, 'Sticker': Tag, 'Wall Poster': Image, 'Scribble Pad': PenLine,
}

export default function LogActivity() {
  const { areaOfficeId } = useRole()
  const showToast = useToast()

  const [roList, setRoList] = useState([])
  const [items, setItems] = useState([])
  const [activities, setActivities] = useState([])
  const [allocations, setAllocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState({})
  const [useCustomType, setUseCustomType] = useState(false)
  const [selectedRo, setSelectedRo] = useState('')

  const today = new Date().toISOString().split('T')[0]
  const thisMonth = today.slice(0, 7)

  const [form, setForm] = useState({
    activity_type: '',
    custom_type: '',
    location: '',
    activity_date: today,
    leads_generated: '',
    disbursements_made: '',
    notes: '',
    quantities: {}
  })

  const [typeFilter, setTypeFilter] = useState('')
  const [roFilter, setRoFilter] = useState('')

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [roRes, itemRes, actRes, allocRes] = await Promise.all([
      supabase.from('ro_list').select('*').eq('area_office_id', areaOfficeId).eq('is_active', true).order('ro_name'),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('btl_activities').select('*').eq('area_office_id', areaOfficeId).order('activity_date', { ascending: false }),
      supabase.from('ro_allocations').select('*').eq('area_office_id', areaOfficeId),
    ])
    setRoList(roRes.data || [])
    setItems(itemRes.data || [])
    setActivities(actRes.data || [])
    setAllocations(allocRes.data || [])
    setLoading(false)
  }, [areaOfficeId])

  useEffect(() => { fetchData() }, [fetchData])

  // Get RO's available stock for an item
  function getRoStock(roName, itemId) {
    const allocated = allocations
      .filter(a => a.ro_name === roName && a.item_id === itemId)
      .reduce((s, a) => s + a.quantity, 0)
    const used = activities
      .filter(a => a.ro_name === roName)
      .reduce((s, a) => s + Number((a.items_distributed || {})[itemId] || 0), 0)
    return allocated - used
  }

  function validate() {
    const errs = {}
    if (!selectedRo) errs.ro_name = 'Select an RO'
    const actType = useCustomType ? form.custom_type.trim() : form.activity_type
    if (!actType) errs.activity_type = 'Select or enter activity type'
    if (!form.location.trim()) errs.location = 'Enter location'
    if (form.leads_generated === '' && form.disbursements_made === '') {
      errs.leads_generated = 'Enter leads (can be 0)'
      errs.disbursements_made = 'Enter disbursements (can be 0)'
    }
    if (form.leads_generated !== '' && form.disbursements_made !== '' &&
        Number(form.disbursements_made) > Number(form.leads_generated)) {
      errs.disbursements_made = 'Cannot exceed leads generated'
    }
    // Validate each item against RO stock
    items.forEach(item => {
      const qty = Number(form.quantities[item.id] || 0)
      if (qty > 0) {
        const available = getRoStock(selectedRo, item.id)
        if (qty > available) {
          errs[`item_${item.id}`] = `Only ${available} available for this RO`
        }
      }
    })
    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      showToast('Please fix errors before submitting', 'error')
      return
    }
    setSubmitting(true)
    const actType = useCustomType ? form.custom_type.trim() : form.activity_type
    const items_distributed = {}
    items.forEach(item => {
      const qty = Number(form.quantities[item.id] || 0)
      if (qty > 0) items_distributed[item.id] = qty
    })

    const { error } = await supabase.from('btl_activities').insert([{
      area_office_id: areaOfficeId,
      ro_name: selectedRo,
      activity_type: actType,
      location: form.location,
      activity_date: form.activity_date,
      items_distributed,
      leads_generated: Number(form.leads_generated) || 0,
      disbursements_made: Number(form.disbursements_made) || 0,
      notes: form.notes || null,
    }])

    if (error) showToast(error.message, 'error')
    else {
      showToast(`Activity logged! ${form.leads_generated || 0} leads recorded.`, 'success')
      setForm({
        activity_type: '', custom_type: '', location: '',
        activity_date: today, leads_generated: '',
        disbursements_made: '', notes: '', quantities: {}
      })
      setSelectedRo('')
      setUseCustomType(false)
      setErrors({})
      fetchData()
    }
    setSubmitting(false)
  }

  const thisMonthActs = activities.filter(a => a.activity_date?.startsWith(thisMonth))
  const filtered = thisMonthActs
    .filter(a => !roFilter || a.ro_name === roFilter)
    .filter(a => !typeFilter || a.activity_type === typeFilter)

  const totalLeads = filtered.reduce((s, a) => s + a.leads_generated, 0)
  const totalDisbs = filtered.reduce((s, a) => s + a.disbursements_made, 0)
  const allTypes = [...new Set(activities.map(a => a.activity_type))]

  const tableData = [
    ...filtered.map(a => ({
      id: a.id,
      date: a.activity_date,
      ro_name: a.ro_name,
      type: a.activity_type,
      location: a.location,
      items_total: Object.values(a.items_distributed || {}).reduce((x, v) => x + Number(v), 0),
      leads: a.leads_generated,
      disbursements: a.disbursements_made,
    })),
    { id: '__total__', date: 'TOTAL', ro_name: '', type: '', location: '', items_total: 0, leads: totalLeads, disbursements: totalDisbs }
  ]

  const columns = [
    { key: 'date', label: 'Date' },
    { key: 'ro_name', label: 'RO Name' },
    { key: 'type', label: 'Activity Type', render: v => v ? (
      <span className="px-2 py-1 rounded-full text-xs font-medium" style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>{v}</span>
    ) : null },
    { key: 'location', label: 'Location' },
    { key: 'items_total', label: 'Items Given', render: (v, row) => <span className={row.id === '__total__' ? 'font-bold text-purple-900' : ''}>{v}</span> },
    { key: 'leads', label: 'Leads', render: (v, row) => <span className={row.id === '__total__' ? 'font-bold text-purple-900' : ''}>{v}</span> },
    { key: 'disbursements', label: 'Disbursements', render: (v, row) => <span className={row.id === '__total__' ? 'font-bold text-purple-900' : ''}>{v}</span> },
  ]

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
  const focusStyle = {
    onFocus: e => e.target.style.boxShadow = '0 0 0 2px #6B21A8',
    onBlur: e => e.target.style.boxShadow = '',
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <ClipboardList size={18} /> Log New BTL Activity
            </h2>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-6">

            {/* Basic Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">

              {/* RO Selection - Compulsory */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">RO Name *</label>
                <select value={selectedRo} onChange={e => { setSelectedRo(e.target.value); setForm(f => ({ ...f, quantities: {} })) }}
                  className={`${inputClass} ${errors.ro_name ? 'border-red-400' : ''}`} {...focusStyle}>
                  <option value="">Select RO...</option>
                  {roList.map(ro => <option key={ro.id} value={ro.ro_name}>{ro.ro_name}</option>)}
                </select>
                {errors.ro_name && <p className="text-red-500 text-xs mt-1">{errors.ro_name}</p>}
              </div>

              {/* Activity Type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Activity Type *</label>
                {!useCustomType ? (
                  <div className="flex gap-2">
                    <select value={form.activity_type} onChange={e => setForm(f => ({ ...f, activity_type: e.target.value }))}
                      className={`flex-1 ${inputClass} ${errors.activity_type ? 'border-red-400' : ''}`} {...focusStyle}>
                      <option value="">Select type...</option>
                      {BUILT_IN_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <button type="button" onClick={() => setUseCustomType(true)}
                      className="px-3 py-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 text-xs whitespace-nowrap">
                      + Custom
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input value={form.custom_type} onChange={e => setForm(f => ({ ...f, custom_type: e.target.value }))}
                      placeholder="Type activity name..."
                      className={`flex-1 ${inputClass} ${errors.activity_type ? 'border-red-400' : ''}`} {...focusStyle} />
                    <button type="button" onClick={() => { setUseCustomType(false); setForm(f => ({ ...f, custom_type: '' })) }}
                      className="px-3 py-2 rounded-lg border border-gray-200 text-gray-500 hover:bg-gray-50 text-xs">
                      Back
                    </button>
                  </div>
                )}
                {errors.activity_type && <p className="text-red-500 text-xs mt-1">{errors.activity_type}</p>}
              </div>

              {/* Location */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location *</label>
                <input value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                  placeholder="Enter area or address"
                  className={`${inputClass} ${errors.location ? 'border-red-400' : ''}`} {...focusStyle} />
                {errors.location && <p className="text-red-500 text-xs mt-1">{errors.location}</p>}
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Activity Date</label>
                <input type="date" value={form.activity_date} onChange={e => setForm(f => ({ ...f, activity_date: e.target.value }))}
                  className={inputClass} {...focusStyle} />
              </div>

              {/* Leads */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Leads Generated</label>
                <input type="text" inputMode="numeric" value={form.leads_generated}
                  onChange={e => { const v = e.target.value; if (v === '' || /^\d+$/.test(v)) setForm(f => ({ ...f, leads_generated: v })) }}
                  placeholder="Enter 0 if none"
                  className={`${inputClass} ${errors.leads_generated ? 'border-red-400' : ''}`} {...focusStyle} />
                {errors.leads_generated && <p className="text-red-500 text-xs mt-1">{errors.leads_generated}</p>}
              </div>

              {/* Disbursements */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Disbursements Made</label>
                <input type="text" inputMode="numeric" value={form.disbursements_made}
                  onChange={e => { const v = e.target.value; if (v === '' || /^\d+$/.test(v)) setForm(f => ({ ...f, disbursements_made: v })) }}
                  placeholder="Enter 0 if none"
                  className={`${inputClass} ${errors.disbursements_made ? 'border-red-400' : ''}`} {...focusStyle} />
                {errors.disbursements_made && <p className="text-red-500 text-xs mt-1">{errors.disbursements_made}</p>}
              </div>
            </div>

            {/* Collateral Distributed — shows RO stock */}
            {selectedRo && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-1">Collateral Distributed</h3>
                <p className="text-xs text-gray-400 mb-3">Showing {selectedRo}'s available stock. Cannot exceed their allocation.</p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {items.map(item => {
                    const available = getRoStock(selectedRo, item.id)
                    const qty = Number(form.quantities[item.id] || 0)
                    const hasError = errors[`item_${item.id}`]
                    const Icon = ITEM_ICONS[item.name] || Package
                    return (
                      <div key={item.id} className={`border rounded-xl p-3 ${hasError ? 'border-red-300 bg-red-50' : 'border-gray-100'}`}>
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ backgroundColor: '#F3E8FF' }}>
                            <Icon size={14} style={{ color: '#6B21A8' }} />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-gray-700">{item.name}</p>
                            <p className="text-xs" style={{ color: available < 5 ? '#dc2626' : '#6B21A8' }}>
                              RO has: {available}
                            </p>
                          </div>
                        </div>
                        <input type="text" inputMode="numeric"
                          value={form.quantities[item.id] || ''}
                          onChange={e => {
                            const v = e.target.value
                            if (v === '' || /^\d+$/.test(v)) {
                              setForm(f => ({ ...f, quantities: { ...f.quantities, [item.id]: v } }))
                              if (errors[`item_${item.id}`]) setErrors(ev => { const ne = { ...ev }; delete ne[`item_${item.id}`]; return ne })
                            }
                          }}
                          placeholder="0"
                          className={`w-full px-2 py-1.5 border rounded-lg text-sm text-center focus:outline-none ${hasError ? 'border-red-400' : 'border-gray-200'}`}
                          onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                          onBlur={e => e.target.style.boxShadow = ''}
                          disabled={available === 0}
                        />
                        {hasError && <p className="text-red-500 text-xs mt-1">{hasError}</p>}
                        {available === 0 && <p className="text-xs text-gray-400 mt-1 text-center">No stock</p>}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
              <input value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                placeholder="Any remarks..." className={inputClass} {...focusStyle} />
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={submitting}
                className="px-8 py-3 rounded-xl text-white font-semibold text-sm flex items-center gap-2 transition-all"
                style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                {submitting ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : <ClipboardList size={16} />}
                {submitting ? 'Logging...' : 'Log Activity'}
              </button>
            </div>
          </form>
        </div>

        {/* History */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100">
            <h3 className="font-semibold text-gray-700">This Month's Activities</h3>
            <div className="flex gap-3 flex-wrap">
              <select value={roFilter} onChange={e => setRoFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none">
                <option value="">All ROs</option>
                {roList.map(ro => <option key={ro.id} value={ro.ro_name}>{ro.ro_name}</option>)}
              </select>
              <select value={typeFilter} onChange={e => setTypeFilter(e.target.value)}
                className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none">
                <option value="">All Types</option>
                {allTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>
          <DataTable columns={columns} data={tableData} loading={loading} />
        </div>
      </div>
    </Layout>
  )
}