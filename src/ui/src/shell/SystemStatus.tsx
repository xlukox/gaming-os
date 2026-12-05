import { useT } from './settings';
import './systemStatus.css';

// UI draft: dummy values until the host reports real CPU, GPU and RAM load.
const gauges = [
  { id: 'cpu', label: 'CPU', value: 34, color: '#49c6ff' },
  { id: 'gpu', label: 'GPU', value: 57, color: '#36e3a6' },
  { id: 'ram', label: 'RAM', value: 62, color: '#9be15d' },
];
const history = [0.55, 0.5, 0.62, 0.45, 0.4, 0.48, 0.35, 0.42, 0.3, 0.38, 0.52, 0.6, 0.48, 0.66, 0.58];

/** System load at the bottom of the navigation rail. */
export function SystemStatus() {
  const t = useT();
  const points = history.map((v, i) => `${i * 10},${30 - v * 26}`).join(' ');

  return (
    <section className="system-status" aria-labelledby="system-status-title">
      <h2 id="system-status-title">{t('shell.system')}</h2>
      <div className="system-gauges">
        {gauges.map((gauge) => (
          <figure key={gauge.id} role="img" aria-label={`${gauge.label} ${gauge.value} %`}>
            <div className="system-ring" style={{ color: gauge.color }}>
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="17" />
                <circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${gauge.value} 100`} />
              </svg>
              <span aria-hidden="true">{gauge.label}</span>
            </div>
            <figcaption aria-hidden="true">{gauge.value}%</figcaption>
          </figure>
        ))}
      </div>
      <svg className="system-sparkline" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true">
        <polyline points={points} />
      </svg>
    </section>
  );
}
