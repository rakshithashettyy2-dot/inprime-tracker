import { useNavigate, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useRole } from '../../hooks/useRole'
import Sidebar from './Sidebar'
import PageWrapper from './PageWrapper'

const pageTitles = {
  '/hq/dashboard':      'Dashboard',
  '/hq/dispatch':       'Dispatch Stock',
  '/hq/offices-stock':  'All Offices Stock',
  '/hq/manage-offices': 'Manage Offices',
  '/hq/reports':        'Reports & Export',
  '/area/stock':        'My Stock',
  '/area/allocate':     'Allocate to ROs',
  '/area/log-activity': 'Log Activity',
  '/area/monthly-status':'Monthly Status',
  '/area/my-reports':   'My Reports',
}

export default function Layout({ children }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { role, user } = useRole()
  const [officeName, setOfficeName] = useState('')

  const pageTitle = pageTitles[location.pathname] || 'InPrime Tracker'
  const today = new Date().toLocaleDateString('en-IN', { weekday:'long', year:'numeric', month:'long', day:'numeric' })

  useEffect(() => {
    async function fetchOffice() {
      if (role === 'area_officer' && user?.area_office_id) {
        const { data } = await supabase
          .from('area_offices')
          .select('name')
          .eq('id', user.area_office_id)
          .single()
        if (data) setOfficeName(data.name)
      }
    }
    fetchOffice()
  }, [role, user])

  async function handleLogout() {
    await supabase.auth.signOut()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen" style={{backgroundColor:'#F9FAFB'}}>
      <Sidebar
        role={role}
        userName={user?.full_name || user?.email || ''}
        officeName={officeName}
        currentPath={location.pathname}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top header */}
        <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
          <h1 className="text-xl font-bold" style={{color:'#6B21A8'}}>{pageTitle}</h1>
          <span className="text-sm text-gray-500 hidden sm:block">{today}</span>
        </header>

        {/* Page content */}
       <main className="flex-1 p-6 overflow-auto">
  <PageWrapper>
    {children}
  </PageWrapper>
</main>
      </div>
    </div>
  )
}
