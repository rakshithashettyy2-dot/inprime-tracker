import { TrendingUp, TrendingDown } from 'lucide-react'

export default function StatCard({ title, value, subtitle, icon: Icon, trend, bgColor }) {
  return (
    <div
      className="bg-white rounded-xl p-5 shadow-sm flex items-start justify-between"
      style={{ borderLeft: '4px solid #6B21A8', backgroundColor: bgColor || 'white' }}
    >
      <div className="flex-1">
        <p className="text-sm text-gray-500 font-medium">{title}</p>
        <p className="text-3xl font-bold mt-1" style={{ color: '#3B0764' }}>{value}</p>
        {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
        {trend !== undefined && trend !== null && (
          <div className={`flex items-center gap-1 mt-2 text-sm font-medium ${trend >= 0 ? 'text-green-600' : 'text-red-500'}`}>
            {trend >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
            {Math.abs(trend)}% vs last month
          </div>
        )}
      </div>
      {Icon && (
        <div className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0 ml-4"
          style={{ backgroundColor: '#F3E8FF' }}>
          <Icon size={22} style={{ color: '#6B21A8' }} />
        </div>
      )}
    </div>
  )
}