'use strict';

const LIMITS = {
  hallArea: { min: 10, max: 100000, label: 'Hall area (m²)' },
  m2PerVisitor: { min: 1, max: 100, defaultValue: 4, label: 'm² per visitor' },
  openingHours: { min: 1, max: 24, label: 'Opening hours' },
  visitLength: { min: 10, max: 480, label: 'Visit length (min)' },
};

/**
 * Checks whether a raw value is missing or empty string before numeric conversion.
 * @param {unknown} raw
 * @returns {boolean}
 */
function isBlank(raw) {
  return raw === undefined || raw === null || String(raw).trim() === '';
}

/**
 * Parses and validates a numeric field against min/max bounds.
 * @param {unknown} raw
 * @param {{ min: number, max: number, label: string }} rule
 * @param {Record<string, string>} errors
 * @param {string} field
 * @returns {number | null}
 */
function parseBoundedNumber(raw, rule, errors, field) {
  if (isBlank(raw)) {
    errors[field] = `${rule.label} is required`;
    return null;
  }

  const num = Number(String(raw).trim());
  if (!Number.isFinite(num)) {
    errors[field] = `${rule.label} must be a valid number`;
    return null;
  }

  if (num < rule.min || num > rule.max) {
    errors[field] = `${rule.label} must be between ${rule.min} and ${rule.max}`;
    return null;
  }

  return num;
}

/**
 * Validates raw exhibition capacity inputs from a form or query string.
 * Collects all field errors at once.
 *
 * @param {Record<string, unknown>} rawInput
 * @returns {{
 *   ok: boolean,
 *   values: { hallArea: number, m2PerVisitor: number, openingHours: number, visitLength: number },
 *   errors: Record<string, string>
 * }}
 */
function validateExhibitionInput(rawInput = {}) {
  const errors = {};

  const hallArea = parseBoundedNumber(
    rawInput.hallArea,
    LIMITS.hallArea,
    errors,
    'hallArea'
  );

  let m2PerVisitor = LIMITS.m2PerVisitor.defaultValue;
  if (!isBlank(rawInput.m2PerVisitor)) {
    const parsedM2 = parseBoundedNumber(
      rawInput.m2PerVisitor,
      LIMITS.m2PerVisitor,
      errors,
      'm2PerVisitor'
    );
    if (parsedM2 !== null) {
      m2PerVisitor = parsedM2;
    }
  }

  const openingHours = parseBoundedNumber(
    rawInput.openingHours,
    LIMITS.openingHours,
    errors,
    'openingHours'
  );

  const visitLength = parseBoundedNumber(
    rawInput.visitLength,
    LIMITS.visitLength,
    errors,
    'visitLength'
  );

  return {
    ok: Object.keys(errors).length === 0,
    values: {
      hallArea,
      m2PerVisitor,
      openingHours,
      visitLength,
    },
    errors,
  };
}

module.exports = {
  LIMITS,
  validateExhibitionInput,
};
