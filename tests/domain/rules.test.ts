import { describe, expect, it } from 'vitest'
import { atcRulesSummary, atcRulesText, x01RulesSummary, x01RulesText, x01Title } from '../../src/domain/rules'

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

import { halveItRulesSummary, halveItRulesText, halveItTitle } from '../../src/domain/rules'
import { DEFAULT_HALVE_IT_TARGETS } from '../../src/domain/halveIt'

describe('halve-it rules', () => {
  const s = { targets: DEFAULT_HALVE_IT_TARGETS }
  it('title carries the round', () => {
    expect(halveItTitle(3)).toBe('Halve-It · Round 3')
  })
  it('summary is the short target list', () => {
    expect(halveItRulesSummary(s)).toBe('20, 16, D, 14, 18, T, 17, Bull')
  })
  it('text', () => {
    expect(halveItRulesText(s)).toBe(
      'Eight rounds, one target each: 20, 16, any double, 14, 18, any triple, 17, the bull. Each turn throw 3 darts at the round target. Darts on the target add their score to your total. If none of your 3 darts hit it, your total is halved, rounded down. After the last round the highest total wins.',
    )
  })
  it('text for a short list', () => {
    expect(halveItRulesText({ targets: [{ kind: 'number', n: 15 }, { kind: 'bull' }] })).toContain('Two rounds, one target each: 15, the bull.')
  })
})
