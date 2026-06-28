import { useState, useEffect } from 'react'
import { Camera, Plus, Trash2, RefreshCw, Video, AlertCircle } from 'lucide-react'
import axios from 'axios'
import './CameraManager.css'

const API_URL = 'http://localhost:5000/api'

function CameraManager() {
  const [cameras, setCameras] = useState([])
  const [showAddForm, setShowAddForm] = useState(false)
  const [newCamera, setNewCamera] = useState({ name: '', url: '', type: 'rtsp' })
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    loadCameras()
  }, [])

  const loadCameras = async () => {
    try {
      const response = await axios.get(`${API_URL}/camera`)
      setCameras(response.data.cameras)
    } catch (error) {
      console.error('Failed to load cameras:', error)
    }
  }

  const handleAddCamera = async (e) => {
    e.preventDefault()
    setLoading(true)
    try {
      await axios.post(`${API_URL}/camera`, newCamera)
      setNewCamera({ name: '', url: '', type: 'rtsp' })
      setShowAddForm(false)
      loadCameras()
    } catch (error) {
      console.error('Failed to add camera:', error)
    }
    setLoading(false)
  }

  const handleDeleteCamera = async (id) => {
    if (!confirm('Are you sure you want to delete this camera?')) return
    try {
      await axios.delete(`${API_URL}/camera/${id}`)
      loadCameras()
    } catch (error) {
      console.error('Failed to delete camera:', error)
    }
  }

  const handleCheckCamera = async (id) => {
    try {
      await axios.post(`${API_URL}/camera/${id}/check`)
      loadCameras()
    } catch (error) {
      console.error('Failed to check camera:', error)
    }
  }

  return (
    <div className="camera-manager">
      <div className="page-header">
        <Camera size={32} />
        <div>
          <h1>Security Camera Manager</h1>
          <p>Manage and monitor your security cameras</p>
        </div>
        <button className="add-btn" onClick={() => setShowAddForm(!showAddForm)}>
          <Plus size={20} />
          Add Camera
        </button>
      </div>

      {showAddForm && (
        <div className="add-camera-form">
          <h3>Add New Camera</h3>
          <form onSubmit={handleAddCamera}>
            <div className="form-group">
              <label>Camera Name</label>
              <input
                type="text"
                value={newCamera.name}
                onChange={(e) => setNewCamera({ ...newCamera, name: e.target.value })}
                placeholder="e.g., Front Door Camera"
                required
              />
            </div>
            <div className="form-group">
              <label>Stream URL</label>
              <input
                type="text"
                value={newCamera.url}
                onChange={(e) => setNewCamera({ ...newCamera, url: e.target.value })}
                placeholder="e.g., rtsp://192.168.1.100:554/stream"
                required
              />
            </div>
            <div className="form-group">
              <label>Type</label>
              <select
                value={newCamera.type}
                onChange={(e) => setNewCamera({ ...newCamera, type: e.target.value })}
              >
                <option value="rtsp">RTSP</option>
                <option value="http">HTTP</option>
                <option value="https">HTTPS</option>
              </select>
            </div>
            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={() => setShowAddForm(false)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={loading}>
                {loading ? 'Adding...' : 'Add Camera'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="cameras-grid">
        {cameras.length === 0 ? (
          <div className="empty-state">
            <Camera size={48} />
            <h3>No Cameras Added</h3>
            <p>Add your first security camera to get started</p>
          </div>
        ) : (
          cameras.map((camera) => (
            <div key={camera.id} className="camera-card">
              <div className="camera-header">
                <div className="camera-info">
                  <Video size={20} />
                  <h3>{camera.name}</h3>
                </div>
                <div className={`status-badge ${camera.status === 'online' ? 'online' : 'offline'}`}>
                  {camera.status}
                </div>
              </div>
              <div className="camera-details">
                <div className="detail-row">
                  <span className="label">URL</span>
                  <span className="value">{camera.url}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Type</span>
                  <span className="value">{camera.type.toUpperCase()}</span>
                </div>
                <div className="detail-row">
                  <span className="label">Added</span>
                  <span className="value">
                    {new Date(camera.addedAt).toLocaleDateString()}
                  </span>
                </div>
                {camera.lastChecked && (
                  <div className="detail-row">
                    <span className="label">Last Checked</span>
                    <span className="value">
                      {new Date(camera.lastChecked).toLocaleString()}
                    </span>
                  </div>
                )}
              </div>
              <div className="camera-actions">
                <button 
                  className="action-btn check"
                  onClick={() => handleCheckCamera(camera.id)}
                >
                  <RefreshCw size={16} />
                  Check
                </button>
                <button 
                  className="action-btn delete"
                  onClick={() => handleDeleteCamera(camera.id)}
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="info-banner">
        <AlertCircle size={20} />
        <p>
          Only add cameras that you own or have explicit permission to access. 
          Unauthorized access to security cameras is illegal.
        </p>
      </div>
    </div>
  )
}

export default CameraManager
