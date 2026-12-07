import type { ISODate } from '../domain/types';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidISODate(value: unknown): value is ISODate {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function getTodayISO(now: Date = new Date()): ISODate {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODateUTC(dateStr: ISODate): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function formatUTCDateISO(date: Date): ISODate {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(dateStr: ISODate, days: number): ISODate {
  const dt = parseISODateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatUTCDateISO(dt);
}

export function diffDaysISO(fromDate: ISODate, toDate: ISODate): number {
  const from = parseISODateUTC(fromDate).getTime();
  const to = parseISODateUTC(toDate).getTime();
  return Math.round((to - from) / (1000 * 60 * 60 * 24));
}

export function listDateRangeISO(startDate: ISODate, endDate: ISODate): ISODate[] {
  const days = diffDaysISO(startDate, endDate);
  if (days < 0) return [];
  const result: ISODate[] = [];
  for (let i = 0; i <= days; i += 1) {
    result.push(addDaysISO(startDate, i));
  }
  return result;
}

export function formatDateBR(dateStr: ISODate): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateShortBR(dateStr: ISODate): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function formatWeekdayShortBR(dateStr: ISODate): string {
  if (!isValidISODate(dateStr)) return '';
  const dt = parseISODateUTC(dateStr);
  const weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  return weekdays[dt.getUTCDay()];
}

export function formatDateLongBR(dateStr: ISODate): string {
  if (!isValidISODate(dateStr)) return dateStr;
  const dt = parseISODateUTC(dateStr);
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
