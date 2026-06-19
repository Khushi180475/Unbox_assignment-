import React from 'react';
import { TrendingUp, TrendingDown, MoveRight, Zap, Flame, Award } from 'lucide-react';

export default function StatsCards({ history }) {
  // Safety checks
  const readings = history || [];
  const count = readings.length;

  // Compute metrics
  const speeds = readings.map(r => r.speed);
  const maxSpeed = count > 0 ? Math.max(...speeds) : 0.0;
  const minSpeed = count > 0 ? Math.min(...speeds) : 0.0;
  const avgSpeed = count > 0 ? (speeds.reduce((a, b) => a + b, 0) / count) : 0.0;

  // Determine Trend
  let trend = 'STABLE';
  let trendIcon = <MoveRight size={20} color="var(--text-muted)" />;
  let trendColor = 'var(--text-muted)';
  let trendText = 'Stable';

  if (count >= 2) {
    const current = readings[count - 1].speed;
    const previous = readings[count - 2].speed;
    const diff = current - previous;

    if (diff > 0.5) {
      trend = 'UP';
      trendIcon = <TrendingUp size={20} color="var(--accent-cyan)" />;
      trendColor = 'var(--accent-cyan)';
      trendText = 'Increasing';
    } else if (diff < -0.5) {
      trend = 'DOWN';
      trendIcon = <TrendingDown size={20} color="var(--accent-red)" />;
      trendColor = 'var(--accent-red)';
      trendText = 'Decreasing';
    }
  }

  // Helper render for metric card
  const MetricCard = ({ title, value, unit, icon, color }) => (
    <div className="glass-card" style={{
      padding: '20px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: '12px',
      flex: '1 1 200px'
    }}>
      <div>
        <span style={{ 
          fontSize: '0.75rem', 
          fontWeight: 600, 
          color: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          display: 'block',
          marginBottom: '6px'
        }}>
          {title}
        </span>
        <div style={{
          fontSize: '1.75rem',
          fontWeight: 800,
          color: '#ffffff',
          fontFamily: 'var(--font-digital)',
          display: 'flex',
          alignItems: 'baseline',
          gap: '4px'
        }}>
          {value.toFixed(1)}
          <span style={{ 
            fontSize: '0.875rem', 
            fontWeight: 500, 
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-sans)'
          }}>
            {unit}
          </span>
        </div>
      </div>
      <div style={{
        background: `rgba(255, 255, 255, 0.02)`,
        border: `1px solid rgba(255, 255, 255, 0.05)`,
        padding: '12px',
        borderRadius: '12px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: `0 0 10px ${color}10`
      }}>
        {icon}
      </div>
    </div>
  );

  return (
    <div style={{
      display: 'flex',
      gap: '16px',
      flexWrap: 'wrap',
      width: '100%',
      justifyContent: 'space-between'
    }}>
      <MetricCard 
        title="Max Velocity" 
        value={maxSpeed} 
        unit="km/h" 
        icon={<Flame size={20} color="var(--accent-red)" />} 
        color="var(--accent-red)"
      />
      <MetricCard 
        title="Avg Velocity" 
        value={avgSpeed} 
        unit="km/h" 
        icon={<Award size={20} color="var(--accent-purple)" />} 
        color="var(--accent-purple)"
      />
      <MetricCard 
        title="Min Velocity" 
        value={minSpeed} 
        unit="km/h" 
        icon={<Zap size={20} color="var(--accent-cyan)" />} 
        color="var(--accent-cyan)"
      />
      
      {/* Custom Trend Card */}
      <div className="glass-card" style={{
        padding: '20px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        flex: '1 1 200px'
      }}>
        <div>
          <span style={{ 
            fontSize: '0.75rem', 
            fontWeight: 600, 
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
            display: 'block',
            marginBottom: '6px'
          }}>
            Speed Trend
          </span>
          <div style={{
            fontSize: '1.25rem',
            fontWeight: 700,
            color: trendColor,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            marginTop: '4px'
          }}>
            {trendText}
          </div>
        </div>
        <div style={{
          background: `rgba(255, 255, 255, 0.02)`,
          border: `1px solid rgba(255, 255, 255, 0.05)`,
          padding: '12px',
          borderRadius: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: `0 0 10px ${trendColor}10`
        }}>
          {trendIcon}
        </div>
      </div>
    </div>
  );
}
