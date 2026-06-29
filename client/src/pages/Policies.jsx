import { useState, useEffect } from 'react'
import axios from 'axios'
import { useAuth } from '../context/AuthContext'
import { FileText, Upload, Download, Eye, Trash2, Sparkles } from 'lucide-react'

export default function Policies() {
  const { user, isHR } = useAuth()
  const [policies, setPolicies] = useState([])
  const [loading, setLoading] = useState(true)
  const [showUpload, setShowUpload] = useState(false)
  const [selectedFile, setSelectedFile] = useState(null)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    fetchPolicies()
  }, [])

  const fetchPolicies = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/policies')
      setPolicies(response.data)
    } catch (error) {
      console.error('Error fetching policies:', error)
      // Set demo data
      setPolicies([
        { id: 1, title: 'Annual Leave Policy', category: 'Leave', upload_date: '2024-01-10', file_path: '/uploads/annual-leave.pdf', summary: 'Full-time employees are entitled to 20 days of paid annual leave per year. Leave must be requested at least 2 weeks in advance.' },
        { id: 2, title: 'Sick Leave Policy', category: 'Leave', upload_date: '2024-01-10', file_path: '/uploads/sick-leave.pdf', summary: 'Employees are entitled to 10 paid sick days per year. Medical certificate required for absences longer than 3 days.' },
        { id: 3, title: 'Health Insurance Policy', category: 'Benefits', upload_date: '2024-01-12', file_path: '/uploads/health-insurance.pdf', summary: 'Company provides comprehensive health insurance covering hospitalization, outpatient care, and preventive care.' },
        { id: 4, title: 'Work From Home Policy', category: 'Remote Work', upload_date: '2024-01-15', file_path: '/uploads/wfh-policy.pdf', summary: 'Remote work available up to 2 days per week with manager approval. Full-time remote requires special approval.' }
      ])
    } finally {
      setLoading(false)
    }
  }

  const handleFileUpload = async (e) => {
    e.preventDefault()
    if (!selectedFile) return

    setUploading(true)
    const formData = new FormData()
    formData.append('file', selectedFile)
    formData.append('title', selectedFile.name.replace('.pdf', ''))
    formData.append('category', 'General')

    try {
      await axios.post('http://localhost:5000/api/policies/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      })
      setShowUpload(false)
      setSelectedFile(null)
      fetchPolicies()
    } catch (error) {
      console.error('Error uploading policy:', error)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this policy?')) return
    try {
      await axios.delete(`http://localhost:5000/api/policies/${id}`)
      setPolicies(policies.filter(p => p.id !== id))
    } catch (error) {
      console.error('Error deleting policy:', error)
    }
  }

  const getCategoryColor = (category) => {
    const colors = {
      'Leave': 'bg-blue-100 text-blue-700',
      'Benefits': 'bg-green-100 text-green-700',
      'Remote Work': 'bg-purple-100 text-purple-700',
      'General': 'bg-gray-100 text-gray-700'
    }
    return colors[category] || colors['General']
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
            <FileText className="w-8 h-8 mr-3 text-blue-600" />
            Policy Management
          </h1>
          <p className="text-gray-600 mt-2">Manage company policies and documents</p>
        </div>
        {isHR && (
          <button
            onClick={() => setShowUpload(true)}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center"
          >
            <Upload className="w-5 h-5 mr-2" />
            Upload Policy
          </button>
        )}
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">Upload New Policy</h3>
            <form onSubmit={handleFileUpload}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">PDF File</label>
                <input
                  type="file"
                  accept=".pdf"
                  onChange={(e) => setSelectedFile(e.target.files[0])}
                  className="w-full border rounded-lg px-3 py-2"
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="flex-1 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Policies Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {policies.map((policy) => (
          <div key={policy.id} className="bg-white rounded-xl shadow-sm border p-6 hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-3">
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getCategoryColor(policy.category)}`}>
                {policy.category}
              </span>
              {isHR && (
                <button
                  onClick={() => handleDelete(policy.id)}
                  className="text-red-600 hover:text-red-700"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{policy.title}</h3>
            <div className="flex items-center mb-3">
              <Sparkles className="w-4 h-4 text-purple-600 mr-2" />
              <p className="text-sm text-gray-600 flex-1">{policy.summary}</p>
            </div>
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>Uploaded: {new Date(policy.upload_date).toLocaleDateString()}</span>
              <button className="flex items-center text-blue-600 hover:text-blue-700">
                <Eye className="w-4 h-4 mr-1" />
                View
              </button>
            </div>
          </div>
        ))}
      </div>

      {policies.length === 0 && (
        <div className="bg-white rounded-xl shadow-sm border p-12 text-center">
          <FileText className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 mb-2">No Policies Yet</h3>
          <p className="text-gray-600 mb-4">Upload your first policy document to get started</p>
          {isHR && (
            <button
              onClick={() => setShowUpload(true)}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700"
            >
              Upload First Policy
            </button>
          )}
        </div>
      )}
    </div>
  )
}
