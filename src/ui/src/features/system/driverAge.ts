/** Days after which the panel suggests updating the GPU driver. */
export const DRIVER_MAX_AGE_DAYS = 90;

/** True when the driver date (YYYY-MM-DD) is older than DRIVER_MAX_AGE_DAYS; false when the date is unknown. */
export function isDriverOld(date: string | null, now: Date): boolean {
  if (!date) return false;
  const days = Math.floor((now.getTime() - new Date(`${date}T00:00:00Z`).getTime()) / 86_400_000);
  return days > DRIVER_MAX_AGE_DAYS;
}
