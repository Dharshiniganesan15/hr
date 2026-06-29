import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Employees from './pages/Employees'
import Onboarding from './pages/Onboarding'
import Policies from './pages/Policies'
import Tickets from './pages/Tickets'
import Announcements from './pages/Announcements'
import Analytics from './pages/Analytics'
import Chatbot from './pages/Chatbot'

console.log('App.jsx loaded')

function ProtectedRoute({ children }) {
  console.log('ProtectedRoute rendering')
  const { user, loading } = useAuth()
  console.log('ProtectedRoute - user:', !!user, 'loading:', loading)
  
  if (loading) {
    console.log('ProtectedRoute - showing loading')
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }
  
  if (!user) {
    console.log('ProtectedRoute - redirecting to login')
    return <Navigate to="/login" />
  }
  
  console.log('ProtectedRoute - rendering with Layout')
  return <Layout>{children}</Layout>
}

function PublicRoute({ children }) {
  console.log('PublicRoute rendering')
  const { user, loading } = useAuth()
  console.log('PublicRoute - user:', !!user, 'loading:', loading)
  
  if (loading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }
  
  if (user) {
    return <Navigate to="/" />
  }
  
  return children
}

function App() {
  console.log('App component rendering')
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          } />
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          } />
          <Route path="/employees" element={
            <ProtectedRoute>
              <Employees />
            </ProtectedRoute>
          } />
          <Route path="/onboarding" element={
            <ProtectedRoute>
              <Onboarding />
            </ProtectedRoute>
          } />
          <Route path="/policies" element={
            <ProtectedRoute>
              <Policies />
            </ProtectedRoute>
          } />
          <Route path="/tickets" element={
            <ProtectedRoute>
              <Tickets />
            </ProtectedRoute>
          } />
          <Route path="/announcements" element={
            <ProtectedRoute>
              <Announcements />
            </ProtectedRoute>
          } />
          <Route path="/analytics" element={
            <ProtectedRoute>
              <Analytics />
            </ProtectedRoute>
          } />
          <Route path="/chatbot" element={
            <ProtectedRoute>
              <Chatbot />
            </ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App
