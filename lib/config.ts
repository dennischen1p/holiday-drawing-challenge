// Game settings. Change these if you want to customize the game.

/** Default drawing prompt. The organizer can change it on the page; the saved prompt wins. */
export const DEFAULT_PROMPT = "Draw Senad running the North Pole’s year-end close while the elves panic";

export const GAME_TITLE = "Holiday Drawing Challenge";

/** Only emails ending with this domain can play. */
export const ALLOWED_EMAIL_DOMAIN = "agilebits.com";

/** Bonusly points for the winner. */
export const BONUSLY_AMOUNT = 15;
export const BONUSLY_HASHTAG = "#holidayfun";

export const MAX_NAME_LENGTH = 80;
export const MAX_TITLE_LENGTH = 60;
export const MAX_PROMPT_LENGTH = 200;

/** The server rejects uploads larger than this (Vercel's request limit is 4.5 MB). */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Images are resized in the browser so the longest side is at most this many pixels. */
export const MAX_IMAGE_DIMENSION = 1600;
export const JPEG_QUALITY = 0.85;

/** How often every page checks the server for updates. */
export const POLL_INTERVAL_MS = 4000;
