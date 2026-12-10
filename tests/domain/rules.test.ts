import { describe, expect, it } from 'vitest'
import { atcRulesSummary, atcRulesText, g121RulesSummary, g121RulesText, g121Title, x01RulesSummary, x01RulesText, x01Title } from '../../src/domain/rules'

describe('x01 rules', () => {
  const so = { start: 301, doubleIn: false, doubleOut: false, legsToWin: 1 }
  const dO = { ...so, doubleOut: true }
  const both = { start: 501, doubleIn: true, doubleOut: true, legsToWin: 2 }

  it('title line 1: the start, with the leg number only for several legs', () => {
    expect(x01Title(dO, 1)).toBe('301')
    expect(x01Title(both, 2)).toBe('501 · Leg 2')
    expect(x01Title({ ...so, legsToWin: 3 }, 1)).toBe('301 · Leg 1')
  })

  it('title line 2: Double in / Double out as set, else Straight out', () => {
    expect(x01RulesSummary(dO)).toBe('Double out')
    expect(x01RulesSummary(both)).toBe('Double in · Double out')
    expect(x01RulesSummary(so)).toBe('Straight out')
  })

  it('text: 301 double out, one leg', () => {
    expect(x01RulesText(dO)).toBe(
      'Start at 301. Each turn throw 3 darts and subtract the score. Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing. The first to finish wins.',
    )
  })

  it('text: 501 double in and out, first to 2 legs', () => {
    expect(x01RulesText(both)).toBe(
      'Start at 501. Each turn throw 3 darts and subtract the score. Your score only counts once you have hit a double. Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing. The first to win 2 legs wins.',
    )
  })

  it('text: straight out', () => {
    expect(x01RulesText(so)).toBe(
      'Start at 301. Each turn throw 3 darts and subtract the score. Finish exactly on 0. Going below 0 is a bust: the turn scores nothing. The first to finish wins.',
    )
  })
})

describe('atc rules', () => {
  it('default (no bull)', () => {
    expect(atcRulesSummary({ bullFinish: false })).toBe('1 to 20')
    expect(atcRulesText({ bullFinish: false })).toBe(
      'Hit the numbers 1 to 20 in order. Each turn throw 3 darts at your current number; a hit, single, double or triple, moves you on. The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
  })
  it('with bull finish', () => {
    expect(atcRulesSummary({ bullFinish: true })).toBe('1 to 20, bull')
    expect(atcRulesText({ bullFinish: true })).toContain('Hit the numbers 1 to 20 in order, then the bull.')
  })
})

describe('121 rules', () => {
  const s = { start: 121 as const, dartLimit: 9 as const, roundsToWin: 3, soloRounds: 10 }
  it('title shows the round only with several players', () => {
    expect(g121Title(2, true)).toBe('121 · Round 2')
    expect(g121Title(2, false)).toBe('121')
  })
  it('summary names the dart limit', () => {
    expect(g121RulesSummary(s)).toBe('9 darts · Double out')
    expect(g121RulesSummary({ ...s, dartLimit: null })).toBe('No dart limit · Double out')
  })
  it('text explains targets, limit and the end of the game', () => {
    expect(g121RulesText(s, 2)).toBe(
      'Start at 121 and check out with a double. Each player has 9 darts per round; the round ends when someone checks out or everyone has used their darts. ' +
        'Going below 0, to 1, or to 0 without a double is a bust: the turn ends and your score goes back to where the turn started. ' +
        'A checkout raises the next target by 1; otherwise it drops by 1, never below 121. The first to win 3 rounds wins.',
    )
    expect(g121RulesText({ ...s, dartLimit: null }, 1)).toContain('There is no dart limit; a round ends with a checkout.')
    expect(g121RulesText(s, 1)).toContain('Play 10 rounds.')
  })
})
