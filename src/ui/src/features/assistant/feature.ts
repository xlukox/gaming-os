import { comingSoon } from '../../shell/ComingSoon';
import type { Feature } from '../../shell/features';

// Navigation entry only; the screen itself is added by a later task.
export default {
  id: 'assistant',
  order: 40,
  titleKey: 'assistant.title',
  icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v4l3 2',
  Screen: comingSoon('assistant.title'),
} satisfies Feature;
