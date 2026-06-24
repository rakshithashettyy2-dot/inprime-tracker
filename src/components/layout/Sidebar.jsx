import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard, Send, Package, Building2, FileBarChart,
  ClipboardList, CalendarCheck, Download,
  LogOut, Menu, X, ShoppingCart, Boxes, Users, Calendar
} from 'lucide-react'

const hqNav = [
  { icon: LayoutDashboard, label: 'Dashboard',        path: '/hq/dashboard' },
  { icon: Send,            label: 'Dispatch Stock',   path: '/hq/dispatch' },
  { icon: Package,         label: 'All Offices Stock',path: '/hq/offices-stock' },
  { icon: Building2,       label: 'Manage Offices',   path: '/hq/manage-offices' },
  { icon: Package,         label: 'Manage Items',     path: '/hq/manage-items' },
  { icon: FileBarChart,    label: 'Reports & Export', path: '/hq/reports' },
  { icon: FileBarChart, label: 'Collateral Report', path: '/hq/collateral-report' },
  { icon: ShoppingCart,    label: 'Stock Requests',   path: '/hq/stock-requests' },
]

const areaNav = [
  { icon: Boxes,         label: 'My Stock',        path: '/area/stock' },
  { icon: ClipboardList, label: 'Log Activity',    path: '/area/log-activity' },
  { icon: CalendarCheck, label: 'Monthly Status',  path: '/area/monthly-status' },
  { icon: Users, label: 'Allocate to ROs', path: '/area/allocate' },
  { icon: Download,      label: 'My Reports',      path: '/area/my-reports' },
  { icon: ShoppingCart,  label: 'Request Stock',   path: '/area/stock-request' },
  { icon: Calendar, label: 'Month Opening', path: '/area/month-opening' }
]

export default function Sidebar({ role, userName, officeName, onLogout }) {
  const [open, setOpen] = useState(false)
  const navItems = role === 'hq_admin' ? hqNav : areaNav

  const SidebarContent = () => (
    <div className="flex flex-col h-full" style={{ backgroundColor: '#3B0764' }}>
      <div className="px-6 py-6 border-b border-purple-800">
        <div className="text-white font-bold text-xl">InPrime Finserv</div>
        <div className="text-purple-200 text-xs mt-1">Marketing Portal</div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ icon: Icon, label, path }) => (
          <NavLink
            key={path}
            to={path}
            onClick={() => setOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                isActive ? 'text-white' : 'text-purple-200 hover:text-white'
              }`
            }
            style={({ isActive }) => isActive ? { backgroundColor: '#6B21A8' } : {}}
            onMouseEnter={e => {
              if (!e.currentTarget.style.backgroundColor?.includes('6B21A8'))
                e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'
            }}
            onMouseLeave={e => {
              if (!e.currentTarget.style.backgroundColor?.includes('6B21A8'))
                e.currentTarget.style.backgroundColor = ''
            }}
          >
            <Icon size={18} />
            {label}
          </NavLink>
        ))}
      </nav>

      <div className="px-4 py-4 border-t border-purple-800">
        <div className="mb-3">
          <div className="text-white text-sm font-semibold truncate">{userName}</div>
          <div className="text-purple-300 text-xs truncate">
            {role === 'hq_admin' ? 'Headquarters' : officeName}
          </div>
        </div>
        <button onClick={onLogout}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-purple-200 hover:text-white text-sm transition-all duration-200"
          onMouseEnter={e => e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)'}
          onMouseLeave={e => e.currentTarget.style.backgroundColor = ''}>
          <LogOut size={16} /> Logout
        </button>
      </div>
    </div>
  )

  return (
    <>
      <button className="md:hidden fixed top-4 left-4 z-50 p-2 rounded-lg text-white"
        style={{ backgroundColor: '#3B0764' }}
        onClick={() => setOpen(!open)}>
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>

      {open && (
        <div className="md:hidden fixed inset-0 z-40 bg-black bg-opacity-50"
          onClick={() => setOpen(false)} />
      )}

      <div className={`md:hidden fixed top-0 left-0 z-40 h-full w-64 transform transition-transform duration-300 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <SidebarContent />
      </div>

      <div className="hidden md:flex md:flex-col md:w-64 md:min-h-screen flex-shrink-0">
        <SidebarContent />
      </div>
    </>
  )
}