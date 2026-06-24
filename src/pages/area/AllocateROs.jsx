import { useState, useEffect, useCallback } from 'react'
import { Plus, X, Check, Users } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

export default function AllocateROs() {
  const { areaOfficeId } = useRole()
  const showToast = useToast()

  const [roList, setRoList] = useState([])
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [activities, setActivities] = useState([])
  const [allocations, setAllocations] = useState([])
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [newRoName, setNewRoName] = useState('')
  const [selectedRo, setSelectedRo] = useState('')
  const [quantities, setQuantities] = useState({})
  const [allocationDate, setAllocationDate] = useState(new Date().toISOString().split('T')[0])
  const [errors, setErrors] = useState({})

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [roRes, itemRes, disRes, actRes, allocRes] = await Promise.all([
      supabase.from('ro_list').select('*').eq('area_office_id', areaOfficeId).eq('is_active', true).order('ro_name'),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('hq_dispatches').select('*').eq('area_office_id', areaOfficeId),
      supabase.from('btl_activities').select('*').eq('area_office_id', areaOfficeId),
      supabase.from('ro_allocations').select('*').eq('area_office_id', areaOfficeId),
    ])
    setRoList(roRes.data || [])
    setItems(itemRes.data || [])
    setDispatches(disRes.data || [])
    setActivities(actRes.data || [])
    setAllocations(allocRes.data || [])
    setLoading(false)
  }, [areaOfficeId])

  useEffect(() => { fetchData() }, [fetchData])

  // Office available stock
  function getOfficeStock(itemId) {
    const received = dispatches.filter(d => d.item_id === itemId).reduce((s, d) => s + d.quantity, 0)
    const allocated = allocations.filter(a => a.item_id === itemId).reduce((s, a) => s + a.quantity, 0)
    return received - allocated
  }

  // RO existing stock
  function getRoStock(roName, itemId) {
    const allocated = allocations.filter(a => a.ro_name === roName && a.item_id === itemId).reduce((s, a) => s + a.quantity, 0)
    const used = activities.filter(a => a.ro_name === roName).reduce((s, a) => s + Number((a.items_distributed || {})[itemId] || 0), 0)
    return allocated - used
  }

  // Add RO
  async function addRO() {
    if (!newRoName.trim()) return
    if (roList.length >= 20) { showToast('Maximum 20 ROs allowed', 'error'); return }
    if (roList.find(r => r.ro_name.toLowerCase() === newRoName.trim().toLowerCase())) {
      showToast('RO already exists', 'error'); return
    }
    const { error } = await supabase.from('ro_list').insert([{
      area_office_id: areaOfficeId, ro_name: newRoName.trim(), is_active: true
    }])
    if (error) showToast(error.message, 'error')
    else { showToast('RO added', 'success'); setNewRoName(''); fetchData() }
  }

  // Remove RO
  async function removeRO(id, name) {
    if (!window.confirm(`Remove ${name} from your RO list?`)) return
    const { error } = await supabase.from('ro_list').update({ is_active: false }).eq('id', id)
    if (error) showToast(error.message, 'error')
    else { showToast('RO removed', 'info'); fetchData() }
  }

  // Validate allocations
  function validate() {
    const errs = {}
    if (!selectedRo) { errs.ro = 'Select an RO'; return errs }
    const hasAny = Object.values(quantities).some(v => Number(v) > 0)
    if (!hasAny) { errs.general = 'Enter quantity for at least one item'; return errs }
    items.forEach(item => {
      const qty = Number(quantities[item.id] || 0)
      if (qty > 0) {
        const available = getOfficeStock(item.id)
        if (qty > available) errs[`item_${item.id}`] = `Only ${available} available`
      }
    })
    return errs
  }

  // Submit allocation
  async function handleAllocate(e) {
    e.preventDefault()
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      showToast('Please fix errors', 'error'); return
    }
    setSubmitting(true)

    const rows = items
      .filter(item => Number(quantities[item.id] || 0) > 0)
      .map(item => ({
        area_office_id: areaOfficeId,
        ro_name: selectedRo,
        item_id: item.id,
        quantity: Number(quantities[item.id]),
        allocation_date: allocationDate,
      }))

    const { error } = await supabase.from('ro_allocations').insert(rows)
    if (error) showToast(error.message, 'error')
    else {
      showToast(`Stock allocated to ${selectedRo}`, 'success')
      setQuantities({})
      setSelectedRo('')
      setErrors({})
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

        {/* Section 1 — Manage ROs */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold flex items-center gap-2">
              <Users size={18} /> My Relationship Officers
            </h2>
            <p className="text-purple-300 text-xs mt-0.5">{roList.length}/20 ROs</p>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex flex-wrap gap-2 min-h-10">
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-8 w-24 bg-gray-200 rounded-full animate-pulse" />
                ))
              ) : roList.length === 0 ? (
                <p className="text-sm text-gray-400">No ROs added yet.</p>
              ) : roList.map(ro => (
                <div key={ro.id} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium"
                  style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                  {ro.ro_name}
                  <button onClick={() => removeRO(ro.id, ro.ro_name)}
                    className="ml-1 hover:text-red-500 transition-colors">
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={newRoName} onChange={e => setNewRoName(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addRO())}
                placeholder="Type RO name and press Add..."
                className="flex-1 px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"
                {...focusStyle} />
              <button onClick={addRO} disabled={!newRoName.trim() || roList.length >= 20}
                className="px-4 py-2.5 rounded-lg text-white text-sm font-medium flex items-center gap-1.5 disabled:opacity-50 transition-all"
                style={{ backgroundColor: '#6B21A8' }}
                onMouseEnter={e => { if (!e.currentTarget.disabled) e.currentTarget.style.backgroundColor = '#3B0764' }}
                onMouseLeave={e => e.currentTarget.style.backgroundColor = '#6B21A8'}>
                <Plus size={15} /> Add RO
              </button>
            </div>
          </div>
        </div>

        {/* Section 2 — Allocate Stock */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold">Allocate Collateral to RO</h2>
            <p className="text-purple-300 text-xs mt-0.5">Stock deducted from your office inventory on allocation</p>
          </div>
          <form onSubmit={handleAllocate} className="p-6 space-y-5">

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Select RO *</label>
                <select value={selectedRo}
                  onChange={e => { setSelectedRo(e.target.value); setQuantities({}); setErrors({}) }}
                  className={`${inputClass} ${errors.ro ? 'border-red-400' : ''}`} {...focusStyle}>
                  <option value="">Select RO...</option>
                  {roList.map(ro => <option key={ro.id} value={ro.ro_name}>{ro.ro_name}</option>)}
                </select>
                {errors.ro && <p className="text-red-500 text-xs mt-1">{errors.ro}</p>}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Allocation Date</label>
                <input type="date" value={allocationDate}
                  onChange={e => setAllocationDate(e.target.value)}
                  className={inputClass} {...focusStyle} />
              </div>
            </div>

            {errors.general && (
              <p className="text-red-500 text-sm">{errors.general}</p>
            )}

            {/* Items grid */}
            <div>
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                Collateral to Allocate
                {selectedRo && <span className="text-purple-500 font-normal ml-2">— showing office available stock</span>}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {items.map(item => {
                  const officeAvail = getOfficeStock(item.id)
                  const roHas = selectedRo ? getRoStock(selectedRo, item.id) : 0
                  const hasError = errors[`item_${item.id}`]
                  return (
                    <div key={item.id}
                      className={`border rounded-xl p-3 ${hasError ? 'border-red-300 bg-red-50' : 'border-gray-100'}`}>
                      <p className="text-xs font-semibold text-gray-700 mb-1">{item.name}</p>
                      <p className="text-xs mb-1" style={{ color: officeAvail < 5 ? '#dc2626' : '#6B21A8' }}>
                        Office: {officeAvail}
                      </p>
                      {selectedRo && (
                        <p className="text-xs mb-2 text-gray-500">
                          {selectedRo} has: {roHas}
                        </p>
                      )}
                      <input
                        type="text" inputMode="numeric"
                        value={quantities[item.id] || ''}
                        onChange={e => {
                          const v = e.target.value
                          if (v === '' || /^\d+$/.test(v)) {
                            setQuantities(q => ({ ...q, [item.id]: v }))
                            if (errors[`item_${item.id}`]) setErrors(ev => { const ne = { ...ev }; delete ne[`item_${item.id}`]; return ne })
                          }
                        }}
                        placeholder="0"
                        disabled={officeAvail === 0}
                        className={`w-full px-2 py-1.5 border rounded-lg text-sm text-center focus:outline-none disabled:bg-gray-50 disabled:text-gray-300 ${hasError ? 'border-red-400' : 'border-gray-200'}`}
                        onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                        onBlur={e => e.target.style.boxShadow = ''}
                      />
                      {hasError && <p className="text-red-500 text-xs mt-1">{hasError}</p>}
                      {officeAvail === 0 && <p className="text-xs text-gray-400 mt-1 text-center">No stock</p>}
                    </div>
                  )
                })}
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
                  : <Check size={15} />}
                {submitting ? 'Allocating...' : 'Allocate Stock'}
              </button>
            </div>
          </form>
        </div>

        {/* Section 3 — RO Stock Summary */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h2 className="text-white font-semibold">RO Stock Summary</h2>
            <p className="text-purple-300 text-xs mt-0.5">Current stock held by each RO</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: '#F3E8FF' }}>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-purple-900 sticky left-0 bg-purple-50">RO Name</th>
                  {items.map(item => (
                    <th key={item.id} colSpan={3}
                      className="px-4 py-3 text-center text-xs font-semibold text-purple-900 border-l border-purple-100">
                      {item.name}
                    </th>
                  ))}
                </tr>
                <tr style={{ backgroundColor: '#FAF5FF' }}>
                  <th className="px-4 py-2 sticky left-0 bg-purple-50" />
                  {items.map(item => (
                    <>
                      <th key={`${item.id}-a`} className="px-3 py-2 text-center text-xs text-purple-600 border-l border-purple-100">Given</th>
                      <th key={`${item.id}-u`} className="px-3 py-2 text-center text-xs text-purple-600">Used</th>
                      <th key={`${item.id}-r`} className="px-3 py-2 text-center text-xs text-purple-600">Left</th>
                    </>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i}>
                      {Array.from({ length: 1 + items.length * 3 }).map((_, j) => (
                        <td key={j} className="px-4 py-3">
                          <div className="h-4 bg-gray-200 rounded animate-pulse" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : roList.length === 0 ? (
                  <tr>
                    <td colSpan={1 + items.length * 3} className="px-4 py-8 text-center text-gray-400">
                      No ROs added yet
                    </td>
                  </tr>
                ) : roList.map((ro, i) => (
                  <tr key={ro.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                    <td className="px-4 py-3 font-semibold text-gray-800 sticky left-0 bg-inherit">{ro.ro_name}</td>
                    {items.map(item => {
                      const allocated = allocations.filter(a => a.ro_name === ro.ro_name && a.item_id === item.id).reduce((s, a) => s + a.quantity, 0)
                      const used = activities.filter(a => a.ro_name === ro.ro_name).reduce((s, a) => s + Number((a.items_distributed || {})[item.id] || 0), 0)
                      const remaining = allocated - used
                      return (
                        <>
                          <td key={`${item.id}-a`} className="px-3 py-3 text-center text-gray-600 border-l border-purple-50">{allocated}</td>
                          <td key={`${item.id}-u`} className="px-3 py-3 text-center text-gray-600">{used}</td>
                          <td key={`${item.id}-r`} className="px-3 py-3 text-center font-semibold"
                            style={{ color: remaining < 0 ? '#dc2626' : remaining === 0 && allocated > 0 ? '#ca8a04' : '#16a34a' }}>
                            {remaining}
                          </td>
                        </>
                      )
                    })}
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