import { useT } from './settings';

/** Placeholder screen for navigation items whose content comes in a later task. */
export function comingSoon(titleKey: string) {
  return function ComingSoonScreen() {
    const t = useT();
    return (
      <div className="coming-soon">
        <h1>{t(titleKey)}</h1>
        <p>{t('shell.comingSoon')}</p>
      </div>
    );
  };
}
