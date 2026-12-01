const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../public/charts-model.js');
const timing = extra => ({ levelName: 'Level_03', elapsedSeconds: 20, outcome: 'Completed', ...extra });

test('activity uses UTC days, outcome series, valid attempts and unique attempt IDs', () => {
  const result = C.activity([
    timing({ attemptId: 'a', startedUtc: '2026-11-30T23:30:00-08:00' }),
    timing({ attemptId: 'a', startedUtc: '2026-11-30T23:30:00-08:00' }),
    timing({ outcome: 'Died', startedUtc: '2026-12-01T02:30:00Z' }),
    timing({ startedUtc: 'invalid' }),
    timing({ elapsedSeconds: -1, startedUtc: '2026-12-01T02:30:00Z' }), null
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].date, '2026-12-01');
  assert.equal(result[0].total, 2);
  assert.equal(result[0].outcomes.Completed, 1);
  assert.equal(result[0].outcomes.Died, 1);
  assert.equal(result[0].outcomes.Failed, 0);
});

test('histogram assigns boundary values once and excludes missing or malformed durations', () => {
  const values = [0, 9.99, 10, 29.99, 30, 59.99, 60, 119.99, 120, 299.99, 300, 900];
  const input = values.map(elapsedSeconds => timing({ elapsedSeconds }));
  input.push(timing({ elapsedSeconds: null }), timing({ elapsedSeconds: Infinity }), timing({ elapsedSeconds: '10' }), timing({ outcome: 'Other' }));
  const result = C.histogram(input);
  assert.deepEqual(result.map(bucket => bucket.count), [2, 2, 2, 2, 2, 2]);
  assert.equal(result[0].label, '0–<10 s');
  assert.equal(result.at(-1).label, '300+ s');
});

test('possession counts distinguish duration sample size and preserve real zero durations', () => {
  const result = C.possessionMix([{ possessions: [
    { enemyType: 'Engineer', duration: 0 }, { enemyType: 'Engineer', duration: 10 },
    { enemyType: 'Engineer', duration: null }, { enemyType: 'Guard', duration: -1 }, null
  ] }, { possessions: {} }, null]);
  assert.deepEqual(result[2], { name: 'Engineer', count: 3, durationN: 2, totalDuration: 10, meanDuration: 5 });
  assert.equal(result[0].count, 1);
  assert.equal(result[0].meanDuration, null);
  assert.equal(result[1].count, 0);
  assert.equal(result[1].totalDuration, null);
});

test('star and death distributions reject missing, strings, fractions and negative values', () => {
  const input = [{ stars: 1, deathCount: 0 }, { stars: 2, deathCount: 1 },
    { stars: 3, deathCount: 2 }, { stars: 3, deathCount: 3 }, { stars: 0, deathCount: 8 },
    { stars: '3', deathCount: null }, { stars: null, deathCount: '0' },
    { stars: 1.5, deathCount: .5 }, { stars: 9, deathCount: -1 }, null];
  assert.deepEqual(C.stars(input).map(row => row.count), [1, 1, 2]);
  assert.deepEqual(C.deaths(input).map(row => row.count), [1, 1, 1, 2]);
});

test('stage metrics use timing denominator, valid forced counts and interpolated completed quartiles', () => {
  const sessions = [{ levelName: 'Level_03', possessionCount: 4, forcedEjectCount: 1 },
    { levelName: 'Level_03', possessionCount: 0, forcedEjectCount: 1 },
    { levelName: 'Level_03', possessionCount: 0, forcedEjectCount: 0 }];
  const timings = [0, 10, 20, 30].map((elapsedSeconds, index) => timing({ elapsedSeconds, firstPossessionSeconds: index === 0 ? 0 : -1 }));
  timings.push(timing({ outcome: 'Died', elapsedSeconds: 999, firstPossessionSeconds: 10 }),
    timing({ outcome: 'Completed', elapsedSeconds: NaN }), null);
  const result = C.stageMetrics(sessions, timings).find(row => row.level === 'Level_03');
  assert.equal(result.attempts, 5);
  assert.equal(result.completionRate, 80);
  assert.equal(result.forcedRate, 25);
  assert.equal(result.invalidSessions, 1);
  assert.equal(result.validSessions, 2);
  assert.equal(result.p25, 7.5);
  assert.equal(result.median, 15);
  assert.equal(result.p75, 22.5);
  assert.equal(result.firstPossessionMean, 5);
  assert.equal(result.firstPossessionN, 2);
});

test('objective coverage includes attempts with no objectives and ignores duplicate event and attempt rows', () => {
  const objective = { completed: true, eventType: 'DoorOpened', objectName: 'Vault', durationSeconds: 0 };
  const result = C.objectiveReach([
    timing({ attemptId: 'a', objectives: [objective, objective, null] }),
    timing({ attemptId: 'a', objectives: [objective] }),
    timing({ attemptId: 'b', objectives: [] }),
    timing({ attemptId: 'c', objectives: [{ ...objective, durationSeconds: null }] }),
    timing({ attemptId: 'd', objectives: [{ ...objective, completed: false }] }),
    timing({ levelName: 'Level_02', objectives: [objective] })
  ]);
  const vault = result.find(row => row.level === 'Level_03');
  assert.equal(vault.reached, 2);
  assert.equal(vault.eligible, 4);
  assert.equal(vault.rate, 50);
  assert.equal(vault.durationN, 1);
  assert.equal(vault.medianDuration, 0);
});

test('empty and malformed inputs yield explicit no-data statistics without mutation', () => {
  for (const input of [undefined, null, {}, [null, false, 10, []]]) {
    assert.deepEqual(C.activity(input), []);
    assert.equal(C.histogram(input).reduce((sum, row) => sum + row.count, 0), 0);
    assert.deepEqual(C.objectiveReach(input), []);
    const result = C.stageMetrics(input, input);
    assert.equal(result.length, 5);
    assert.equal(result[0].completionRate, null);
    assert.equal(result[0].forcedRate, null);
    assert.equal(result[0].p25, null);
  }
  const input = [timing({ objectives: [{ completed: true, objectName: 'Door', durationSeconds: 1 }] })];
  const before = JSON.stringify(input);
  for (const method of ['activity', 'histogram', 'possessionMix', 'stars', 'deaths', 'objectiveReach']) C[method](input);
  C.stageMetrics(input, input);
  assert.equal(JSON.stringify(input), before);
});
