import { describe, it, expect } from 'vitest';
import { GAMES, PHOTO_CREDITS, gameName } from '../../src/ui/games';

// every committed game image under public/ (keys look like /public/img/games/x01.webp)
const files = Object.keys(import.meta.glob('/public/img/games/*.webp', { query: '?url' }));

describe('game registry', () => {
  it('lists the games in home order', () => {
    expect(GAMES.map((g) => g.key)).toEqual(['x01', 'atc', '121', 'shanghai', 'halveit']);
  });
  it('has an image file for every game', () => {
    for (const g of GAMES) expect(files, g.image).toContain(`/public/${g.image}`);
  });
  it('gives every CC BY photo an author and url', () => {
    const by = PHOTO_CREDITS.filter((c) => c.licence.startsWith('CC BY'));
    expect(by).toHaveLength(3);
    for (const c of by) {
      expect(c.author).toBeTruthy();
      expect(c.url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });
  it('names games', () => {
    expect(gameName('atc')).toBe('Around the Clock');
  });
});
