import { useState, useEffect } from 'react'
import { MapPin, Navigation, Clock, Shield, AlertTriangle } from 'lucide-react'
import axios from 'axios'
import './LocationTracking.css'

const API_URL = 'http://localhost:5000/api'

function LocationTracking() {
  const [consentGiven, setConsentGiven] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [currentLocation, setCurrentLocation] = useState(null)
  const [history, setHistory] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    checkConsent()
  }, [])

  const checkConsent = async () => {
    try {
      const response = await axios.get(`${API_URL}/location/consent`)
      setConsentGiven(response.data.consentGiven)
      setEnabled(response.data.enabled)
    } catch (error) {
      console.error('Failed to check consent:', error)
    }
  }

  const handleConsent = async (consent) => {
    try {
      await axios.post(`${API_URL}/location/consent`, { consent })
      setConsentGiven(consent)
      setEnabled(consent)
      if (!consent) {
        setCurrentLocation(null)
        setHistory([])
      }
    } catch (error) {
      console.error('Failed to update consent:', error)
    }
  }

  const toggleTracking = async () => {
    try {
      await axios.post(`${API_URL}/location/toggle`)
      setEnabled(!enabled)
      if (!enabled) {
        startTracking()
      }
    } catch (error) {
      console.error('Failed to toggle tracking:', error)
    }
  }

  const startTracking = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser')
      return
    }

    setLoading(true)
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const locationData = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp
        }

        try {
          await axios.post(`${API_URL}/location/update`, locationData)
          setCurrentLocation(locationData)
          loadHistory()
        } catch (error) {
          console.error('Failed to update location:', error)
        }
        setLoading(false)
      },
      (error) => {
        console.error('Geolocation error:', error)
        setLoading(false)
      },
      { enableHighAccuracy: true }
    )
  }

  const loadHistory = async () => {
    try {
      const response = await axios.get(`${API_URL}/location/history?limit=10`)
      setHistory(response.data.history)
    } catch (error) {
      console.error('Failed to load history:', error)
    }
  }

  const clearHistory = async () => {
    try {
      await axios.delete(`${API_URL}/location/history`)
      setHistory([])
    } catch (error) {
      console.error('Failed to clear history:', error)
    }
  }

  return (
    <div className="location-tracking">
      <div className="page-header">
        <MapPin size={32} />
        <div>
          <h1>Location Tracking</h1>
          <p>Track your location with full consent control</p>
        </div>
      </div>

      {!consentGiven ? (
        <div className="consent-card">
          <Shield size={48} />
          <h2>Location Consent Required</h2>
          <p>
            This feature requires your explicit consent to track your location. 
            Your location data is stored locally and you can revoke consent at any time.
          </p>
          <div className="consent-actions">
            <button 
              className="btn-primary"
              onClick={() => handleConsent(true)}
            >
              I Consent to Location Tracking
            </button>
            <button 
              className="btn-secondary"
              onClick={() => handleConsent(false)}
            >
              Decline
            </button>
          </div>
        </div>
      ) : (
        <div className="location-content">
          <div className="control-panel">
            <div className="status-card">
              <div className="status-indicator">
                <div className={`status-dot ${enabled ? 'active' : 'inactive'}`} />
                <span>{enabled ? 'Tracking Active' : 'Tracking Inactive'}</span>
              </div>
              <button 
                className={`toggle-btn ${enabled ? 'active' : ''}`}
                onClick={toggleTracking}
              >
                {enabled ? 'Stop Tracking' : 'Start Tracking'}
              </button>
            </div>

            <button className="btn-danger" onClick={() => handleConsent(false)}>
              Revoke Consent
            </button>
          </div>

          {currentLocation && (
            <div className="location-card">
              <div className="location-header">
                <Navigation size={24} />
                <h3>Current Location</h3>
              </div>
              <div className="location-details">
                <div className="detail-item">
                  <span className="label">Latitude</span>
                  <span className="value">{currentLocation.latitude.toFixed(6)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Longitude</span>
                  <span className="value">{currentLocation.longitude.toFixed(6)}</span>
                </div>
                <div className="detail-item">
                  <span className="label">Accuracy</span>
                  <span className="value">±{currentLocation.accuracy.toFixed(0)}m</span>
                </div>
                <div className="detail-item">
                  <Clock size={16} />
                  <span className="value">
                    {new Date(currentLocation.timestamp).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="history-card">
              <div className="history-header">
                <h3>Location History</h3>
                <button className="btn-small" onClick={clearHistory}>
                  Clear History
                </button>
              </div>
              <div className="history-list">
                {history.map((loc, index) => (
                  <div key={index} className="history-item">
                    <div className="history-coords">
                      <span>{loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}</span>
                    </div>
                    <div className="history-time">
                      {new Date(loc.timestamp).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="loading-state">
              <AlertTriangle size={24} />
              <p>Acquiring location...</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default LocationTracking
