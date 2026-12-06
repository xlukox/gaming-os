import { setFocus } from '@noriginmedia/norigin-spatial-navigation';
import { useEffect, useState } from 'react';
import type { DiagnosisDto, DoctorEvidenceDto, DoctorFix, GameDto } from '../../contracts/api';
import { bridge } from '../../contracts/bridge';
import { FocusButton, FocusGroup } from '../../shell/Focusable';
import { useSettings, useT } from '../../shell/settings';
import { codeText, findingText } from './doctorText';
import './assistant.css';

// AI Game Doctor v0 (docs/PLAN.md 3, issue #53): why a game crashed, froze or won't start, from read-only evidence and rules.
// Panels and .outline buttons come from shell.css (the Home look).

export function AssistantScreen() {
  const t = useT();
  const { lang } = useSettings();
  const [diagnoses, setDiagnoses] = useState<DiagnosisDto[] | null>(null);
  const [games, setGames] = useState<GameDto[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = () => bridge.call('doctor.list').then(setDiagnoses, () => setDiagnoses([]));
    load();
    bridge.call('library.list').then(setGames, () => setGames([]));
    return bridge.on('doctor.changed', load);
  }, []);

  // The list appears after the data arrives, too late for the shell's own focus on opening.
  const loaded = diagnoses !== null;
  useEffect(() => {
    if (loaded) setFocus('content');
  }, [loaded]);

  const title = (gameId: number) => games.find((game) => game.id === gameId)?.title ?? t('assistant.unknownGame');
  const when = (iso: string) => new Date(iso).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  const selected = diagnoses?.find((d) => d.id === selectedId) ?? diagnoses?.[0] ?? null;
  const installed = games.filter((game) => game.installed).sort((a, b) => a.title.localeCompare(b.title, lang));

  const diagnose = async (gameId: number) => {
    setPicking(false);
    setBusy(true);
    setError(null);
    try {
      const diagnosis = await bridge.call('doctor.diagnose', { gameId });
      setDiagnoses((list) => [diagnosis, ...(list ?? [])]);
      setSelectedId(diagnosis.id);
    } catch {
      setError(t('assistant.error'));
    } finally {
      setBusy(false);
    }
  };

  const openFix = (fix: DoctorFix, gameId: number) => {
    setError(null);
    const opened = fix === 'driverPage' ? bridge.call('hardware.openDriverPage') : bridge.call('doctor.openFix', { fix, gameId });
    opened.catch(() => setError(t('assistant.fixError')));
  };

  return (
    <div className="assistant">
      <header>
        <h1>{t('assistant.title')}</h1>
        <p className="assistant-muted">{t('assistant.subtitle')}</p>
      </header>

      <div className="assistant-row">
        <section className="panel assistant-list" aria-labelledby="assistant-recent">
          <FocusButton className="outline" disabled={busy} onClick={() => setPicking(true)}>
            {busy ? t('assistant.checking') : t('assistant.wontStart')}
          </FocusButton>
          <h2 id="assistant-recent">{t('assistant.recent')}</h2>
          {diagnoses?.length === 0 && <p className="assistant-muted">{t('assistant.empty')}</p>}
          <FocusGroup focusKey="assistant-diagnoses" className="assistant-items">
            {diagnoses?.map((d) => (
              <FocusButton
                key={d.id}
                className="assistant-item"
                aria-pressed={d.id === selected?.id && !picking}
                onClick={() => {
                  setPicking(false);
                  setSelectedId(d.id);
                }}
              >
                <strong>{title(d.gameId)}</strong>
                <span>{t(...findingText(d.findings[0], 'title'))}</span>
                <small>
                  {when(d.createdAt)} · {t(`assistant.trigger.${d.trigger}`)}
                </small>
              </FocusButton>
            ))}
          </FocusGroup>
        </section>

        <section className="panel assistant-detail" aria-live="polite">
          {error && <p className="assistant-error">{error}</p>}
          {picking ? (
            <>
              <div className="assistant-head">
                <h2>{t('assistant.pickGame')}</h2>
                <FocusButton className="outline" onClick={() => setPicking(false)}>
                  {t('assistant.cancel')}
                </FocusButton>
              </div>
              {installed.length === 0 && <p className="assistant-muted">{t('assistant.noGames')}</p>}
              <FocusGroup focusKey="assistant-games" autoFocus className="assistant-games">
                {installed.map((game) => (
                  <FocusButton key={game.id} className="outline" onClick={() => diagnose(game.id)}>
                    {game.title}
                  </FocusButton>
                ))}
              </FocusGroup>
            </>
          ) : (
            selected && <Diagnosis key={selected.id} diagnosis={selected} gameTitle={title(selected.gameId)} when={when} onFix={openFix} />
          )}
        </section>
      </div>
    </div>
  );
}

function Diagnosis({
  diagnosis,
  gameTitle,
  when,
  onFix,
}: {
  diagnosis: DiagnosisDto;
  gameTitle: string;
  when: (iso: string) => string;
  onFix: (fix: DoctorFix, gameId: number) => void;
}) {
  const t = useT();
  const [showEvidence, setShowEvidence] = useState(false);
  const [main, ...others] = diagnosis.findings;
  const fixButton = (fix: DoctorFix | null) =>
    fix && (
      <FocusButton className="outline" onClick={() => onFix(fix, diagnosis.gameId)}>
        {t(`assistant.fix.${fix}`)}
      </FocusButton>
    );

  return (
    <>
      <div className="assistant-head">
        <h2>{gameTitle}</h2>
        <span className="assistant-muted">
          {when(diagnosis.createdAt)} · {t(`assistant.trigger.${diagnosis.trigger}`)}
        </span>
      </div>

      <div className="assistant-cause">
        <span className="assistant-label">{t('assistant.cause')}</span>
        <h3>{t(...findingText(main, 'title'))}</h3>
        <p>{t(...findingText(main, 'why'))}</p>
        <span className="assistant-label">{t('assistant.todo')}</span>
        <p>{t(...findingText(main, 'todo'))}</p>
        {fixButton(main.fix)}
      </div>

      {others.length > 0 && (
        <div className="assistant-others">
          <span className="assistant-label">{t('assistant.more')}</span>
          {others.map((finding) => (
            <div key={finding.rule} className="assistant-other">
              <div>
                <strong>{t(...findingText(finding, 'title'))}</strong>
                <p>{t(...findingText(finding, 'todo'))}</p>
              </div>
              {finding.fix !== main.fix && fixButton(finding.fix)}
            </div>
          ))}
        </div>
      )}

      {/* Room for the optional AI explanation (docs/PLAN.md 1.5); the host always sends null in v0. */}
      <p className="assistant-muted">{diagnosis.aiSummary ?? t('assistant.ai')}</p>

      <div className="assistant-evidence">
        <FocusButton className="outline" aria-expanded={showEvidence} onClick={() => setShowEvidence(!showEvidence)}>
          {t('assistant.evidence')}
        </FocusButton>
        {showEvidence && <Evidence evidence={diagnosis.evidence} when={when} />}
      </div>
    </>
  );
}

function Evidence({ evidence, when }: { evidence: DoctorEvidenceDto; when: (iso: string) => string }) {
  const t = useT();
  const unknown = t('assistant.ev.unknown');
  const yesNo = (value: boolean | null, key: string) => (value === null ? unknown : t(`${key}.${value ? 'yes' : 'no'}`));
  const rows: [string, string][] = [
    [t('assistant.ev.driver'), evidence.driverVersion ? t('assistant.ev.driverValue', { version: evidence.driverVersion, date: evidence.driverDate ?? unknown }) : unknown],
    [t('assistant.ev.free'), evidence.freeGb === null ? unknown : t('assistant.ev.freeValue', { gb: evidence.freeGb })],
    [t('assistant.ev.sac'), evidence.smartAppControl ? t(`assistant.ev.sac.${evidence.smartAppControl}`) : unknown],
    [t('assistant.ev.signed'), yesNo(evidence.exeSigned, 'assistant.ev.signed')],
    [t('assistant.ev.vc'), yesNo(evidence.vcRuntime, 'assistant.ev.vc')],
  ];
  return (
    <>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <span className="assistant-label">{t('assistant.ev.events')}</span>
      {evidence.events.length === 0 ? (
        <p className="assistant-muted">{t('assistant.ev.noEvents')}</p>
      ) : (
        <ul>
          {evidence.events.map((e, i) => (
            <li key={i}>
              <strong>{t(`assistant.kind.${e.kind}`)}</strong> · {when(e.at)} · {e.program}
              {e.module && ` · ${e.module}`}
              {e.code && ` · ${t(...codeText(e.code))}`}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
