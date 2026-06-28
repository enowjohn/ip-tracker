import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom'
import { Shield, Map, Wifi, Camera, Cpu, LogOut, User, MapPin } from 'lucide-react'
import './Dashboard.css'

function Dashboard() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = JSON.parse(localStorage.getItem('user') || '{}')

  const handleLogout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('user')
    navigate('/')
  }

  const navItems = [
    { path: 'location', icon: Map, label: 'Location Tracking' },
    { path: 'network', icon: Wifi, label: 'Network Scanner' },
    { path: 'cameras', icon: Camera, label: 'Camera Manager' },
    { path: 'devices', icon: Cpu, label: 'Device Monitor' },
    { path: 'lost-devices', icon: MapPin, label: 'Lost Device Tracker' },
  ]

  return (
    <div className="dashboard">
      <aside className="sidebar">
        <div className="sidebar-header">
          <Shield className="logo-icon" size={32} />
          <h2>Security Hub</h2>
        </div>
        
        <nav className="sidebar-nav">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = location.pathname.includes(item.path)
            return (
              <Link
                key={item.path}
                to={`/dashboard/${item.path}`}
                className={`nav-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={20} />
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>
        
        <div className="sidebar-footer">
          <div className="user-info">
            <User size={20} />
            <span>{user.username || 'User'}</span>
          </div>
          <button onClick={handleLogout} className="logout-button">
            <LogOut size={20} />
            <span>Logout</span>
          </button>
        </div>
      </aside>
      
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  )
}

export default Dashboard
