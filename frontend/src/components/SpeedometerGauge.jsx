import React from 'react';
import GaugeChart from 'react-gauge-chart';

export default function SpeedometerGauge({ speed, sensorStatus }) {
  const currentSpeed = speed !== undefined && speed !== null ? speed : 0.0;
  
  // Calculate percentage for react-gauge-chart (clamped 0 to 1)
  const percent = Math.min(Math.max(currentSpeed / 120.0, 0), 1);

  // Status color mappings
  let statusColor = 'var(--accent-cyan)';
  let statusBg = 'rgba(0, 242, 254, 0.1)';
  if (sensorStatus === 'WARNING') {
    statusColor = 'var(--accent-red)';
    statusBg = 'rgba(239, 68, 68, 0.1)';
  } else if (sensorStatus === 'IDLE') {
    statusColor = 'var(--accent-amber)';
    statusBg = 'rgba(245, 158, 11, 0.1)';
  } else if (sensorStatus === 'ACTIVE') {
    statusColor = 'var(--accent-emerald)';
    statusBg = 'rgba(16, 185, 129, 0.1)';
  }

  return (
    <div className="glass-card" style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '380px',
      position: 'relative',
      overflow: 'hidden'
    }}>
      <h3 style={{
        alignSelf: 'flex-start',
        fontSize: '1rem',
        fontWeight: 700,
        color: 'var(--text-secondary)',
        marginBottom: '24px',
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
      }}>
        Velocity Gauge
      </h3>

      <div style={{ width: '90%', maxWidth: '340px', marginTop: '-10px' }}>
        <GaugeChart 
          id="speedometer-gauge"
          nrOfLevels={30}
          percent={percent}
          colors={['#00f2fe', '#7f00ff', '#ef4444']}
          arcWidth={0.18}
          arcPadding={0.02}
          needleColor="#94a3b8"
          needleBaseColor="#334155"
          textColor="transparent" // Hide default percentage text, we'll draw our own premium HUD
          hideText={true}
          animate={true}
          animDelay={0}
        />
      </div>

      {/* Futuristic Digital HUD Readout */}
      <div style={{
        marginTop: '-30px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        zIndex: 2
      }}>
        <div style={{
          fontFamily: 'var(--font-digital)',
          fontSize: '4.5rem',
          fontWeight: 900,
          color: '#ffffff',
          textShadow: '0 0 20px rgba(255, 255, 255, 0.15)',
          lineHeight: 1,
          display: 'flex',
          alignItems: 'baseline'
        }}>
          {currentSpeed.toFixed(1)}
          <span style={{
            fontFamily: 'var(--font-sans)',
            fontSize: '1.25rem',
            fontWeight: 700,
            color: 'var(--text-secondary)',
            marginLeft: '6px',
            textTransform: 'lowercase',
            letterSpacing: '0'
          }}>
            km/h
          </span>
        </div>

        {/* State metadata flag */}
        <div style={{
          marginTop: '16px',
          padding: '6px 14px',
          borderRadius: '6px',
          backgroundColor: statusBg,
          border: `1px solid ${statusColor}22`,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          transition: 'all 0.3s ease'
        }}>
          <span style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: statusColor,
            boxShadow: `0 0 8px ${statusColor}`
          }} />
          <span style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            color: statusColor,
            letterSpacing: '0.1em',
            textTransform: 'uppercase'
          }}>
            {sensorStatus || 'OFFLINE'}
          </span>
        </div>
      </div>
    </div>
  );
}
