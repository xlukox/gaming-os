import { useEffect, useRef, useState } from 'react';
import { bridge } from '../../contracts/bridge';
import type { LoadDto } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { SystemDetail } from './SystemDetail';
import { sparkPath, useTween } from './smooth';
import './systemStatus.css';

const REFRESH_MS = 1000;
const HISTORY = 60; // one minute of samples
const STEP = 140 / (HISTORY - 1); // graph width between two samples

/** One ring with its percentage; both glide to each new reading instead of jumping. */
function Gauge({ label, value, color }: { label: string; value: number | null | undefined; color: string }) {
  const shown = useTween(value, REFRESH_MS * 0.9);
  const text = value == null ? '–' : `${value}%`;
  return (
    <span className="system-gauge" role="img" aria-label={`${label} ${text}`}>
      <span className="system-ring" style={{ color }}>
        <svg viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="17" />
          <circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${shown ?? 0} 100`} />
        </svg>
        <span aria-hidden="true">{label}</span>
      </span>
      <span className="system-value" aria-hidden="true">
        {shown == null ? '–' : `${Math.round(shown)}%`}
      </span>
    </span>
  );
}

/** Live system load at the bottom of the navigation rail; opens the detail with Boost. */
export function SystemStatus() {
  const t = useT();
  const [load, setLoad] = useState<LoadDto | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [samples, setSamples] = useState(0);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const read = () =>
      bridge.call('hardware.load').then(
        (next) => {
          setLoad(next);
          // One sample more than fits: it sits just left of the graph while the line slides in.
          setHistory((previous) => [...previous, next.cpu].slice(-(HISTORY + 1)));
          setSamples((count) => count + 1);
        },
        () => setLoad(null),
      );
    read();
    const timer = setInterval(read, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  // Close when focus or a click goes anywhere outside (mouse, Esc, gamepad B), like the account menu.
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('focusin', outside);
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('focusin', outside);
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape);
    };
  }, [open]);

  const gauges = [
    { id: 'cpu', label: 'CPU', value: load?.cpu, color: '#49c6ff' },
    { id: 'gpu', label: 'GPU', value: load?.gpu, color: '#36e3a6' },
    { id: 'ram', label: 'RAM', value: load?.ram, color: '#9be15d' },
  ];
  return (
    <section className="system-status" ref={root} aria-labelledby="system-status-title">
      <FocusButton
        className="system-toggle"
        aria-expanded={open}
        aria-controls="system-detail"
        onClick={() => setOpen(!open)}
      >
        <span id="system-status-title" className="system-title">
          {t('shell.system')}
          <svg className="system-chevron" aria-hidden="true" viewBox="0 0 24 24">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </span>
        <span className="system-gauges">
          {gauges.map((gauge) => (
            <Gauge key={gauge.id} label={gauge.label} value={gauge.value} color={gauge.color} />
          ))}
        </span>
        <svg className="system-sparkline" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true">
          {/* Each new sample slides the line one step left (key restarts the animation). */}
          <g key={samples} className="system-spark-shift" style={{ '--step': `${STEP}px` } as React.CSSProperties}>
            <path d={sparkPath(history, 140, 32, STEP)} />
          </g>
        </svg>
      </FocusButton>
      {open && <SystemDetail load={load} />}
    </section>
  );
}
