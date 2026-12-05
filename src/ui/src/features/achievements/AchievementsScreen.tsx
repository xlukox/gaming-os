import { useT } from '../../shell/settings';

// Empty skeleton: the achievements content is added by a later task.
export function AchievementsScreen() {
  const t = useT();

  return (
    <div className="achievements">
      <h1>{t('achievements.title')}</h1>
    </div>
  );
}
