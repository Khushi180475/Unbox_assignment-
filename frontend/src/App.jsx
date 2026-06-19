import React, { useState, useEffect, useRef } from 'react';
import ReactSpeedometer from 'react-d3-speedometer';
import { 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip 
} from 'recharts';
import { 
  Activity, 
  Flame, 
  Award, 
  Zap, 
  TrendingUp, 
  TrendingDown, 
  Minus, 
  Radio, 
  Clock, 
  History,
  AlertTriangle,
  Wifi,
  WifiOff
} from 'lucide-react';

export default function App() {
  const [wsStatus, setWsStatus] = useState('DISCONNECTED');
  const [speedHistory, setSpeedHistory] = useState([]);
  const [lastMessageTime, setLastMessageTime] = useState(null);
  const [elapsedTime, setElapsedTime] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [currentTimestamp, setCurrentTimestamp] = useState('');

  const wsRef = useRef(null);
  const reconnectTimeoutRef = useRef(null);
  const shouldReconnectRef = useRef(true);

  // Helper: Format Date object to YYYY-MM-DD HH:mm:ss format
  const formatDateTime = (date) => {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const dd = String(date.getDate()).padStart(2, '0');
    const hh = String(date.getHours()).padStart(2, '0');
    const min = String(date.getMinutes()).padStart(2, '0');
    const sec = String(date.getSeconds()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
  };

  // 1. Ticking clock for header current timestamp
  useEffect(() => {
    const updateTime = () => {
      setCurrentTimestamp(formatDateTime(new Date()));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // 2. Fetch speed history from FastAPI REST endpoint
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
      setApiError("Telemetry database is loading/offline. Retrying API...");
    }
  };

  // 3. Connect to WebSocket and maintain connection state
  useEffect(() => {
    shouldReconnectRef.current = true;
    fetchHistory();

    const connectWS = () => {
      const hostname = window.location.hostname || 'localhost';
      const wsUrl = `ws://${hostname}:8000/ws`;
      setWsStatus('CONNECTING');
      console.log(`Connecting WebSocket: ${wsUrl}`);

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        console.log("WebSocket connection established.");
        setWsStatus('CONNECTED');
      };

      ws.onmessage = (event) => {
        try {
          const telemetryData = JSON.parse(event.data);
          setLastMessageTime(Date.now());
          setSpeedHistory((prev) => {
            const updated = [...prev, telemetryData];
            if (updated.length > 50) {
              return updated.slice(-50);
            }
            return updated;
          });
        } catch (e) {
          console.error("Failed to parse websocket message:", e);
        }
      };

      ws.onclose = () => {
        console.warn("WebSocket connection lost.");
        setWsStatus('DISCONNECTED');
        if (shouldReconnectRef.current) {
          reconnectTimeoutRef.current = setTimeout(connectWS, 2000);
        }
      };

      ws.onerror = (error) => {
        console.error("WebSocket error:", error);
      };
    };

    connectWS();

    return () => {
      shouldReconnectRef.current = false;
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  // 4. Sub-second timer to monitor time elapsed since the last message
  useEffect(() => {
    if (!lastMessageTime || wsStatus !== 'CONNECTED') {
      setElapsedTime(null);
      return;
    }

    const timer = setInterval(() => {
      const seconds = (Date.now() - lastMessageTime) / 1000;
      setElapsedTime(seconds);
    }, 100);

    return () => clearInterval(timer);
  }, [lastMessageTime, wsStatus]);

  // Derived telemetry metrics
  const speeds = speedHistory.map(r => r.speed);
  const count = speeds.length;
  
  const latestRecord = count > 0 ? speedHistory[count - 1] : { speed: 0.0, sensor_status: 'OFFLINE', timestamp: null };
  const currentSpeed = latestRecord.speed;
  
  const maxSpeed = count > 0 ? Math.max(...speeds) : 0.0;
  const minSpeed = count > 0 ? Math.min(...speeds) : 0.0;
  const avgSpeed = count > 0 ? (speeds.reduce((a, b) => a + b, 0) / count) : 0.0;

  // Determine active status: true if connected and data has been received within 3 seconds
  const isSensorOffline = wsStatus !== 'CONNECTED' || elapsedTime === null || elapsedTime > 3.0;

  // Format Connection Monitor status message
  const getConnectionMonitor = () => {
    if (isSensorOffline) {
      return {
        text: '🔴 Sensor Offline',
        color: '#ef4444',
        connected: false
      };
    }
    return {
      text: `🟢 Connected | Last update: ${elapsedTime !== null ? elapsedTime.toFixed(1) : '0.0'}s ago`,
      color: '#22c55e',
      connected: true
    };
  };
  const connMonitor = getConnectionMonitor();

  // Determine Sensor Status Badge (ACTIVE green / WARNING orange when speed > 100 / IDLE gray when speed = 0)
  const getSensorStatusBadge = () => {
    if (isSensorOffline) {
      return { text: 'OFFLINE', color: '#64748b', bg: 'rgba(100, 116, 139, 0.15)' };
    }
    if (currentSpeed === 0) {
      return { text: 'IDLE', color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.15)' };
    }
    if (currentSpeed > 100) {
      return { text: 'WARNING', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.15)' };
    }
    return { text: 'ACTIVE', color: '#22c55e', bg: 'rgba(34, 197, 94, 0.15)' };
  };
  const statusBadge = getSensorStatusBadge();

  // Determine Speed Trend Indicator (↗ Increasing / ↘ Decreasing / → Stable)
  const getTrendIndicator = () => {
    if (speedHistory.length < 2 || isSensorOffline) {
      return { text: '→ Stable', color: '#64748b', icon: <Minus size={18} color="#64748b" /> };
    }
    const current = speedHistory[speedHistory.length - 1].speed;
    const previous = speedHistory[speedHistory.length - 2].speed;
    const diff = current - previous;

    if (diff > 0.5) {
      return { text: '↗ Increasing', color: '#22c55e', icon: <TrendingUp size={18} color="#22c55e" /> };
    }
    if (diff < -0.5) {
      return { text: '↘ Decreasing', color: '#ef4444', icon: <TrendingDown size={18} color="#ef4444" /> };
    }
    return { text: '→ Stable', color: '#64748b', icon: <Minus size={18} color="#64748b" /> };
  };
  const trendIndicator = getTrendIndicator();

  // Parse last 20 readings for line chart X-axis formatting (extract time part)
  const chartData = speedHistory.slice(-20).map(item => {
    let formattedTime = '';
    if (item.timestamp) {
      try {
        const date = new Date(item.timestamp);
        formattedTime = date.toLocaleTimeString([], { 
          hour: '2-digit', 
          minute: '2-digit', 
          second: '2-digit',
          hour12: false
        });
      } catch (e) {
        formattedTime = item.timestamp.split('T')[1]?.substring(0, 8) || item.timestamp;
      }
    }
    return {
      time: formattedTime,
      speed: item.speed
    };
  });



  // Recharts custom line tooltip
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid var(--primary)',
          padding: '10px 14px',
          borderRadius: '8px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
        }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Time: {payload[0].payload.time}</p>
          <p style={{ fontSize: '0.9rem', fontWeight: 700, color: '#fff' }}>
            Speed: <span style={{ color: 'var(--primary)' }}>{payload[0].value.toFixed(1)}</span> km/h
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="dashboard-container">
      {/* Header Panel */}
      <header className="glass-panel" style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '16px',
        borderTop: 'none',
        borderRadius: '0 0 16px 16px',
        marginTop: '-24px',
        padding: '16px 32px'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            background: 'linear-gradient(135deg, var(--primary), #7c3aed)',
            padding: '8px',
            borderRadius: '10px',
            boxShadow: 'var(--glow-primary)'
          }}>
            <Activity size={22} color="#000" strokeWidth={2.5} />
          </div>
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#fff', letterSpacing: '-0.02em' }}>
              Real-Time Speedometer Dashboard
            </h1>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Industrial Telemetry Core
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
          {/* Current Live Clock */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '8px',
            color: 'var(--text-secondary)',
            fontSize: '0.875rem',
            fontFamily: 'var(--font-sans)',
            fontWeight: 500
          }}>
            <Clock size={16} color="var(--text-muted)" />
            <span>{currentTimestamp || 'Loading...'}</span>
          </div>

          {/* Connection Status Banner */}
          <div style={{
            background: 'rgba(0, 0, 0, 0.25)',
            border: '1px solid rgba(255, 255, 255, 0.03)',
            borderRadius: '30px',
            padding: '6px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span 
              className={connMonitor.connected ? "pulse-active" : ""}
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                backgroundColor: connMonitor.color,
                boxShadow: `0 0 10px ${connMonitor.color}`
              }}
            />
            <span style={{ 
              fontSize: '0.825rem', 
              fontWeight: 600, 
              color: connMonitor.color,
              fontFamily: connMonitor.connected ? 'var(--font-sans)' : 'inherit'
            }}>
              {connMonitor.text}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="layout-grid">
        
        {/* Left Side: Speedometer dial */}
        <section className="glass-panel" style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          minHeight: '440px',
          textAlign: 'center',
          gap: '20px'
        }}>
          <h2 style={{
            fontSize: '0.875rem',
            fontWeight: 700,
            color: 'var(--text-secondary)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            alignSelf: 'flex-start'
          }}>
            Telemetry Gauge
          </h2>

          {/* react-d3-speedometer component wrapper */}
          <div style={{ 
            marginTop: '10px',
            pointerEvents: 'none',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            width: '100%',
            height: '190px',
            overflow: 'hidden'
          }}>
            <ReactSpeedometer
              maxValue={120}
              value={isSensorOffline ? 0.0 : currentSpeed}
              needleColor="#94a3b8"
              startColor="#38bdf8"
              endColor="#ef4444"
              segments={10}
              textColor="#64748b"
              width={260}
              height={180}
              ringWidth={18}
              needleTransitionDuration={200}
              needleTransition="easeQuadInOut"
              currentValueText=""
            />
          </div>

          {/* Digital HUD Speed + Badge */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
            <div style={{
              fontFamily: 'var(--font-digital)',
              fontSize: '4rem',
              fontWeight: 900,
              color: '#ffffff',
              lineHeight: 1,
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'center',
              textShadow: '0 0 10px rgba(255, 255, 255, 0.05)'
            }}>
              {(isSensorOffline ? 0.0 : currentSpeed).toFixed(1)}
              <span style={{
                fontFamily: 'var(--font-sans)',
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--text-secondary)',
                marginLeft: '4px',
                letterSpacing: 'normal'
              }}>
                km/h
              </span>
            </div>

            {/* Sensor Status Badge */}
            <div style={{
              marginTop: '16px',
              padding: '6px 14px',
              borderRadius: '6px',
              backgroundColor: statusBadge.bg,
              border: `1px solid ${statusBadge.color}20`,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}>
              <span style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: statusBadge.color,
                boxShadow: `0 0 8px ${statusBadge.color}`
              }} />
              <span style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                color: statusBadge.color,
                letterSpacing: '0.05em',
                textTransform: 'uppercase'
              }}>
                {statusBadge.text}
              </span>
            </div>
          </div>
        </section>

        {/* Right Side: KPI Cards + Live Speed Chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          
          {/* KPI Grid */}
          <div className="kpi-grid">
            
            {/* Avg Speed Card */}
            <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Average Speed
                </span>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', fontFamily: 'var(--font-digital)', marginTop: '4px' }}>
                  {(isSensorOffline ? 0.0 : avgSpeed).toFixed(1)}
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginLeft: '3px', fontFamily: 'var(--font-sans)' }}>km/h</span>
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <Award size={18} color="var(--primary)" />
              </div>
            </div>

            {/* Max Speed Card */}
            <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Maximum Speed
                </span>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', fontFamily: 'var(--font-digital)', marginTop: '4px' }}>
                  {(isSensorOffline ? 0.0 : maxSpeed).toFixed(1)}
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginLeft: '3px', fontFamily: 'var(--font-sans)' }}>km/h</span>
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <Flame size={18} color="#ef4444" />
              </div>
            </div>

            {/* Min Speed Card */}
            <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Minimum Speed
                </span>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#fff', fontFamily: 'var(--font-digital)', marginTop: '4px' }}>
                  {(isSensorOffline ? 0.0 : minSpeed).toFixed(1)}
                  <span style={{ fontSize: '0.8rem', fontWeight: 500, color: 'var(--text-secondary)', marginLeft: '3px', fontFamily: 'var(--font-sans)' }}>km/h</span>
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <Zap size={18} color="#22c55e" />
              </div>
            </div>

            {/* Trend Indicator Card */}
            <div className="glass-panel" style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Speed Trend
                </span>
                <div style={{ fontSize: '1rem', fontWeight: 700, color: trendIndicator.color, marginTop: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {trendIndicator.text}
                </div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.02)', padding: '10px', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.05)' }}>
                {trendIndicator.icon}
              </div>
            </div>

          </div>

          {/* Live Speed History Chart Panel */}
          <div className="glass-panel" style={{ flexGrow: 1, minHeight: '300px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{
              fontSize: '0.875rem',
              fontWeight: 700,
              color: 'var(--text-secondary)',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              marginBottom: '20px'
            }}>
              Live Speed History (Last 20 Readings)
            </h3>

            {apiError && (
              <div style={{ 
                color: 'var(--warning)', 
                fontSize: '0.8rem', 
                marginBottom: '10px',
                backgroundColor: 'rgba(245, 158, 11, 0.08)',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid rgba(245, 158, 11, 0.15)'
              }}>
                {apiError}
              </div>
            )}

            <div style={{ width: '100%', height: '230px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={isSensorOffline ? [] : chartData} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.03)" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} dy={8} />
                  <YAxis domain={[0, 120]} stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} dx={-5} />
                  <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(56, 189, 248, 0.1)', strokeWidth: 1 }} />
                  <Line 
                    type="monotone" 
                    dataKey="speed" 
                    stroke="var(--primary)" 
                    strokeWidth={3} 
                    dot={{ r: 3, stroke: 'var(--bg-primary)', strokeWidth: 2, fill: 'var(--primary)' }}
                    activeDot={{ r: 5, stroke: 'var(--bg-primary)', strokeWidth: 2, fill: 'var(--primary)' }}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>



      </div>
    </div>
  );
}
