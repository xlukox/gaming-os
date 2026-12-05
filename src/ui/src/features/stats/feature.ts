import { comingSoon } from '../../shell/ComingSoon';
import type { Feature } from '../../shell/features';

// Navigation entry only; the screen itself is added by a later task.
export default {
  id: 'stats',
  order: 35,
  titleKey: 'stats.title',
  icon: 'M5 20v-6M10 20V10M15 20V6M20 20V12',
  Screen: comingSoon('stats.title'),
} satisfies Feature;
