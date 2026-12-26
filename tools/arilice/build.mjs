// one source, two pages: a stand-alone page (artifact) and the site page (reads the site's own tokens and fonts)
import fs from 'node:fs'; const r = f => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const js = ['art', 'kinds', 'pairs', 'worlds', 'songs', 'voice', 'audio', 'feel', 'save', 'share', 'link', 'game'].map(f => r(`src/${f}.js`).trimEnd()).join('\n\n'), mark = 'data:image/svg+xml;base64,' + Buffer.from(r('build/mark.svg')).toString('base64');
const TOKENS = '<link rel="stylesheet" href="/tokens.css">\n', page = (head, alone) => r('src/index.html').replace(TOKENS, alone ? '' : TOKENS).replace('<!--HEAD-->', () => head).replace('<!--MARK-->', () => mark).replace('/*SCRIPT*/', () => js);
const font = f => fs.readFileSync(new URL(`build/${f}.woff2`, import.meta.url)).toString('base64');
const T = { bg: '#08091A', fg: '#E4E3F5', 'fg-muted': '#8D8CB0', mint: '#45E0A8', violet: '#8B5CF6', tangerine: '#FF9300', firetruck: '#F5232B', aqua: '#00A2FF', strawberry: '#FF2F92', magnesium: '#DCDCE4' };
const desc = 'A Christmas music game for iPhone. Alice falls through an orange Wonderland, Ariel swims up through a mauve sea, and every catch plays the next note of a carol.';
fs.mkdirSync(new URL('dist/site/arilice', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('dist/arilice.html', import.meta.url), page(`<meta name="claude:search" content="A Christmas music game for a phone, played with one thumb. Alice falls down an orange rabbit hole catching clementines and Ariel swims up a mauve sea catching pearls; every catch plays the next note of a carol and lights a bulb on a shared tree. Two players can share one phone. Dark, illustrated, almost no words.">
<style>
:root { ${Object.entries(T).map(([k, v]) => `--${k}: ${v};`).join(' ')} }
@font-face { font-family: 'Space Grotesk'; font-weight: 300 700; src: url(data:font/woff2;base64,${font('display')}) format('woff2'); }
@font-face { font-family: 'JetBrains Mono'; font-weight: 100 800; src: url(data:font/woff2;base64,${font('mono')}) format('woff2'); }
</style>`, true));
fs.writeFileSync(new URL('dist/site/arilice/index.html', import.meta.url), page(`<meta name="description" content="${desc}">
<meta name="robots" content="noindex, nofollow">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src https://vfvxfjjlkvobzssavias.supabase.co wss://vfvxfjjlkvobzssavias.supabase.co; base-uri 'none'; form-action 'none'">
<meta property="og:type" content="website">
<meta property="og:url" content="https://thebonhomme.com/arilice/">
<meta property="og:title" content="Arilice">
<meta property="og:description" content="Joyeux Noël">
<meta property="og:image" content="https://thebonhomme.com/arilice/card.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A girl in an orange dress and a mauve mermaid beside a lit Christmas tree and its reflection under the sea.">
<link rel="icon" type="image/svg+xml" href="/assets/brand/bonhomme-favicon.svg">
<link rel="apple-touch-icon" href="/arilice/icon.png">
<link rel="preload" as="font" type="font/woff2" href="/assets/fonts/space-grotesk-latin.woff2" crossorigin>`));
for (const f of ['dist/arilice.html', 'dist/site/arilice/index.html']) console.log(f, fs.statSync(new URL(f, import.meta.url)).size);
