import { comingSoon } from '../../shell/ComingSoon';
import type { Feature } from '../../shell/features';

// Navigation entry only; the screen itself is added by a later task.
export default {
  id: 'my-games',
  order: 20,
  titleKey: 'myGames.title',
  icon: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  badge: 48, // dummy count until the library reports it
  Screen: comingSoon('myGames.title'),
} satisfies Feature;
