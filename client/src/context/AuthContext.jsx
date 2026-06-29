import { createContext, useContext, useState, useEffect } from 'react'
import axios from 'axios'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [token, setToken] = useState(localStorage.getItem('token'))

  useEffect(() => {
    console.log('AuthProvider mounted, checking auth...')
    checkAuth()
  }, [])

  const checkAuth = async () => {
    console.log('checkAuth called, token:', !!token)
    if (token) {
      try {
        const response = await axios.get('http://localhost:5000/api/auth/me', {
          headers: { Authorization: `Bearer ${token}` }
        })
        console.log('Auth check successful:', response.data)
        setUser(response.data)
      } catch (error) {
        console.error('Auth check failed:', error)
        localStorage.removeItem('token')
        setToken(null)
        setUser(null)
      }
    } else {
      console.log('No token found, setting loading to false')
    }
    setLoading(false)
    console.log('Loading set to false')
  }

  const login = async (email, password) => {
    try {
      const response = await axios.post('http://localhost:5000/api/auth/login', {
        email,
        password
      })
      const { token: newToken, user: userData } = response.data
      localStorage.setItem('token', newToken)
      setToken(newToken)
      setUser(userData)
      return { success: true }
    } catch (error) {
      return { 
        success: false, 
        error: error.response?.data?.error || 'Login failed' 
      }
    }
  }

  const logout = () => {
    localStorage.removeItem('token')
    setToken(null)
    setUser(null)
  }

  const hasRole = (roles) => {
    if (!user) return false
    if (Array.isArray(roles)) {
      return roles.includes(user.role)
    }
    return user.role === roles
  }

  const isHRManager = () => user?.role === 'hr_manager'
  const isHR = () => user?.role === 'hr' || user?.role === 'hr_manager'
  const isRecruiter = () => user?.role === 'recruiter' || user?.role === 'hr_manager'
  const isEmployee = () => user?.role === 'employee'

  console.log('AuthProvider rendering, loading:', loading, 'user:', !!user)

  return (
    <AuthContext.Provider value={{
      user,
      token,
      loading,
      login,
      logout,
      hasRole,
      isHRManager,
      isHR,
      isRecruiter,
      isEmployee
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
