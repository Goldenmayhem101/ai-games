export const API = 'https://playmadewithai.mannohydra.workers.dev';
const u = n => `https://${n}.mannohydra.workers.dev`;
export const SITES = [
  { key: 'hub', worker: 'playmadewithai', tool: '', chip: 'All games', name: 'Play Made With AI', h1: 'Games made with AI', color: '#8b6cff', bg: '#0b0d15', list: 'All games',
    intro: 'Discover games people built with AI, on phones, PC and the web. Made one? Get it seen.' },
  { key: 'claude', worker: 'madewithclaude-games', tool: 'Claude', chip: 'Claude', name: 'Made With Claude Games', h1: 'Games made with Claude', color: '#ee8a4a', bg: '#f6efe4', list: 'The stories',
    intro: 'Games whose makers built them with help from Claude or Claude Code.' },
  { key: 'gemini', worker: 'madewithgemini-games', tool: 'Gemini', chip: 'Gemini', name: 'Made With Gemini Games', h1: 'Games made with Gemini', color: '#4c93ff', bg: '#040718', list: 'Explore the games',
    intro: 'Games whose makers built them with help from Google Gemini.' },
  { key: 'chatgpt', worker: 'madewithchatgpt-games', tool: 'ChatGPT', chip: 'ChatGPT', name: 'Made With ChatGPT Games', h1: 'Games made with ChatGPT', color: '#1fbf95', bg: '#ffffff', list: 'The chart', sort: 'top',
    intro: 'Games whose makers built them with help from ChatGPT or Codex.' },
  { key: 'tools', worker: 'madewithaitools-games', tool: 'Other', chip: 'Other AI', name: 'AI Tool Games', h1: 'Games made with other AI tools', color: '#ef5a9d', bg: '#12031f', list: 'The arcade',
    intro: 'Games built with Cursor, Copilot, Grok, Replit, Lovable and other AI tools.' }
].map(s => ({ ...s, url: u(s.worker) }));
export const TOOLS = ['Claude', 'Gemini', 'ChatGPT', 'Other'];
export const STORES = ['Web browser', 'Google Play', 'App Store', 'Steam', 'itch.io', 'Other'];
export const GENRES = ['Action', 'Arcade', 'Puzzle', 'Strategy', 'RPG', 'Simulation', 'Racing', 'Sports', 'Board & Card', 'Casual', 'Other'];
// Only real games that are live on their store (checked 24 Dec 2026). Pictures are the maker's own store art.
const play = id => `https://play.google.com/store/apps/details?id=${id}`;
const seed = (slug, title, genre, tools, id, description) =>
  ({ slug, title, maker: 'Golden Mayhem Games', genre, tools, store: 'Google Play', url: play(id), description, img: `/img/${slug}.jpg`, likes: 0 });
export const SEED = [
  seed('tiltrix', 'Tiltrix Gravity Block Puzzle', 'Puzzle', ['Claude'], 'com.goldenmayhem.tiltrix', 'A gravity block puzzle with boss battles. Place your blocks, tilt the board, watch everything slide and clear lines.'),
  seed('moonhop', 'Moonhop: Space Orbit Jump', 'Arcade', [], 'com.goldenmayhem.moonhop', 'You are a runaway moon. Tap to leave your orbit and leap to the next world, but time it right or drift into the dark.'),
  seed('ludo-mayhem', 'Ludo Mayhem: Fair Dice Game', 'Board & Card', [], 'com.goldenmayhem.ludoradice', 'Classic Ludo with stunning boards and collectable heroes. Roll the dice, race your pawns home and bump your rivals back.')
];
