(function (root) {
  'use strict';
  const A = typeof module !== 'undefined' && module.exports
    ? require('./analytics.js') : root.PossessionAnalytics;
  const outcomes = ['Completed', 'Died', 'Failed', 'Abandoned', 'InProgress'];
  const rows = input => Array.isArray(input)
    ? input.filter(row => row && typeof row === 'object' && !Array.isArray(row)) : [];
  const scene = row => typeof row.levelName === 'string' && row.levelName.trim()
    ? row.levelName : 'Unknown scene';
  function attempts(input) {
    const seen = new Set();
    return rows(input).filter(row => {
      if (!A.numeric(row.elapsedSeconds) || !outcomes.includes(row.outcome)) return false;
      const id = typeof row.attemptId === 'string' && row.attemptId
        ? row.attemptId : typeof row._id === 'string' && row._id ? row._id : null;
      if (id && seen.has(id)) return false;
      if (id) seen.add(id);
      return true;
    });
  }
  function quantile(values, fraction) {
    if (!values.length) return null;
    const sorted = [...values].sort((a, b) => a - b);
    const position = (sorted.length - 1) * fraction;
    const lower = Math.floor(position), upper = Math.ceil(position);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
  }
  function activity(timings) {
    const days = new Map();
    for (const row of attempts(timings)) {
      if (typeof row.startedUtc !== 'string') continue;
      const time = Date.parse(row.startedUtc);
      if (!Number.isFinite(time)) continue;
      const date = new Date(time).toISOString().slice(0, 10);
      if (!days.has(date)) days.set(date, {
        date, total: 0, outcomes: Object.fromEntries(outcomes.map(value => [value, 0]))
      });
      const day = days.get(date);
      day.total++;
      day.outcomes[row.outcome]++;
    }
    return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
  }
  function histogram(timings) {
    const boundaries = [0, 10, 30, 60, 120, 300, Infinity];
    const result = boundaries.slice(0, -1).map((min, index) => {
      const max = boundaries[index + 1];
      return { label: Number.isFinite(max) ? `${min}–<${max} s` : `${min}+ s`, min, max, count: 0 };
    });
    for (const row of attempts(timings)) {
      result.find(bucket => row.elapsedSeconds >= bucket.min && row.elapsedSeconds < bucket.max).count++;
    }
    return result;
  }
  function possessionMix(sessions) {
    const possessions = rows(sessions).flatMap(row => rows(row.possessions));
    return ['Guard', 'Heavy', 'Engineer'].map(name => {
      const matching = possessions.filter(row => row.enemyType === name);
      const durations = matching.map(row => row.duration).filter(A.numeric);
      return { name, count: matching.length, durationN: durations.length,
        totalDuration: durations.length ? durations.reduce((sum, value) => sum + value, 0) : null,
        meanDuration: A.mean(durations) };
    });
  }
  function stars(sessions) {
    const valid = rows(sessions).map(row => row.stars).filter(value => Number.isInteger(value) && value >= 1 && value <= 3);
    return [1, 2, 3].map(value => ({ label: `${value} star${value === 1 ? '' : 's'}`, value,
      count: valid.filter(item => item === value).length }));
  }
  function deaths(sessions) {
    const valid = rows(sessions).map(row => row.deathCount).filter(value => Number.isInteger(value) && value >= 0);
    return [0, 1, 2, 3].map(value => ({ label: value === 3 ? '3+ deaths' : `${value} death${value === 1 ? '' : 's'}`,
      value, count: valid.filter(item => value === 3 ? item >= 3 : item === value).length }));
  }
  function stageMetrics(sessions, timings) {
    const sessionRows = rows(sessions), timingRows = attempts(timings);
    const names = [...A.levels.map(([name]) => name)];
    const additional = [...new Set([...sessionRows, ...timingRows].map(scene))]
      .filter(name => !names.includes(name)).sort();
    return names.concat(additional).map(level => {
      const selected = sessionRows.filter(row => scene(row) === level);
      const usable = selected.filter(row => Number.isInteger(row.possessionCount) && row.possessionCount >= 0
        && Number.isInteger(row.forcedEjectCount) && row.forcedEjectCount >= 0
        && row.forcedEjectCount <= row.possessionCount);
      const ts = timingRows.filter(row => scene(row) === level);
      const complete = ts.filter(row => row.outcome === 'Completed').map(row => row.elapsedSeconds);
      const first = ts.map(row => row.firstPossessionSeconds).filter(A.numeric);
      const possessions = usable.reduce((sum, row) => sum + row.possessionCount, 0);
      const forced = usable.reduce((sum, row) => sum + row.forcedEjectCount, 0);
      return { level, label: A.label(level), attempts: ts.length, completed: complete.length,
        completionRate: A.rate(complete.length, ts.length), forced, possessions,
        forcedRate: A.rate(forced, possessions), validSessions: usable.length,
        invalidSessions: selected.length - usable.length, clearN: complete.length,
        p25: quantile(complete, .25), median: quantile(complete, .5), p75: quantile(complete, .75),
        firstPossessionMean: A.mean(first), firstPossessionN: first.length };
    });
  }
  function objectiveReach(timings) {
    const ts = attempts(timings), groups = new Map(), eligible = new Map();
    for (const row of ts) eligible.set(scene(row), (eligible.get(scene(row)) || 0) + 1);
    for (const row of ts) {
      const seen = new Set();
      for (const objective of rows(row.objectives)) {
        if (objective.completed !== true) continue;
        const event = typeof objective.eventType === 'string' && objective.eventType.trim()
          ? objective.eventType : 'Event';
        const name = typeof objective.objectName === 'string' && objective.objectName.trim()
          ? objective.objectName : event;
        const level = scene(row), key = JSON.stringify([level, event, name]);
        if (seen.has(key)) continue;
        seen.add(key);
        if (!groups.has(key)) groups.set(key, { level, event, name, reached: 0, durations: [] });
        const group = groups.get(key);
        group.reached++;
        if (A.numeric(objective.durationSeconds)) group.durations.push(objective.durationSeconds);
      }
    }
    return [...groups.values()].map(group => ({ level: group.level, event: group.event, name: group.name,
      reached: group.reached, eligible: eligible.get(group.level),
      rate: A.rate(group.reached, eligible.get(group.level)), durationN: group.durations.length,
      medianDuration: A.median(group.durations) }))
      .sort((a, b) => a.level.localeCompare(b.level) || a.name.localeCompare(b.name) || a.event.localeCompare(b.event));
  }
  const api = { activity, histogram, possessionMix, stars, deaths, stageMetrics, objectiveReach };
  root.PossessionCharts = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
