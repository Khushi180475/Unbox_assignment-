import React, { useState, useEffect } from 'react';
import { Activity, ShieldAlert, Cpu } from 'lucide-react';

export default function Header({ wsStatus, lastMessageTime }) {
  const [elapsedTime, setElapsedTime] = useState(null);
  const [sensorState, setSensorState] = useState('OFFLINE');

  // Hook to run a sub-second interval checking time elapsed since last message
  useEffect(() => {
    if (!lastMessageTime || wsStatus !== 'CONNECTED') {
      setElapsedTime(null);
      setSensorState('OFFLINE');
      return;
    }

    const interval = setInterval(() => {
      const seconds = (Date.now() - lastMessageTime) / 1000;
      setElapsedTime(seconds);

      // If we haven't received an update in > 3 seconds, flag the sensor as offline
      if (seconds > 3.0) {
        setSensorState('OFFLINE');
      } else {
        setSensorState('ACTIVE');
      }
    }, 100);

    return () => clearInterval(interval);
  }, [lastMessageTime, wsStatus]);

  // Determine status color and text
  let statusColor = 'var(--accent-red)';
  let statusGlow = 'var(--glow-red)';
  let statusText = 'Sensor Offline';
  let isPulsing = false;

  if (wsStatus === 'CONNECTING') {
    statusColor = 'var(--accent-amber)';
    statusGlow = '0 0 10px rgba(245, 158, 11, 0.4)';
    statusText = 'Establishing Connection...';
    isPulsing = true;
  } else if (wsStatus === 'CONNECTED') {
    if (sensorState === 'ACTIVE') {
      statusColor = 'var(--accent-emerald)';
      statusGlow = 'var(--glow-emerald)';
      statusText = `Connected | Last update: ${elapsedTime !== null ? elapsedTime.toFixed(1) : '0.0'}s ago`;
      isPulsing = true;
    } else {
      statusColor = 'var(--accent-red)';
      statusGlow = 'var(--glow-red)';
      statusText = 'Sensor Offline';
      isPulsing = false;
    }
  }

  return (
    <header className="glass-card" style={{ 
      borderRadius: '0 0 16px 16px',
      padding: '16px 32px',
      marginBottom: '32px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: '16px',
      borderTop: 'none'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div style={{
          background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))',
          padding: '8px',
          borderRadius: '10px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: 'var(--glow-cyan)'
        }}>
          <Cpu size={24} color="#000" strokeWidth={2.5} />
        </div>
        <div>
          <h1 style={{ 
            fontSize: '1.5rem', 
            fontWeight: 800, 
            letterSpacing: '-0.025em',
            background: 'linear-gradient(to right, #ffffff, #94a3b8)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent'
          }}>
            Telemetry Dash
          </h1>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
            Real-Time Speedometer
          </span>
        </div>
      </div>

      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '12px',
        background: 'rgba(0, 0, 0, 0.2)',
        padding: '8px 16px',
        borderRadius: '50px',
        border: '1px solid rgba(255, 255, 255, 0.03)'
      }}>
        <div 
          className={isPulsing ? "pulse-active" : ""}
          style={{
            width: '10px',
            height: '10px',
            borderRadius: '50%',
            backgroundColor: statusColor,
            boxShadow: statusGlow,
            transition: 'background-color 0.3s ease'
          }}
        />
        <span style={{ 
          fontSize: '0.875rem', 
          fontWeight: 600, 
          color: statusColor,
          fontFamily: wsStatus === 'CONNECTED' && sensorState === 'ACTIVE' ? 'var(--font-digital)' : 'inherit',
          letterSpacing: wsStatus === 'CONNECTED' && sensorState === 'ACTIVE' ? '0.05em' : 'normal'
        }}>
          {statusText}
        </span>
      </div>
    </header>
  );
}
