import { useState, useEffect } from 'react'
import { Wifi, Network, Shield, AlertTriangle, RefreshCw, Lock } from 'lucide-react'
import axios from 'axios'
import './NetworkScanner.css'

const API_URL = 'http://localhost:5000/api'

function NetworkScanner() {
  const [interfaces, setInterfaces] = useState([])
  const [connections, setConnections] = useState([])
  const [securityInfo, setSecurityInfo] = useState(null)
  const [openPorts, setOpenPorts] = useState([])
  const [loading, setLoading] = useState(false)
  const [activeTab, setActiveTab] = useState('scan')

  useEffect(() => {
    loadNetworkData()
  }, [])

  const loadNetworkData = async () => {
    setLoading(true)
    try {
      const [interfacesRes, scanRes, securityRes, portsRes] = await Promise.all([
        axios.get(`${API_URL}/network/interfaces`),
        axios.get(`${API_URL}/network/scan`),
        axios.get(`${API_URL}/network/security`),
        axios.get(`${API_URL}/network/ports`)
      ])
      
      setInterfaces(interfacesRes.data.interfaces)
      setConnections(scanRes.data.connections || [])
      setSecurityInfo(securityRes.data.securityInfo)
      setOpenPorts(portsRes.data.openPorts || [])
    } catch (error) {
      console.error('Failed to load network data:', error)
    }
    setLoading(false)
  }

  const refreshScan = () => {
    loadNetworkData()
  }

  return (
    <div className="network-scanner">
      <div className="page-header">
        <Wifi size={32} />
        <div>
          <h1>Network Security Scanner</h1>
          <p>Monitor and secure your network connections</p>
        </div>
        <button className="refresh-btn" onClick={refreshScan} disabled={loading}>
          <RefreshCw size={20} className={loading ? 'spinning' : ''} />
          Refresh
        </button>
      </div>

      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'scan' ? 'active' : ''}`}
          onClick={() => setActiveTab('scan')}
        >
          Network Scan
        </button>
        <button 
          className={`tab ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          Security Info
        </button>
        <button 
          className={`tab ${activeTab === 'ports' ? 'active' : ''}`}
          onClick={() => setActiveTab('ports')}
        >
          Open Ports
        </button>
      </div>

      {activeTab === 'scan' && (
        <div className="tab-content">
          <div className="interfaces-grid">
            {interfaces.map((iface, index) => (
              <div key={index} className="interface-card">
                <div className="interface-header">
                  <Network size={20} />
                  <h3>{iface.iface}</h3>
                </div>
                <div className="interface-details">
                  <div className="detail-row">
                    <span className="label">IPv4</span>
                    <span className="value">{iface.ip4 || 'N/A'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">IPv6</span>
                    <span className="value">{iface.ip6 || 'N/A'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">MAC</span>
                    <span className="value">{iface.mac || 'N/A'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">Status</span>
                    <span className={`value status ${iface.operstate === 'up' ? 'online' : 'offline'}`}>
                      {iface.operstate || 'unknown'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {connections.length > 0 && (
            <div className="connections-card">
              <div className="card-header">
                <h3>Active Connections</h3>
                <span className="count">{connections.length}</span>
              </div>
              <div className="connections-table">
                <div className="table-header">
                  <span>Protocol</span>
                  <span>Local</span>
                  <span>Remote</span>
                  <span>State</span>
                </div>
                {connections.map((conn, index) => (
                  <div key={index} className="table-row">
                    <span className="protocol">{conn.protocol}</span>
                    <span>{conn.localAddress}:{conn.localPort}</span>
                    <span>{conn.remoteAddress}:{conn.remotePort}</span>
                    <span className="state">{conn.state}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'security' && securityInfo && (
        <div className="tab-content">
          <div className="security-card">
            <div className="card-header">
              <Shield size={24} />
              <h3>Network Security Overview</h3>
            </div>
            <div className="security-details">
              {securityInfo.wifiConnections && securityInfo.wifiConnections.length > 0 ? (
                securityInfo.wifiConnections.map((wifi, index) => (
                  <div key={index} className="wifi-item">
                    <div className="wifi-header">
                      <Lock size={16} />
                      <span className="ssid">{wifi.ssid || 'Unknown Network'}</span>
                    </div>
                    <div className="wifi-details">
                      <span className="detail">Security: {wifi.security || 'Unknown'}</span>
                      <span className="detail">Signal: {wifi.signal_level || 'N/A'} dBm</span>
                      <span className="detail">Channel: {wifi.channel || 'N/A'}</span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="no-wifi">
                  <AlertTriangle size={24} />
                  <p>No WiFi connections detected</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'ports' && (
        <div className="tab-content">
          <div className="ports-card">
            <div className="card-header">
              <AlertTriangle size={24} />
              <h3>Open Ports</h3>
              <span className="count">{openPorts.length}</span>
            </div>
            {openPorts.length > 0 ? (
              <div className="ports-list">
                {openPorts.map((port, index) => (
                  <div key={index} className="port-item">
                    <div className="port-number">{port.port}</div>
                    <div className="port-details">
                      <span className="protocol">{port.protocol}</span>
                      <span className="processes">
                        {port.processes.length} process(es)
                      </span>
                    </div>
                    <div className="port-processes">
                      {port.processes.map((proc, i) => (
                        <span key={i} className="process-tag">
                          PID: {proc.pid}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="no-ports">
                <Shield size={24} />
                <p>No open ports detected</p>
              </div>
            )}
          </div>
        </div>
      )}

      {loading && (
        <div className="loading-overlay">
          <RefreshCw size={32} className="spinning" />
          <p>Scanning network...</p>
        </div>
      )}
    </div>
  )
}

export default NetworkScanner
