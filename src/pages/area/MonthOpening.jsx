import { useState, useEffect, useCallback } from 'react'
import { Calendar, Lock, Check, Package } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'
import { Key, BookOpen, Smartphone, BookMarked, Tag, Image, PenLine } from 'lucide-react'

const ITEM_ICONS = {
  'Keychain': Key, 'Brochure': BookOpen, 'Phone Stand': Smartphone,
  'Diary': BookMarked, 'Sticker': Tag, 'Wall Poster': Image, 'Scribble Pad': PenLine,
}

export default function MonthOpening() {
  const { areaOfficeId } = useRole()
  const showToast = useToast()

  const now = new Date()
  const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const monthLabel = now.toLocaleString('en-IN', { month: 'long', year: 'numeric' })

  const [items, setItems] = useState([])
  const [existing, setExisting] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [quantities, setQuantities] = useState({})

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [itemRes, openRes] = await Promise.all([
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('month_opening')
        .select('*')
        .eq('area_office_id', areaOfficeId)
        .eq('month_year', currentMonth)
        .single(),
    ])
    setItems(itemRes.data || [])
    if (openRes.data) setExisting(openRes.data)
    setLoading(false)
  }, [areaOfficeId, currentMonth])

  useEffect(() => { fetchData() }, [fetchData])

  async function handleSubmit(e) {
    e.preventDefault()
    const hasAny = Object.values(quantities).some(v => Number(v) > 0)
    if (!hasAny) {
      showToast('Please enter at least one collateral count', 'error')
      return
    }
    setSubmitting(true)

    const stock_opening = {}
    items.forEach(item => {
      stock_opening[item.id] = Number(quantities[item.id] || 0)
    })

    const { error } = await supabase.from('month_opening').insert([{
      area_office_id: areaOfficeId,
      month_year: currentMonth,
      stock_opening,
    }])

    if (error) showToast(error.message, 'error')
    else {
      showToast('Month opening stock recorded and locked!', 'success')
      fetchData()
    }
    setSubmitting(false)
  }

  const inputClass = "w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none"

  if (loading) {
    return (
      <Layout>
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-24 bg-gray-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Header */}
        <div className="rounded-xl p-6 text-white relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #3B0764 0%, #7C3AED 100%)' }}>
          <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full opacity-10 bg-white" />
          <div className="relative z-10">
            <div className="flex items-center gap-2 text-purple-200 text-sm mb-1">
              <Calendar size={16} /> Month Opening Entry
            </div>
            <h2 className="text-3xl font-bold">{monthLabel}</h2>
            <p className="text-purple-200 mt-1 text-sm">
              Enter the collateral count you have at the start of this month.
            </p>
            {existing && (
              <div className="flex items-center gap-2 mt-2 text-green-300 text-sm font-medium">
                <Lock size={14} /> Submitted and locked on {existing.submitted_at?.split('T')[0]}
              </div>
            )}
          </div>
        </div>

        {/* Already submitted */}
        {existing ? (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
              <h2 className="text-white font-semibold flex items-center gap-2">
                <Lock size={18} /> Opening Stock — {monthLabel}
              </h2>
              <p className="text-purple-300 text-xs mt-0.5">This entry is locked and cannot be changed</p>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {items.map(item => {
                  const qty = Number((existing.stock_opening || {})[item.id] || 0)
                  const Icon = ITEM_ICONS[item.name] || Package
                  return (
                    <div key={item.id} className="border border-gray-100 rounded-xl p-4 text-center"
                      style={{ backgroundColor: '#FAF5FF' }}>
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center mx-auto mb-2"
                        style={{ backgroundColor: '#F3E8FF' }}>
                        <Icon size={20} style={{ color: '#6B21A8' }} />
                      </div>
                      <p className="text-xs font-semibold text-gray-600 mb-1">{item.name}</p>
                      <p className="text-3xl font-bold" style={{ color: '#3B0764' }}>{qty}</p>
                      <p className="text-xs text-gray-400 mt-1">units at opening</p>
                    </div>
                  )
                })}
              </div>
              <div className="mt-4 p-3 rounded-lg flex items-center gap-2 text-sm"
                style={{ backgroundColor: '#DCFCE7', color: '#16a34a' }}>
                <Lock size={14} />
                This entry was submitted on {existing.submitted_at?.split('T')[0]} and is locked for this month.
              </div>
            </div>
          </div>
        ) : (
          /* Entry Form */
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
              <h2 className="text-white font-semibold flex items-center gap-2">
                <Package size={18} /> Enter Opening Stock
              </h2>
              <p className="text-purple-300 text-xs mt-0.5">
                This can only be submitted once per month and cannot be edited after submission
              </p>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              <div className="p-3 rounded-lg text-sm"
                style={{ backgroundColor: '#FEF9C3', color: '#92400E' }}>
                ⚠️ Once submitted, this entry is <strong>permanently locked</strong> for {monthLabel}. Please double-check before submitting.
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {items.map(item => {
                  const Icon = ITEM_ICONS[item.name] || Package
                  return (
                    <div key={item.id} className="border border-gray-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                          style={{ backgroundColor: '#F3E8FF' }}>
                          <Icon size={16} style={{ color: '#6B21A8' }} />
                        </div>
                        <p className="text-xs font-semibold text-gray-700">{item.name}</p>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={quantities[item.id] || ''}
                        onChange={e => {
                          const v = e.target.value
                          if (v === '' || /^\d+$/.test(v)) {
                            setQuantities(q => ({ ...q, [item.id]: v }))
                          }
                        }}
                        placeholder="0"
                        className="w-full px-2 py-2 border border-gray-200 rounded-lg text-sm text-center focus:outline-none"
                        onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                        onBlur={e => e.target.style.boxShadow = ''}
                      />
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={submitting}
                  className="px-8 py-3 rounded-xl text-white font-semibold text-sm flex items-center gap-2 transition-all"
                  style={{ backgroundColor: submitting ? '#7C3AED' : '#6B21A8' }}
                  onMouseEnter={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#3B0764' }}
                  onMouseLeave={e => { if (!submitting) e.currentTarget.style.backgroundColor = '#6B21A8' }}>
                  {submitting
                    ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    : <Check size={16} />}
                  {submitting ? 'Submitting...' : 'Submit & Lock Opening Stock'}
                </button>
              </div>
            </form>
          </div>
        )}

      </div>
    </Layout>
  )
}