# Standards

Rules every feature must meet, in every milestone.

## Accessibility (WCAG 2.2 AA) · Prefix `A11Y`

A whole game can be played with only a keyboard or only a screen reader. WCAG success criteria are in brackets.

- **A11Y-01** axe-core reports no violations on any screen, at desktop and phone sizes.
- **A11Y-02** The board is one tab stop. Arrow keys move between squares; Enter or Space selects a piece and then its destination; Escape cancels. [2.1.1]
- **A11Y-03** Every control, including the promotion picker and the Resign confirmation, works with the keyboard, in a logical order. [2.1.1, 2.4.3]
- **A11Y-04** Focus is always clearly visible and never hidden behind other content. [2.4.7, 2.4.11] `[manual]`
- **A11Y-05** A text box accepts moves in algebraic notation (`e4`, `Nf3`, `O-O`, `exd5`, `e8=Q`). `nf3` and `0-0` are understood as `Nf3` and `O-O`. A small `b` means the b-pawn when it can make the move (`bxc4`), and otherwise the bishop. Illegal or ambiguous input, including a promotion with no piece named, is explained, and no move is made.
- **A11Y-06** Anything done by dragging can also be done with single taps or clicks. [2.5.7]
- **A11Y-07** Targets are at least 24×24 CSS pixels. [2.5.8]
- **A11Y-08** Each square's accessible name gives its coordinate and contents, such as "e4, white knight" or "d5, empty". [1.3.1, 4.1.2]
- **A11Y-09** Each move is announced in a polite live region in spoken form, such as "Bot played knight to f3, check." [4.1.3]
- **A11Y-10** Check, the end of the game, the result and the rating change are announced. [4.1.3]
- **A11Y-11** The player's clock is announced at 5 minutes, 1 minute, 30 seconds and 10 seconds, never every second, and can be read on demand.
- **A11Y-12** Each screen has its own page title and a logical heading structure. [2.4.2, 1.3.1]
- **A11Y-13** Text contrast is at least 4.5:1; pieces, highlights and focus indicators at least 3:1. [1.4.3, 1.4.11]
- **A11Y-14** Color is never the only signal: legal moves use dots or rings, the last move a marker, check an outline, and a low clock an icon. [1.4.1]
- **A11Y-15** Everything works at 200% zoom. [1.4.4]
- **A11Y-16** Piece animations are off when the system's reduced-motion setting is on.
- **A11Y-17** Sound is never the only cue for anything.
- **A11Y-18** A full game, from New game to Replay, can be completed with only the keyboard. `[manual]`
- **A11Y-19** A full game, from New game to Replay, can be completed with VoiceOver. `[manual]`

The game clock falls under WCAG's "essential" exception for time limits [2.2.1]. Automated tools catch only part of WCAG, so don't call Spar "WCAG compliant" until a full manual review is done.

## Responsive design · Prefix `RESP`

Mobile-first: styles are written for phones first, with larger layouts added on top.

- **RESP-01** Every screen works from 320 CSS pixels wide to desktop, in portrait and landscape, without horizontal scrolling. [1.4.10]
- **RESP-02** Play is one column: the bot, the full-width board (up to 40rem), the player's clock, the move list, then the controls (see the sketch below).
- **RESP-03** On screens wider than they are tall, and at least 480 CSS pixels wide, a panel to the right of the board holds the clock, move list and controls. At least 1100 CSS pixels wide, the bot moves to a column on the left of the board.
- **RESP-04** The whole board and the player's clock are visible without scrolling, and on short screens the board stays large. The rest may need scrolling.
- **RESP-05** Mobile browser toolbars never cut off the layout, and nothing sits under a notch or home indicator.
- **RESP-06** Replay follows the same layout rules as Play.
- **RESP-07** Dragging a piece never scrolls the page.
- **RESP-08** On screens narrower than 600 CSS pixels, the text move box starts collapsed, so the keyboard doesn't cover the board.
- **RESP-09** Where supported, the screen stays awake during a game. `[M6]`
- **RESP-10** A full game, including installing and playing offline, works on a real iPhone in Safari. `[manual]`
- **RESP-11** On wide screens the page is centered, never pushed against the left edge. With room for the bot, board and panel in a row, the board is exactly in the middle of the window; Home, Welcome and the lists are centered cards. `[M6]`

```
┌────────────────────┐
│ Bot                │
│ ┌────────────────┐ │
│ │     board      │ │
│ │  (full width)  │ │
│ └────────────────┘ │
│ Your clock 13:58   │
│ ▸ Moves  2. Nf3    │
│ [ Resign ]         │
└────────────────────┘
```

**Notes:**
- Size the board with `aspect-ratio` and container queries.
- Use `dvh` units and `env(safe-area-inset-*)`.
- Set `touch-action: none` on the board.
- Keep the screen awake with the Screen Wake Lock API.

## Testing

- `eslint-plugin-jsx-a11y` in linting, and axe-core (`@axe-core/playwright`) on every screen.
- Playwright iPhone and Pixel device profiles run the full-game test at phone sizes.
- `[manual]` criteria are checked by hand before each release that changes a screen.
