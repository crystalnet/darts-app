import { describe, expect, it } from 'vitest'
import { atcRulesSummary, atcRulesText, g121RulesSummary, g121RulesText, g121Title, x01RulesSummary, x01RulesText, x01Title } from '../../src/domain/rules'
import { shanghaiRulesSummary, shanghaiRulesText, shanghaiTitle } from '../../src/domain/rules'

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
  it('doubles', () => {
    expect(atcRulesSummary({ bullFinish: false, ring: 'double' })).toBe('1 to 20 · Doubles')
    expect(atcRulesSummary({ bullFinish: true, ring: 'double' })).toBe('1 to 20, bull · Doubles')
    expect(atcRulesText({ bullFinish: false, ring: 'double' })).toBe(
      'Hit the numbers 1 to 20 in order. Each turn throw 3 darts at your current number; only a hit in the double ring moves you on. The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
    expect(atcRulesText({ bullFinish: true, ring: 'double' })).toBe(
      'Hit the numbers 1 to 20 in order, then the bull. Each turn throw 3 darts at your current number; only a hit in the double ring moves you on. The bull needs the inner bull (the double bull). The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
  })
  it('triples', () => {
    expect(atcRulesSummary({ bullFinish: false, ring: 'triple' })).toBe('1 to 20 · Triples')
    expect(atcRulesSummary({ bullFinish: true, ring: 'triple' })).toBe('1 to 20, bull · Triples')
    expect(atcRulesText({ bullFinish: false, ring: 'triple' })).toBe(
      'Hit the numbers 1 to 20 in order. Each turn throw 3 darts at your current number; only a hit in the triple ring moves you on. The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
    expect(atcRulesText({ bullFinish: true, ring: 'triple' })).toBe(
      'Hit the numbers 1 to 20 in order, then the bull. Each turn throw 3 darts at your current number; only a hit in the triple ring moves you on. The bull has no triple, so any bull hit, single or double, counts. The game ends when everyone has had as many turns as the first to finish; the fewest darts wins.',
    )
  })
  it('ring any is the same as no ring', () => {
    expect(atcRulesSummary({ bullFinish: false, ring: 'any' })).toBe('1 to 20')
  })
})

describe('shanghai rules', () => {
  it('title and summary', () => {
    expect(shanghaiTitle(3)).toBe('Shanghai · Round 3')
    expect(shanghaiRulesSummary({ rounds: 7 })).toBe('7 rounds')
    expect(shanghaiRulesSummary({ rounds: 20 })).toBe('20 rounds')
  })
  it('text', () => {
    expect(shanghaiRulesText({ rounds: 7 })).toBe(
      'Play 7 rounds. In round N only the number N scores: a single, double or triple counts once, twice or three times N. ' +
        'A single, a double and a triple of the number in one turn is a Shanghai and wins at once. Otherwise the highest total wins.',
    )
  })
})

import { halveItRulesSummary, halveItRulesText, halveItTitle } from '../../src/domain/rules'
import { DEFAULT_HALVE_IT_TARGETS } from '../../src/domain/halveIt'

describe('halve-it rules', () => {
  const s = { targets: DEFAULT_HALVE_IT_TARGETS }
  it('title carries the round', () => {
    expect(halveItTitle(3)).toBe('Halve-It · Round 3')
  })
  it('summary is the number of rounds', () => {
    expect(halveItRulesSummary(s)).toBe('8 rounds')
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
