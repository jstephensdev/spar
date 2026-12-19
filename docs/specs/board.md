# Board

Milestone 1 · Prefix `BOARD`

Show the position and let the player make legal moves by tapping, clicking or dragging. The same board is used, read-only, in replay.

## Acceptance criteria
- **BOARD-01** The board is an 8×8 grid of alternating light and dark squares, with h1 light, and file (a–h) and rank (1–8) coordinates along its edges.
- **BOARD-02** When the player is White, White's pieces start at the bottom. When the player is Black, the board is flipped.
- **BOARD-03** Selecting one of the player's pieces (tap or click) highlights it and marks every legal destination for it.
- **BOARD-04** Selecting a marked destination makes the move.
- **BOARD-05** Selecting the same piece again, or any square that isn't a legal destination, clears the selection. Selecting another of the player's pieces moves the selection to it.
- **BOARD-06** Dragging a piece to a legal destination makes the move. Releasing it anywhere else returns it to its square.
- **BOARD-07** Only legal moves can be made, including castling, en passant and promotion.
- **BOARD-08** The starting and ending squares of the last move are highlighted.
- **BOARD-09** A king in check is highlighted.
- **BOARD-10** Moving a pawn to the last rank opens a picker offering queen, rook, bishop and knight. Choosing one completes the move; cancelling leaves the position unchanged.
- **BOARD-11** When input is disabled (the bot's turn, a finished game, or replay), no piece can be selected or moved.

Keyboard, screen reader and touch rules are in the [standards](../standards.md).

## Out of scope
Premoves, drawing arrows, board themes and other piece sets.

## Notes
- A controlled component: it receives the position (FEN), legal moves, orientation, whether input is enabled and what to highlight, and reports attempted moves through a callback. It holds no game logic.
- Pieces are Spar's own SVG set in `src/board/pieces/`, rendered through one `Piece` component.
- Square colors: light `#e9e4d4`, dark `#7d9474`. Highlight colors need their own contrast check (A11Y-13).
- Build input on pointer events, so mouse, touch and pen share one code path.
- Before the bot exists, a simple two-player harness is enough to exercise every criterion.
