import { useEffect, useState } from 'react'
import axios from 'axios'
import { Plus, Download } from 'lucide-react'

export default function Payroll() {
  const [payroll, setPayroll] = useState([])
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    employeeName: '',
    employeeId: '',
    month: '',
    year: '',
    amount: '',
    status: 'pending'
  })

  useEffect(() => {
    fetchPayroll()
  }, [])

  const fetchPayroll = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/payroll')
      setPayroll(res.data)
    } catch (error) {
      console.error('Error fetching payroll:', error)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await axios.post('http://localhost:5000/api/payroll', formData)
      fetchPayroll()
      setShowForm(false)
      setFormData({ employeeName: '', employeeId: '', month: '', year: '', amount: '', status: 'pending' })
    } catch (error) {
      console.error('Error adding payroll entry:', error)
    }
  }

  const handleStatusChange = async (id, status) => {
    try {
      await axios.put(`http://localhost:5000/api/payroll/${id}`, { status })
      fetchPayroll()
    } catch (error) {
      console.error('Error updating status:', error)
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case 'paid': return 'bg-green-100 text-green-800'
      case 'processing': return 'bg-blue-100 text-blue-800'
      default: return 'bg-yellow-100 text-yellow-800'
    }
  }

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

  return (
    <div>
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-3xl font-bold text-gray-900">Payroll</h2>
        <button
          onClick={() => setShowForm(true)}
          className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center hover:bg-blue-700"
        >
          <Plus className="w-4 h-4 mr-2" />
          Add Entry
        </button>
      </div>

      {showForm && (
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">Add Payroll Entry</h3>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              placeholder="Employee Name"
              value={formData.employeeName}
              onChange={(e) => setFormData({ ...formData, employeeName: e.target.value })}
              className="border rounded-lg px-4 py-2"
              required
            />
            <input
              type="text"
              placeholder="Employee ID"
              value={formData.employeeId}
              onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
              className="border rounded-lg px-4 py-2"
              required
            />
            <select
              value={formData.month}
              onChange={(e) => setFormData({ ...formData, month: e.target.value })}
              className="border rounded-lg px-4 py-2"
              required
            >
              <option value="">Select Month</option>
              {months.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
            <select
              value={formData.year}
              onChange={(e) => setFormData({ ...formData, year: e.target.value })}
              className="border rounded-lg px-4 py-2"
              required
            >
              <option value="">Select Year</option>
              <option value="2024">2024</option>
              <option value="2025">2025</option>
              <option value="2026">2026</option>
            </select>
            <input
              type="number"
              placeholder="Amount"
              value={formData.amount}
              onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
              className="border rounded-lg px-4 py-2"
              required
            />
            <div className="md:col-span-2 flex gap-2">
              <button type="submit" className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700">
                Add Entry
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="bg-gray-300 text-gray-700 px-6 py-2 rounded-lg hover:bg-gray-400"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Employee</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Period</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Amount</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {payroll.map((entry) => (
              <tr key={entry.id}>
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{entry.employeeName}</div>
                  <div className="text-sm text-gray-500">{entry.employeeId}</div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {entry.month} {entry.year}
                </td>
                <td className="px-6 py-4 whitespace-nowrap font-semibold">
                  ${entry.amount}
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(entry.status)}`}>
                    {entry.status}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  {entry.status === 'pending' && (
                    <button
                      onClick={() => handleStatusChange(entry.id, 'processing')}
                      className="text-blue-600 hover:text-blue-800 mr-3"
                    >
                      Process
                    </button>
                  )}
                  {entry.status === 'processing' && (
                    <button
                      onClick={() => handleStatusChange(entry.id, 'paid')}
                      className="text-green-600 hover:text-green-800 mr-3"
                    >
                      Mark Paid
                    </button>
                  )}
                  <button className="text-gray-600 hover:text-gray-800">
                    <Download className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {payroll.length === 0 && (
          <div className="text-center py-8 text-gray-500">No payroll entries found</div>
        )}
      </div>
    </div>
  )
}
