'use strict';

/**
 * Formats minutes since midnight into HH:MM (24-hour clock).
 * @param {number} totalMinutes
 * @returns {string}
 */
function formatTime(totalMinutes) {
  const normalized = ((Math.floor(totalMinutes) % 1440) + 1440) % 1440;
  const hours = String(Math.floor(normalized / 60)).padStart(2, '0');
  const mins = String(normalized % 60).padStart(2, '0');
  return `${hours}:${mins}`;
}

/**
 * Determines capacity category and human-readable label.
 * @param {number} visitorsPerDay
 * @returns {{ category: string, categoryLabel: string }}
 */
function classifyCapacity(visitorsPerDay) {
  if (visitorsPerDay < 100) {
    return { category: 'small', categoryLabel: 'Small Exhibition' };
  }
  if (visitorsPerDay <= 500) {
    return { category: 'standard', categoryLabel: 'Standard Exhibition' };
  }
  return { category: 'large', categoryLabel: 'High-Capacity Exhibition' };
}

/**
 * Pure calculator for Variant 24: Museum and Art Gallery Catalog (Exhibition Capacity).
 * No I/O, no request/response objects, no console logging.
 *
 * @param {{ hallArea: number, m2PerVisitor?: number, openingHours: number, visitLength: number }} input
 * @returns {{
 *   maxVisitorsAtOnce: number,
 *   slotsPerDay: number,
 *   visitorsPerDay: number,
 *   category: string,
 *   categoryLabel: string,
 *   slotSchedule: Array<{ slot: number, start: string, end: string, capacity: number }>
 * }}
 */
function calculateExhibitionCapacity(input) {
  const hallArea = input.hallArea;
  const m2PerVisitor = input.m2PerVisitor ?? 4;
  const openingHours = input.openingHours;
  const visitLength = input.visitLength;

  const maxVisitorsAtOnce = Math.floor(hallArea / m2PerVisitor);
  const totalMinutes = openingHours * 60;
  const slotsPerDay = Math.floor(totalMinutes / visitLength);
  const visitorsPerDay = maxVisitorsAtOnce * slotsPerDay;

  const openingStartMinutes = 9 * 60; // 09:00 default museum opening time
  const slotSchedule = [];
  for (let i = 0; i < slotsPerDay; i += 1) {
    const startMin = openingStartMinutes + i * visitLength;
    const endMin = startMin + visitLength;
    slotSchedule.push({
      slot: i + 1,
      start: formatTime(startMin),
      end: formatTime(endMin),
      capacity: maxVisitorsAtOnce,
    });
  }

  const { category, categoryLabel } = classifyCapacity(visitorsPerDay);

  return {
    maxVisitorsAtOnce,
    slotsPerDay,
    visitorsPerDay,
    category,
    categoryLabel,
    slotSchedule,
  };
}

module.exports = {
  calculateExhibitionCapacity,
};
