import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import Login from './components/Login'
import Register from './components/Register'
import Dashboard from './components/Dashboard'
import LocationTracking from './components/LocationTracking'
import NetworkScanner from './components/NetworkScanner'
import CameraManager from './components/CameraManager'
import DeviceMonitor from './components/DeviceMonitor'
import LostDeviceTracker from './components/LostDeviceTracker'
import './App.css'

function App() {
  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/dashboard" element={<Dashboard />}>
            <Route path="location" element={<LocationTracking />} />
            <Route path="network" element={<NetworkScanner />} />
            <Route path="cameras" element={<CameraManager />} />
            <Route path="devices" element={<DeviceMonitor />} />
            <Route path="lost-devices" element={<LostDeviceTracker />} />
          </Route>
        </Routes>
      </div>
    </Router>
  )
}

export default App
