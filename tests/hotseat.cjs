// node tests/hotseat.cjs [path/to/game.html] [--endgame] [--small] [--drag]
// The browser context is temporary and isolated. Never write the player's own save.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const { resolve, join } = require('node:path');
const { pathToFileURL } = require('node:url');
const args = process.argv.slice(2);
const file = resolve(args.find(a => !a.startsWith('--')) || join(__dirname, '..', '历史长流-本地三人版.html'));
const saveKey = 'flow.hotseat.v1';
const names = ['甲同学', '乙同学', '丙同学'];
const viewport = args.includes('--small') ? {width:1000,height:640} : {width:1366,height:768};
const screenshots=join(__dirname,'..','test-results');
require('node:fs').mkdirSync(screenshots,{recursive:true});
const reportFile = suffix => join(screenshots, 'hotseat-' + (args.includes('--small') ? 'small-' : '') + suffix + '.png');

async function run() {
  const browser = await chromium.launch({channel:'msedge',headless:true});
  const context = await browser.newContext({viewport, offline:true});
  const page = await context.newPage();
  const errors = [];
  context.on('page', () => errors.push('Unexpected extra page'));
  page.on('pageerror', e => { errors.push(e.stack || String(e)); console.error(e); });
  page.on('console', m => { if (m.type()==='error') console.warn('console:', m.text().slice(0,250)); });
  page.on('request', r => { if (/^https?:/.test(r.url())) errors.push('Network: '+r.url()); });
  page.setDefaultTimeout(12000);
  const canvas = page.locator('canvas');
  const current = page.getByTestId('current-player');
  const dialog = page.getByRole('dialog');
  const read = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), saveKey);
  const clickButton = (text, parent=page) => parent.getByRole('button',{name:text,exact:true}).click();
  const clickCanvas = async (x,y) => {
    const box = await canvas.boundingBox();
    assert.ok(box && Math.abs(box.width/box.height-4/3)<0.02, 'Expected 4:3 game board');
    await page.mouse.click(box.x+x*box.width/1024, box.y+y*box.height/768);
  };
  const turn = async n => {
    await canvas.waitFor({state:'visible'});
    await page.waitForFunction(({key,n}) => {
      const state = JSON.parse(localStorage.getItem(key));
      return state && state.turn===n && document.querySelector('[data-ready="true"]')!==null;
    }, {key:saveKey,n});
    const state = await read();
    assert.equal(await canvas.count(),1);
    assert.equal(context.pages().length,1);
    assert.equal((await current.innerText()).trim(),names[(n-1)%3]);
    assert.match((await page.getByTestId('turn').innerText()).replace(/\s+/g,''), new RegExp('第'+n+'回合'));
    assert.equal(state.finished,false);
    assert.deepEqual(state.players.map(p=>p.name),names);
    assert.equal(state.market.length,5);
    assert.deepEqual(errors,[]);
    console.log('Turn',n,await current.innerText(),state.players.map(p=>[p.resources,p.cards.join('/')]));
    return state;
  };
  const slot = (state, name) => state.market.find(s=>s.card===name);
  const marketAction = async name => {
    const index = (await read()).market.findIndex(s=>s.card===name);
    assert.notEqual(index,-1,'Market is missing '+name);
    // Phaser's 5 slots are distributed across a line starting at x=125.
    // Click under the marker so an existing investment does not cover the target.
    await clickCanvas(125 + index*772/5, 159);
    await page.getByText('看牌中',{exact:true}).waitFor();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    if(args.includes('--debug')) await page.screenshot({path:reportFile('preview-'+(await read()).turn)});
    // Displayed card is 1.2 x 250 x 375 px, rotated for wonders/leaders.
    await clickCanvas(512, name==='金字塔' ? 502 : 577);
  };
  const invest = async (name,n) => {
    const before = await read();
    if (args.includes('--drag') && n===2) {
      const box = await canvas.boundingBox();
      const i = before.market.findIndex(s=>s.card===name);
      await page.mouse.move(box.x+80*box.width/1024,box.y+670*box.height/768);
      await page.mouse.down();
      await page.mouse.move(box.x+(125+i*772/5)*box.width/1024,box.y+145*box.height/768,{steps:18});
      await page.mouse.up();
    } else {
      await marketAction(name);
    }
    await dialog.getByText('投资',{exact:true}).waitFor();
    await clickButton('确认',dialog);
    const state = await turn(n+1);
    const actor=(n-1)%3;
    assert.equal(slot(state,name).investor,names[actor]);
    assert.equal(slot(state,name).resources,1);
    assert.equal(state.players[actor].resources,before.players[actor].resources-1);
    return state;
  };
  const reload = async n => {
    const before = await read();
    await page.reload();
    const after = await turn(n);
    for (const key of ['turn','players','deck','market','supply','age','finished'])
      assert.deepEqual(after[key],before[key],'Reload changed '+key);
    console.log('Reload OK at turn',n);
  };

  try {
    await page.goto(pathToFileURL(file).href);
    const inputs = page.getByRole('textbox');
    await inputs.first().waitFor();
    assert.equal(await inputs.count(),3);
    for (let i=0;i<3;i++) {
      assert.equal(await inputs.nth(i).inputValue(),'玩家'+(i+1));
      await inputs.nth(i).fill(names[i]);
    }
    await clickButton('开始游戏');
    const initial = await turn(1);
    assert.deepEqual(initial.players.map(p=>p.resources),[4,4,4]);
    assert.deepEqual(initial.players.map(p=>p.cards.length),[1,1,1]);
    await page.screenshot({path:reportFile('start')});

    // Inspecting a different seat should never let us spend the active seat's turn.
    await page.getByTitle('查看'+names[1]+'的卡牌').click();
    await page.getByText('返回当前玩家').waitFor();
    await clickCanvas(944,704);
    await page.waitForTimeout(150);
    assert.equal(await dialog.count(),0);
    assert.equal((await current.innerText()).trim(),names[0]);
    await page.getByText('返回当前玩家').click();
    await turn(1);

    await invest('军营',1);
    const beforeRest = await invest('兽力耕作',2);
    await clickCanvas(944,704);
    await clickButton('取消',dialog);
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual((await turn(3)).players,beforeRest.players);
    await clickCanvas(944,704);
    await clickButton('确认',dialog);
    await turn(4);
    await reload(4);

    await marketAction('军营');
    const afterA = await turn(5);
    assert.ok(afterA.players[0].cards.includes('军营'));
    assert.equal(slot(afterA,'军营'),undefined);
    assert.equal(slot(afterA,'兽力耕作').investor,names[1]);
    await marketAction('兽力耕作');
    const afterB = await turn(6);
    assert.ok(afterB.players[1].cards.includes('兽力耕作'));
    assert.equal(slot(afterB,'兽力耕作'),undefined);
    assert.ok(afterB.players[1].resources > beforeRest.players[1].resources,'Instant gain not credited to B');
    const afterC = await invest('金字塔',6);
    await marketAction('金字塔');
    const afterSnipe = await turn(8);
    assert.ok(afterSnipe.players[0].cards.includes('金字塔'));
    assert.equal(afterSnipe.players[0].resources,afterC.players[0].resources-1);
    assert.ok(afterSnipe.players[2].resources>afterC.players[2].resources);
    assert.equal(slot(afterSnipe,'金字塔'),undefined);
    await reload(8);
    await page.screenshot({path:reportFile('resumed')});

    if (args.includes('--endgame')) {
      // Shorten this isolated test's deck only. Trigger final scoring using a real move.
      const fixture = await read();
      assert.ok(fixture.deck.includes('未来'));
      fixture.deck = ['未来'];
      fixture.market[0] = {...fixture.market[0],card:'军营',investor:names[1],resources:1};
      fixture.players[0].cards = fixture.players[0].cards.filter(c=>c!=='军营');
      fixture.players[1].resources--;
      await page.evaluate(({key,value})=>localStorage.setItem(key,JSON.stringify(value)),{key:saveKey,value:fixture});
      await page.reload();
      await turn(8);
      await marketAction('军营');
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key))?.finished===true,saveKey);
      const end = await read();
      assert.ok(end.players[1].cards.includes('军营'));
      assert.equal(end.turn,8);
      assert.equal(end.deck.length,0);
      await page.getByText('总分',{exact:true}).first().waitFor();
      for(const name of names) await dialog.getByText(name,{exact:true}).first().waitFor();
      assert.equal(await page.locator('[data-ready="true"]').count(),0);
      await page.screenshot({path:reportFile('finished'),animations:'disabled'});
      await page.reload();
      await page.getByText('总分',{exact:true}).first().waitFor();
      assert.equal((await read()).finished,true);
      console.log('Endgame OK, active turn',end.turn);
    }
    assert.deepEqual(errors,[]);
    assert.equal(context.pages().length,1);
    console.log('PASS single offline tab, three players, moves, turn order and saved state');
  } catch (error) {
    console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,1200));
    console.error('Local save:',await read().catch(()=>null));
    await page.screenshot({path:reportFile('failure')}).catch(()=>{});
    throw error;
  } finally {
    await browser.close();
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
