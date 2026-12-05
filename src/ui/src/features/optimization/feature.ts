import { comingSoon } from '../../shell/ComingSoon';
import type { Feature } from '../../shell/features';

// Navigation entry only; the screen itself is added by a later task.
export default {
  id: 'optimization',
  order: 50,
  titleKey: 'optimization.title',
  icon: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-2.5z',
  Screen: comingSoon('optimization.title'),
} satisfies Feature;
