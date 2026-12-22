import assert from 'node:assert/strict';
import test from 'node:test';

const carEdges = new Set(['AB', 'BC', 'CA', 'XY', 'PQ', 'QA', 'BP', 'BQ', 'PA', 'AP', 'PB']);

function response(path) {
  return { status: 'Ok', profile: 'car', points: 'exact', path };
}

const clear = { signs: 'confirmed', road: 'open' };

function checkLeg(from, to, result) {
  if (result?.status !== 'Ok' || result.profile !== 'car' || result.points !== 'exact') {
    return 'discard';
  }
  const { path } = result;
  if (typeof path !== 'string' || path[0] !== from || path.at(-1) !== to) return 'discard';
  for (let i = 1; i < path.length; i++) {
    if (!carEdges.has(path.slice(i - 1, i + 1))) return 'discard';
  }
  return 'pass';
}

function preflight(conditions, target, outbound, inbound) {
  if (conditions?.signs !== 'confirmed' || conditions.road !== 'open') return 'discard';
  if (!carEdges.has(target) || outbound?.path !== target) return 'discard';
  const [from, to] = target;
  if (checkLeg(from, to, outbound) !== 'pass') return 'discard';
  return checkLeg(to, from, inbound);
}

test('AB accepts the one-way segment and a directed B-C-A return', () => {
  assert.equal(preflight(clear, 'AB', response('AB'), response('BCA')), 'pass');
});

test('AB rejects an Ok direct reverse and a reversed edge inside a detour', () => {
  assert.equal(preflight(clear, 'AB', response('AB'), response('BA')), 'discard');
  assert.equal(preflight(clear, 'AB', response('AB'), response('BPQA')), 'pass');
  assert.equal(preflight(clear, 'AB', response('AB'), response('BQPA')), 'discard');
});

test('XY accepts the outbound leg alone but has no legal return', () => {
  assert.equal(checkLeg('X', 'Y', response('XY')), 'pass');
  assert.equal(preflight(clear, 'XY', response('XY'), response('YX')), 'discard');
  assert.equal(preflight(clear, 'XY', response('XY'), { status: 'NoRoute' }), 'discard');
});

test('AB rejects a neighboring road, a bypass and wrong return endpoints', () => {
  for (const path of ['PQ', 'APB', 'BA', '']) {
    assert.equal(preflight(clear, 'AB', response(path), response('BCA')), 'discard', path);
  }
  assert.equal(preflight(clear, 'AB', response('AB'), response('BC')), 'discard');
});

test('AB discards unknown or contradictory signs and closures', () => {
  for (const signs of ['unknown', 'contradictory', undefined]) {
    assert.equal(preflight({ ...clear, signs }, 'AB', response('AB'), response('BCA')), 'discard', signs);
  }
  assert.equal(preflight({ ...clear, road: 'closed' }, 'AB', response('AB'), response('BCA')), 'discard');
});

test('AB requires an unambiguous car response in both directions', () => {
  for (const invalid of [
    null,
    { ...response('AB'), points: 'ambiguous' },
    { ...response('AB'), profile: 'foot' },
    { status: 'Ok' },
  ]) {
    assert.equal(preflight(clear, 'AB', invalid, response('BCA')), 'discard');
    const inbound = invalid?.path ? { ...invalid, path: 'BCA' } : invalid;
    assert.equal(preflight(clear, 'AB', response('AB'), inbound), 'discard');
  }
});
