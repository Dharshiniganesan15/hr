import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { 
  LayoutDashboard, 
  Users, 
  MessageSquare, 
  FileText, 
  Ticket, 
  Megaphone, 
  BarChart3, 
  UserCheck, 
  LogOut,
  Menu,
  X
} from 'lucide-react'
import { useState } from 'react'

export default function Layout({ children }) {
  const location = useLocation()
  const { user, logout, isHR, isEmployee } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const baseNavItems = [
    { path: '/', label: 'Dashboard', icon: LayoutDashboard, roles: ['hr_manager', 'hr', 'employee', 'recruiter'] },
    { path: '/chatbot', label: 'AI Assistant', icon: MessageSquare, roles: ['hr_manager', 'hr', 'employee', 'recruiter'] },
  ]

  const hrNavItems = [
    { path: '/employees', label: 'Employees', icon: Users, roles: ['hr_manager', 'hr', 'recruiter'] },
    { path: '/onboarding', label: 'Onboarding', icon: UserCheck, roles: ['hr_manager', 'hr'] },
    { path: '/policies', label: 'Policies', icon: FileText, roles: ['hr_manager', 'hr'] },
    { path: '/tickets', label: 'Tickets', icon: Ticket, roles: ['hr_manager', 'hr', 'employee'] },
    { path: '/announcements', label: 'Announcements', icon: Megaphone, roles: ['hr_manager', 'hr', 'employee', 'recruiter'] },
    { path: '/analytics', label: 'Analytics', icon: BarChart3, roles: ['hr_manager', 'hr'] },
  ]

  const allNavItems = [...baseNavItems, ...hrNavItems]
  const navItems = allNavItems.filter(item => item.roles.includes(user?.role))

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="hidden md:flex md:flex-col md:w-64 md:bg-white md:border-r md:shrink-0">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-blue-600">HR Portal</h1>
          <p className="text-xs text-gray-500 mt-1">AI-Powered Management</p>
        </div>
        <nav className="flex-1 px-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname === item.path
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-5 h-5 mr-3" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="p-4 border-t">
          <div className="flex items-center mb-4">
            <div className="w-10 h-10 bg-blue-600 rounded-full flex items-center justify-center text-white font-semibold">
              {user?.firstName?.[0] || user?.email?.[0]?.toUpperCase()}
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-gray-900">{user?.firstName} {user?.lastName}</p>
              <p className="text-xs text-gray-500 capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="flex items-center w-full px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="md:hidden bg-white border-b px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-blue-600">HR Portal</h1>
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-lg hover:bg-gray-100"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b px-4 py-4 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = location.pathname === item.path
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center px-4 py-3 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <Icon className="w-5 h-5 mr-3" />
                  {item.label}
                </Link>
              )
            })}
            <button
              onClick={() => { logout(); setMobileMenuOpen(false); }}
              className="flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <LogOut className="w-5 h-5 mr-3" />
              Logout
            </button>
          </div>
        )}

        <main className="flex-1 p-4 md:p-8 overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  )
}
