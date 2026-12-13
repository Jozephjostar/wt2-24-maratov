'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { calculateExhibitionCapacity } = require('../lib/calculator');
const { validateExhibitionInput } = require('../lib/validate');

describe('calculateExhibitionCapacity (Variant 24)', () => {
  it('calculates typical standard exhibition (240 m², 4 m²/visitor, 8h, 60 min)', () => {
    const res = calculateExhibitionCapacity({
      hallArea: 240,
      m2PerVisitor: 4,
      openingHours: 8,
      visitLength: 60,
    });

    assert.equal(res.maxVisitorsAtOnce, 60);
    assert.equal(res.slotsPerDay, 8);
    assert.equal(res.visitorsPerDay, 480);
    assert.equal(res.category, 'standard');
    assert.equal(res.categoryLabel, 'Standard Exhibition');
    assert.equal(res.slotSchedule.length, 8);
    assert.deepEqual(res.slotSchedule[0], {
      slot: 1,
      start: '09:00',
      end: '10:00',
      capacity: 60,
    });
    assert.deepEqual(res.slotSchedule[7], {
      slot: 8,
      start: '16:00',
      end: '17:00',
      capacity: 60,
    });
  });

  it('calculates typical small exhibition and floors partial visitors/slots', () => {
    // 45 / 4 = 11.25 -> 11 visitors at once; 5 * 60 / 90 = 3.33 -> 3 slots; 11 * 3 = 33/day
    const res = calculateExhibitionCapacity({
      hallArea: 45,
      m2PerVisitor: 4,
      openingHours: 5,
      visitLength: 90,
    });

    assert.equal(res.maxVisitorsAtOnce, 11);
    assert.equal(res.slotsPerDay, 3);
    assert.equal(res.visitorsPerDay, 33);
    assert.equal(res.category, 'small');
    assert.equal(res.categoryLabel, 'Small Exhibition');
    assert.equal(res.slotSchedule.length, 3);
    assert.equal(res.slotSchedule[2].start, '12:00');
    assert.equal(res.slotSchedule[2].end, '13:30');
  });

  it('uses default m2PerVisitor = 4 when omitted', () => {
    const res = calculateExhibitionCapacity({
      hallArea: 80,
      openingHours: 4,
      visitLength: 60,
    });

    assert.equal(res.maxVisitorsAtOnce, 20);
    assert.equal(res.slotsPerDay, 4);
    assert.equal(res.visitorsPerDay, 80);
    assert.equal(res.category, 'small');
  });

  it('classifies boundary exactly 100 visitors/day as standard (not small)', () => {
    // 100 / 4 = 25 visitors at once; 4 slots -> 100/day
    const res = calculateExhibitionCapacity({
      hallArea: 100,
      m2PerVisitor: 4,
      openingHours: 4,
      visitLength: 60,
    });

    assert.equal(res.visitorsPerDay, 100);
    assert.equal(res.category, 'standard');
  });

  it('classifies boundary 500 visitors/day as standard and 504 as large', () => {
    const at500 = calculateExhibitionCapacity({
      hallArea: 200,
      m2PerVisitor: 4,
      openingHours: 10,
      visitLength: 60,
    });
    assert.equal(at500.visitorsPerDay, 500);
    assert.equal(at500.category, 'standard');

    const at504 = calculateExhibitionCapacity({
      hallArea: 224,
      m2PerVisitor: 4,
      openingHours: 9,
      visitLength: 60,
    });
    assert.equal(at504.maxVisitorsAtOnce, 56);
    assert.equal(at504.visitorsPerDay, 504);
    assert.equal(at504.category, 'large');
    assert.equal(at504.categoryLabel, 'High-Capacity Exhibition');
  });

  it('handles minimum boundary hallArea = 10 and visitLength > openingHours*60', () => {
    const res = calculateExhibitionCapacity({
      hallArea: 10,
      m2PerVisitor: 4,
      openingHours: 1,
      visitLength: 90,
    });

    assert.equal(res.maxVisitorsAtOnce, 2);
    assert.equal(res.slotsPerDay, 0);
    assert.equal(res.visitorsPerDay, 0);
    assert.deepEqual(res.slotSchedule, []);
    assert.equal(res.category, 'small');
  });
});

describe('validateExhibitionInput', () => {
  it('rejects empty strings and collects all field errors at once', () => {
    const result = validateExhibitionInput({
      hallArea: '',
      m2PerVisitor: '0',
      openingHours: '',
      visitLength: '999',
    });

    assert.equal(result.ok, false);
    assert.ok(result.errors.hallArea);
    assert.ok(result.errors.m2PerVisitor);
    assert.ok(result.errors.openingHours);
    assert.ok(result.errors.visitLength);
  });

  it('defaults m2PerVisitor to 4 when omitted or blank', () => {
    const result = validateExhibitionInput({
      hallArea: '240',
      m2PerVisitor: '',
      openingHours: '8',
      visitLength: '60',
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.values, {
      hallArea: 240,
      m2PerVisitor: 4,
      openingHours: 8,
      visitLength: 60,
    });
  });
});
