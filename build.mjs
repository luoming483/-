import { cardText } from './src/components/game/dialogs/cardText.js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { build } from 'vite';
import vue from '@vitejs/plugin-vue';
import Components from 'unplugin-vue-components/vite';
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers';

const root = fileURLToPath(new URL('.', import.meta.url));
const read = (name, encoding) => readFile(resolve(root, name), encoding);
const json = async (name) => JSON.parse((await read('public/assets/' + name, 'utf8')).replace(/^\uFEFF/, ''));

// Use only the assets loaded by the offline game. No server, user data or other files.
const atlas = await json('images/card.json');
const assets = {
  'cards.json': await json('cards.json'),
  'card.json': atlas,
  'token.json': await json('images/token.json'),
};
const names = assets['cards.json'].map(card => card.name);
const missing = names.filter(name => !cardText[name]?.trim());
if (missing.length || names.length !== Object.keys(cardText).length) {
  throw new Error('Card detail texts do not match card data. Missing: ' + missing.join(', '));
}
const files = [
  'images/background.png', 'images/button.png', 'images/icon.png',
  'images/namecard.png', 'images/token.png',
  ...atlas.textures.map(t => 'images/' + t.image),
  'fonts/vcr.png', 'fonts/vcr.xml', 'sounds/switch.ogg',
];
const mime = { png: 'image/png', xml: 'application/xml', ogg: 'audio/ogg' };
for (const file of files) {
  const name = file.split('/').pop();
  const type = mime[name.split('.').pop()];
  if (!type || !/^(images|fonts|sounds)\/[\w.-]+$/.test(file) || name in assets) {
    throw new Error('Unexpected asset path: ' + file);
  }
  assets[name] = [type, await read('public/assets/' + file, 'base64')];
}

// Bundle into memory to avoid wiping any other files in dist/.
const { output } = await build({
  root,
  configFile: false,
  publicDir: false,
  envFile: false,
  plugins: [
    vue(),
    Components({ dts: false, resolvers: [ElementPlusResolver()] }),
  ],
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rollupOptions: {
      input: resolve(root, 'src/main.js'),
      output: { inlineDynamicImports: true },
    },
  },
});
const js = output.find(item => item.type === 'chunk')?.code;
const css = output.find(item => item.fileName.endsWith('.css'))?.source;
if (!js || !css || output.length !== 2) throw new Error('Expected a self-contained JS and CSS bundle.');

const license = (await read('LICENSE', 'utf8')).replace(/\r\n/g, '\n');
const favicon = await read('public/favicon.ico', 'base64');
const data = JSON.stringify(assets).replaceAll('<', '\\u003c');
const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>历史长流 · 本地三人版</title>
<link rel="icon" href="data:image/x-icon;base64,${favicon}">
<!-- ${license} -->
<style>${css.replace(/<\/style/gi, '<\\/style')}</style></head>
<body><div id="app"></div><script type="application/json" id="assets">${data}</script>
<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script></body></html>`;

const target = 'dist/历史长流-本地三人版.html';
await mkdir(resolve(root, 'dist'), { recursive: true });
await writeFile(resolve(root, target), html);
console.log(target);
