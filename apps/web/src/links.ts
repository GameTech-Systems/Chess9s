/** The public repository. */
export const REPO_URL = 'https://github.com/GameTech-Systems/Chess9s';

/** Where players suggest a variant or report a problem. */
export const DISCUSSIONS_URL = `${REPO_URL}/discussions`;

/** How a ruleset becomes a Candidate and then Official, with the checklist for submissions. */
export const GOVERNANCE_URL = `${REPO_URL}/blob/main/docs/GOVERNANCE.md#submitted-rulesets`;

/** The long-form rules guide (docs/RULES.md), which explains the Chess Nines defaults. */
export const RULES_DOC_URL = `${REPO_URL}/blob/main/docs/RULES.md`;

/** A ruleset's data file in the repository. */
export const rulesetDataUrl = (id: string) => `${REPO_URL}/blob/main/rules/rulesets/${id}.json`;

/** The in-app rules page of a ruleset: a live link that always matches the ruleset's data. */
export const rulesPath = (id: string) => `/rules/${id}`;

/**
 * The project's public contact address (a project address, never a personal one), shown on the
 * privacy page: the owner's choice (ledger I34, D92, 21 Nov 2026). Keep its capitals as written.
 */
export const CONTACT_ADDRESS: string = 'GameTypeBrand@gmail.com';

/** The licenses of the third-party code in the app, written by the build (vite build.license). */
export const LICENSES_PATH = '/third-party-licenses.txt';

/** The rights holder named in NOTICE and TRADEMARKS.md. */
export const RIGHTS_HOLDER = 'Duke Johnson';

/** Where the footer's Feedback link goes: the pinned feedback post (Discussion 106, owner, 22 Nov 2026). */
export const FEEDBACK_URL: string = `${DISCUSSIONS_URL}/106`;

/** The story site (decision D17), and its press page, linked from the footer and the README. */
export const STORY_SITE_URL: string = 'https://chessnines.com';
export const PRESS_URL: string = `${STORY_SITE_URL}/press`;

/** The guided first game (S106): its page, and the offer to open it on the home page and in the Quick Start Guide. */
export const LEARN_PATH = '/learn';
export const LEARN_OFFER = 'Learn by playing (about 3 minutes)';

/** Checkmate puzzles, played like the lessons. */
export const PUZZLES_PATH = '/puzzles';
