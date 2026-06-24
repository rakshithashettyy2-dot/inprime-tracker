import { useState, useEffect, useCallback } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area } from 'recharts'
import { TrendingUp, X, Users, DollarSign, Package, Percent, IndianRupee, Search } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import Layout from '../../components/layout/Layout'
import StatCard from '../../components/ui/StatCard'

const PURPLE_SHADES = ['#3B0764','#6B21A8','#7C3AED','#A855F7','#C084FC','#E9D5FF','#F3E8FF']
const STATES = ['All States','Karnataka','Rajasthan','Haryana','Uttar Pradesh','Uttarakhand','Madhya Pradesh']
const REGIONS = ['All Regions', 'North', 'South']
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function Skeleton({ className }) {
  return <div className={`animate-pulse bg-gray-200 rounded ${className}`} />
}

function formatRupee(amount) {
  if (amount >= 100000) return `₹${(amount/100000).toFixed(1)}L`
  if (amount >= 1000) return `₹${(amount/1000).toFixed(1)}K`
  return `₹${amount}`
}

export default function Dashboard() {
  const now = new Date()
  const [selectedState, setSelectedState] = useState('All States')
  const [selectedRegion, setSelectedRegion] = useState('All Regions')
  const [selectedMonth, setSelectedMonth] = useState(`${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}`)
  const [selectedOffice, setSelectedOffice] = useState(null)
  const [officeStockView, setOfficeStockView] = useState(null)
  const [officeStockData, setOfficeStockData] = useState({})
  const [officeStockLoading, setOfficeStockLoading] = useState(false)
  const [offices, setOffices] = useState([])
  const [activities, setActivities] = useState([])
  const [dispatches, setDispatches] = useState([])
  const [allocations, setAllocations] = useState([])
  const [collateralItems, setCollateralItems] = useState([])
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    const [offRes, actRes, disRes, itemRes, allocRes] = await Promise.all([
      supabase.from('area_offices').select('*').eq('is_active', true),
      supabase.from('btl_activities').select('*'),
      supabase.from('hq_dispatches').select('*'),
      supabase.from('collateral_items').select('*'),
      supabase.from('ro_allocations').select('*'),
    ])
    setOffices(offRes.data || [])
    setActivities(actRes.data || [])
    setDispatches(disRes.data || [])
    setCollateralItems(itemRes.data || [])
    setAllocations(allocRes.data || [])
    setLoading(false)
  }, [])

  useEffect(() => {
    fetchData()
    const channel = supabase.channel('dashboard-realtime')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'btl_activities' }, fetchData)
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [fetchData])

  async function loadOfficeStock(office) {
    setOfficeStockView(office)
    setOfficeStockLoading(true)
    const [disRes, actRes, allocRes] = await Promise.all([
      supabase.from('hq_dispatches').select('*').eq('area_office_id', office.id),
      supabase.from('btl_activities').select('*').eq('area_office_id', office.id),
      supabase.from('ro_allocations').select('*').eq('area_office_id', office.id),
    ])
    const disps = disRes.data || []
    const acts = actRes.data || []
    const allocs = allocRes.data || []
    const stock = {}
    collateralItems.forEach(item => {
      const received = disps.filter(d => d.item_id === item.id).reduce((s, d) => s + d.quantity, 0)
      const allocated = allocs.filter(a => a.item_id === item.id).reduce((s, a) => s + a.quantity, 0)
      const used = acts.reduce((s, a) => s + Number((a.items_distributed || {})[item.id] || 0), 0)
      stock[item.id] = { received, allocated, used, remaining: received - allocated }
    })
    setOfficeStockData(stock)
    setOfficeStockLoading(false)
  }

  const monthActivities = activities.filter(a => a.activity_date?.startsWith(selectedMonth))
  const prevMonth = new Date(selectedMonth + '-01')
  prevMonth.setMonth(prevMonth.getMonth() - 1)
  const prevMonthStr = `${prevMonth.getFullYear()}-${String(prevMonth.getMonth()+1).padStart(2,'0')}`
  const prevActivities = activities.filter(a => a.activity_date?.startsWith(prevMonthStr))

  function sumField(arr, field) { return arr.reduce((s, a) => s + (a[field] || 0), 0) }
  function trend(curr, prev) {
    if (!prev) return null
    return Math.round(((curr - prev) / prev) * 100)
  }

  function calcDispatchCost(disps) {
    return disps.reduce((s, d) => {
      const item = collateralItems.find(i => i.id === d.item_id)
      return s + (item?.unit_cost || 0) * d.quantity
    }, 0)
  }

  // Filter offices by region and state
  const filteredOffices = offices.filter(o => {
    const regionMatch = selectedRegion === 'All Regions' || o.region === selectedRegion
    const stateMatch = selectedState === 'All States' || o.state === selectedState
    return regionMatch && stateMatch
  })

  const filteredActs = monthActivities.filter(a => {
    const off = offices.find(o => o.id === a.area_office_id)
    if (!off) return false
    const regionMatch = selectedRegion === 'All Regions' || off.region === selectedRegion
    const stateMatch = selectedState === 'All States' || off.state === selectedState
    return regionMatch && stateMatch
  })

  const filteredDisps = dispatches.filter(d => {
    if (!d.dispatch_date?.startsWith(selectedMonth)) return false
    const off = offices.find(o => o.id === d.area_office_id)
    if (!off) return false
    const regionMatch = selectedRegion === 'All Regions' || off.region === selectedRegion
    const stateMatch = selectedState === 'All States' || off.state === selectedState
    return regionMatch && stateMatch
  })

  const leads = sumField(filteredActs, 'leads_generated')
  const disbs = sumField(filteredActs, 'disbursements_made')
  const conversion = leads > 0 ? ((disbs / leads) * 100).toFixed(1) : '0.0'
  const prevLeads = sumField(prevActivities, 'leads_generated')
  const prevDisbs = sumField(prevActivities, 'disbursements_made')
  const totalSpent = calcDispatchCost(filteredDisps)
  const prevDispsAll = dispatches.filter(d => d.dispatch_date?.startsWith(prevMonthStr))
  const prevSpent = calcDispatchCost(prevDispsAll)
  const costPerLead = leads > 0 ? Math.round(totalSpent / leads) : 0
  const costPerDisb = disbs > 0 ? Math.round(totalSpent / disbs) : 0

  // Bar chart
  const barData = filteredOffices.map(o => {
    const acts = filteredActs.filter(a => a.area_office_id === o.id)
    return {
      name: o.name.length > 10 ? o.name.slice(0,10)+'…' : o.name,
      fullName: o.name,
      leads: sumField(acts, 'leads_generated'),
      disbursements: sumField(acts, 'disbursements_made'),
    }
  }).filter(d => d.leads > 0 || d.disbursements > 0)

  // Pie chart — spend by item
  const pieData = collateralItems.map((item, i) => {
    const total = filteredDisps.filter(d => d.item_id === item.id).reduce((s, d) => s + d.quantity * (item.unit_cost || 0), 0)
    return { name: item.name, value: total, color: PURPLE_SHADES[i % PURPLE_SHADES.length] }
  }).filter(d => d.value > 0)

  // Line chart
  const lineData = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1)
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`
    const acts = activities.filter(a => a.activity_date?.startsWith(key))
    return { month: MONTHS[d.getMonth()], disbursements: sumField(acts, 'disbursements_made') }
  })

  // Drill-down
  const drillActs = selectedOffice ? monthActivities.filter(a => a.area_office_id === selectedOffice.id) : []
  const drillDisps = selectedOffice ? dispatches.filter(d => d.area_office_id === selectedOffice.id) : []
  const drillSpent = calcDispatchCost(drillDisps)
  const drillLeads = sumField(drillActs, 'leads_generated')
  const drillDisbs = sumField(drillActs, 'disbursements_made')

  const CustomTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null
    return (
      <div className="bg-white border border-purple-200 rounded-lg p-3 shadow-lg text-sm">
        <p className="font-semibold text-purple-900">{payload[0]?.payload?.fullName}</p>
        <p className="text-purple-700">Leads: {payload[0]?.value}</p>
        {payload[1] && <p className="text-purple-500">Disbursements: {payload[1]?.value}</p>}
      </div>
    )
  }

  return (
    <Layout>
      <div className="space-y-6">

        {/* KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {loading ? Array.from({length:4}).map((_,i) => <Skeleton key={i} className="h-32" />) : <>
            <StatCard title="Total Leads" value={leads} subtitle="This month" icon={Users} trend={trend(leads, prevLeads)} />
            <StatCard title="Disbursements" value={disbs} subtitle="This month" icon={DollarSign} trend={trend(disbs, prevDisbs)} />
            <StatCard title="Conversion Rate" value={`${conversion}%`} subtitle="Leads to disbursements" icon={Percent} />
            <StatCard title="Collateral Spend" value={formatRupee(totalSpent)} subtitle="This month" icon={IndianRupee} trend={trend(totalSpent, prevSpent)} />
          </>}
        </div>

        {/* Filters */}
        <div className="bg-white rounded-xl p-4 shadow-sm flex flex-wrap gap-3 items-center">
          {/* Region tabs */}
          <div className="flex gap-1">
            {REGIONS.map(r => (
              <button key={r} onClick={() => setSelectedRegion(r)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all"
                style={{ backgroundColor: selectedRegion === r ? '#3B0764' : '#F3E8FF', color: selectedRegion === r ? 'white' : '#3B0764' }}>
                {r}
              </button>
            ))}
          </div>
          {/* State tabs */}
          <div className="flex gap-1 flex-wrap">
            {STATES.map(s => (
              <button key={s} onClick={() => setSelectedState(s)}
                className="px-3 py-1.5 rounded-lg text-sm font-medium transition-all"
                style={{ backgroundColor: selectedState === s ? '#6B21A8' : '#F3E8FF', color: selectedState === s ? 'white' : '#6B21A8' }}>
                {s}
              </button>
            ))}
          </div>
          <input type="month" value={selectedMonth} onChange={e => setSelectedMonth(e.target.value)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none" />
          <select value={selectedOffice?.id || ''}
            onChange={e => setSelectedOffice(filteredOffices.find(o => o.id === e.target.value) || null)}
            className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm focus:outline-none">
            <option value="">All Offices</option>
            {filteredOffices.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
          </select>
        </div>

        {/* Office Stock Checker */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4 flex flex-wrap items-center justify-between gap-3" style={{ backgroundColor: '#3B0764' }}>
            <h3 className="text-white font-semibold flex items-center gap-2">
              <Search size={18} /> Check Office Stock
            </h3>
            {officeStockView && (
              <button onClick={() => { setOfficeStockView(null); setOfficeStockData({}) }}
                className="text-purple-300 hover:text-white">
                <X size={18} />
              </button>
            )}
          </div>
          <div className="p-5">
            <div className="flex gap-3 flex-wrap mb-4">
              <select
                value={officeStockView?.id || ''}
                onChange={e => {
                  const office = offices.find(o => o.id === e.target.value)
                  if (office) loadOfficeStock(office)
                  else { setOfficeStockView(null); setOfficeStockData({}) }
                }}
                className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none min-w-48"
                onFocus={e => e.target.style.boxShadow = '0 0 0 2px #6B21A8'}
                onBlur={e => e.target.style.boxShadow = ''}>
                <option value="">Select office to check stock...</option>
                {offices.map(o => (
                  <option key={o.id} value={o.id}>{o.name} — {o.region || o.state}</option>
                ))}
              </select>
            </div>

            {officeStockLoading ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Array.from({length:4}).map((_,i) => <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />)}
              </div>
            ) : officeStockView && Object.keys(officeStockData).length > 0 ? (
              <>
                <p className="text-sm font-semibold text-gray-700 mb-3">
                  {officeStockView.name} — {officeStockView.region} — {officeStockView.state}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {collateralItems.map(item => {
                    const s = officeStockData[item.id] || { received: 0, allocated: 0, used: 0, remaining: 0 }
                    const pct = s.received > 0 ? Math.round((s.remaining / s.received) * 100) : 0
                    return (
                      <div key={item.id} className="border rounded-xl p-3"
                        style={{ borderColor: pct < 20 ? '#FCA5A5' : pct < 50 ? '#FDE68A' : '#BBF7D0' }}>
                        <p className="text-xs font-semibold text-gray-700 mb-2">{item.name}</p>
                        <p className="text-2xl font-bold" style={{ color: '#3B0764' }}>{s.remaining}</p>
                        <p className="text-xs text-gray-400 mt-1">of {s.received} received</p>
                        <div className="w-full h-1.5 bg-gray-100 rounded-full mt-2">
                          <div className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, pct)}%`,
                              backgroundColor: pct < 20 ? '#dc2626' : pct < 50 ? '#ca8a04' : '#16a34a'
                            }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : !officeStockView ? (
              <p className="text-sm text-gray-400">Select an office above to view their current stock status.</p>
            ) : null}
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-1 bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-700 mb-4">Leads by Office</h3>
            {loading ? <Skeleton className="h-48" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={barData}>
                  <XAxis dataKey="name" tick={{fontSize:10}} />
                  <YAxis tick={{fontSize:10}} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="leads" fill="#6B21A8" radius={[4,4,0,0]} />
                  <Bar dataKey="disbursements" fill="#A855F7" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-700 mb-4">Spend by Item (₹)</h3>
            {loading ? <Skeleton className="h-48" /> : pieData.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-gray-400 text-sm">No spend data</div>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={pieData} cx="50%" cy="50%" outerRadius={70} dataKey="value">
                    {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                  </Pie>
                  <Legend iconSize={10} wrapperStyle={{fontSize:'11px'}} />
                  <Tooltip formatter={(v) => `₹${v.toLocaleString('en-IN')}`} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-700 mb-4">Disbursements Trend (6 months)</h3>
            {loading ? <Skeleton className="h-48" /> : (
              <ResponsiveContainer width="100%" height={200}>
                <AreaChart data={lineData}>
                  <defs>
                    <linearGradient id="purpleGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6B21A8" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6B21A8" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="month" tick={{fontSize:10}} />
                  <YAxis tick={{fontSize:10}} />
                  <Tooltip />
                  <Area type="monotone" dataKey="disbursements" stroke="#6B21A8" fill="url(#purpleGrad)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Office Cost Analysis Table */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          <div className="px-6 py-4" style={{backgroundColor:'#3B0764'}}>
            <h3 className="text-white font-semibold">Office-wise Analysis</h3>
            <p className="text-purple-300 text-xs mt-0.5">Leads, disbursements and spend per office</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead style={{backgroundColor:'#F3E8FF'}}>
                <tr>
                  {['Office', 'Region', 'State', 'Leads', 'Disbursements', 'Spend (₹)', 'Cost/Lead', 'Conversion'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-purple-900">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({length:4}).map((_,i) => (
                    <tr key={i}>{Array.from({length:8}).map((_,j) => (
                      <td key={j} className="px-4 py-3"><div className="h-4 bg-gray-200 rounded animate-pulse" /></td>
                    ))}</tr>
                  ))
                ) : filteredOffices.map((office, i) => {
                  const acts = filteredActs.filter(a => a.area_office_id === office.id)
                  const oDisps = filteredDisps.filter(d => d.area_office_id === office.id)
                  const spent = calcDispatchCost(oDisps)
                  const oLeads = sumField(acts, 'leads_generated')
                  const oDisbs = sumField(acts, 'disbursements_made')
                  const cpl = oLeads > 0 ? Math.round(spent / oLeads) : 0
                  const conv = oLeads > 0 ? `${((oDisbs/oLeads)*100).toFixed(1)}%` : '0%'
                  return (
                    <tr key={office.id} className={`cursor-pointer ${i%2===0?'bg-white':'bg-purple-50'} hover:bg-purple-100`}
                      onClick={() => loadOfficeStock(office)}>
                      <td className="px-4 py-3 font-medium text-gray-800">{office.name}</td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{ backgroundColor: office.region === 'North' ? '#DBEAFE' : '#FCE7F3', color: office.region === 'North' ? '#1D4ED8' : '#BE185D' }}>
                          {office.region}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500">{office.state}</td>
                      <td className="px-4 py-3">{oLeads}</td>
                      <td className="px-4 py-3">{oDisbs}</td>
                      <td className="px-4 py-3 font-semibold" style={{color:'#6B21A8'}}>₹{spent.toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3" style={{color: cpl > 500 ? '#dc2626' : cpl > 200 ? '#ca8a04' : '#16a34a'}}>
                        {cpl > 0 ? `₹${cpl}` : '—'}
                      </td>
                      <td className="px-4 py-3 font-medium">{conv}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Drill-down */}
        {selectedOffice && (
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4" style={{backgroundColor:'#3B0764'}}>
              <h3 className="text-white font-semibold">Analysis: {selectedOffice.name}</h3>
              <button onClick={() => setSelectedOffice(null)} className="text-purple-300 hover:text-white"><X size={18} /></button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label:'Leads', value: drillLeads },
                  { label:'Disbursements', value: drillDisbs },
                  { label:'Collateral Spend', value: `₹${drillSpent.toLocaleString('en-IN')}` },
                  { label:'Cost Per Lead', value: drillLeads > 0 ? `₹${Math.round(drillSpent/drillLeads)}` : '—' },
                ].map((k,i) => (
                  <div key={i} className="rounded-lg p-4 text-center" style={{backgroundColor:'#F3E8FF'}}>
                    <div className="text-2xl font-bold" style={{color:'#3B0764'}}>{k.value}</div>
                    <div className="text-xs text-gray-500 mt-1">{k.label}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Recent Activity Feed */}
        <div className="bg-white rounded-xl p-5 shadow-sm">
          <h3 className="font-semibold text-gray-700 mb-4">Recent Activity Feed</h3>
          {loading ? <Skeleton className="h-48" /> : (
            <div className="space-y-3">
              {activities.slice().sort((a,b) => new Date(b.created_at) - new Date(a.created_at)).slice(0,10).map((a,i) => {
                const office = offices.find(o => o.id === a.area_office_id)
                return (
                  <div key={a.id} className="flex items-start gap-3 pb-3 border-b border-gray-50 last:border-0">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold"
                      style={{backgroundColor: PURPLE_SHADES[i % 4]}}>
                      {(office?.name || 'O')[0].toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800">{office?.name} — {a.activity_type}</p>
                      <p className="text-xs text-gray-500">{a.ro_name} · {a.location} · {a.activity_date}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="text-sm font-semibold" style={{color:'#6B21A8'}}>{a.leads_generated} leads</p>
                      <p className="text-xs text-gray-400">{a.disbursements_made} disb.</p>
                    </div>
                  </div>
                )
              })}
              {activities.length === 0 && <p className="text-center text-gray-400 text-sm py-8">No activities logged yet</p>}
            </div>
          )}
        </div>

      </div>
    </Layout>
  )
}