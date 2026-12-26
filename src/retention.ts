/** Finished tasks stay on the board for this long after their last activity. */
export const RETENTION_MS = 7 * 24 * 60 * 60 * 1000

export function isWithinRetention(activityAt: number | null | undefined, now: number): boolean {
  return typeof activityAt === 'number' && Number.isFinite(activityAt) && now - activityAt <= RETENTION_MS
}
