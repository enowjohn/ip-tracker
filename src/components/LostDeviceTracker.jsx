import { useState, useEffect, useRef, useCallback } from 'react'
import {
  Smartphone, Laptop, Monitor, Plus, Search, MapPin,
  CheckCircle, XCircle, Trash2, AlertTriangle, Navigation, WifiOff
} from 'lucide-react'
import axios from 'axios'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import './LostDeviceTracker.css'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl:       'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl:     'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'

/* ─── IP helpers ──────────────────────────────────────────────────────────── */

function isPrivateIP(ip = '') {
  const p = ip.trim().split('.').map(Number)
  if (p.length !== 4 || p.some(isNaN)) return true
  return p[0] === 10 || p[0] === 127 ||
    (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
    (p[0] === 192 && p[1] === 168) ||
    (p[0] === 169 && p[1] === 254)
}

// Geolocate a PUBLIC IP accurately via ip-api.com
// Pass empty string to geolocate the caller's own public IP
async function geolocateIP(ip = '') {
  try {
    const url  = `https://ip-api.com/json/${ip}?fields=status,message,lat,lon,city,regionName,country,countryCode,isp,org,query`
    const res  = await fetch(url)
    const data = await res.json()
    if (data.status !== 'success') return null
    return {
      lat:           data.lat,
      lon:           data.lon,
      city:          data.city,
      region:        data.regionName,
      country:       data.country,
      countryCode:   data.countryCode,
      isp:           data.isp,
      org:           data.org,
      publicIP:      data.query,
      accuracy:      5000,
      trackingMethod: `IP Geolocation — ${data.query} — ${data.city}, ${data.country}`,
      timestamp:     new Date().toISOString(),
    }
  } catch {
    return null
  }
}

/* ─── MapView — imperative Leaflet, safe under React 18 Strict Mode ─────── */

function MapView({ location, deviceName }) {
  const containerRef = useRef(null)
  const mapRef       = useRef(null)
  const markerRef    = useRef(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    // Clear stale Leaflet state from Strict Mode double-mount
    if (el._leaflet_id) el._leaflet_id = null

    const map = L.map(el).setView([location.lat, location.lon], 12)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map)

    markerRef.current = L.marker([location.lat, location.lon])
      .addTo(map)
      .bindPopup(makePopup(location, deviceName))
      .openPopup()

    mapRef.current = map

    return () => {
      markerRef.current = null
      map.remove()
      mapRef.current = null
      if (el) el._leaflet_id = null
    }
  }, [])

  // Pan + update marker when coords change — no remount
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return
    const ll = [location.lat, location.lon]
    mapRef.current.setView(ll, 12, { animate: true })
    markerRef.current.setLatLng(ll).getPopup()?.setContent(makePopup(location, deviceName))
  }, [location.lat, location.lon])

  return <div ref={containerRef} style={{ height: 450, width: '100%' }} aria-label="Device location map" />
}

function makePopup(loc, name) {
  return `
    <strong>${name}</strong><br/>
    📍 ${[loc.city, loc.region, loc.country].filter(Boolean).join(', ')}<br/>
    <small>🌐 Public IP: ${loc.publicIP || '—'}</small><br/>
    <small>📡 ISP: ${loc.isp || '—'}</small><br/>
    <small>🎯 Accuracy: ~${Math.round((loc.accuracy || 5000) / 1000)} km radius</small>
  `
}

/* ─── Main component ─────────────────────────────────────────────────────── */

export default function LostDeviceTracker() {
  const [devices,         setDevices]         = useState([])
  const [showAddForm,     setShowAddForm]      = useState(false)
  const [showCheckIP,     setShowCheckIP]      = useState(false)
  const [selectedDevice,  setSelectedDevice]   = useState(null)
  const [deviceLocation,  setDeviceLocation]   = useState(null)
  const [locationHistory, setLocationHistory]  = useState([])
  const [loading,         setLoading]          = useState(false)
  const [statusMsg,       setStatusMsg]        = useState('')
  const [newDevice,       setNewDevice]        = useState({
    deviceName: '', deviceType: 'smartphone', ipAddress: '',
    macAddress: '', lastKnownLocation: '', notes: ''
  })
  const [ipToCheck,     setIpToCheck]     = useState('')
  const [ipCheckResult, setIpCheckResult] = useState(null)

  const intervalRef = useRef(null)
  const offsetRef   = useRef(0)

  useEffect(() => {
    loadDevices()
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [])

  /* ── Data ─────────────────────────────────────────────────────────────── */

  const loadDevices = async () => {
    try {
      const res = await axios.get(`${API_URL}/lost-devices`)
      setDevices(res.data.devices)
    } catch { }
  }

  const handleAddDevice = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await axios.post(`${API_URL}/lost-devices`, newDevice)
      setNewDevice({ deviceName: '', deviceType: 'smartphone', ipAddress: '', macAddress: '', lastKnownLocation: '', notes: '' })
      setShowAddForm(false)
      loadDevices()
    } catch { }
    setLoading(false)
  }

  const handleDeleteDevice = async (id) => {
    if (!window.confirm('Remove this device?')) return
    try { await axios.delete(`${API_URL}/lost-devices/${id}`); loadDevices() } catch { }
  }

  const handleMarkFound = async (id) => {
    const loc   = window.prompt('Where was the device found? (optional)')
    const notes = window.prompt('Additional notes? (optional)')
    try {
      await axios.post(`${API_URL}/lost-devices/${id}/found`, { recoveryLocation: loc || null, notes: notes || '' })
      loadDevices()
    } catch { }
  }

  const handleCheckIP = async (e) => {
    e.preventDefault()
    setLoading(true)
    setIpCheckResult(null)
    const ip = ipToCheck.trim()

    if (isPrivateIP(ip)) {
      setIpCheckResult({ isPrivate: true, ip })
      setLoading(false)
      return
    }

    try {
      const res = await axios.post(`${API_URL}/lost-devices/check-ip`, { ipAddress: ip })
      setIpCheckResult(res.data)
    } catch {
      const geo = await geolocateIP(ip)
      setIpCheckResult(geo
        ? { found: false, message: `Not registered. Geolocates to: ${geo.city}, ${geo.country} (${geo.lat.toFixed(4)}, ${geo.lon.toFixed(4)}) — ISP: ${geo.isp}` }
        : { found: false, message: 'Could not geolocate this IP.' }
      )
    }
    setLoading(false)
  }

  /* ── Location resolution ─────────────────────────────────────────────── */

  const resolveLocation = async (device) => {
    // 1. Try backend
    try {
      const res = await axios.get(`${API_URL}/lost-devices/${device.id}/location?offset=${offsetRef.current}`)
      const loc = res.data?.location
      if (loc?.lat && loc?.lon && !loc.error) return loc
    } catch { }

    // 2. Private IP stored → geolocate the network's actual public IP
    if (isPrivateIP(device.ipAddress)) {
      setStatusMsg(`"${device.ipAddress}" is a private IP. Geolocating your network's public IP instead…`)
      const geo = await geolocateIP('') // empty = caller's own public IP
      if (geo) {
        return {
          ...geo,
          accuracy:      10000,
          isApproximate: true,
          storedIP:      device.ipAddress,
          trackingMethod:`⚠️ Approximate — "${device.ipAddress}" is private. Showing network location (${geo.publicIP})`,
        }
      }
      return {
        error: `Cannot locate "${device.ipAddress}" — it is a private/local IP address.\n\nTo fix this:\n1. On the ${device.deviceName}, open Chrome\n2. Go to whatismyip.com\n3. Copy the public IP shown (e.g. 41.202.x.x)\n4. Delete this entry and re-add it with that IP\n\nOnly the public IP can be geolocated to a real city and country.`
      }
    }

    // 3. Geolocate the stored public IP accurately
    setStatusMsg(`Geolocating ${device.ipAddress}…`)
    const geo = await geolocateIP(device.ipAddress)
    if (geo) return geo

    return { error: `Could not geolocate "${device.ipAddress}". Check that it is a valid, publicly routable IP.` }
  }

  /* ── Tracking ─────────────────────────────────────────────────────────── */

  const stopTracking = useCallback(() => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
    offsetRef.current = 0
    setSelectedDevice(null)
    setDeviceLocation(null)
    setLocationHistory([])
    setStatusMsg('')
  }, [])

  const handleTrackDevice = async (device) => {
    if (intervalRef.current) { clearInterval(intervalRef.current); intervalRef.current = null }
    offsetRef.current = 0
    setSelectedDevice(device)
    setDeviceLocation(null)
    setLocationHistory([])
    setLoading(true)
    setStatusMsg('Connecting…')

    const loc = await resolveLocation(device)
    setDeviceLocation(loc)
    setStatusMsg('')
    setLoading(false)

    if (loc?.lat) {
      setLocationHistory([{ ...loc, timestamp: loc.timestamp || new Date().toISOString() }])
      intervalRef.current = setInterval(async () => {
        offsetRef.current += 1
        const updated = await resolveLocation(device)
        if (updated?.lat) {
          setDeviceLocation(updated)
          setLocationHistory(prev => [{ ...updated, timestamp: new Date().toISOString() }, ...prev.slice(0, 9)])
        }
      }, 30000)
    }

    try {
      const h = await axios.get(`${API_URL}/lost-devices/${device.id}/history`)
      if (h.data.history?.length) setLocationHistory(h.data.history)
    } catch { }
  }

  const getDeviceIcon = (type) => {
    switch (type) {
      case 'smartphone': return <Smartphone size={20} />
      case 'laptop':     return <Laptop     size={20} />
      default:           return <Monitor    size={20} />
    }
  }

  /* ── JSX ─────────────────────────────────────────────────────────────── */

  return (
    <div className="lost-device-tracker">

      <div className="page-header">
        <MapPin size={32} />
        <div>
          <h1>Lost Device Tracker</h1>
          <p>Track and manage your lost electronic devices by IP address</p>
        </div>
        <div className="header-actions">
          <button className="check-ip-btn" onClick={() => setShowCheckIP(!showCheckIP)}>
            <Search size={20} /> Check IP
          </button>
          <button className="add-btn" onClick={() => setShowAddForm(!showAddForm)}>
            <Plus size={20} /> Report Lost Device
          </button>
        </div>
      </div>

      {/* Check IP */}
      {showCheckIP && (
        <div className="ip-check-card">
          <h3>Check if IP is a Lost Device</h3>
          <form onSubmit={handleCheckIP}>
            <div className="form-group">
              <label>IP Address to Check</label>
              <input type="text" value={ipToCheck}
                onChange={e => setIpToCheck(e.target.value)}
                placeholder="e.g. 41.202.93.10" required />
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowCheckIP(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Checking…' : 'Check IP'}
              </button>
            </div>
          </form>
          {ipCheckResult && (
            <div className={`ip-result ${ipCheckResult.found ? 'found' : 'not-found'}`}>
              {ipCheckResult.isPrivate ? (
                <div style={{ display: 'flex', gap: 10 }}>
                  <WifiOff size={24} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>{ipCheckResult.ip} is a private/local IP.</strong><br />
                    Open <strong>whatismyip.com</strong> on the device to get its real public IP.
                  </div>
                </div>
              ) : ipCheckResult.found ? (
                <div style={{ display: 'flex', gap: 10 }}>
                  <CheckCircle size={24} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Registered device:</strong> {ipCheckResult.device.deviceName}<br />
                    <strong>Type:</strong> {ipCheckResult.device.deviceType}<br />
                    <strong>Last reported:</strong> {new Date(ipCheckResult.lastReported).toLocaleString()}
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', gap: 10 }}>
                  <XCircle size={24} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{ipCheckResult.message}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add device */}
      {showAddForm && (
        <div className="add-device-form">
          <h3>Report Lost Device</h3>
          <form onSubmit={handleAddDevice}>
            <div className="form-group">
              <label>Device Name</label>
              <input type="text" value={newDevice.deviceName}
                onChange={e => setNewDevice({ ...newDevice, deviceName: e.target.value })}
                placeholder="e.g. Redmi A2+" required />
            </div>
            <div className="form-group">
              <label>Device Type</label>
              <select value={newDevice.deviceType}
                onChange={e => setNewDevice({ ...newDevice, deviceType: e.target.value })}>
                <option value="smartphone">Smartphone</option>
                <option value="laptop">Laptop</option>
                <option value="monitor">Monitor/Desktop</option>
                <option value="tablet">Tablet</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="form-group">
              <label>
                IP Address
                <span style={{ fontWeight: 400, color: '#b45309', fontSize: '0.82em', marginLeft: 6 }}>
                  — use the PUBLIC IP from whatismyip.com on the device
                </span>
              </label>
              <input type="text" value={newDevice.ipAddress}
                onChange={e => setNewDevice({ ...newDevice, ipAddress: e.target.value })}
                placeholder="e.g. 41.202.93.10" required />
              {newDevice.ipAddress && isPrivateIP(newDevice.ipAddress) && (
                <p style={{ color: '#dc2626', fontSize: '0.82em', marginTop: 4, lineHeight: 1.5 }}>
                  ⚠️ <strong>{newDevice.ipAddress}</strong> is a private/local IP — it will never show the correct
                  location on a map. On the device, open <strong>whatismyip.com</strong> and use that IP instead.
                </p>
              )}
            </div>
            <div className="form-group">
              <label>MAC Address (Optional)</label>
              <input type="text" value={newDevice.macAddress}
                onChange={e => setNewDevice({ ...newDevice, macAddress: e.target.value })}
                placeholder="e.g. 00:1A:2B:3C:4D:5E" />
            </div>
            <div className="form-group">
              <label>Last Known Location (Optional)</label>
              <input type="text" value={newDevice.lastKnownLocation}
                onChange={e => setNewDevice({ ...newDevice, lastKnownLocation: e.target.value })}
                placeholder="e.g. Douala, Akwa" />
            </div>
            <div className="form-group">
              <label>Notes (Optional)</label>
              <textarea value={newDevice.notes}
                onChange={e => setNewDevice({ ...newDevice, notes: e.target.value })}
                placeholder="Serial number, IMEI, description…" rows={3} />
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowAddForm(false)}>Cancel</button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Adding…' : 'Report Device'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Map / tracking panel */}
      {selectedDevice && (
        <div className="map-section">
          <div className="map-header">
            <div>
              <h3>Tracking: {selectedDevice.deviceName}</h3>
              {deviceLocation?.trackingMethod && (
                <span className="tracking-method-badge">{deviceLocation.trackingMethod}</span>
              )}
            </div>
            <button className="close-map" onClick={stopTracking}>Stop Tracking</button>
          </div>

          {loading ? (
            <div className="map-loading">
              <div className="spinner" />
              <p>{statusMsg || 'Locating device…'}</p>
            </div>

          ) : deviceLocation?.error ? (
            <div className="map-error" style={{ padding: '1.5rem 2rem', textAlign: 'left' }}>
              <WifiOff size={36} style={{ marginBottom: 12 }} />
              <pre style={{ whiteSpace: 'pre-wrap', lineHeight: 1.7, fontSize: '0.88rem', fontFamily: 'inherit' }}>
                {deviceLocation.error}
              </pre>
            </div>

          ) : deviceLocation?.lat ? (
            <div className="map-container">
              {/*
                MapView is a separate component.
                key=selectedDevice.id means it only remounts when switching devices,
                never on location updates — this is what stops the double-init error.
              */}
              <MapView
                key={selectedDevice.id}
                location={deviceLocation}
                deviceName={selectedDevice.deviceName}
              />

              {/* Approximate warning banner */}
              {deviceLocation.isApproximate && (
                <div className="info-banner" style={{ background: '#fff8e1', borderColor: '#f59e0b', margin: '0.75rem 0 0' }}>
                  <WifiOff size={18} color="#92400e" />
                  <p style={{ color: '#92400e', fontSize: '0.85em' }}>
                    <strong>Approximate location.</strong> The stored IP ({deviceLocation.storedIP}) is private, so
                    the map shows your network's public IP location ({deviceLocation.publicIP}).
                    For an accurate pin, get the public IP from <strong>whatismyip.com</strong> on the device.
                  </p>
                </div>
              )}

              <div className="tracking-status">
                <div className="status-indicator active">
                  <div className="pulse" />
                  <span>Live Tracking Active — refreshes every 30s</span>
                </div>
                {deviceLocation.timestamp && (
                  <span className="last-update">
                    Last update: {new Date(deviceLocation.timestamp).toLocaleTimeString()}
                  </span>
                )}
              </div>

              <div className="location-details">
                <div className="detail-section">
                  <h4>GPS Coordinates</h4>
                  <div className="location-item"><span className="label">Latitude:</span><span className="value">{deviceLocation.lat.toFixed(6)}°</span></div>
                  <div className="location-item"><span className="label">Longitude:</span><span className="value">{deviceLocation.lon.toFixed(6)}°</span></div>
                  <div className="location-item"><span className="label">Accuracy:</span><span className="value">~{Math.round((deviceLocation.accuracy || 5000) / 1000)} km radius</span></div>
                </div>
                <div className="detail-section">
                  <h4>Location</h4>
                  <div className="location-item"><span className="label">City:</span><span className="value">{deviceLocation.city || '—'}</span></div>
                  <div className="location-item"><span className="label">Region:</span><span className="value">{deviceLocation.region || '—'}</span></div>
                  <div className="location-item"><span className="label">Country:</span><span className="value">{deviceLocation.country || '—'}</span></div>
                  {deviceLocation.isp      && <div className="location-item"><span className="label">ISP:</span><span className="value">{deviceLocation.isp}</span></div>}
                  {deviceLocation.org      && <div className="location-item"><span className="label">Org:</span><span className="value">{deviceLocation.org}</span></div>}
                  {deviceLocation.publicIP && <div className="location-item"><span className="label">Public IP:</span><span className="value">{deviceLocation.publicIP}</span></div>}
                </div>

                {deviceLocation.wifiData && (
                  <div className="detail-section">
                    <h4>WiFi Triangulation</h4>
                    <div className="location-item"><span className="label">Signal:</span><span className="value">{deviceLocation.wifiData.signalStrength} dBm</span></div>
                    <div className="location-item"><span className="label">Access Points:</span><span className="value">{deviceLocation.wifiData.accessPoints} detected</span></div>
                    <div className="location-item"><span className="label">Accuracy:</span><span className="value">±{deviceLocation.wifiData.triangulationAccuracy}m</span></div>
                  </div>
                )}

                {deviceLocation.cellData && (
                  <div className="detail-section">
                    <h4>Cell Tower</h4>
                    <div className="location-item"><span className="label">Carrier:</span><span className="value">{deviceLocation.cellData.carrier}</span></div>
                    <div className="location-item"><span className="label">Tower ID:</span><span className="value">{deviceLocation.cellData.towerId}</span></div>
                    <div className="location-item"><span className="label">Signal:</span><span className="value">{deviceLocation.cellData.signalStrength} dBm</span></div>
                    <div className="location-item"><span className="label">Accuracy:</span><span className="value">±{deviceLocation.cellData.triangulationAccuracy}m</span></div>
                  </div>
                )}

                {locationHistory.length > 0 && (
                  <div className="detail-section">
                    <h4>Location History (Last 10 updates)</h4>
                    <div className="history-list">
                      {locationHistory.slice(0, 10).map((loc, idx) => (
                        <div key={idx} className="history-item">
                          <span className="time">{new Date(loc.timestamp).toLocaleTimeString()}</span>
                          <span className="coords">{loc.lat.toFixed(4)}, {loc.lon.toFixed(4)}</span>
                          <span className="accuracy">{loc.city}, {loc.country}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

          ) : (
            <div className="map-error">
              <AlertTriangle size={24} />
              <p>Waiting for location data…</p>
            </div>
          )}
        </div>
      )}

      {/* Device cards */}
      <div className="devices-grid">
        {devices.length === 0 ? (
          <div className="empty-state">
            <AlertTriangle size={48} />
            <h3>No Lost Devices Reported</h3>
            <p>Report a lost device to start tracking it by IP address</p>
          </div>
        ) : devices.map(device => (
          <div key={device.id} className={`device-card ${device.status}`}>
            <div className="device-header">
              <div className="device-info">{getDeviceIcon(device.deviceType)}<h3>{device.deviceName}</h3></div>
              <div className={`status-badge ${device.status}`}>
                {device.status === 'lost' ? <><AlertTriangle size={14} /> Lost</> : <><CheckCircle size={14} /> Found</>}
              </div>
            </div>
            <div className="device-details">
              <div className="detail-row"><span className="label">Type</span><span className="value">{device.deviceType}</span></div>
              <div className="detail-row">
                <span className="label">IP Address</span>
                <span className="value" style={{ color: isPrivateIP(device.ipAddress) ? '#dc2626' : undefined }}>
                  {device.ipAddress}{isPrivateIP(device.ipAddress) ? ' ⚠️ private' : ''}
                </span>
              </div>
              {device.macAddress        && <div className="detail-row"><span className="label">MAC</span><span className="value">{device.macAddress}</span></div>}
              {device.lastKnownLocation && <div className="detail-row"><span className="label">Last Location</span><span className="value">{device.lastKnownLocation}</span></div>}
              <div className="detail-row"><span className="label">Reported</span><span className="value">{new Date(device.reportedAt).toLocaleString()}</span></div>
              {device.status === 'found' && device.recoveredAt && (
                <div className="detail-row"><span className="label">Recovered</span><span className="value">{new Date(device.recoveredAt).toLocaleString()}</span></div>
              )}
              {device.notes && <div className="detail-row full-width"><span className="label">Notes</span><span className="value">{device.notes}</span></div>}
            </div>
            <div className="device-actions">
              {device.status === 'lost' && (
                <>
                  <button className="action-btn track" onClick={() => handleTrackDevice(device)}>
                    <Navigation size={16} /> Track Location
                  </button>
                  <button className="action-btn found" onClick={() => handleMarkFound(device.id)}>
                    <CheckCircle size={16} /> Mark Found
                  </button>
                </>
              )}
              <button className="action-btn delete" onClick={() => handleDeleteDevice(device.id)}>
                <Trash2 size={16} /> Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="info-banner">
        <AlertTriangle size={20} />
        <p>
          Only track devices you own. IP geolocation is city-level only — not street-level.
          For precise GPS tracking use Apple Find My or Google Find My Device.
        </p>
      </div>
    </div>
  )
}
