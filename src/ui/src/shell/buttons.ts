/**
 * Button styles the user can choose in Appearance. The chosen one restyles every main button
 * (Play, outline, ghost and chip buttons). The look of each one lives in buttons.css under [data-buttons='<id>'].
 */
export const BUTTON_STYLES = [
  { id: 'classic' },
  { id: 'arcade' },
  { id: 'tech' },
  { id: 'neon' },
  { id: 'frame' },
] as const satisfies readonly { id: string }[];

export type ButtonStyleId = (typeof BUTTON_STYLES)[number]['id'];

export const DEFAULT_BUTTON_STYLE: ButtonStyleId = 'classic';

export function isButtonStyleId(value: unknown): value is ButtonStyleId {
  return BUTTON_STYLES.some((style) => style.id === value);
}
