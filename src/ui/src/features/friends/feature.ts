import { comingSoon } from '../../shell/ComingSoon';
import type { Feature } from '../../shell/features';

// Navigation entry only; the screen itself is added by a later task.
export default {
  id: 'friends',
  order: 60,
  titleKey: 'friends.title',
  icon: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M17 14a5 5 0 0 1 4 6',
  Screen: comingSoon('friends.title'),
} satisfies Feature;
