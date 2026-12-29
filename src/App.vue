<script setup>
import { ref, shallowRef, computed, onMounted, nextTick } from 'vue';
import { readGame, deal, colors, url } from './local';
import play from './components/game/main';

const stored = readGame();
const names = ref(stored?.players?.map(p=>p.name) || ['玩家1','玩家2','玩家3']);
const error = ref(stored?.error?'无法读取存档，请开始新的一局。':'');
const board = ref(null);
const playing = ref(false);
const setup = ref(!stored || !!stored.error);
const help = ref(false);
const state = shallowRef(null);
const bg = 'url("'+url('background.png')+'")';
const colorNames = ['黄','蓝','红'];
const cleanNames = computed(()=>names.value.map(n=>n.trim()));
const canExit = computed(()=>state.value?.ready || (state.value?.finished && !state.value?.preview));
const isViewing = computed(()=>state.value?.current !== state.value?.viewing);
const active = computed(()=>state.value?.players.find(p=>p.name===state.value.current));
let game;

async function start(snapshot) {
  if(game) game.destroy(true);
  game=null;
  playing.value=false;
  state.value=null;
  setup.value=false;
  error.value='';
  await nextTick();
  playing.value=true;
  await nextTick();
  game=play(board.value, snapshot, s=>{state.value=s;});
}
function submit() {
  if (cleanNames.value.some(n=>!n)) {error.value='请填好三位玩家的昵称。';return;}
  if(new Set(cleanNames.value.map(n=>n.toLowerCase())).size!==3) {error.value='请给三位玩家取不同的昵称。';return;}
  start(deal(cleanNames.value));
}
function inspect(name) {
  const scene=game?.scene.getScene('Game');
  if(scene?.operation?.canInspect) scene.view.player=scene.getPlayer(name);
}
function openSetup() {
  if (!canExit.value) return;
  error.value='';
  names.value=state.value.players.map(p=>p.name);
  setup.value=true;
}
onMounted(()=>{if(stored && !stored.error)start(stored)});
</script>
<template>
  <main :style="{'--art':bg}" @keydown.esc="help ? help=false : playing && (setup=false)">
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <symbol id="piece" viewBox="0 0 24 28">
        <path fill="currentColor" d="M12 1.3a5.2 5.2 0 0 0-3.5 9L3 12.2c-2 .7-2.7 2.3-1.7 4.1l2.1 3.5 3-2.1-2.6 7.1c-.4 1.1.1 1.9 1.2 1.9h4.8l2.2-5.4 2.2 5.4H19c1.1 0 1.6-.8 1.2-1.9l-2.6-7.1 3 2.1 2.1-3.5c1-1.8.3-3.4-1.7-4.1l-5.5-1.9a5.2 5.2 0 0 0-3.5-9Z"/>
      </symbol>
      <symbol id="temple" viewBox="0 0 54 46" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round">
        <path d="M2 15 27 3l25 12H2ZM5 19h44M5 38h44M1 42h52M9 21v14m4-14v14m10-14v14m8-14v14m10-14v14m4-14v14"/>
        <circle cx="27" cy="10.5" r="1.5"/>
      </symbol>
    </svg>
    <section v-if="playing" class="table" :data-ready="String(!!state?.ready && !setup && !help)">
      <div ref="board" id="board"></div>
      <aside v-if="state" class="rail">
        <div class="mark"><svg><use href="#temple"/></svg>历史长流</div>
        <div class="bar">
          <div class="meta"><span data-testid="turn">第 {{state.turn}} 回合</span><i>◆</i><span>{{['远古','时代 Ⅰ','时代 Ⅱ','时代 Ⅲ','时代 Ⅳ','时代 Ⅴ'][state.age]}}</span></div>
          <div class="actor" aria-live="polite" :key="state.turn">
            <svg :class="active.color"><use href="#piece"/></svg>
            <strong data-testid="current-player">{{state.current}}</strong>
            <small>{{state.finished?'已结算':state.preview?'看牌中':isViewing?'查看中':state.ready?'行动中':'操作中'}}</small>
          </div>
        </div>
        <div class="seats">
          <div class="caption">出手顺序 <span>资源</span></div>
          <button v-for="person in state.players" :key="person.name" :class="{selected:person.name===state.viewing}" @click="inspect(person.name)" :disabled="!canExit" :title="'查看'+person.name+'的卡牌'">
            <svg :class="person.color"><use href="#piece"/></svg>
            <span>{{person.name}}<small>{{person.investment?'投资 · '+person.investment:'暂无投资'}}</small></span>
            <b>{{person.resources}}</b>
          </button>
        </div>
        <p class="last">{{isViewing?'正在查看对方的卡牌，返回后才能行动。':(state.last || '点击市场上的卡牌，选择「投资」开始第一回合。')}}</p>
        <div v-if="isViewing" class="return">
          <span>查看 {{state.viewing}}</span>
          <button :disabled="!canExit" @click="inspect(state.current)">返回当前玩家</button>
        </div>
        <div class="bottom">
          <p :class="{warning:!state.saved}">{{state.saved?'已自动保存到本机':'浏览器无法保存，请勿刷新'}}</p>
          <div class="tools">
            <button v-if="!state.finished" :disabled="!canExit" @click="help=true">玩法</button>
            <button v-else :disabled="!canExit" @click="game.scene.getScene('Game').showGameResult()">查看得分</button>
            <button :disabled="!canExit" @click="openSetup">新开一局</button>
          </div>
        </div>
      </aside>
      <aside v-else class="rail">正在铺设棋盘…</aside>
    </section>
    <section v-if="setup" class="lobby">
      <div class="cover">
        <div class="painting" aria-hidden="true"></div>
        <form class="paper" @submit.prevent="submit">
          <div class="crest"><svg><use href="#temple"/></svg></div>
          <h1>历史长流</h1>
          <p class="sub">三人同屏 · 依次行动</p>
          <div class="fields">
            <label v-for="(c,i) in colors" :key="i">
              <svg :class="c"><use href="#piece"/></svg>
              <input v-model="names[i]" maxlength="8" :aria-label="colorNames[i]+'方昵称'" :placeholder="'玩家'+(i+1)" autocomplete="off" @focus="$event.target.select()" @input="error=''"/>
              <span>{{['先手','第二位','第三位'][i]}}</span>
            </label>
          </div>
          <p class="msg" :class="{invalid:error}">{{error || (playing?'开始新局会替换当前的三人存档。':'昵称可修改，每回合结束后自动换人。')}}</p>
          <button type="submit" class="primary">{{playing?'确认新开一局':'开始游戏'}}</button>
          <button v-if="playing" type="button" class="plain" @click="setup=false">返回当前对局</button>
          <button v-else type="button" class="plain" @click="help=true">查看玩法</button>
        </form>
      </div>
    </section>
    <div v-if="help" class="shade" @click.self="help=false">
      <article class="guide" role="dialog" aria-label="玩法">
        <h2>三人怎么玩</h2>
        <p>黄、蓝、红依次行动。每人每回合选一个行动，结算后把鼠标交给下一位。</p>
        <dl>
          <dt>投资</dt><dd>点上方的牌可放大查看中文详情。选无人投资的牌，点「投资」并放入至少 1 资源。每人只能同时投资一张牌。</dd>
          <dt>完成</dt><dd>下次轮到你时，点有自己棋子的牌，选择「完成」拿走它。</dd>
          <dt>收购</dt><dd>点别人投资的牌，支付同等资源给对方，获得这张牌。</dd>
          <dt>休息</dt><dd>点棋盘右下角的「休息」，按农业符号和公共区的资源结算补给。</dd>
          <dt>启动</dt><dd>点击自己下方带有回合效果的顶牌，满足条件就能发动能力。</dd>
        </dl>
        <p>点名牌可查看对方的牌，再点自己的名字返回。「未来」出现时自动结算，总分最高者获胜。</p>
        <button class="primary" @click="help=false">知道了</button>
      </article>
    </div>
  </main>
</template>
<style src="./table.css"></style>
