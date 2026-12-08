# Test gaps

Behaviour that works (seen in the browser) but has no automated test, so a refactor could break it unnoticed. Add before bigger changes (make-over, variants).

- X01: undo across turn change / after match win; 3+ players; double-in bust ruling (R12); dart validation in domain.
- ATC: 3-player round completion; undo after reload.
- Stats: first-9 per leg in multi-leg games; attempts in bust turns; "lost leg" test that proves nothing.
- Stats route: unit test.
