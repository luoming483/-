<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { cardText } from './cardText';

const props = defineProps({
  card: {type:Object,required:true},
  image: {type:String,required:true},
  label:String, reason:String, owner:String, price:Number,
  active:Boolean
});
const emit = defineEmits(['done']);
const panel = ref();
const types = {
  government:['政体','#244c86','文化'],
  construction:['建筑','#984508','工业'],
  military:['部队','#912a2c','科技'],
  knowledge:['知识','#216047','科技'],
  leader:['领袖','#795415','文化'],
  wonder:['奇观','#473856','工业'],
};
const tokens = {culture:'文化',trade:'贸易',science:'科技',industry:'工业',harvest:'农业',attack:'攻击',defense:'防御'};
const ages = {S:'起始',A:'远古',I:'时代 Ⅰ',II:'时代 Ⅱ',III:'时代 Ⅲ',IV:'时代 Ⅳ',V:'时代 Ⅴ',未来:'未来'};
const times = {instant:'获得时',turn:'主动启动',permanent:'持续效果',temporary:'临时效果',omega:'终局计分'};
const type = types[props.card.type];
const base = Object.keys(tokens).filter(key=>props.card[key]>0);
const timing = props.card.name==='未来'?'终局触发':times[props.card.effect?.timing] || '起始能力';
const wide = ['leader','wonder'].includes(props.card.type);
const message = computed(()=>cardText[props.card.name] || props.card.description);
let timer;
let outside=false;
function close(ok=false) {
  clearTimeout(timer);
  panel.value?.close();
  emit('done',ok);
}
onMounted(()=>{
  panel.value.showModal();
  panel.value.focus({preventScroll:true});
  if (props.active) timer=setTimeout(()=>close(),Math.max(2500, message.value.length * 100));
});
onUnmounted(()=>clearTimeout(timer));
</script>

<template>
  <dialog ref="panel" data-testid="card-detail" aria-labelledby="card-heading" :style="{'--accent':type[1]}"
    @cancel.prevent="close()" @pointerdown="outside = $event.target === panel"
    @click.self="outside && close()">
    <div class="folio" :class="{wide}">
      <div class="illustration" aria-hidden="true">
        <img :src="image" alt="">
      </div>
      <div class="reading">
        <div class="kind">{{ages[card.age]}}<span>◆</span>{{type[0]}}</div>
        <h2 id="card-heading">{{card.name}}</h2>
        <div class="stats">
          <span>基础符号</span>
          <strong v-for="key in base" :key="key">{{tokens[key]}} +{{card[key]}}</strong>
          <strong v-if="!base.length">无</strong>
        </div>
        <div class="cap">{{timing}}</div>
        <p data-testid="effect">{{message}}</p>
        <p class="bonus" v-if="card.age!=='S' && card.name!=='未来'">投资奖励按{{type[2]}}符号计算</p>
        <div class="foot">
          <div v-if="owner || reason" class="hint">
            <span v-if="owner">{{owner}}<template v-if="price"> · {{price}} 资源</template></span>
            <span v-if="reason">{{reason}}</span>
          </div>
          <div class="actions">
            <button class="back" type="button" @click="close()">{{active?'继续':'关闭'}}</button>
            <button v-if="label" class="go" type="button" @click="close(true)">{{label}}</button>
          </div>
        </div>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
dialog{padding:0;margin:auto;width:min(830px,94vw);max-width:96vw;max-height:94dvh;color:#142338;border:1px solid #d0b37c;background:#fff9eb;border-radius:10px;box-shadow:0 22px 70px #03091169;overscroll-behavior:contain}
dialog::backdrop{background:rgba(7,16,28,.78)}
.folio{display:grid;grid-template-columns:37% 1fr}
.illustration{position:relative;display:grid;place-items:center;background:radial-gradient(ellipse at 50% 30%,#ffffff19,transparent 70%),linear-gradient(160deg,#22334ccc,#0f1a2aee),var(--accent);min-height:406px;overflow:hidden}
.illustration:after{content:"";pointer-events:none;position:absolute;inset:12px;border:1px solid #f0d69f69}
.illustration img{width:76%;height:auto;border-radius:8%;filter:drop-shadow(0 8px 10px #0005)}
.wide .illustration img{transform:rotate(-90deg);width:56%}
.reading{display:flex;flex-direction:column;padding:32px clamp(24px,3vw,40px);border-top:6px solid var(--accent);background:linear-gradient(135deg,#fffdf6,#fcf2d9)}
.kind{display:flex;align-items:center;color:var(--accent);font-weight:650;font-size:17px;letter-spacing:.1em;gap:12px}
.kind span{font-size:9px}
h2{font-size:clamp(30px,3.1vw,38px);line-height:1.35;margin:7px 0 14px;letter-spacing:.04em}
.stats{display:flex;gap:14px;align-items:baseline;flex-wrap:wrap;border-bottom:1px solid #cbb68f;padding-bottom:16px}
.stats span,.bonus,.hint{font-size:16px;color:#645338;line-height:1.6}
.stats strong{font-size:20px}
.cap{font-size:16px;font-weight:bold;margin:20px 0 4px;color:var(--accent)}
p{font-size:clamp(20px,1.72vw,23px);line-height:1.65;margin:0;overflow-wrap:anywhere;font-weight:500}
.bonus{margin-top:10px}
.foot{margin-top:auto;padding-top:20px}
.hint{display:flex;flex-wrap:wrap;gap:0 10px;margin-bottom:10px;overflow-wrap:anywhere}
.actions{display:flex;gap:12px;justify-content:flex-end}
button{font-size:18px;line-height:1.45;font-weight:600;border:1px solid #bba781;border-radius:5px;min-width:104px;padding:9px 20px}
button:focus-visible{outline:3px solid #d18d30;outline-offset:2px}
.back:hover{background:#efe1c3}
.go{color:white;background:var(--accent);border-color:var(--accent);min-width:130px}
.go:hover{filter:brightness(1.17)}
@media(max-height:670px){.reading{padding:19px 28px}.cap{margin-top:12px}.foot{padding-top:14px}.stats{padding-bottom:10px}h2{margin-bottom:8px}.illustration{min-height:370px}}
@media(max-width:680px){
  .folio{display:block}
  .illustration,.wide .illustration{float:right;min-height:0;width:85px;height:120px;margin:20px 16px 0 10px;border-radius:5px}
  .illustration:after{display:none}
  .illustration img{width:85%}
  .wide .illustration img{width:60%}
  .reading{display:block;padding:22px 19px}
  h2{font-size:26px;min-height:72px}
  .stats{clear:both;padding-top:10px}
  .actions button{flex:1;min-width:0;padding:9px 12px}
  p{font-size:19px}
}
</style>
