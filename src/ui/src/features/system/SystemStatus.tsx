import { useEffect, useRef, useState } from 'react';
import { bridge } from '../../contracts/bridge';
import type { LoadDto } from '../../contracts/api';
import { FocusButton } from '../../shell/Focusable';
import { useT } from '../../shell/settings';
import { SystemDetail } from './SystemDetail';
import './systemStatus.css';

const REFRESH_MS = 2000;
const HISTORY = 30; // one minute of samples

/** Live system load at the bottom of the navigation rail; opens the detail with Boost. */
export function SystemStatus() {
  const t = useT();
  const [load, setLoad] = useState<LoadDto | null>(null);
  const [history, setHistory] = useState<number[]>([]);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);

  useEffect(() => {
    const read = () =>
      bridge.call('hardware.load').then(
        (next) => {
          setLoad(next);
          setHistory((previous) => [...previous, next.cpu].slice(-HISTORY));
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
  const points = history
    .map((v, i) => `${(i + HISTORY - history.length) * (140 / (HISTORY - 1))},${30 - (v / 100) * 26}`)
    .join(' ');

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
          {gauges.map((gauge) => {
            const text = gauge.value == null ? '–' : `${gauge.value}%`;
            return (
              <span key={gauge.id} className="system-gauge" role="img" aria-label={`${gauge.label} ${text}`}>
                <span className="system-ring" style={{ color: gauge.color }}>
                  <svg viewBox="0 0 40 40" aria-hidden="true">
                    <circle cx="20" cy="20" r="17" />
                    <circle cx="20" cy="20" r="17" pathLength="100" strokeDasharray={`${gauge.value ?? 0} 100`} />
                  </svg>
                  <span aria-hidden="true">{gauge.label}</span>
                </span>
                <span className="system-value" aria-hidden="true">
                  {text}
                </span>
              </span>
            );
          })}
        </span>
        <svg className="system-sparkline" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={points} />
        </svg>
      </FocusButton>
      {open && <SystemDetail load={load} />}
    </section>
  );
}
