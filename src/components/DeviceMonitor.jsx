import { useState, useEffect } from 'react'
import { Cpu, HardDrive, Wifi, Activity, RefreshCw, Thermometer, Battery } from 'lucide-react'
import axios from 'axios'
import './DeviceMonitor.css'

const API_URL = 'http://localhost:5000/api'

function DeviceMonitor() {
  const [systemInfo, setSystemInfo] = useState(null)
  const [systemStats, setSystemStats] = useState(null)
  const [processes, setProcesses] = useState([])
  const [disks, setDisks] = useState([])
  const [network, setNetwork] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadSystemData()
    const interval = setInterval(loadSystemData, 5000)
    return () => clearInterval(interval)
  }, [])

  const loadSystemData = async () => {
    setLoading(true)
    try {
      const [infoRes, statsRes, processesRes, disksRes, networkRes] = await Promise.all([
        axios.get(`${API_URL}/device/info`),
        axios.get(`${API_URL}/device/stats`),
        axios.get(`${API_URL}/device/processes`),
        axios.get(`${API_URL}/device/disks`),
        axios.get(`${API_URL}/device/network`)
      ])
      
      setSystemInfo(infoRes.data)
      setSystemStats(statsRes.data)
      setProcesses(processesRes.data.processes)
      setDisks(disksRes.data.disks)
      setNetwork(networkRes.data)
    } catch (error) {
      console.error('Failed to load system data:', error)
    }
    setLoading(false)
  }

  return (
    <div className="device-monitor">
      <div className="page-header">
        <Cpu size={32} />
        <div>
          <h1>Device Monitor</h1>
          <p>Real-time system monitoring and performance tracking</p>
        </div>
        <button className="refresh-btn" onClick={loadSystemData} disabled={loading}>
          <RefreshCw size={20} className={loading ? 'spinning' : ''} />
          Refresh
        </button>
      </div>

      {systemStats && (
        <div className="stats-grid">
          <div className="stat-card cpu">
            <div className="stat-header">
              <Cpu size={24} />
              <h3>CPU</h3>
            </div>
            <div className="stat-value">
              {systemStats.cpu.load.toFixed(1)}%
            </div>
            <div className="stat-bar">
              <div 
                className="stat-bar-fill" 
                style={{ width: `${systemStats.cpu.load}%` }}
              />
            </div>
          </div>

          <div className="stat-card memory">
            <div className="stat-header">
              <Cpu size={24} />
              <h3>Memory</h3>
            </div>
            <div className="stat-value">
              {systemStats.memory.usage.toFixed(1)}%
            </div>
            <div className="stat-bar">
              <div 
                className="stat-bar-fill" 
                style={{ width: `${systemStats.memory.usage}%` }}
              />
            </div>
            <div className="stat-detail">
              {(systemStats.memory.used / 1024 / 1024 / 1024).toFixed(1)} GB / 
              {(systemStats.memory.total / 1024 / 1024 / 1024).toFixed(1)} GB
            </div>
          </div>

          {systemStats.temperature && (
            <div className="stat-card temperature">
              <div className="stat-header">
                <Thermometer size={24} />
                <h3>Temperature</h3>
              </div>
              <div className="stat-value">
                {systemStats.temperature.main.toFixed(0)}°C
              </div>
            </div>
          )}

          {systemStats.battery && (
            <div className="stat-card battery">
              <div className="stat-header">
                <Battery size={24} />
                <h3>Battery</h3>
              </div>
              <div className="stat-value">
                {systemStats.battery.percent.toFixed(0)}%
              </div>
              <div className="stat-detail">
                {systemStats.battery.isCharging ? 'Charging' : 'Discharging'}
              </div>
            </div>
          )}
        </div>
      )}

      {systemInfo && (
        <div className="system-info-card">
          <div className="card-header">
            <Activity size={24} />
            <h3>System Information</h3>
          </div>
          <div className="info-grid">
            <div className="info-item">
              <span className="label">OS</span>
              <span className="value">{systemInfo.os.distro || systemInfo.os.platform}</span>
            </div>
            <div className="info-item">
              <span className="label">Version</span>
              <span className="value">{systemInfo.os.release}</span>
            </div>
            <div className="info-item">
              <span className="label">Architecture</span>
              <span className="value">{systemInfo.os.arch}</span>
            </div>
            <div className="info-item">
              <span className="label">CPU</span>
              <span className="value">{systemInfo.cpu.brand}</span>
            </div>
            <div className="info-item">
              <span className="label">Cores</span>
              <span className="value">{systemInfo.cpu.cores} ({systemInfo.cpu.physicalCores} physical)</span>
            </div>
            <div className="info-item">
              <span className="label">Manufacturer</span>
              <span className="value">{systemInfo.system.manufacturer}</span>
            </div>
          </div>
        </div>
      )}

      {disks.length > 0 && (
        <div className="disks-card">
          <div className="card-header">
            <HardDrive size={24} />
            <h3>Disk Usage</h3>
          </div>
          <div className="disks-list">
            {disks.map((disk, index) => (
              <div key={index} className="disk-item">
                <div className="disk-info">
                  <span className="disk-name">{disk.fs}</span>
                  <span className="disk-mount">{disk.mount}</span>
                </div>
                <div className="disk-usage">
                  <div className="disk-bar">
                    <div 
                      className="disk-bar-fill" 
                      style={{ width: `${disk.usage}%` }}
                    />
                  </div>
                  <div className="disk-details">
                    <span>{disk.usage.toFixed(1)}% used</span>
                    <span>
                      {(disk.used / 1024 / 1024 / 1024).toFixed(1)} GB / 
                      {(disk.size / 1024 / 1024 / 1024).toFixed(1)} GB
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {network && (
        <div className="network-card">
          <div className="card-header">
            <Wifi size={24} />
            <h3>Network Activity</h3>
          </div>
          <div className="network-list">
            {network.interfaces.map((iface, index) => (
              <div key={index} className="network-item">
                <div className="network-name">{iface.iface}</div>
                <div className="network-details">
                  <span>IPv4: {iface.ip4 || 'N/A'}</span>
                  <span>IPv6: {iface.ip6 || 'N/A'}</span>
                  <span className={`status ${iface.operstate === 'up' ? 'online' : 'offline'}`}>
                    {iface.operstate}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {processes.length > 0 && (
        <div className="processes-card">
          <div className="card-header">
            <Activity size={24} />
            <h3>Top Processes</h3>
            <span className="count">{processes.length} shown</span>
          </div>
          <div className="processes-table">
            <div className="table-header">
              <span>Name</span>
              <span>PID</span>
              <span>CPU %</span>
              <span>Memory %</span>
              <span>State</span>
            </div>
            {processes.map((proc, index) => (
              <div key={index} className="table-row">
                <span className="process-name">{proc.name}</span>
                <span className="pid">{proc.pid}</span>
                <span className="cpu">{proc.cpu.toFixed(1)}%</span>
                <span className="memory">{proc.mem.toFixed(1)}%</span>
                <span className="state">{proc.state}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default DeviceMonitor
