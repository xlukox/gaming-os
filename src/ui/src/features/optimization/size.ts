const GB = 1024 ** 3;

/** "870 GB" or "1,9 TB" in the UI language; whole GB below a terabyte, since a game is never measured more precisely. */
export function formatSize(bytes: number, lang: string): string {
  const gb = bytes / GB;
  if (gb >= 1000) return `${(gb / 1024).toLocaleString(lang, { maximumFractionDigits: 1 })} TB`;
  return `${gb < 1 ? gb.toLocaleString(lang, { maximumFractionDigits: 1 }) : Math.round(gb).toLocaleString(lang)} GB`;
}
