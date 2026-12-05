import type { Feature } from '../../shell/features';
import { LifeScreen } from './LifeScreen';

export default {
  id: 'activity',
  order: 20,
  titleKey: 'life.title',
  icon: 'M3 12h4l3-8 4 16 3-8h4',
  Screen: LifeScreen,
} satisfies Feature;
