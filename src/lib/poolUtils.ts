/**
 * Compute pool category dynamically from registration_date.
 * Uses calendar-month difference (changes on the 1st of each month).
 * 
 * M0 = registered in current calendar month
 * M1 = registered in previous calendar month  
 * UPGRADE = registered 2 calendar months ago
 * PERIOD = registered 3+ calendar months ago
 */
export function computePoolCategory(registrationDate: string | null | undefined): string {
  if (!registrationDate) return 'UNKNOWN';
  const now = new Date();
  const reg = new Date(registrationDate);
  if (isNaN(reg.getTime())) return 'UNKNOWN';
  const monthsDiff = (now.getFullYear() * 12 + now.getMonth()) - (reg.getFullYear() * 12 + reg.getMonth());
  if (monthsDiff <= 0) return 'M0';
  if (monthsDiff === 1) return 'M1';
  if (monthsDiff === 2) return 'UPGRADE';
  return 'PERIOD';
}
