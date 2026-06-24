import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useRole } from './hooks/useRole'
import { ToastProvider } from './components/ui/Toast'
import LoadingScreen from './components/ui/LoadingScreen'

// Shared
import Login from './pages/shared/Login'
import NotAuthorized from './pages/shared/NotAuthorized'

// HQ Pages
import HQDashboard from './pages/hq/Dashboard'
import DispatchStock from './pages/hq/DispatchStock'
import AllOfficesStock from './pages/hq/AllOfficesStock'
import ManageOffices from './pages/hq/ManageOffices'
import ManageItems from './pages/hq/ManageItems'
import HQReports from './pages/hq/Reports'
import StockRequests from './pages/hq/StockRequests'
import CollateralReport from './pages/hq/CollateralReport'
// Area Officer Pages
import AreaStock from './pages/area/AreaStock'
import StockRequest from './pages/area/StockRequest'
import LogActivity from './pages/area/LogActivity'
import MonthlyStatus from './pages/area/MonthlyStatus'
import AreaReports from './pages/area/AreaReports'
import MonthOpening from './pages/area/MonthOpening'
import AllocateROs from './pages/area/AllocateROs'
function ProtectedRoute({ children, requiredRole, role, loading }) {
  if (loading) return <LoadingScreen />
  if (!role) return <Navigate to="/login" replace />
  if (requiredRole && role !== requiredRole) return <Navigate to="/not-authorized" replace />
  return children
}

function AppRoutes() {
  const { role, loading } = useRole()

  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Navigate to="/login" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/not-authorized" element={<NotAuthorized />} />

      {/* HQ Admin */}
      <Route path="/hq/dashboard"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><HQDashboard /></ProtectedRoute>} />
      <Route path="/hq/dispatch"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><DispatchStock /></ProtectedRoute>} />
      <Route path="/hq/offices-stock"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><AllOfficesStock /></ProtectedRoute>} />
      <Route path="/hq/manage-offices"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><ManageOffices /></ProtectedRoute>} />
      <Route path="/hq/manage-items"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><ManageItems /></ProtectedRoute>} />
      <Route path="/hq/reports"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><HQReports /></ProtectedRoute>} />
      <Route path="/hq/stock-requests"
        element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><StockRequests /></ProtectedRoute>} />
      <Route path="/hq/collateral-report" element={<ProtectedRoute requiredRole="hq_admin" role={role} loading={loading}><CollateralReport /></ProtectedRoute>} />
      {/* Area Officer */}
      <Route path="/area/stock"
        element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><AreaStock /></ProtectedRoute>} />
      <Route path="/area/stock-request"
        element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><StockRequest /></ProtectedRoute>} />
        <Route path="/area/allocate" element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><AllocateROs /></ProtectedRoute>} />
      <Route path="/area/log-activity"
        element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><LogActivity /></ProtectedRoute>} />
      <Route path="/area/monthly-status"
        element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><MonthlyStatus /></ProtectedRoute>} />
<Route path="/area/month-opening" element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><MonthOpening /></ProtectedRoute>} />      <Route path="/area/my-reports"
        element={<ProtectedRoute requiredRole="area_officer" role={role} loading={loading}><AreaReports /></ProtectedRoute>} />
    </Routes>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ToastProvider>
  )
}