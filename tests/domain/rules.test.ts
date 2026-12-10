import { describe, expect, it } from 'vitest'
import { atcRulesSummary, atcRulesText, x01RulesSummary, x01RulesText } from '../../src/domain/rules'

describe('x01 rules', () => {
  const so = { start: 301, doubleIn: false, doubleOut: false, legsToWin: 1 }
  const dO = { ...so, doubleOut: true }
  const both = { start: 501, doubleIn: true, doubleOut: true, legsToWin: 2 }

  it('summary: start, then Double in / Double out only when set, then Best of N for several legs', () => {
    expect(x01RulesSummary(dO)).toBe('301 · Double out')
    expect(x01RulesSummary(both)).toBe('501 · Double in · Double out · Best of 3')
    expect(x01RulesSummary(so)).toBe('301')
    expect(x01RulesSummary({ ...so, legsToWin: 3 })).toBe('301 · Best of 5')
  })

  it('text: 301 double out, one leg', () => {
    expect(x01RulesText(dO)).toBe(
      'Start at 301. Each turn throw 3 darts and subtract the score. Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing. The first to finish wins.',
    )
  })

  it('text: 501 double in and out, first to 2 legs', () => {
    expect(x01RulesText(both)).toBe(
      'Start at 501. Each turn throw 3 darts and subtract the score. Your score only counts once you have hit a double. Finish exactly on 0 with a double. Going below 0, to 1, or to 0 without a double is a bust: the turn scores nothing. First to win 2 legs wins.',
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
    expect(atcRulesSummary({ bullFinish: false })).toBe('Around the Clock · 1 to 20')
    expect(atcRulesText({ bullFinish: false })).toBe(
      'Hit the numbers 1 to 20 in order. Each turn throw 3 darts at your current number; a hit, single, double or triple, moves you on. The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
  })
  it('with bull finish', () => {
    expect(atcRulesSummary({ bullFinish: true })).toBe('Around the Clock · 1 to 20, bull')
    expect(atcRulesText({ bullFinish: true })).toContain('Hit the numbers 1 to 20 in order, then the bull.')
  })
})
