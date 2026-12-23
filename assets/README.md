# assets/

Reserved. Nothing in this directory is licensed under the repository's PolyForm license. All art, designs, sound, and media here are **All Rights Reserved** (see ../NOTICE).

Unreleased art and lore never belong in this public repository. Art enters it only when the Owner releases it.

## Released art

`brand/` was released by the Owner on 3 November 2026 for chess9s.com (decision 0024). The web app links to these files; it does not license them.

- `brand/emblem.svg`: the phoenix emblem, a glowing egg with nine feathers on each wing. The logo, and the symbol on the Ting Yang square (i5).
- `brand/favicon.svg`, `brand/favicon-32.png`, `brand/apple-touch-icon.png`: the Sun pawn (from `brand/pieces/src/02_gold_sun.png`) as the site icon, on a midnight blue ground.
- `apps/web/public/apple-touch-icon.png` (a copy of the one above), `icon-192.png`, `icon-512.png` and `favicon.ico`: the same Sun pawn on the dark ground, for home screens, the web app manifest and the `/favicon.ico` request.
- `brand/pieces/`: the five Coast pieces (Light Dragon Head, Sun, Dragon Tail, Moon, Dark Dragon Head) as turned board-game pieces, WebP at 1x (220×382) and 2x (440×764), made from the owner's PNGs in `brand/pieces/src/`. The three Dragon pieces stand on hollow tetrahedral bases that fit over the Center (e5).

- `apps/web/public/share.png`: the link-preview card (1200×630), made from the board, the emblem and the Coast pieces above by the app's own "Save board image" code. Players can save the same kind of card of a game in play.

The game board shows the five Coast pieces from `brand/pieces/` on their tokens, cropped to the orb, the head and wing, or the tail. The six chess pieces on the board are plain silhouettes drawn in code (`apps/web/src/board/pieceArt.tsx`), not files of this directory. A player can switch to lettered discs.
