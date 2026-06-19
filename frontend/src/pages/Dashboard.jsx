import React, { useState, useEffect, useRef } from 'react';
import Header from '../components/Header';
import SpeedometerGauge from '../components/SpeedometerGauge';
import ChartPanel from '../components/ChartPanel';
import StatsCards from '../components/StatsCards';
import { SpeedWebSocketClient, getDefaultWsUrl } from '../services/ws';
import { ListRestart, AlertCircle } from 'lucide-react';

export default function Dashboard() {
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const [speedHistory, setSpeedHistory] = useState([]);
  const [lastMessageTime, setLastMessageTime] = useState(null);
  const [apiError, setApiError] = useState(null);
  
  const wsClientRef = useRef(null);

  // Fetch initial history from FastAPI REST endpoint
  const fetchHistory = async () => {
    const hostname = window.location.hostname || 'localhost';
    const apiUrl = `http://${hostname}:8000/api/history`;
    
    try {
      setApiError(null);
      const response = await fetch(apiUrl);
      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }
      const data = await response.json();
      setSpeedHistory(data);
      if (data.length > 0) {
        setLastMessageTime(Date.now());
      }
    } catch (err) {
      console.error("Failed to load historical speed data:", err);
      setApiError("Could not retrieve historical data. Reconnecting API...");
    }
  };

  useEffect(() => {
    // 1. Fetch initial telemetry history
    fetchHistory();

    // 2. Set up WebSocket connection
    const wsUrl = getDefaultWsUrl();
    
    const handleNewMessage = (newTelemetry) => {
      setLastMessageTime(Date.now());
      setSpeedHistory((prev) => {
        // Keep a sliding buffer of the last 50 readings
        const updated = [...prev, newTelemetry];
        if (updated.length > 50) {
          return updated.slice(-50);
        }
        return updated;
      });
    };

    const handleStatusChange = (status) => {
      setWsStatus(status);
    };

    const client = new SpeedWebSocketClient(wsUrl, handleNewMessage, handleStatusChange);
    client.connect();
    wsClientRef.current = client;

    // Cleanup on unmount
    return () => {
      if (wsClientRef.current) {
        wsClientRef.current.disconnect();
      }
    };
  }, []);

  // Get the single latest reading for gauge dial
  const latestReading = speedHistory.length > 0 ? speedHistory[speedHistory.length - 1] : { speed: 0.0, sensor_status: 'OFFLINE' };

  // Format the ISO timestamp for history table
  const formatTableTime = (isoString) => {
    if (!isoString) return '-';
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch (e) {
      return isoString;
    }
  };

  // List last 10 readings in descending order (most recent first) for the table
  const recentTableReadings = [...speedHistory].reverse().slice(0, 10);

  return (
    <div className="app-container">
      {/* Dynamic Header */}
      <Header wsStatus={wsStatus} lastMessageTime={lastMessageTime} />

      <main className="dashboard-grid">
        {/* API Connection Error Banner */}
        {apiError && (
          <div className="col-span-full" style={{
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid var(--accent-red)',
            borderRadius: '12px',
            padding: '16px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            color: 'var(--accent-red)',
            fontSize: '0.875rem'
          }}>
            <AlertCircle size={20} />
            <span style={{ flexGrow: 1, fontWeight: 500 }}>{apiError}</span>
            <button 
              onClick={fetchHistory}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                padding: '6px 12px',
                borderRadius: '6px',
                color: '#ffffff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.75rem',
                fontWeight: 600
              }}
            >
              <ListRestart size={14} /> Retry API
            </button>
          </div>
        )}

        {/* Telemetry Gauge Display */}
        <SpeedometerGauge 
          speed={latestReading.speed} 
          sensorStatus={wsStatus === 'CONNECTED' ? latestReading.sensor_status : 'OFFLINE'} 
        />

        {/* Live Profile Chart */}
        <ChartPanel history={speedHistory} />

        {/* Stats Cards Section */}
        <div className="col-span-full">
          <StatsCards history={speedHistory} />
        </div>

        {/* Historical Logs List */}
        <div className="col-span-full glass-card" style={{ marginTop: '8px' }}>
          <h3 style={{
            fontSize: '1rem',
            fontWeight: 700,
            color: 'var(--text-secondary)',
            marginBottom: '20px',
            textTransform: 'uppercase',
            letterSpacing: '0.05em'
          }}>
            Live Telemetry Logs (Last 10 Records)
          </h3>
          
          <div style={{ overflowX: 'auto' }}>
            <table style={{
              width: '100%',
              borderCollapse: 'collapse',
              textAlign: 'left',
              fontSize: '0.875rem'
            }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255, 255, 255, 0.05)' }}>
                  <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>Log ID</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>Timestamp</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>Velocity</th>
                  <th style={{ padding: '12px 16px', color: 'var(--text-muted)', fontWeight: 600 }}>Sensor Status</th>
                </tr>
              </thead>
              <tbody>
                {recentTableReadings.length === 0 ? (
                  <tr>
                    <td colSpan="4" style={{ padding: '24px 16px', textCenter: 'center', color: 'var(--text-muted)', textAlign: 'center' }}>
                      Waiting for sensor data packets...
                    </td>
                  </tr>
                ) : (
                  recentTableReadings.map((row) => {
                    let badgeColor = 'var(--accent-cyan)';
                    let badgeBg = 'rgba(0, 242, 254, 0.08)';
                    if (row.sensor_status === 'WARNING') {
                      badgeColor = 'var(--accent-red)';
                      badgeBg = 'rgba(239, 68, 68, 0.08)';
                    } else if (row.sensor_status === 'IDLE') {
                      badgeColor = 'var(--accent-amber)';
                      badgeBg = 'rgba(245, 158, 11, 0.08)';
                    } else if (row.sensor_status === 'ACTIVE') {
                      badgeColor = 'var(--accent-emerald)';
                      badgeBg = 'rgba(16, 185, 129, 0.08)';
                    }

                    return (
                      <tr key={row.id || Math.random()} style={{ 
                        borderBottom: '1px solid rgba(255, 255, 255, 0.02)',
                        transition: 'background-color 0.2s ease',
                        cursor: 'default'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'rgba(255, 255, 255, 0.01)'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                      >
                        <td style={{ padding: '12px 16px', fontFamily: 'var(--font-digital)', color: 'var(--text-secondary)' }}>
                          #{row.id || '-'}
                        </td>
                        <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                          {formatTableTime(row.timestamp)}
                        </td>
                        <td style={{ padding: '12px 16px', fontWeight: 700, color: '#ffffff' }}>
                          {row.speed.toFixed(2)} <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-muted)' }}>km/h</span>
                        </td>
                        <td style={{ padding: '12px 16px' }}>
                          <span style={{
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            color: badgeColor,
                            backgroundColor: badgeBg,
                            padding: '4px 10px',
                            borderRadius: '4px',
                            border: `1px solid ${badgeColor}15`,
                            display: 'inline-block',
                            letterSpacing: '0.05em'
                          }}>
                            {row.sensor_status}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}
