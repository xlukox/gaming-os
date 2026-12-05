import type { Feature } from '../../shell/features';
import { AchievementsScreen } from './AchievementsScreen';

export default {
  id: 'achievements',
  order: 30,
  titleKey: 'achievements.title',
  icon: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a3 3 0 0 0 4 2.8M16 6h4v1a3 3 0 0 1-4 2.8M12 13v4M8 21h8M9 17h6',
  Screen: AchievementsScreen,
} satisfies Feature;
