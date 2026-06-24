import { useState, useEffect, useCallback } from 'react'
import { Package, Key, BookOpen, Smartphone, BookMarked, Tag, Image, PenLine } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Layout from '../../components/layout/Layout'
import { useToast } from '../../components/ui/Toast'

const ITEM_ICONS = {
  'Keychain': Key, 'Brochure': BookOpen, 'Phone Stand': Smartphone,
  'Diary': BookMarked, 'Sticker': Tag, 'Wall Poster': Image, 'Scribble Pad': PenLine,
}

function ProgressBar({ value }) {
  const color = value > 50 ? '#16a34a' : value >= 20 ? '#ca8a04' : '#dc2626'
  return (
    <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden mt-2">
      <div className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color }} />
    </div>
  )
}

function StockCard({ item, received, distributed, lastReceived }) {
  const remaining = received - distributed
  const pct = received > 0 ? Math.round((remaining / received) * 100) : 0
  const color = pct > 50 ? '#16a34a' : pct >= 20 ? '#ca8a04' : '#dc2626'
  const Icon = ITEM_ICONS[item.name] || Package

  return (
    <div className="bg-white rounded-xl p-5 shadow-sm flex flex-col gap-3"
      style={{ borderTop: '3px solid #6B21A8' }}>
      <div className="flex items-start justify-between">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: '#F3E8FF' }}>
          <Icon size={20} style={{ color: '#6B21A8' }} />
        </div>
        <span className="text-xs font-semibold px-2 py-1 rounded-full"
          style={{ backgroundColor: pct > 50 ? '#dcfce7' : pct >= 20 ? '#fef9c3' : '#fee2e2', color }}>
          {received === 0 ? 'No Stock' : `${pct}%`}
        </span>
      </div>
      <div>
        <p className="text-sm font-semibold text-gray-600">{item.name}</p>
        <p className="text-4xl font-bold mt-1" style={{ color: '#3B0764' }}>{remaining}</p>
        <ProgressBar value={pct} />
      </div>
      <div className="space-y-1">
        <p className="text-xs text-gray-400">
          Received: <span className="font-medium text-gray-600">{received}</span> &nbsp;|&nbsp;
          Distributed: <span className="font-medium text-gray-600">{distributed}</span>
        </p>
        {lastReceived && (
          <p className="text-xs text-gray-400">Last received: <span className="font-medium">{lastReceived}</span></p>
        )}
      </div>
    </div>
  )
}

export default function AreaStock() {
  const { areaOfficeId, user } = useRole()
  const showToast = useToast()
  const [office, setOffice] = useState(null)
  const [items, setItems] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [activities, setActivities] = useState([])
  const [allocations, setAllocations] = useState([])
  const [loading, setLoading] = useState(true)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const monthName = new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })

  const fetchData = useCallback(async () => {
    if (!areaOfficeId) return
    setLoading(true)
    const [offRes, itemRes, disRes, actRes, allocRes] = await Promise.all([
      supabase.from('area_offices').select('*').eq('id', areaOfficeId).single(),
      supabase.from('collateral_items').select('*').order('name'),
      supabase.from('hq_dispatches').select('*').eq('area_office_id', areaOfficeId).order('dispatch_date', { ascending: false }),
      supabase.from('btl_activities').select('*').eq('area_office_id', areaOfficeId).order('activity_date', { ascending: false }),
      supabase.from('ro_allocations').select('*').eq('area_office_id', areaOfficeId),
    ])
    setOffice(offRes.data)
    setItems(itemRes.data || [])
    setDispatches(disRes.data || [])
    setActivities(actRes.data || [])
    setAllocations(allocRes.data || [])
    setLoading(false)
  }, [areaOfficeId])

  useEffect(() => {
    fetchData()
    const channel = supabase.channel('area-stock-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'hq_dispatches', filter: `area_office_id=eq.${areaOfficeId}` },
        () => { fetchData(); showToast('📦 New stock received from HQ!', 'success') })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'btl_activities', filter: `area_office_id=eq.${areaOfficeId}` },
        () => { fetchData(); showToast('✅ Stock Updated!', 'success') })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'ro_allocations', filter: `area_office_id=eq.${areaOfficeId}` },
        () => { fetchData(); showToast('📋 RO allocation updated!', 'info') })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [fetchData, areaOfficeId])

  function getStock(itemId) {
    const received = dispatches.filter(d => d.item_id === itemId).reduce((s, d) => s + d.quantity, 0)
    // Distributed = what has been allocated to ROs
    const distributed = allocations.filter(a => a.item_id === itemId).reduce((s, a) => s + a.quantity, 0)
    const lastDispatch = dispatches.filter(d => d.item_id === itemId)[0]
    return { received, distributed, lastReceived: lastDispatch?.dispatch_date || null }
  }

  const recentActivities = activities.slice(0, 5)

  if (loading) {
    return (
      <Layout>
        <div className="space-y-6">
          <div className="h-28 bg-gray-200 rounded-xl animate-pulse" />
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-44 bg-gray-200 rounded-xl animate-pulse" />
            ))}
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* Top Banner */}
        <div className="rounded-xl p-6 text-white relative overflow-hidden"
          style={{ background: 'linear-gradient(135deg, #3B0764 0%, #6B21A8 100%)' }}>
          <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full opacity-10 bg-white" />
          <div className="absolute -right-5 -bottom-10 w-32 h-32 rounded-full opacity-10 bg-white" />
          <div className="relative z-10">
            <p className="text-purple-200 text-sm">{greeting},</p>
            <h2 className="text-2xl font-bold mt-0.5">{user?.full_name || office?.manager_name || 'Officer'}</h2>
            <p className="text-purple-200 mt-1">{office?.name} — {office?.state}</p>
            <p className="text-purple-300 text-sm mt-0.5">{monthName}</p>
          </div>
        </div>

        {/* Stock Grid */}
        <div>
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
            Current Stock Status
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {items.map(item => {
              const { received, distributed, lastReceived } = getStock(item.id)
              return (
                <StockCard key={item.id} item={item}
                  received={received} distributed={distributed} lastReceived={lastReceived} />
              )
            })}
          </div>
        </div>

        {/* Recent Activities */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h3 className="text-white font-semibold">Recent BTL Activities</h3>
            <p className="text-purple-300 text-xs mt-0.5">Last 5 activities logged</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: '#F3E8FF' }}>
                <tr>
                  {['Date', 'RO Name', 'Activity Type', 'Items Given', 'Leads'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {recentActivities.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-gray-400">
                      No activities logged yet
                    </td>
                  </tr>
                ) : recentActivities.map((a, i) => {
                  const totalItems = Object.values(a.items_distributed || {}).reduce((s, v) => s + Number(v), 0)
                  return (
                    <tr key={a.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                      <td className="px-4 py-3">{a.activity_date}</td>
                      <td className="px-4 py-3 font-medium">{a.ro_name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-1 rounded-full text-xs font-medium"
                          style={{ backgroundColor: '#F3E8FF', color: '#6B21A8' }}>
                          {a.activity_type}
                        </span>
                      </td>
                      <td className="px-4 py-3">{totalItems}</td>
                      <td className="px-4 py-3 font-semibold" style={{ color: '#6B21A8' }}>{a.leads_generated}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Receipt Details */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{ backgroundColor: '#3B0764' }}>
            <h3 className="text-white font-semibold">Stock Receipt History</h3>
            <p className="text-purple-300 text-xs mt-0.5">All collateral received from HQ</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{ backgroundColor: '#F3E8FF' }}>
                <tr>
                  {['Date', 'Item', 'Quantity Received', 'Notes'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dispatches.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-gray-400">
                      No stock received yet
                    </td>
                  </tr>
                ) : dispatches.map((d, i) => {
                  const item = items.find(it => it.id === d.item_id)
                  return (
                    <tr key={d.id} className={i % 2 === 0 ? 'bg-white' : 'bg-purple-50'}>
                      <td className="px-4 py-3">{d.dispatch_date}</td>
                      <td className="px-4 py-3 font-medium">{item?.name || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="font-semibold" style={{ color: '#6B21A8' }}>+{d.quantity}</span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{d.notes || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

      </div>
    </Layout>
  )
}