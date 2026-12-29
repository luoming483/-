import {loadAssets, saveGame} from '../../../local';
import BaseScene from '../gameobjects/BaseScene';
import { Card } from '../gameobjects/Card';
import { useGameResultsDialog } from '../dialogs';
import PlayerState from '../gameobjects/PlayerState';
import GameView from '../gameobjects/GameView';
import GameAction from '../gameobjects/GameAction';

export default class GameScene extends BaseScene {
  constructor() {
    super('Game');
    this.speed = 260;
    this.ready = false;
    this.previewOpen = false;
    this.saved = true;
  }

  init() {
    const state = this.registry.get('snapshot');
    this.notify = this.registry.get('notify');
    this.players = state.players.map(p=>new PlayerState(p.name,p.color));
    this.age = state.age;
    this.turn = state.turn;
    this.gameOver = state.finished;
    this.last = state.last || '';
    this.current = this.players[(this.turn-1)%3];
    this.local = this.current;
    this.player = this.current;
  }

  preload() {
    loadAssets(this);
  }

  create() {
    this.view = new GameView(this);
    this.operation = new GameAction(this);
    this.prompt = this.add.text(512,410,'',{
      fontFamily:'Microsoft YaHei, sans-serif',fontSize:'24px',fontStyle:'bold',
      backgroundColor:'#12243af2',color:'#fff5d7',padding:{x:32,y:14},
    }).setOrigin(.5).setAlpha(0).setDepth(75);
    // The rail is laid out by Vue after the first state update. Wait for
    // Phaser's first frame and align hit testing before enabling actions.
    this.publish();
    this.events.once('postupdate', () => {
      requestAnimationFrame(() => {
        if (!this.sys?.isActive()) return;
        this.scale.getParentBounds();
        this.scale.refresh();
        this.ready = !this.gameOver;
        this.operation.setActionInputs();
        this.commit();
        if (this.gameOver) this.showGameResult();
      });
    });
  }

  publish() {
    if (!this.operation) return;
    const ready = this.ready && !this.operation._lock && !this.gameOver && !this.previewOpen;
    this.notify({
      turn:this.turn, age:this.age, current:this.current.name, viewing:this.view.player.name,
      ready, finished:this.gameOver, saved:this.saved, last:this.last, preview:this.previewOpen,
      players:this.players.map(p=>({
        name:p.name, color:p.color, resources:p.resources.count,
        investment:this.view.getMarketSlotByPlayer(p.name)?.card?.name,
      })),
    });
  }

  commit() {
    const {deck,marketSlots,supply}=this.view;
    this.saved = saveGame({
      turn:this.turn, age:this.age, supply:supply.count, finished:this.gameOver,
      deck:deck.map(c=>c.name), last:this.last,
      players:this.players.map(p=>({
        name:p.name, color:p.color, resources:p.resources.count, cards:p.cards.map(c=>c.name)
      })),
      market:marketSlots.map(s=>({
        card:s.card?.name ?? null, investor:s.investor?.name ?? null,resources:s.resources.count
      })),
    });
    this.publish();
  }

  record(message) {
    if (!this.action) this.action = this.current.name + ' ' + message;
  }

  async invest(playerName, cardName, resources) {
    const player = this.getPlayer(playerName);
    const marketSlot = this.view.getMarketSlotByCard(cardName);

    this.record('投资了「'+cardName+'」 · '+resources+' 资源');
    await this.placePlayerMarkerOnMarket(player, marketSlot);

    await this.transfer(player.resources, marketSlot.resources, resources);
  }

  async harvest(playerName) {
    const player = this.getPlayer(playerName);

    this.record('选择了休息');
    // 从场外补充资源
    await this.transfer(this.view.out, this.view.supply, player.tokens.harvest);

    // 拿走公共区一半资源
    await this.transfer(this.view.supply, player.resources, 'half');

    let diff = this.age - player.resources.count;
    if (diff > 0) {
      // 先从公共区补充资源
      await this.transfer(this.view.supply, player.resources, diff);

      // 如果还不够，则从场外补充
      diff = this.age - player.resources.count;
      if (diff > 0) {
        await this.transfer(this.view.out, player.resources, diff);
      }
    }
  }

  async complete(playerName) {
    const player = this.getPlayer(playerName);
    const marketSlot = this.view.getMarketSlotByPlayer(playerName);

    this.record('完成了「'+marketSlot.card.name+'」');
    // 将卡牌上的资源移到公共区
    await this.transfer(marketSlot.resources, this.view.supply, 'all');

    // 获取投资奖励
    await this.getInvestBonus(player, marketSlot.card);

    // 拿回玩家标记
    await this.takeBackPlayerMarker(player, marketSlot);

    // 获取卡牌
    return await this.takeMarketCard(player.name, marketSlot.card.name);
  }

  async snipe(playerName, cardName) {
    const sniper = this.getPlayer(playerName);
    const marketSlot = this.view.getMarketSlotByCard(cardName);
    const investor = marketSlot.investor;

    this.record('收购了「'+cardName+'」');
    // 支付卡牌的投资金额给投资者
    await this.transfer(sniper.resources, investor.resources, marketSlot.resources.count);

    // 投资者拿回玩家标记
    await this.takeBackPlayerMarker(investor, marketSlot);

    // 将卡牌上的金钱转到公共区
    await this.transfer(marketSlot.resources, this.view.supply, 'all');

    // 根据投资者的贸易符号，获取资源
    await this.transfer(this.view.supply, investor.resources, investor.tokens.trade);

    // 收购者拿取卡牌
    return await this.takeMarketCard(sniper.name, cardName);
  }

  async cleanup() {
    this.ready = false;
    this.publish();
    if (!this.gameOver) await this.replenishMarket();
    if (!this.gameOver) await this.ageCheck();
    if (!this.gameOver) await this.replenishMarket();
    this.last = this.action || '';
    this.action = null;
    if (!this.gameOver) {
      this.turn++;
      this.current = this.players[(this.turn-1)%3];
      this.local = this.current;
      this.player = this.current;
      this.view.player = this.current;
      this.ready = true;
    } else {
      this.view.player = this.current;
    }
    this.operation.setActionInputs();
    this.commit();
    if (this.gameOver) this.showGameResult();
  }

  async activateCard(cardName) {
    this.record('启动了「'+cardName+'」');
    const details = this.cache.json.get('cards');
    const bg = this.add
      .rectangle(0, 0, this.game.config.width, this.game.config.height, 0, 0.7)
      .setOrigin(0)
      .setDepth(100);
    const card = new Card(
      this,
      this.game.config.width / 2,
      this.game.config.height / 2,
      details.find((detail) => detail.name === cardName),
    )
      .setAlpha(0)
      .setDepth(100);
    return this.playTween({
      targets: card,
      scale: 1.2,
      alpha: 1,
      duration: 280,
      hold: 650,
      yoyo: true,
      onStart: () => {
        card.setAngle(card.displayAngle);
      },
      onComplete: () => {
        card.destroy();
        bg.destroy();
      },
    });
  }

  omega() {
    this.gameOver = true;
  }

  async gainResources(playerName, provider, resources) {
    const player = this.getPlayer(playerName);
    const origin = provider === 'out' ? this.view.out : this.view.supply;
    await this.transfer(origin, player.resources, resources);
  }

  async transferToSupply(playerName, resources) {
    return this.transfer(this.getPlayer(playerName).resources, this.view.supply, resources);
  }

  async communism() {
    await Promise.all(this.players.map(p=>this.transfer(p.resources,this.view.supply,'all')));
    const amount = Math.floor(this.view.supply.count/this.players.length);
    await Promise.all(this.players.map(p=>this.transfer(this.view.supply,p.resources,amount)));
  }

  async takeDeckCard(playerName) {
    const card = await this.draw();
    if (card) await this.addCardToPlayer(this.getPlayer(playerName),card);
    return card;
  }

  async takeMarketCard(playerName, cardName) {
    const player = this.getPlayer(playerName);
    const marketSlot = this.view.getMarketSlotByCard(cardName);
    const card = marketSlot.card;
    marketSlot.card = undefined;
    await this.addCardToPlayer(player, card);
    return card;
  }

  async plunderResources(attacker, defender, resources) {
    await this.transfer(this.getPlayer(defender).resources, this.getPlayer(attacker).resources, resources);
  }

  async getInvestBonus(player, card) {
    const token = {
      government: 'culture',
      leader: 'culture',
      military: 'science',
      knowledge: 'science',
      construction: 'industry',
      wonder: 'industry',
    }[card.type];
    const bonus = player.tokens[token];

    await this.transfer(this.view.supply, player.resources, bonus);
  }

  async placePlayerMarkerOnMarket(player, slot) {
    return this.playTween({
      targets: this.view.playerMarkers.getChild(player.name),
      x: slot.x,
      y: slot.y - 32,
      duration: this.speed,
      onComplete: (tween, [target]) => {
        slot.investor = player;
        target.setInvesting(true);
      },
    });
  }

  async takeBackPlayerMarker(player, slot) {
    const marker = this.view.playerMarkers.getChild(player.name);
    return this.playTween({
      targets: marker,
      x: marker.initPosition.x,
      y: marker.initPosition.y,
      duration: this.speed,
      onComplete: () => {
        slot.investor = undefined;
        marker.setInvesting(false);
      },
    });
  }

  async transfer(origin, target, amount) {
    if (amount === 'all') {
      amount = origin.count;
    } else if (amount === 'half') {
      amount = origin.count - Math.ceil(origin.count / 2);
    } else {
      amount = Math.min(origin.count, amount);
    }

    if (amount === 0) return;

    await Promise.all([this.updateCounter(origin, -amount), this.updateCounter(target, amount)]);
  }

  async replenishMarket() {
    const marketSlots = this.view.getIdleMarketSlot();
    if (marketSlots.length === 0) return;

    await this.showPrompt('补充市场');

    for (let marketSlot of marketSlots) {
      if (this.gameOver) return;
      const card = await this.draw();
      if (!card) return;

      await this.playTween({
        targets: card,
        x: marketSlot.x,
        y: marketSlot.y,
        duration: this.speed,
        onComplete: () => {
          marketSlot.card = card;
          card.owner = marketSlot;
        },
      });
    }
  }

  async ageCheck() {
    const marketSlots = this.view.getOutdatedMarketSlot(this.age);
    if (marketSlots.length === 0) return;

    await this.showPrompt('时代更替');

    const tweens = [];
    for (const marketSlot of marketSlots) {
      tweens.push(
        this.playTween({
          targets: marketSlot.card,
          x: this.view.out.x,
          y: this.view.out.y,
          duration: this.speed,
          onComplete: () => {
            marketSlot.card.owner = undefined;
            marketSlot.card = undefined;
          },
        }),
      );
    }
    await Promise.all(tweens);
  }

  async addCardToPlayer(player, card) {
    const leader = player.getTopCard('leader');
    if (card.type === 'leader' && leader) await this.removePlayerCard(player.name,leader.name);
    const slot = this.view.topCardPlaceholders.getChild(card.type);
    const dest = slot || this.view.cardCounters.getChild(card.type);
    card.setDepth(85);
    await this.playTween({targets:card,x:dest.x,y:dest.y,scale:slot?card.scaleX:0,duration:this.speed});
    card.reset();
    player.addCard(card);
    this.view.updatePlayerView();
  }

  async removePlayerCard(playerName,cardName) {
    const player = this.getPlayer(playerName);
    const card = player.getCard(cardName);
    if (!card) return;
    if (card.visible) await this.playTween({targets:card,x:this.view.out.x,y:this.view.out.y,duration:this.speed});
    player.removeCard(card);
    card.setVisible(false);
    this.view.updatePlayerView();
  }

  async draw() {
    const card=this.view.deck.pop();
    if (!card) {this.omega();return;}
    this.age = Math.max(this.age,this.getCardAgeValue(card) || 0);
    card.setDepth(85);
    this.view.deckCounter.count=this.view.deck.length;
    await this.playTween({
      targets:card, scaleX:0, duration:140,yoyo:true,
      onYoyo:()=>card.showFace(),
    });
    card.reset().setDepth(0);
    if (card.name==='未来' || this.view.deck.length===0) this.omega();
    return card;
  }

  async showPrompt(message) {
    await this.playTween({targets:this.prompt.setText(message),alpha:1,duration:135,yoyo:true,hold:190});
  }

  async updateCounter(counter, number) {
    const text = this.add
      .bitmapText(counter.x, counter.y - 30, 'vcr', number >= 0 ? `+${number}` : `${number}`, 50)
      .setTint(number >= 0 ? 0x00ff00 : 0xff0000)
      .setVisible(counter.visible);

    await this.playTween({
      targets: text,
      y: '-=40',
      alpha: 0,
      duration: 280,
      onStart: () => {
        counter.count += number;
      },
    });

    text.destroy();
  }

  getCardAgeValue(card) {
    return { A: 0, I: 1, II: 2, III: 3, IV: 4, V: 5 }[card.age];
  }

  async playTween(...tweens) {
    this.operation.lock();
    try { await super.playTween(...tweens); } finally { this.operation.unlock(); }
  }

  showGameResult() {
    const results = Object.create(null);
    for (const player of this.players) {
      const result = { name: player.name };

      const tokens = player.getTokenCount(true);

      // 计算文化符号
      let others = 0;
      for (const token of ['culture', 'trade', 'science', 'industry', 'harvest', 'attack', 'defense']) {
        result[token] = tokens[token];
        if (token !== 'culture') others += tokens[token];
      }

      // 每任意两个其他符号视为一个文化符号
      others = Math.floor(others / 2);
      result.others = others;

      // 计算omega效果的卡牌
      let omega = 0;
      for (const card of player.cards) {
        if (!card.effect) continue;

        if (card.effect.timing !== 'omega') continue;

        // 1）直接加成
        if (card.effect.tokens) {
          for (const token in card.effect.tokens) {
            omega += card.effect.tokens[token];
          }
        }

        // 2）通过卡牌加成
        if (card.effect.cards) {
          let count = Math.min(...card.effect.cards.map((cardType) => player.countCard(cardType)));
          omega += Math.floor(count * card.effect.ratio);
        }

        // 3) 通过符号加成
        if (card.effect.icons) {
          let count = Math.min(...card.effect.icons.map((icon) => tokens[icon]));
          omega += Math.floor(count * card.effect.ratio);
        }
      }

      result.omega = omega;

      result.total = tokens.culture + others + omega;

      results[player.name] = result;
    }

    return useGameResultsDialog(
      this,
      this.players.map((player) => results[player.name]),
    );
  }

  getPlayer(playerName) {
    return this.players.find((player) => player.name === playerName);
  }
}
