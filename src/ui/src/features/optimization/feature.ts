import type { Feature } from '../../shell/features';
import { OptimizationScreen } from './OptimizationScreen';

export default {
  id: 'optimization',
  order: 50,
  titleKey: 'optimization.title',
  icon: 'M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-2.5z',
  Screen: OptimizationScreen,
} satisfies Feature;
