# Information architecture

**What this is:** for every moment in the app, who needs which information, how important it is, and what it is called.
**What this is not:** design. No positions, sizes, colours, parts, timings or order on screen; the design system decides how each item is shown.

**Guardrails**
- Every item answers a real question someone has at a real moment (the question is written next to it). Nothing else is in.
- One primary item per moment, at most three secondary. Two things sit outside that cap: notices that appear only when true (marked *if*), and the small "during play, always" set (section 4), which is secondary at every play moment and is not repeated in the moment tables.
- The same concept has the same name and the same priority in every game, unless a game rule explains the difference (section 7).
- Every item has a source; anything that needs past games says so.

**Priority marks:** ● primary · ○ secondary · ↓ on request · – not relevant or does not exist.
**Sources:** **G** the running game · **S** its settings · **D** this device (local saves, sync queue) · **R** the player's profile: figures from past games, always available, offline too (games not yet synced are missing from it) · **P** the full record of past games (server, needs a connection).
**Games:** X01 · ATC (Around the Clock) · 121 · Sh (Shanghai) · HI (Halve-It).

## 1. People

| Who | Goal | Typical questions |
|---|---|---|
| Thrower | Hit the right thing, know how they are doing | What do I aim at? Am I on form? How did that turn go? |
| Scorer (the thrower, or a helper) | Enter darts quickly and correctly | Did that dart register? Whose darts am I entering? |
| Other players (glance now and then) | Check their own score and standing | How am I doing? When am I up? |
| Reviewer (a player, later) | Learn and improve | How did that game go? Am I getting better? What should I practise? |

Context: one phone. The thrower looks at it between darts, or a helper scores. Other players look in occasionally, so their standing is always answerable but never the focus. Often solo practice.

## 2. Moments

| # | Moment | Who |
|---|---|---|
| M1 | Open the app | scorer |
| M2 | Choose a game | scorer |
| M3 | Set up: settings, players, throw order | scorer |
| M3b | Look at a player's profile (while picking players) | scorer, any |
| M4 | Aim: before each dart | thrower |
| M5 | A dart is entered (or undone) | scorer |
| M6 | A turn ends | thrower |
| M7 | Handover: the next player steps up | next thrower, scorer |
| M8 | A leg (X01) or round (121) ends | all |
| M9 | An event: bust, halved, checkout, Shanghai… | all |
| M10 | Check how I'm doing (any time, during play) | other players |
| M11 | Look at one player's details | any |
| M12 | The game ends | all |
| M13 | Leave a running game | scorer |
| M14 | Browse past games | reviewer |
| M15 | Open a past game | reviewer |
| M16 | Track progress over time | reviewer |

Out of scope: Login (a password gate) and About (photo credits) carry no game information.

## 3. Information inventory

Each item is defined once. Words in quotes are what the user sees; section 6 settles the words that are inconsistent today.

| ID | Item | Question it answers (who) | Per game | Src |
|---|---|---|---|---|
| I1 | Settings | What are we playing? (all) | X01 start score ("501"), "Double in", "Double out", "Legs to win" · ATC "Ring" (Any, Doubles, Triples), "Finish on bull" · 121 "Dart limit" ("9 darts"… "No limit"), "Rounds" (solo) or "Rounds to win" · Sh "Rounds" · HI fixed targets. **Main setting** (M3): X01 start score, ATC ring, 121 dart limit, Sh rounds, HI none. **Comparison group** (I15, M16): X01 finish rule (double in, double out), ATC ring, 121 dart limit, Sh rounds, HI all games | S |
| I2 | Progress | How far into the game are we? (all) | X01 "Leg n" (multi-leg) · ATC – (I12 is the progress) · 121 "Round n of N" (solo), "Round n" (multi) · Sh "of N" for the round number (I5) · HI "Round n of N" | G |
| I3 | Current player | Whose darts am I entering? Is it me? (scorer, thrower) | All, multiplayer only | G |
| I4 | Next player | When am I up? (other players) | All, multiplayer only: "Next" | G |
| I5 | Aim figure | What do I aim at, what do I need? (thrower) | X01 "Remaining", or "Needs a double" before doubling in · ATC "Target" (1–20, "Bull") · 121 "Remaining" (from the round target, I18) · Sh the round number · HI "Target" (a number, "Any double", "Any triple", "Bull") | G |
| I6 | Checkout route | Which darts finish? (thrower) | X01, 121 when a finish is possible with the darts left; shown as the darts themselves ("T20 D16"), no label · others – | G |
| I7 | This turn's darts | Did that dart register? (scorer) | X01, 121, HI segment and ring ("T20", "S5", "Miss") · Sh "S", "D", "T", "Miss" · ATC "Hit", "Miss" | G |
| I8 | Turn score | What does this turn give so far? (thrower) | X01, 121 points (X01 before doubling in: 0) · Sh points · HI points on target · ATC hits | G |
| I9 | Turn status | Am I still in danger / still in with a chance? (thrower) | HI: target hit yet this turn ("Safe") · Sh: which of S, D, T are still missing for a Shanghai · others – | G |
| I10 | Darts left | How many darts do I have? (thrower) | All: in this turn · 121 also in the round when limited ("6 darts left") | G |
| I11 | Last turn | How did my last turn go? (thrower, each player) | Per player: X01, 121 total or "Bust" · ATC "n hits" · Sh points · HI "+n" or "Halved" | G |
| I12 | Standing | Where does each player stand? (other players, thrower) | X01 "Remaining" · ATC current "Target", or "Finished in n darts" · 121 "Remaining" this round (the round is a race) · Sh, HI "Total" | G |
| I13 | Place | Who is winning, by how much? (all) | Follows from I12 (and I17 in X01 multi-leg, 121); multiplayer only | G |
| I14 | Game form | Am I on form this game? (thrower) | X01 "Average" (3-dart, this game) · 121 "Checkouts" (n of rounds played) · ATC, Sh, HI "Hit rate" (darts on the target ÷ darts thrown) | G |
| I15 | Your usual | Is that good for me? (thrower) | I14 in the same unit, averaged over your past games of the same comparison group (I1). Shown for the current thrower, solo and multiplayer | R |
| I16 | Pace | Am I ahead of my last run / my usual? (thrower) | ATC darts used to reach the current target vs your last run and your usual · Sh, HI total at this round vs your usual · X01, 121 – | R |
| I17 | Legs / rounds won | How does the match stand? (all) | X01 "Legs" (multi-leg) · 121 "Rounds won" (multi) · others – | G |
| I18 | Round target | What must this round be checked out from? (all) | 121 only: "Target 123"; +1 after a checkout, −1 otherwise, never below 121 | G |
| I19 | Starting player | Who throws first? (all) | X01 rotates each leg · 121 rotates each round · "Play again" rotates once · others: setup order | G, S |
| I20 | Final turns | Is this my last turn, what do I need? (thrower) | ATC: once someone finishes, the others get turns up to the same count; fewest darts wins ("Anna finished in 48 darts. Final turn") · Sh, HI: "Final round" · others – | G |
| I21 | Events | What just happened? (all) | **Penalty:** "Bust" (X01, 121), "Halved" (HI) · **Success:** "Leg won" (X01), "Checkout" (121), "Shanghai" (Sh), "Finished" (ATC) · **Highlight:** a clearly good turn, see I38 · **Info:** "No checkout" (121 round ends) · **Problem:** "Could not save" (see I28) | G, D |
| I22 | Turn history | What did this player throw, turn by turn? (any) | Per player, all turns of all legs/rounds: darts, total, penalty mark | G |
| I39 | Form over the game | When did I play well, when did it drop? (any) | I14 after each turn of the game, per player: X01 average · 121 checkouts · ATC, Sh, HI hit rate | G |
| I23 | Player summary | How is this player doing overall? (any) | I12, darts thrown, I14, best turn ("Best turn"), I17 where it exists · X01 also "First 9 average" (the first 3 turns of each leg) | G |
| I24 | Result | Who won, how did I do? (all) | Outcome "Anna wins", "Anna and Ben tie" (ATC, Sh, HI only), or "Abandoned" · end reason "Shanghai" (Sh) · each player's final I12 · solo: X01 darts and average · ATC darts used · 121 checkouts of N and highest target · Sh total, or "Shanghai in round n" · HI total | G |
| I25 | Result vs personal | Was that good for me? (thrower) | "New best", or difference to I15 | R |
| I26 | Rules | How does this work with these settings? (any) | All | S |
| I27 | Running game | Is there a game to continue? (scorer) | Game, settings, progress, players: "Resume" | D |
| I28 | Save and sync | Is my game safe, is everything uploaded? (scorer) | A failed save on this device (reported as a Problem event, I21) · "n games waiting to sync" | D |
| I29 | Past data availability | Is what I'm looking at complete? (reviewer, thrower) | Offline, or n games not yet synced; affects every P item | D |
| I30 | Records | What are my bests? (reviewer) | "Best …" per game: X01 "Best average", "Best checkout" · ATC "Fewest darts" · 121 "Best checkout" · Sh, HI "Best score" | R |
| I31 | Trend | Am I getting better? (reviewer) | I14 over past games | P |
| I32 | Weak spots | What should I practise? (reviewer) | X01 hit rate per segment and ring · ATC targets that cost most darts, hit rate by dart of the turn · HI hit rate by round · Sh hit rate by number · 121 – | P |
| I33 | Players | Who is playing, in which order? (scorer) | Names, "Me", last lineup of this game | P |
| I34 | Past games | Which games did I play? (reviewer) | Per game: type, settings, date, players, I24; count = "Games" | P |
| I35 | Game's fate | What happens to this game if I…? (scorer) | Back: it keeps running · "Quit": saved as "Abandoned" · start another: the running one is saved and replaced · "Delete" (past game): gone from History and Stats | G, D |
| I36 | Game list | What can I play? (scorer) | The five games | app |
| I37 | Player profile | How good is this player? (scorer, any) | Per game the player has played: I15 usual form, I30 records, "Games" count, last played. X01: "3-dart average" and "Scoring average" (without darts before doubling in and darts once a finish is possible), each one figure across all X01 games | R |
| I38 | Highlights | Was that turn something special? (thrower) | **Fixed, beginner:** X01 100+ ("Ton") · 121 checkout within 2 turns · ATC all 3 darts hit · Sh all 3 darts on the number · HI all 3 darts on target. **Fixed, advanced:** X01 140+, 180, a checkout of 100+ · 121 checkout in 1 turn · ATC all 3 darts hit with the Doubles or Triples ring · HI all 3 on a double, triple or bull target. **Personal:** a turn better than your best turn so far ("Your best turn") | G, R |

## 4. Priority per moment

### During play, always
Konsti's wishes plus the one question every glance asks. These stay answerable at every moment from M4 to M10, in every game:
- I5 Aim figure
- I3 Current player (multiplayer)
- I11 the current player's own last turn
- I14 Game form

The moment tables below list only what changes on top of this set.

### M1 Open the app (scorer)
● I27 Running game, if there is one; otherwise M1 is M2. ○ *if* I28 games waiting to sync or a save failed.

### M2 Choose a game (scorer)
● I36 Game list. ↓ I26 Rules.

### M3 Set up (scorer)
| Item | Priority |
|---|---|
| I1 Main setting (Halve-It has none: I33 Players is ●) | ● |
| I1 Other settings | ○ |
| I33 Players and throw order | ○ |
| I35 *if* a game runs: starting replaces it | ○ |
| I26 Rules, I19 how the start rotates | ↓ |
| I37 Player profile (M3b) | ↓ |

### M3b A player's profile (scorer, any)
● I37 Player profile, for the game being set up first, then the others. ○ *if* I29 games not yet synced.

### M4 Aim (thrower)
| Item | X01 | ATC | 121 | Sh | HI |
|---|---|---|---|---|---|
| I5 Aim figure | ● | ● | ● | ● | ● |
| Aim help | ○ I6 | ○ I20 *if* final turns | ○ I6 | ○ I9 | ○ I9 |
| I10 Darts left | ○ | ○ | ○ (turn and round) | ○ | ○ |
| Reference | ○ I15 | ○ I16 | ○ I15 | ○ I16 | ○ I16 |
| ↓ | I1, I2, I12, I17, I22, I23, I26 | same | same | same | same |

### M5 A dart is entered (scorer)
● I7 This turn's darts. ○ I8 Turn score · I9 / I6 updated.

### M6 A turn ends (thrower)
● I11 Last turn. Rule: if the turn ended with an event (I21), the event is the last turn ("Bust", "Halved", "Checkout").
○ I12 the player's new standing.

### M7 Handover (next thrower, scorer)
● I3 the new current player (with the always set now showing their I5, I11, I14). ○ *if* a leg or round starts, I19.

### M8 A leg or round ends (all)
Exists only for X01 multi-leg (leg) and 121 (round). Shanghai and Halve-It rounds change silently through I2 and I5; ATC has no rounds.
| Game | ● | ○ |
|---|---|---|
| X01 | I21 "Leg won" by whom | I17 legs, I19 who starts the next leg |
| 121 | I21 "Checkout" by whom, or "No checkout" | I18 new target, I17 rounds won, I19 who starts |

### M9 Events (all)
Every event belongs to one kind; every event of a kind is reported the same way.
| Kind | Event | ● says | ○ |
|---|---|---|---|
| Penalty | Bust (X01, 121) | "Bust" | Score back to where the turn started |
| Penalty | Halved (HI) | "Halved" | Total before → after |
| Success | Leg won (X01), Checkout (121), Shanghai (Sh), Finished (ATC) | What and who | X01 legs · 121 new target · ATC darts used · Sh ends the game (M12) |
| Highlight | A fixed or personal highlight (I38) | What it was ("Ton", "180", "Your best turn") | Stronger levels are a stronger version of the same highlight |
| Info | No checkout (121) | "No checkout" | New target |
| Problem | Could not save (any screen) | "Could not save" | Remains true until the game is saved |

### M10 Check how I'm doing (other players, any time)
| Item | X01 | ATC | 121 | Sh | HI |
|---|---|---|---|---|---|
| I12 Standing of every player | ● | ● | ● | ● | ● |
| I4 Next player | ○ | ○ | ○ | ○ | ○ |
| I11 Each player's last turn | ○ | ○ | ○ | ○ | ○ |
| Match progress | ○ I17 (multi-leg) or I2 | ○ I20 *if* final turns | ○ I17 | ○ I2, I20 *if* final round | ○ I2, I20 *if* final round |
| ↓ | I13, I22, I23 | same | same | same | same |

Solo: M10 does not exist.

### M11 One player's details (any)
Same in every game, during play and on the result: ● I23 Player summary · ○ I39 Form over the game · ○ I22 Turn history.

### M12 The game ends (all)
A moment to celebrate: winner, final scores and any new personal best.
● I24 Result. ○ I25 Result vs personal (mainly solo) · I1 Settings · I14 per player. ↓ I22, I23 (M11). *If* I28 save failed.

### M13 Leave a running game (scorer)
● I35 Game's fate (Back keeps it running, Quit abandons it).

### M14 Browse past games (reviewer)
● I34 Past games. ○ *if* I29 incomplete. ↓ I35 Delete.

### M15 Open a past game (reviewer)
● I24 Result of that game. ○ I34 entry (settings, date, players). ↓ M11 per player.

### M16 Track progress (reviewer)
For one player, one game, one comparison group:
● I31 Trend of I14. ○ I30 Records · "Games" count (I34) · I32 Weak spots. ○ *if* I29 incomplete.

## 5. Structure and navigation

| Screen | Moments | Leads to |
|---|---|---|
| Home | M1, M2 | Setup, running game, Stats, History, About |
| Setup (per game) | M3, M3b | Game · player edit · player profile ↓ · rules ↓ |
| Game (per game) | M4–M11, M13 | Rules ↓, player details ↓ (M11), Quit, Home (game keeps running) |
| Result | M12 | Player details ↓, Undo back into the game, Play again, Home |
| History | M14 | Past game (**new**, M15) → player details |
| Stats | M16 | Choose player, game, comparison group |

Top-level sections: Play (Home), Stats, History.
Changes vs today: past games can be opened; rules reachable from setup; the running game shows its progress; every game reports events by kind.
Left out on purpose: a separate players screen (players are managed in setup).

## 6. Words

| Concept | Word | Not |
|---|---|---|
| Up to 3 darts by one player | Turn | visit, round (in sheets) |
| Everyone's turns at one target; in 121, everyone's turns at one round target (several turns each) | Round | – |
| One X01 game to zero | Leg | – |
| A played game | Game | session |
| What's left to score | Remaining | Left, Score |
| 3-dart average | Average | 3-dart avg, Avg |
| Share of target hits | Hit rate | – |
| Checkout share (121 form, X01 stats) | Checkouts (n of N) | Success rate, Checkout % |
| Dart limit off | No limit | Off, No dart limit |
| 121 limit setting | Dart limit | Darts per round |
| ATC ring setting | Ring | Hit counts in |
| Halve-It, Shanghai, ATC aim | Target | Targets (as a setting label) |
| Begin a game | Start | Start game |
| Take back the last dart | Undo | Undo last dart |
| Continue a running game | Resume | (no word today) |
| Best figure | Best … / Fewest darts | Highest checkout, Highest turn, Best (darts) |
| Penalty events | Bust, Halved | BUST |
| Checkout as an event (121) | Checkout | Checked out |
| 121 round without checkout | No checkout | – |
| Turn change | Next | Pass to |
| Win / tie | "Anna wins", "Anna and Ben tie" everywhere (headline, table, History) | Winner, Winner: X, Tie, Tie: A, B |
| Left unfinished | Abandoned (result of Quit) | – |
| Yourself | Me ("This is me" when setting it) | – |
| Setup title | The game's name | "X01 setup" |

## 7. Variation rules

| Question | Same in every game | Differs, because |
|---|---|---|
| What do I aim at? (I5) | Always the primary item while aiming | Finishing games (X01, 121) aim at a remaining score; hitting games (ATC, Sh, HI) at a target. X01 with double in aims at any double first |
| What do I enter? (I7) | Every dart is entered; a wrong entry is undone | ATC only needs hit/miss and Sh only S/D/T/miss of the round number, because nothing else scores |
| Am I in danger / in with a chance? (I6, I9, I20) | Answered wherever the rules create the risk or chance | HI can halve (I9), Sh can win outright (I9), ATC has final turns (I20), X01 and 121 can finish (I6) |
| How did that turn go? (I11) | Every game, every player, always available | Unit: points, hits, or a penalty |
| Penalty? (I21) | One kind, one treatment | Only X01, 121 (bust) and HI (halved) have one |
| Where are we in the game? (I2) | Every game with rounds or legs | ATC has none; its target is its progress |
| Am I on form? (I14, I15, I16) | One form figure per game, one personal reference | Scoring games use average / checkouts; hitting games use hit rate. Pace (I16) only where a run has a comparable shape: ATC, Sh, HI |
| Who's winning? (I12, I13) | Every multiplayer game | Unit follows the win condition; 121 is a race per round plus rounds won |
| Who starts? (I19) | Shown when it changes | X01 rotates per leg, 121 per round |

## 8. Open points

1. **I14 for X01:** settled: the 3-dart average of this game so far.
2. **Settled:** I15, I16, I25, I30, I37 come from the player profile (source R).
3. **Settled:** highlights are I38: every beginner level, the advanced levels when they happen, and personal bests.
4. **Settled:** X01 compares by finish rule (I1 comparison group) behind the scenes; the profile shows one 3-dart average and one scoring average (I37).

## 9. Carried from the v1.1 review

Setup title and "Start" (6) · Off / No limit (6) · Sessions / Games (6) · solo "Anna wins" (I24 solo meanings) · last turn total (I11, "always" set) · several bust treatments (M9) · ATC stats default filter (M16 comparison group).
