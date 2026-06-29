import { useEffect, useState } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { 
  Users, 
  UserPlus, 
  Ticket, 
  FileText, 
  UserCheck, 
  Megaphone,
  TrendingUp,
  Calendar
} from 'lucide-react'

export default function Dashboard() {
  const { user, isHR } = useAuth()
  const [stats, setStats] = useState({
    totalEmployees: 0,
    newJoiners: 0,
    openTickets: 0,
    uploadedPolicies: 0,
    activeUsers: 0,
    onboardingInProgress: 0
  })
  const [announcements, setAnnouncements] = useState([])
  const [onboardingSummary, setOnboardingSummary] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchDashboardData()
  }, [])

  const fetchDashboardData = async () => {
    try {
      const [statsRes, announcementsRes, onboardingRes] = await Promise.all([
        axios.get('http://localhost:5000/api/dashboard/stats'),
        axios.get('http://localhost:5000/api/dashboard/announcements'),
        axios.get('http://localhost:5000/api/dashboard/onboarding-summary')
      ])

      setStats(statsRes.data)
      setAnnouncements(announcementsRes.data)
      setOnboardingSummary(onboardingRes.data[0])
    } catch (error) {
      console.error('Error fetching dashboard data:', error)
    } finally {
      setLoading(false)
    }
  }

  const statCards = [
    { label: 'Total Employees', value: stats.totalEmployees, icon: Users, color: 'bg-blue-500', trend: '+12%' },
    { label: 'New Joiners', value: stats.newJoiners, icon: UserPlus, color: 'bg-green-500', trend: '+5%' },
    { label: 'Open Tickets', value: stats.openTickets, icon: Ticket, color: 'bg-yellow-500', trend: '-8%' },
    { label: 'Uploaded Policies', value: stats.uploadedPolicies, icon: FileText, color: 'bg-purple-500', trend: '+2%' },
    { label: 'Active Users', value: stats.activeUsers, icon: UserCheck, color: 'bg-indigo-500', trend: '+3%' },
    { label: 'Onboarding In Progress', value: stats.onboardingInProgress, icon: TrendingUp, color: 'bg-orange-500', trend: '+15%' },
  ]

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-2">Welcome back, {user?.firstName}! Here's what's happening today.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {statCards.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div className="flex items-center">
                  <div className={`${stat.color} p-3 rounded-lg`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-green-600 bg-green-50 px-2 py-1 rounded-full">
                  {stat.trend}
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Announcements */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center">
              <Megaphone className="w-5 h-5 mr-2 text-blue-600" />
              Recent Announcements
            </h2>
            <button className="text-sm text-blue-600 hover:text-blue-700">View All</button>
          </div>
          <div className="space-y-4">
            {announcements.length > 0 ? (
              announcements.map((announcement) => (
                <div key={announcement.id} className="border-l-4 border-blue-500 pl-4 py-2">
                  <p className="font-medium text-gray-900">{announcement.title}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {new Date(announcement.publish_date).toLocaleDateString()}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-sm">No recent announcements</p>
            )}
          </div>
        </div>

        {/* Onboarding Progress */}
        {isHR && onboardingSummary && (
          <div className="bg-white rounded-xl shadow-sm border p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900 flex items-center">
                <UserCheck className="w-5 h-5 mr-2 text-green-600" />
                Onboarding Progress
              </h2>
              <button className="text-sm text-blue-600 hover:text-blue-700">View Details</button>
            </div>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Total Onboarding</span>
                <span className="font-semibold text-gray-900">{onboardingSummary.total || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">Completed</span>
                <span className="font-semibold text-green-600">{onboardingSummary.completed || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-gray-600">In Progress</span>
                <span className="font-semibold text-blue-600">{onboardingSummary.in_progress || 0}</span>
              </div>
              <div className="pt-4 border-t">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium text-gray-700">Average Progress</span>
                  <span className="text-sm font-bold text-gray-900">
                    {onboardingSummary.avg_progress ? Math.round(onboardingSummary.avg_progress) : 0}%
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div 
                    className="bg-blue-600 h-2 rounded-full transition-all" 
                    style={{ width: `${onboardingSummary.avg_progress || 0}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            <button className="flex items-center p-3 border rounded-lg hover:bg-gray-50 transition-colors">
              <UserPlus className="w-5 h-5 mr-2 text-blue-600" />
              <span className="text-sm font-medium">Add Employee</span>
            </button>
            <button className="flex items-center p-3 border rounded-lg hover:bg-gray-50 transition-colors">
              <Ticket className="w-5 h-5 mr-2 text-yellow-600" />
              <span className="text-sm font-medium">Create Ticket</span>
            </button>
            <button className="flex items-center p-3 border rounded-lg hover:bg-gray-50 transition-colors">
              <FileText className="w-5 h-5 mr-2 text-purple-600" />
              <span className="text-sm font-medium">Upload Policy</span>
            </button>
            <button className="flex items-center p-3 border rounded-lg hover:bg-gray-50 transition-colors">
              <Megaphone className="w-5 h-5 mr-2 text-green-600" />
              <span className="text-sm font-medium">Announcement</span>
            </button>
          </div>
        </div>

        {/* Upcoming Events */}
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Calendar className="w-5 h-5 mr-2 text-orange-600" />
            Upcoming Events
          </h2>
          <div className="space-y-3">
            <div className="flex items-center p-3 bg-blue-50 rounded-lg">
              <div className="bg-blue-600 text-white rounded-lg p-2 text-center min-w-[50px]">
                <div className="text-xs">DEC</div>
                <div className="text-lg font-bold">25</div>
              </div>
              <div className="ml-3">
                <p className="font-medium text-gray-900">Company Holiday</p>
                <p className="text-sm text-gray-500">Christmas Day</p>
              </div>
            </div>
            <div className="flex items-center p-3 bg-green-50 rounded-lg">
              <div className="bg-green-600 text-white rounded-lg p-2 text-center min-w-[50px]">
                <div className="text-xs">JAN</div>
                <div className="text-lg font-bold">01</div>
              </div>
              <div className="ml-3">
                <p className="font-medium text-gray-900">New Year Celebration</p>
                <p className="text-sm text-gray-500">Office Event</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
