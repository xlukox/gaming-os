import type { Feature } from '../../shell/features';
import { AppearanceScreen } from './AppearanceScreen';

export default {
  id: 'appearance',
  order: 60,
  titleKey: 'appearance.title',
  // A paint brush.
  icon: 'M18 3l3 3-9 9-3-3zM9 12c-2.5 0-4 1.5-4 4 0 1.5-.8 2.7-2 3.5 3 1.2 8-.5 8-4.5',
  Screen: AppearanceScreen,
} satisfies Feature;
