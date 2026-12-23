import { CONTACT_ADDRESS, DISCUSSIONS_URL } from './links';

/** When this page last changed. Update it with any change to what the app does with data. */
export const PRIVACY_UPDATED = '23 December 2026';

/** What Chess Nines does and does not do with a visitor's data. Keep in step with the app. */
export function Privacy() {
  return (
    <article className="prose" aria-labelledby="privacy-title">
      <h2 id="privacy-title">Privacy</h2>
      <p className="meta">Last updated {PRIVACY_UPDATED}</p>
      <ul>
        <li>There are no accounts, no analytics and no cookies.</li>
        <li>
          Once the page and its own files have loaded, the app makes no network requests until you
          choose Play online or open a room link, apart from the copy of its own files below.
          Everything else on this page applies to play without a room.
        </li>
        <li>
          So that it can run offline, your browser keeps a copy of the app&apos;s own files (its
          pages, code, pictures and icons) in Cache Storage, and checks for a new version of them
          when you visit. The copy holds no game data and nothing about you; clearing your site data
          removes it.
        </li>
        <li>
          Online play: when you make or join a room, your browser sends the room code, the ruleset
          (for a ruleset you built, its name and settings), your moves, and a secret seat token that
          proves which seat is yours, and the time control the room is made with. That is all: no
          names or accounts. The server keeps the room, which is its ruleset, its moves (with any
          resignations), its time control with each seat's time left after each move and when the
          running clock started (or, under the away control, when a seat's time away began), and its
          seat tokens (two, or three in a 3-player room), so a player who drops can come back; it
          keeps no other copy. It deletes the room and its moves 24 hours after the game ends, or
          after 7 days with no move. Cloudflare handles the connection and sees the IP address of
          each player under its own terms and policies. So that no one can make rooms without end,
          making a room, joining one and looking one up are counted by IP address for one minute
          (Cloudflare keeps the count); the server never stores or logs the address. Your browser
          keeps the room code and your seat token (and the tokens of any seats you gave to the
          computer, which this browser plays) in local storage under the key{' '}
          <code>chess9s.online</code>, one entry per room, removed when the room ends or expires;
          clearing your site data deletes them, and you then cannot take your seat back.
        </li>
        <li>
          A guest game lives only in your own browser, in local storage under the key{' '}
          <code>chess9s.guest</code>. The last game on each other ruleset is kept beside it, under{' '}
          <code>chess9s.guest.</code> and the ruleset&apos;s id. The lessons and puzzles you have
          finished (<code>chess9s.learn</code>, <code>chess9s.puzzles</code>) and whether you chose
          letters on the pieces (<code>chess9s.pieces</code>) are kept the same way. None of it ever
          leaves your device. Clearing your site data deletes it.
        </li>
        <li>
          A ruleset you build with Change ruleset is kept the same way, under the key{' '}
          <code>chess9s.rulesets</code>: its name and settings, on your device. It is sent only if
          you make an online room with it (see Online play above), and clearing your site data
          deletes it. A game played on it also keeps those settings with the saved game. Exporting a
          ruleset saves a file on your device. A share link carries the ruleset after a{' '}
          <code>#</code>, which your browser does not send to the site. An invitation only opens
          your own mail app: we never see the address or the message.
        </li>
        <li>
          Save game record downloads the game as a file on your device: the ruleset, the moves, the
          result and the date (and for a game with a clock, the time control and each seat's time
          left), with no names. Open game record reads a file you pick, on your device. Nothing is
          sent or stored by us. Save board image makes a picture of the board, the result and the
          ruleset in your browser and saves it as a file, or hands it to the share sheet of your
          device, which is your choice; we never receive it.
        </li>
        <li>
          The site is hosted by Cloudflare, which keeps standard request logs (such as IP address,
          time and page requested) under its own policies. We do not receive or use them for
          tracking.
        </li>
        <li>
          Chess Nines collects no personal information from anyone, including children under 13.
        </li>
        <li>
          Because nothing is tracked, the site behaves the same whether or not your browser sends a
          Do Not Track or Global Privacy Control signal.
        </li>
        <li>
          Links to the rules guide and to Suggest a variant open GitHub, whose own privacy statement
          applies there.
        </li>
        <li>
          This page changes only in the public repository, where its history is kept; the date above
          changes with it.
        </li>
      </ul>
      <p>
        Questions:{' '}
        {CONTACT_ADDRESS ? (
          <a href={`mailto:${CONTACT_ADDRESS}`} target="_blank" rel="noopener noreferrer">
            {CONTACT_ADDRESS}
          </a>
        ) : (
          <>
            ask in{' '}
            <a href={DISCUSSIONS_URL} target="_blank" rel="noopener noreferrer">
              Discussions
            </a>{' '}
            (public) until a project email address is published here.
          </>
        )}
      </p>
    </article>
  );
}
