import React from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip 
} from 'recharts';

export default function ChartPanel({ history }) {
  // Take only the last 20 readings for the live updating graph
  const liveChartData = (history || []).slice(-20).map(item => {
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
        formattedTime = item.timestamp.split('T')[1]?.substring(0, 8) || '';
      }
    }
    return {
      ...item,
      time: formattedTime
    };
  });

  // Custom tooltip renderer for futuristic layout
  const CustomTooltip = ({ active, payload }) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div style={{
          background: 'rgba(15, 23, 42, 0.9)',
          backdropFilter: 'blur(8px)',
          border: '1px solid var(--accent-cyan)',
          padding: '12px 16px',
          borderRadius: '8px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.5)'
        }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>
            Time: {data.time || 'Unknown'}
          </p>
          <p style={{ fontSize: '1rem', fontWeight: 800, color: '#ffffff', display: 'flex', alignItems: 'baseline', gap: '4px' }}>
            Speed: <span style={{ color: 'var(--accent-cyan)' }}>{data.speed.toFixed(1)}</span>
            <span style={{ fontSize: '0.75rem', fontWeight: 500, color: 'var(--text-secondary)' }}>km/h</span>
          </p>
          <p style={{ 
            fontSize: '0.7rem', 
            fontWeight: 700, 
            color: data.sensor_status === 'WARNING' ? 'var(--accent-red)' : 'var(--accent-emerald)',
            marginTop: '4px',
            textTransform: 'uppercase'
          }}>
            Status: {data.sensor_status}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="glass-card" style={{
      minHeight: '380px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between'
    }}>
      <h3 style={{
        fontSize: '1rem',
        fontWeight: 700,
        color: 'var(--text-secondary)',
        marginBottom: '24px',
        textTransform: 'uppercase',
        letterSpacing: '0.05em'
      }}>
        Real-Time Velocity Profile
      </h3>

      <div style={{ width: '100%', height: '280px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={liveChartData}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
          >
            <defs>
              <linearGradient id="colorSpeed" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="var(--accent-cyan)" stopOpacity={0.4}/>
                <stop offset="95%" stopColor="var(--accent-cyan)" stopOpacity={0.0}/>
              </linearGradient>
            </defs>
            <CartesianGrid 
              strokeDasharray="3 3" 
              stroke="rgba(255, 255, 255, 0.03)" 
              vertical={false}
            />
            <XAxis 
              dataKey="time" 
              stroke="var(--text-muted)" 
              fontSize={10}
              tickLine={false}
              axisLine={false}
              dy={10}
            />
            <YAxis 
              domain={[0, 120]} 
              stroke="var(--text-muted)" 
              fontSize={10}
              tickLine={false}
              axisLine={false}
              dx={-5}
            />
            <Tooltip content={<CustomTooltip />} cursor={{ stroke: 'rgba(0, 242, 254, 0.1)', strokeWidth: 1 }} />
            <Area 
              type="monotone" 
              dataKey="speed" 
              stroke="var(--accent-cyan)" 
              strokeWidth={3}
              fillOpacity={1} 
              fill="url(#colorSpeed)"
              activeDot={{ r: 6, stroke: 'var(--bg-primary)', strokeWidth: 2, fill: 'var(--accent-cyan)' }}
              isAnimationActive={false} // Disabled animation on update to prevent layout shifting on tick
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
