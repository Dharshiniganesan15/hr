import { useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { BarChart3, TrendingUp, Users, Calendar, Clock, CheckCircle } from 'lucide-react'

export default function Analytics() {
  const { isHR } = useAuth()
  const [analytics, setAnalytics] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/analytics')
      setAnalytics(response.data)
    } catch (error) {
      console.error('Error fetching analytics:', error)
      // Set demo data
      setAnalytics({
        employeeStats: {
          total: 150,
          active: 145,
          byDepartment: [
            { department: 'Engineering', count: 45 },
            { department: 'Sales', count: 35 },
            { department: 'Marketing', count: 25 },
            { department: 'HR', count: 15 },
            { department: 'Finance', count: 20 },
            { department: 'Operations', count: 10 }
          ]
        },
        onboardingStats: {
          total: 12,
          completed: 8,
          inProgress: 4,
          avgProgress: 75
        },
        monthlyJoiners: [
          { month: 'Aug', count: 5 },
          { month: 'Sep', count: 8 },
          { month: 'Oct', count: 6 },
          { month: 'Nov', count: 10 },
          { month: 'Dec', count: 4 },
          { month: 'Jan', count: 7 }
        ],
        ticketStats: {
          total: 45,
          open: 12,
          inProgress: 18,
          resolved: 15,
          byCategory: [
            { category: 'Leave', count: 15 },
            { category: 'Benefits', count: 12 },
            { category: 'Equipment', count: 8 },
            { category: 'Payroll', count: 6 },
            { category: 'General', count: 4 }
          ]
        },
        policyUsage: [
          { policy: 'Annual Leave', views: 120 },
          { policy: 'Health Insurance', views: 95 },
          { policy: 'WFH Policy', views: 85 },
          { policy: 'Sick Leave', views: 70 },
          { policy: 'Benefits', views: 65 }
        ],
        chatAnalytics: {
          totalQuestions: 234,
          topQuestions: [
            { question: 'How many annual leave days?', count: 45 },
            { question: 'What is maternity leave policy?', count: 32 },
            { question: 'How to claim insurance?', count: 28 },
            { question: 'WFH guidelines?', count: 25 },
            { question: 'Payroll date?', count: 22 }
          ]
        }
      })
    } finally {
      setLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!analytics) return null

  const maxCount = Math.max(...analytics.employeeStats.byDepartment.map(d => d.count))

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center">
          <BarChart3 className="w-8 h-8 mr-3 text-blue-600" />
          Analytics Dashboard
        </h1>
        <p className="text-gray-600 mt-2">Comprehensive HR analytics and insights</p>
      </div>

      {/* Employee Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Users className="w-5 h-5 mr-2 text-blue-600" />
            Employee Distribution
          </h2>
          <div className="space-y-3">
            {analytics.employeeStats.byDepartment.map((dept) => (
              <div key={dept.department}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700">{dept.department}</span>
                  <span className="font-medium">{dept.count}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2">
                  <div
                    className="bg-blue-600 h-2 rounded-full transition-all"
                    style={{ width: `${(dept.count / maxCount) * 100}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-green-600" />
            Monthly New Joiners
          </h2>
          <div className="flex items-end justify-between h-40 px-4">
            {analytics.monthlyJoiners.map((item) => (
              <div key={item.month} className="flex flex-col items-center">
                <div
                  className="bg-blue-600 rounded-t-lg transition-all hover:bg-blue-700"
                  style={{ height: `${(item.count / 10) * 100}%`, width: '40px' }}
                ></div>
                <span className="text-xs text-gray-600 mt-2">{item.month}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Onboarding Progress */}
      <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <CheckCircle className="w-5 h-5 mr-2 text-green-600" />
          Onboarding Progress
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-blue-50 rounded-lg p-4">
            <p className="text-sm text-gray-600">Total Onboarding</p>
            <p className="text-2xl font-bold text-blue-600">{analytics.onboardingStats.total}</p>
          </div>
          <div className="bg-green-50 rounded-lg p-4">
            <p className="text-sm text-gray-600">Completed</p>
            <p className="text-2xl font-bold text-green-600">{analytics.onboardingStats.completed}</p>
          </div>
          <div className="bg-yellow-50 rounded-lg p-4">
            <p className="text-sm text-gray-600">In Progress</p>
            <p className="text-2xl font-bold text-yellow-600">{analytics.onboardingStats.inProgress}</p>
          </div>
          <div className="bg-purple-50 rounded-lg p-4">
            <p className="text-sm text-gray-600">Avg Progress</p>
            <p className="text-2xl font-bold text-purple-600">{analytics.onboardingStats.avgProgress}%</p>
          </div>
        </div>
      </div>

      {/* Ticket Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
            <Clock className="w-5 h-5 mr-2 text-yellow-600" />
            Ticket Status
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-red-100 rounded-full flex items-center justify-center mb-2">
                <span className="text-2xl font-bold text-red-600">{analytics.ticketStats.open}</span>
              </div>
              <p className="text-sm text-gray-600">Open</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-yellow-100 rounded-full flex items-center justify-center mb-2">
                <span className="text-2xl font-bold text-yellow-600">{analytics.ticketStats.inProgress}</span>
              </div>
              <p className="text-sm text-gray-600">In Progress</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 mx-auto bg-green-100 rounded-full flex items-center justify-center mb-2">
                <span className="text-2xl font-bold text-green-600">{analytics.ticketStats.resolved}</span>
              </div>
              <p className="text-sm text-gray-600">Resolved</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Tickets by Category</h2>
          <div className="space-y-2">
            {analytics.ticketStats.byCategory.map((cat) => (
              <div key={cat.category} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{cat.category}</span>
                <span className="font-medium text-gray-900">{cat.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Policy Usage & Chat Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Most Viewed Policies</h2>
          <div className="space-y-3">
            {analytics.policyUsage.map((policy, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="text-sm text-gray-700">{policy.policy}</span>
                <span className="font-medium text-blue-600">{policy.views} views</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Top Chat Questions</h2>
          <div className="space-y-3">
            {analytics.chatAnalytics.topQuestions.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between">
                <span className="text-sm text-gray-700 truncate flex-1 mr-4">{item.question}</span>
                <span className="font-medium text-purple-600">{item.count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
