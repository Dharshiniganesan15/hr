import { useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { Megaphone, Plus, Eye, Trash2, Calendar, Users } from 'lucide-react'

export default function Announcements() {
  const { user, isHR } = useAuth()
  const [announcements, setAnnouncements] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    content: '',
    priority: 'normal',
    publish_date: new Date().toISOString().split('T')[0]
  })

  useEffect(() => {
    fetchAnnouncements()
  }, [])

  const fetchAnnouncements = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/announcements')
      setAnnouncements(response.data)
    } catch (error) {
      console.error('Error fetching announcements:', error)
      // Set demo data
      setAnnouncements([
        { id: 1, title: 'New Health Insurance Benefits', content: 'We are pleased to announce enhanced health insurance benefits starting next month. Coverage now includes dental and vision care.', priority: 'high', publish_date: '2024-01-15', views: 45, created_by: 'HR Department' },
        { id: 2, title: 'Office Closure Notice', content: 'The office will be closed on January 26th for a company-wide training session. Remote work is encouraged on this day.', priority: 'high', publish_date: '2024-01-14', views: 67, created_by: 'HR Department' },
        { id: 3, title: 'Annual Performance Review Schedule', content: 'Performance reviews will be conducted from February 1-15. Please schedule your review with your manager.', priority: 'normal', publish_date: '2024-01-10', views: 89, created_by: 'HR Department' },
        { id: 4, title: 'New Employee Welcome', content: 'Please welcome our new team members joining us this month: Jane Smith (Engineering) and Mike Johnson (Sales).', priority: 'normal', publish_date: '2024-01-08', views: 112, created_by: 'HR Department' }
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault()
    try {
      await axios.post('http://localhost:5000/api/announcements', {
        ...newAnnouncement,
        created_by: user?.id
      })
      setShowCreate(false)
      setNewAnnouncement({
        title: '',
        content: '',
        priority: 'normal',
        publish_date: new Date().toISOString().split('T')[0]
      })
      fetchAnnouncements()
    } catch (error) {
      console.error('Error creating announcement:', error)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return
    try {
      await axios.delete(`http://localhost:5000/api/announcements/${id}`)
      setAnnouncements(announcements.filter(a => a.id !== id))
    } catch (error) {
      console.error('Error deleting announcement:', error)
    }
  }

  const handleView = async (id) => {
    try {
      await axios.post(`http://localhost:5000/api/announcements/${id}/view`, {
        user_id: user?.id
      })
      setAnnouncements(announcements.map(a => 
        a.id === id ? { ...a, views: (a.views || 0) + 1 } : a
      ))
    } catch (error) {
      console.error('Error recording view:', error)
    }
  }

  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-700 border-red-200'
      case 'normal':
        return 'bg-blue-100 text-blue-700 border-blue-200'
      default:
        return 'bg-gray-100 text-gray-700 border-gray-200'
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
      <div className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center">
            <Megaphone className="w-8 h-8 mr-3 text-blue-600" />
            Announcements
          </h1>
          <p className="text-gray-600 mt-2">Company news and updates</p>
        </div>
        {isHR && (
          <button
            onClick={() => setShowCreate(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
          >
            <Plus className="w-5 h-5 mr-2" />
            New Announcement
          </button>
        )}
      </div>

      {/* Create Announcement Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-lg">
            <h3 className="text-lg font-semibold mb-4">Create Announcement</h3>
            <form onSubmit={handleCreateAnnouncement}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
                  <input
                    type="text"
                    value={newAnnouncement.title}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Content</label>
                  <textarea
                    value={newAnnouncement.content}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2 h-32"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
                  <select
                    value={newAnnouncement.priority}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, priority: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                  >
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Publish Date</label>
                  <input
                    type="date"
                    value={newAnnouncement.publish_date}
                    onChange={(e) => setNewAnnouncement({ ...newAnnouncement, publish_date: e.target.value })}
                    className="w-full border rounded-lg px-3 py-2"
                    required
                  />
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
                >
                  Publish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Announcements</p>
              <p className="text-2xl font-bold text-gray-900">{announcements.length}</p>
            </div>
            <Megaphone className="w-8 h-8 text-blue-600" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Views</p>
              <p className="text-2xl font-bold text-gray-900">{announcements.reduce((sum, a) => sum + (a.views || 0), 0)}</p>
            </div>
            <Eye className="w-8 h-8 text-green-600" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">High Priority</p>
              <p className="text-2xl font-bold text-red-600">{announcements.filter(a => a.priority === 'high').length}</p>
            </div>
            <Calendar className="w-8 h-8 text-red-600" />
          </div>
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-4">
        {announcements.map((announcement) => (
          <div
            key={announcement.id}
            className={`bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-shadow ${getPriorityColor(announcement.priority)}`}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-lg font-semibold text-gray-900">{announcement.title}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-xs ${getPriorityColor(announcement.priority)}`}>
                    {announcement.priority}
                  </span>
                </div>
                <p className="text-gray-700 mb-3">{announcement.content}</p>
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <div className="flex items-center">
                    <Calendar className="w-4 h-4 mr-1" />
                    {new Date(announcement.publish_date).toLocaleDateString()}
                  </div>
                  <div className="flex items-center">
                    <Eye className="w-4 h-4 mr-1" />
                    {announcement.views || 0} views
                  </div>
                  <div className="flex items-center">
                    <Users className="w-4 h-4 mr-1" />
                    {announcement.created_by || 'HR'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 ml-4">
                <button
                  onClick={() => handleView(announcement.id)}
                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                  title="Mark as viewed"
                >
                  <Eye className="w-5 h-5" />
                </button>
                {isHR && (
                  <button
                    onClick={() => handleDelete(announcement.id)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                    title="Delete"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {announcements.length === 0 && (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <Megaphone className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Announcements Yet</h3>
          <p className="text-gray-600 mb-4">Create your first announcement to keep everyone informed</p>
          {isHR && (
            <button
              onClick={() => setShowCreate(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Create First Announcement
            </button>
          )}
        </div>
      )}
    </div>
  )
}
