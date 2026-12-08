import { beforeEach, describe, expect, it } from 'vitest';
import { loadRecent, recordGameStart } from '../../src/storage/recentPlayers';

beforeEach(() => localStorage.clear());

describe('recentPlayers', () => {
  it('is empty without history', () => {
    expect(loadRecent('x01')).toEqual({ recent: [], last: [] });
  });

  it('records the last lineup in order and puts it first in recent', () => {
    recordGameStart('x01', ['a', 'b']);
    recordGameStart('x01', ['c', 'a']);
    expect(loadRecent('x01')).toEqual({ recent: ['c', 'a', 'b'], last: ['c', 'a'] });
  });

  it('keeps at most 8 recent players', () => {
    recordGameStart('atc', ['1', '2', '3', '4', '5', '6']);
    recordGameStart('atc', ['7', '8', '9']);
    expect(loadRecent('atc').recent).toEqual(['7', '8', '9', '1', '2', '3', '4', '5']);
  });

  it('is separate per game type', () => {
    recordGameStart('x01', ['a']);
    expect(loadRecent('atc')).toEqual({ recent: [], last: [] });
  });

  it('ignores corrupt storage', () => {
    localStorage.setItem('darts.recent.x01', '{nope');
    expect(loadRecent('x01')).toEqual({ recent: [], last: [] });
    localStorage.setItem('darts.recent.x01', JSON.stringify({ recent: 'x', last: [1] }));
    expect(loadRecent('x01')).toEqual({ recent: [], last: [] });
  });
});
