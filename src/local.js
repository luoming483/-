// All URLs are created inside the page; no local server or network access.
const embedded = JSON.parse(document.getElementById('assets').textContent);
const urls = new Map();
export const details = embedded['cards.json'];
export const colors = ['yellow', 'blue', 'red'];
export function url(file) {
  if (!urls.has(file)) {
    const [type, b64] = embedded[file];
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = binary.charCodeAt(i);
    urls.set(file, URL.createObjectURL(new Blob([bytes], {type})));
  }
  return urls.get(file);
}
export function loadAssets(scene) {
  const {load} = scene;
  scene.cache.json.add('cards', details);
  for(const name of ['background','button','namecard']) load.image(name, url(name+'.png'));
  load.atlas('token', url('token.png'), embedded['token.json']);
  load.multiatlas('card', {textures: embedded['card.json'].textures.map(t=>({...t,image:url(t.image)}))});
  load.spritesheet('icon',url('icon.png'),{frameWidth:64,frameHeight:64});
  load.bitmapFont('vcr',url('vcr.png'),url('vcr.xml'));
  load.audio('switch',url('switch.ogg'));
}

function shuffle(values) {
  const copy = [...values];
  for(let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random()*(i+1));
    [copy[i],copy[j]]=[copy[j],copy[i]];
  }
  return copy;
}
export function deal(names) {
  const group = age => shuffle(details.filter(c=>c.age===age).map(c=>c.name));
  const starters = group('S');
  const deck = ['未来',...['V','IV','III','II','I','A'].flatMap(group)];
  return {
    turn:1, age:0, finished:false, supply:0, deck,
    players:names.map((name,i)=>({name,color:colors[i],resources:4,cards:[starters.pop()]})),
    market:Array.from({length:5},()=>({card:deck.pop(),resources:0,investor:null})),
  };
}

const storageKey='flow.hotseat.v1';
export function readGame() {
  try {
    const data = JSON.parse(localStorage.getItem(storageKey));
    if (!data) return null;
    const check = ok => {if(!ok) throw new Error('无法读取上次的存档');};
    const count = n=>Number.isSafeInteger(n)&&n>=0;
    check(count(data.turn)&&data.turn>=1&&count(data.supply)&&count(data.age)&&data.age<=5);
    check(Array.isArray(data.players)&&data.players.length===3&&Array.isArray(data.market)&&data.market.length===5);
    const names = data.players.map(p=>p.name);
    check(new Set(names).size===3&&names.every(n=>typeof n==='string'&&n.trim()&&n.length<=8));
    const cards=[...data.deck];
    data.players.forEach((p,i)=>{check(p.color===colors[i]&&count(p.resources)&&Array.isArray(p.cards));cards.push(...p.cards);});
    const investors = new Set();
    for(const slot of data.market) {
      check(count(slot.resources)&&(slot.card || data.finished));
      if(slot.card) cards.push(slot.card);
      if(slot.investor) {
        check(names.includes(slot.investor)&&!investors.has(slot.investor)&&slot.card);
        investors.add(slot.investor);
      }
    }
    check(new Set(cards).size===cards.length&&cards.every(name=>details.some(c=>c.name===name)));
    check(data.finished || data.deck[0]==='未来');
    return data;
  } catch {
    return {error:true};
  }
}
export function saveGame(data) {
  try { localStorage.setItem(storageKey, JSON.stringify(data));return true; }
  catch { return false; }
}

