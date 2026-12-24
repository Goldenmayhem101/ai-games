export const API = 'https://playmadewithai.mannohydra.workers.dev';
const u = n => `https://${n}.mannohydra.workers.dev`;
export const SITES = [
  { key: 'hub', worker: 'playmadewithai', tool: '', name: 'Play Made With AI', h1: 'Games made with AI', color: '#7c5cff',
    intro: 'Find games that people built with AI tools, and submit your own so players can discover it.' },
  { key: 'claude', worker: 'madewithclaude-games', tool: 'Claude', name: 'Made With Claude Games', h1: 'Games made with Claude', color: '#d9772f',
    intro: 'Games whose makers built them with help from Claude or Claude Code.' },
  { key: 'gemini', worker: 'madewithgemini-games', tool: 'Gemini', name: 'Made With Gemini Games', h1: 'Games made with Gemini', color: '#2f7de1',
    intro: 'Games whose makers built them with help from Google Gemini.' },
  { key: 'chatgpt', worker: 'madewithchatgpt-games', tool: 'ChatGPT', name: 'Made With ChatGPT Games', h1: 'Games made with ChatGPT', color: '#119c79',
    intro: 'Games whose makers built them with help from ChatGPT or Codex.' },
  { key: 'tools', worker: 'madewithaitools-games', tool: 'Other', name: 'AI Tool Games', h1: 'Games made with other AI tools', color: '#c2427a',
    intro: 'Games built with Cursor, Copilot, Grok, Replit, Lovable and other AI tools.' }
].map(s => ({ ...s, url: u(s.worker) }));
export const TOOLS = ['Claude', 'Gemini', 'ChatGPT', 'Other'];
// Only real games that are live on their store (checked 24 Dec 2026).
const play = id => `https://play.google.com/store/apps/details?id=${id}`;
export const SEED = [
  { title: 'Tiltrix Gravity Block Puzzle', maker: 'Golden Mayhem Games', tools: ['Claude'], store: 'Google Play', url: play('com.goldenmayhem.tiltrix'), description: 'A block puzzle where gravity can be tilted.' },
  { title: 'Moonhop: Space Orbit Jump', maker: 'Golden Mayhem Games', tools: [], store: 'Google Play', url: play('com.goldenmayhem.moonhop'), description: 'Jump from orbit to orbit through space.' },
  { title: 'Ludo Mayhem: Fair Dice Game', maker: 'Golden Mayhem Games', tools: [], store: 'Google Play', url: play('com.goldenmayhem.ludoradice'), description: 'The classic Ludo board game with fair dice.' }
];
