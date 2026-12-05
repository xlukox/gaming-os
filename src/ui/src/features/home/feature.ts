import type { Feature } from '../../shell/features';
import { HomeScreen } from './HomeScreen';

export default {
  id: 'home',
  order: 0,
  titleKey: 'home.title',
  icon: 'M3 11l9-7 9 7M5 9.5V20h5v-6h4v6h5V9.5',
  Screen: HomeScreen,
} satisfies Feature;
