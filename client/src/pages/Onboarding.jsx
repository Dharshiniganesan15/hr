import { useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { UserCheck, FileText, CheckCircle, Clock, AlertCircle } from 'lucide-react'

export default function Onboarding() {
  const { user, isHR } = useAuth()
  const [checklist, setChecklist] = useState([])
  const [progress, setProgress] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchOnboardingData()
  }, [])

  const fetchOnboardingData = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/onboarding/progress')
      if (response.data.length > 0) {
        setChecklist(response.data[0].checklist || [])
        setProgress(response.data[0].progress || 0)
      }
    } catch (error) {
      console.error('Error fetching onboarding data:', error)
      // Set default checklist for demo
      setChecklist([
        { id: 1, task: 'Complete employment paperwork', status: 'completed', due_date: '2024-01-15' },
        { id: 2, task: 'Review employee handbook', status: 'completed', due_date: '2024-01-15' },
        { id: 3, task: 'Set up company email account', status: 'completed', due_date: '2024-01-16' },
        { id: 4, task: 'Complete IT security training', status: 'in_progress', due_date: '2024-01-20' },
        { id: 5, task: 'Meet with department manager', status: 'pending', due_date: '2024-01-22' },
        { id: 6, task: 'Review benefits enrollment', status: 'pending', due_date: '2024-01-25' },
        { id: 7, task: 'Complete HR orientation', status: 'pending', due_date: '2024-01-28' },
        { id: 8, task: 'Set up direct deposit', status: 'pending', due_date: '2024-01-30' }
      ])
      setProgress(37.5)
    } finally {
      setLoading(false)
    }
  }

  const updateTaskStatus = async (taskId, newStatus) => {
    try {
      await axios.put(`http://localhost:5000/api/onboarding/checklist/${taskId}`, {
        status: newStatus
      })
      setChecklist(checklist.map(item => 
        item.id === taskId ? { ...item, status: newStatus } : item
      ))
      
      // Recalculate progress
      const completed = checklist.filter(item => 
        item.id === taskId ? newStatus === 'completed' : item.status === 'completed'
      ).length
      setProgress((completed / checklist.length) * 100)
    } catch (error) {
      console.error('Error updating task:', error)
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="w-5 h-5 text-green-600" />
      case 'in_progress':
        return <Clock className="w-5 h-5 text-blue-600" />
      default:
        return <AlertCircle className="w-5 h-5 text-gray-400" />
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-50 border-green-200'
      case 'in_progress':
        return 'bg-blue-50 border-blue-200'
      default:
        return 'bg-gray-50 border-gray-200'
    }
  }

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
        <h1 className="text-3xl font-bold text-gray-900 flex items-center">
          <UserCheck className="w-8 h-8 mr-3 text-blue-600" />
          Employee Onboarding
        </h1>
        <p className="text-gray-600 mt-2">Track and manage employee onboarding progress</p>
      </div>

      {/* Progress Overview */}
      <div className="bg-white rounded-xl shadow-sm border p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Overall Progress</h2>
          <span className="text-2xl font-bold text-blue-600">{Math.round(progress)}%</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div 
            className="bg-blue-600 h-3 rounded-full transition-all" 
            style={{ width: `${progress}%` }}
          ></div>
        </div>
        <div className="mt-4 flex justify-between text-sm text-gray-600">
          <span>{checklist.filter(item => item.status === 'completed').length} of {checklist.length} tasks completed</span>
          <span>{checklist.filter(item => item.status === 'in_progress').length} in progress</span>
        </div>
      </div>

      {/* Checklist */}
      <div className="bg-white rounded-xl shadow-sm border p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <FileText className="w-5 h-5 mr-2 text-blue-600" />
          Onboarding Checklist
        </h2>
        <div className="space-y-3">
          {checklist.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-lg border ${getStatusColor(item.status)} hover:shadow-md transition-shadow`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center flex-1">
                  {getStatusIcon(item.status)}
                  <div className="ml-3 flex-1">
                    <p className="font-medium text-gray-900">{item.task}</p>
                    <p className="text-sm text-gray-500 mt-1">Due: {new Date(item.due_date).toLocaleDateString()}</p>
                  </div>
                </div>
                {isHR && (
                  <select
                    value={item.status}
                    onChange={(e) => updateTaskStatus(item.id, e.target.value)}
                    className="ml-4 px-3 py-1 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      {isHR && (
        <div className="mt-6 bg-blue-50 rounded-xl p-6">
          <h3 className="font-semibold text-blue-900 mb-3">Quick Actions</h3>
          <div className="flex flex-wrap gap-3">
            <button className="bg-white text-blue-700 px-4 py-2 rounded-lg hover:bg-blue-100 border border-blue-200 transition-colors">
              Add New Task
            </button>
            <button className="bg-white text-blue-700 px-4 py-2 rounded-lg hover:bg-blue-100 border border-blue-200 transition-colors">
              Send Reminder
            </button>
            <button className="bg-white text-blue-700 px-4 py-2 rounded-lg hover:bg-blue-100 border border-blue-200 transition-colors">
              Schedule Meeting
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
