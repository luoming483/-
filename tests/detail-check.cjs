// Run with node detail-check.cjs <standalone HTML> [--small] [--verbose]
// No app server, generated files, cross-origin requests or persistent browser profile.
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {pathToFileURL} = require('node:url');
const {chromium} = require('playwright-core');
const file = process.argv[2];
if (!file || file.startsWith('--')) throw Error('Pass the game HTML as the first argument');
const small = process.argv.includes('--small');
const verbose = process.argv.includes('--verbose');
const viewport = small ? {width:1000,height:640} : {width:1366,height:768};
const key = 'flow.hotseat.v1';
const names = ['甲', '乙', '丙'];
const colors = ['yellow', 'blue', 'red'];
const actions = /^(投资|完成|收购|启动)$/;

// The new explanatory text can differ from the old captions. Check a distinctive
// game term for each effect, and the starting icon for the six blank captions.
const terms = [
  [/攻击|军力|武力|军事/,'狩猎部落','工厂'],
  [/工业/,'工艺部落','君主立宪','灯塔','远洋码头','重商主义','证券交易所','埃菲尔铁塔'],
  [/贸易/,'贸易民族','城邦共和','护卫舰','资本主义'],
  [/文化/,'虔信民族','修道院','神庙','自由民主','互联网','泰姬陵'],
  [/科技|科学|知识/,'远古贵族','核能发电厂','爱因斯坦','亚里士多德','印刷术','哲学','阿波罗计划'],
  [/农业|收获|收成/,'农业社会','兽力耕作','灌溉','封建制度','吴哥窟','机械化耕作'],
  [/防卫|防御|防守/,'军营','弓箭手','弩兵','长城'],
  [/资源/,'战士','均富经济','成吉思汗','蒸汽机'],
  [/奇观/,'金字塔','君权神授','拉美西斯二世','曼哈顿计划','坦克'],
  [/建筑/,'空中花园','骑士','加农炮','战斗机','喷射战机','查士丁尼一世'],
  [/政体|政府/,'剑士','杰內大清真寺','军事学院','拿破仑','官僚体系'],
  [/部队|军队|军事/,'铁器','约翰列侬','姬路城','城堡'],
  [/领袖|领[导袖]者|领主/,'孔子','计算机'],
  [/牌[堆库]|抽|摸/,'天文学','哥伦布','人造卫星'],
  [/攻击|进攻/,'甘地'],
  [/结束|终局|结算/,'未来']
];
const keywords = new Map(terms.flatMap(([pattern,...cards]) => cards.map(name => [name,pattern])));

function fixture(market,finished=false) {
  return {
    turn:1, age:1, supply:3, finished,
    players:names.map((name,i)=>({name,color:colors[i],resources:4,cards:[]})),
    market:market.map(card=>({card,resources:0,investor:null})),
    deck:finished?[]:['未来']
  };
}

// Use the rendered layout, not text length guesses. Range rectangles reveal
// clipped line boxes even when an inner element has no independent scroll area.
async function inspectContent(element) {
  await document.fonts.ready;
  const anims = element.getAnimations({subtree:true}).filter(a=>a.effect.getComputedTiming().endTime<1200);
  await Promise.allSettled(anims.map(a=>a.finished));
  const problems = [];
  const root = element.getBoundingClientRect();
  const inside = (r,b) => r.left>=b.left-2 && r.top>=b.top-2 && r.right<=b.right+2 && r.bottom<=b.bottom+2;
  if (!inside(root,{left:0,top:0,right:innerWidth,bottom:innerHeight})) problems.push('detail outside viewport');
  const art=element.querySelector('img');
  if (!art) problems.push('illustration missing');
  else {
    await art.decode().catch(()=>problems.push('illustration did not load'));
    const rect=art.getBoundingClientRect();
    if(!art.naturalWidth || !art.naturalHeight || !rect.width || !rect.height)
      problems.push('empty illustration');
    if(!inside(rect,art.parentElement.getBoundingClientRect()))
      problems.push('illustration clipped');
  }
  for (const n of [element,...element.querySelectorAll('h2,[data-testid="effect"],button')]) {
    const label=n===element?'dialog':n.getAttribute('aria-label')||n.tagName;
    const box=n.getBoundingClientRect();
    const style=getComputedStyle(n);
    if (!box.width || !box.height || style.visibility==='hidden' || Number(style.opacity)===0)
      problems.push(label+' is hidden');
    if (!inside(box,root)) problems.push(label+' outside detail');
    if (n.clientWidth && n.scrollWidth>n.clientWidth+2) problems.push(label+' overflows horizontally');
    if (n.clientHeight && n.scrollHeight>n.clientHeight+2) problems.push(label+' overflows vertically');
    if (!n.matches('h2,[data-testid="effect"]')) continue;
    const size=parseFloat(style.fontSize);
    if (size < (n.matches('h2')?24:18)) problems.push(label+' too small: '+size+'px');
    const range=document.createRange();
    range.selectNodeContents(n);
    if ([...range.getClientRects()].some(r=>!inside(r,root))) problems.push(label+' content clipped');
  }
  return {problems, size:getComputedStyle(element.querySelector('[data-testid="effect"]')).fontSize};
}

async function run() {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  try {
    const context = await browser.newContext({viewport,offline:true});
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    const faults=[], checked=new Set(), sizes=new Set();
    page.on('pageerror', e=>faults.push(e.stack || e.message));
    context.on('page', ()=>faults.push('Unexpected additional page'));
    page.on('request', req=>{if (/^https?:/.test(req.url())) faults.push('Remote request '+req.url());});
    const canvas=page.locator('canvas');
    const detail=page.getByTestId('card-detail').and(page.getByRole('dialog'));
    const ready=page.locator('[data-ready="true"]');
    const read=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
    await page.goto(pathToFileURL(resolve(file)).href);
    const cards=await page.locator('#assets').evaluate(el=>JSON.parse(el.textContent)['cards.json']);
    const all=cards.map(c=>c.name);
    assert.equal(all.length,67);
    assert.equal(new Set(all).size,67);
    assert.deepEqual(all.filter(n=>!keywords.has(n)),[],'Missing effect checks');
    const ordinary=all.filter(name=>name!=='未来');

    async function load(state) {
      await page.evaluate(([key,state])=>localStorage.setItem(key,JSON.stringify(state)),[key,state]);
      await page.reload();
      await canvas.waitFor();
      if (state.finished) {
        const results=page.getByRole('dialog').filter({hasText:'总分'});
        await results.getByRole('button',{name:'确定',exact:true}).click();
        await results.waitFor({state:'hidden'});
      } else await ready.waitFor();
      assert.equal(await canvas.count(),1);
      assert.equal((await read()).finished,state.finished);
    }
    async function preview(name,x,y,expectedAction) {
      const before=await read();
      const box=await canvas.boundingBox();
      await page.mouse.click(box.x+x*box.width/1024,box.y+y*box.height/768);
      await detail.waitFor();
      const h2=detail.locator('h2');
      const effect=detail.getByTestId('effect');
      await h2.waitFor();
      await effect.waitFor({state:'attached'});
      assert.equal((await h2.innerText()).trim(),name,'Wrong card preview');
      const description=(await effect.innerText()).trim();
      if (description.length<3 || /undefined|null|NaN|\[object Object\]|�/.test(description))
        faults.push(name+' invalid effect '+description);
      if(!keywords.get(name).test(description)) faults.push(name+' missing '+keywords.get(name)+' in '+description);
      const {problems,size}=await detail.evaluate(inspectContent);
      sizes.add(size);
      problems.forEach(p=>faults.push(name+' '+p));
      if (expectedAction) {
        const button=detail.getByRole('button',{name:expectedAction,exact:true});
        assert.ok(await button.isVisible() && await button.isEnabled(),name+' expected '+expectedAction);
      } else {
        const action=detail.getByRole('button',{name:actions});
        assert.equal(await action.count(),0,'Finished game still allows actions');
      }
      await detail.getByRole('button',{name:'关闭',exact:true}).click();
      await detail.waitFor({state:'hidden'});
      if (!before.finished) await ready.waitFor();
      assert.equal(await page.getByRole('dialog').count(),0);
      assert.deepEqual(await read(),before,name+' preview altered save');
      assert.equal((await page.getByTestId('current-player').innerText()).trim(),names[0]);
      assert.equal((await page.getByTestId('turn').innerText()).replace(/\s/g,''),'第1回合');
      if (verbose) console.log(name,size,description);
      checked.add(name);
    }
    const x=i=>125+i*772/5;
    for(let start=0;start<ordinary.length;start+=5) {
      const group=ordinary.slice(start,start+5);
      const market=[...group,...ordinary.filter(n=>!group.includes(n))].slice(0,5);
      await load(fixture(market));
      for(const [i,name] of group.entries()) await preview(name,x(i),159,'投资');
      console.log('Checked '+checked.size+'/67',group.join('、'));
    }
    await load(fixture(['未来',...ordinary.slice(0,4)],true));
    await preview('未来',x(0),159,null);
    assert.equal(checked.size,67);

    // The same detail component must keep the original context-sensitive actions.
    const alternate=fixture(['军营','兽力耕作','战士','孔子','金字塔']);
    alternate.players[0].cards=['拉美西斯二世'];
    for (const i of [0,1]) Object.assign(alternate.market[i],{investor:names[i],resources:1});
    await load(alternate);
    await preview('军营',x(0),159,'完成');
    await preview('兽力耕作',x(1),159,'收购');
    await preview('拉美西斯二世',740,630,'启动');
    assert.equal(context.pages().length,1);
    assert.deepEqual(faults,[]);
    console.log('PASS 67/67, one offline tab, unchanged saves, all 4 actions, layout',viewport,'effect fonts',Array.from(sizes));
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
