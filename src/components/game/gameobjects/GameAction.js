import { useAttackDialog, useCardInfoDialog, useDialog, useInvestDialog } from '../dialogs';
import Button from './Button';
import { Card } from './Card';
import { MarketSlot } from './MarketSlot';

export default class GameAction {
  constructor(scene) {
    this.scene = scene;
    this.view = scene.view;
    this._lock = 0;
    this.commonInputs = [];
    this.createInteractive();
    this.setActionInputs();
  }

  // 名牌切换的是查看对象，只有回合结束才能更换操作者。
  get player() {
    return this.scene.current;
  }

  get marker() {
    return this.view.playerMarkers.getChild(this.player.name);
  }

  get canAct() {
    return this._lock === 0 && this.scene.ready && !this.scene.gameOver && this.view.player === this.player;
  }

  get canInspect() {
    return this._lock === 0 && (this.scene.ready || this.scene.gameOver) && !this.scene.previewOpen && !this.marker.dragging;
  }

  createInteractive() {
    this.scene.input.topOnly = true;
    // 兼容从保存的局面直接恢复，牌可能已经在市场或玩家面前。
    for (const card of this.view.allCards) {
      card.setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        if (card.owner && this.canInspect) this.previewCard(card);
      });
      this.commonInputs.push(card);
    }

    for (const namecard of this.view.namecards.getChildren()) {
      namecard.setInteractive();
      namecard.on('pointerdown', () => {
        if (this.canInspect) this.view.player = namecard.player;
      });
      this.commonInputs.push(namecard);
    }

    for (const type of this.view.cardTabs.indexes) {
      const tab = this.view.cardTabs.getChild(type);
      tab.setInteractive();
      tab.on('pointerdown', () => {
        if (this.canInspect) this.view.display = type;
      });
      this.commonInputs.push(tab);
    }

    this.view.harvestButton.on('pointerdown', () => this.perform(async () => {
      const confirmed = await useDialog(this.scene, '休息', this.player.name + ' 要休息并补充资源吗？');
      if (confirmed) await this.harvest();
    }));

    for (const marker of this.view.playerMarkers.getChildren()) this.bindMarker(marker);
  }

  previewCard(card) {
    const { scene } = this;
    scene.previewOpen = true;
    scene.publish();
    const { width, height } = scene.game.config;
    const modal = scene.add.rectangle(0, 0, width, height, 0, 0.74).setOrigin(0).setDepth(150).setInteractive();
    const large = new Card(scene, width / 2, height / 2 - 64, card, false);
    large.setInteractive().setScale(1.2).setAngle(large.displayAngle).setDepth(151);
    const buttonY = large.y + large.getBounds().height / 2 + 32;
    let button;
    const close = () => {
      modal.destroy();
      large.destroy();
      button?.destroy();
      help.destroy();
      scene.previewOpen = false;
      scene.publish();
    };
    modal.on('pointerdown', close);
    large.on('pointerdown', close);

    const { label, action, reason } = this.cardAction(card);
    if (action) {
      button = new Button(scene, large.x, buttonY, 96, 32, label, 0xffffff, '#151923').setDepth(152);
      button.setOnClick(() => {
        close();
        this.perform(action);
      });
    }
    const help = scene.add.text(large.x, buttonY + (button ? 43 : 0), [reason, '点击空白处返回'].filter(Boolean).join('  ·  '), {
      fontSize: '18px', color: '#ffffff', fontFamily: 'Microsoft YaHei, sans-serif',
    }).setOrigin(0.5).setDepth(152);
  }

  cardAction(card) {
    if (this.scene.gameOver) return { reason: '本局已结束' };
    if (!this.canAct) return { reason: '正在查看其他玩家的卡牌' };
    if (card.owner instanceof MarketSlot) {
      const slot = card.owner;
      if (slot.investor === this.player) return { label: '完成', action: () => this.complete() };
      if (slot.investor) {
        if (slot.resources.count > this.player.resources.count) return { reason: '资源不足，无法收购' };
        return { label: '收购', action: () => this.snipe(card), reason: '支付 ' + slot.resources.count + ' 资源' };
      }
      if (this.marker.investing) return { reason: '请先完成已有投资' };
      if (this.player.resources.count < 1) return { reason: '投资至少需要 1 资源' };
      return { label: '投资', action: () => this.chooseInvestment(card) };
    }
    if (card.owner !== this.player || card.effect?.timing !== 'turn') return {};
    if (this.player.getTopCard(card.type) !== card) return { reason: '只能启动最上方的卡牌' };
    if (card.effect.price === 'resources' && this.player.resources.count < card.effect.resources) {
      return { reason: '资源不足，无法启动' };
    }
    if (card.effect.price === 'leader' && !this.player.getTopCard('leader')) return { reason: '需要一张领袖牌' };
    if (card.effect.provider === 'market' && !this.marketOptions(card.effect.cards).length) {
      return { reason: '市场暂无可选卡牌' };
    }
    return {
      label: '启动',
      action: async () => {
        await this.activateCard(card, 'turn');
        await this.cleanup();
      },
    };
  }

  bindMarker(marker) {
    marker.setInteractive({ draggable: true, useHandCursor: true });
    marker.on('dragstart', () => {
      if (!this.canAct || marker !== this.marker || marker.investing) return;
      marker.dragging = true;
      marker.setScale(1.5);
      for (const slot of this.view.marketSlots) {
        if (!slot.card || slot.investor) continue;
        slot.card.input.dropZone = true;
        slot.card.glow();
      }
    });
    marker.on('drag', (pointer, dragX, dragY) => {
      if (marker.dragging) marker.setPosition(dragX, dragY);
    });
    marker.on('drop', (pointer, target) => {
      if (marker.dragging) marker.dropCard = target;
    });
    marker.on('dragend', () => {
      if (!marker.dragging) return;
      marker.setScale(1);
      marker.dragging = false;
      const target = marker.dropCard;
      marker.dropCard = null;
      for (const { card } of this.view.marketSlots) {
        if (!card?.input?.dropZone) continue;
        card.input.dropZone = false;
        card.glow(false);
      }
      if (marker !== this.marker || !this.canAct || !target || target.owner?.investor) {
        marker.reset();
        return;
      }
      this.perform(() => this.chooseInvestment(target, marker));
    });
  }

  async chooseInvestment(card, marker) {
    const data = await useInvestDialog(this.scene, this.player.resources.count);
    if (!data) {
      marker?.reset();
      return;
    }
    await this.invest(card, data.resources);
  }

  // 一个完整行动可能连续触发多个弹窗和动画，期间不能再次出手。
  async perform(action) {
    if (!this.canAct || this.scene.previewOpen || this.marker.dragging) return;
    this.lock();
    try {
      await action();
    } finally {
      this.unlock();
    }
  }

  async invest(card, resources) {
    await this.scene.invest(this.player.name, card.name, resources);
    await this.cleanup();
  }

  async complete() {
    const card = await this.scene.complete(this.player.name);
    await this.activateCard(card, 'instant');
    await this.cleanup();
  }

  async harvest() {
    await this.scene.harvest(this.player.name);
    await this.cleanup();
  }

  async snipe(card) {
    await this.scene.snipe(this.player.name, card.name);
    await this.activateCard(card, 'instant');
    await this.cleanup();
  }

  cleanup() {
    return this.scene.cleanup();
  }

  async activateCard(card, timing) {
    if (!card?.effect || card.effect.timing !== timing) return;
    await this.scene.activateCard(card.name);
    const { type, token, ratio, provider } = card.effect;
    switch (type) {
      case 'gain resources':
        return this.scene.gainResources(this.player.name, provider, this.player.tokens[token] * ratio);
      case 'get card':
        return this.getCard(card);
      case 'attack':
      case 'attack all':
        return this.attack(card, type === 'attack all');
      case 'communism':
        return this.scene.communism();
      case 'john lennon':
        return this.johnLennon();
      case 'omega':
        return this.scene.omega();
    }
  }

  marketOptions(types) {
    return this.view.marketSlots
      .filter((slot) => slot.card && !slot.investor && types.includes(slot.card.type))
      .map((slot) => slot.card);
  }

  async getCard(card) {
    const { price, provider, cards, resources } = card.effect;
    let selection;
    if (provider === 'market') {
      selection = await this.selectCard(card.name + ' · 选择卡牌', this.marketOptions(cards));
      if (!selection) return;
    }
    if (price === 'self') {
      await this.scene.removePlayerCard(this.player.name, card.name);
    } else if (price === 'leader') {
      const leader = this.player.getTopCard('leader');
      if (!leader) return;
      await this.scene.removePlayerCard(this.player.name, leader.name);
    } else if (price === 'resources') {
      await this.scene.transferToSupply(this.player.name, resources);
    }
    const next = provider === 'market'
      ? await this.scene.takeMarketCard(this.player.name, selection)
      : await this.scene.takeDeckCard(this.player.name);
    await this.activateCard(next, 'instant');
  }

  async selectCard(title, cards) {
    const details = this.scene.cache.json.get('cards');
    if (!cards.length) return;
    const rows = cards.map((card) => {
      const detail = details.find((item) => item.name === card.name);
      return { ...detail, type: CARD_TYPE_CN[card.type], effect: detail.description || '' };
    });
    return useCardInfoDialog(this.scene, rows, { title });
  }

  async attack(card, all) {
    if (this.player.defenseBuff) {
      await this.scene.activateCard('甘地');
      return;
    }
    const { intent, cards, resource } = card.effect;
    const title = intent === 'plunder resources' ? '掠夺资源' : intent === 'destroy wonder' ? '摧毁奇观'
      : '摧毁' + cards.map((type) => CARD_TYPE_CN[type]).join(' / ');
    const opponents = this.scene.players.filter((player) => player !== this.player).map((player) => ({
      name: player.name,
      power: player.tokens.attack + player.tokens.defense,
      defenseBuff: player.defenseBuff,
    }));
    const targets = await useAttackDialog(this.scene, title, opponents, this.player.tokens.attack, all);
    for (const name of targets) {
      const target = this.scene.getPlayer(name);
      if (intent === 'plunder resources') {
        await this.scene.plunderResources(this.player.name, target.name, resource);
        continue;
      }
      const options = intent === 'destroy wonder'
        ? target.getCards('wonder')
        : cards.map((type) => target.getTopCard(type)).filter(Boolean);
      if (card.name === '喷射战机') {
        for (const item of options) await this.scene.removePlayerCard(target.name, item.name);
      } else if (options.length) {
        const choice = await this.selectCard(title + ' · ' + target.name, options);
        if (choice) await this.scene.removePlayerCard(target.name, choice);
      }
    }
    if (this.player.attackBuff) {
      await this.scene.activateCard('成吉思汗');
      await this.scene.gainResources(this.player.name, 'supply', 2);
    }
  }

  async johnLennon() {
    const military = this.player.getTopCard('military');
    if (!military) {
      const leader = this.player.getTopCard('leader');
      if (leader) await this.scene.removePlayerCard(this.player.name, leader.name);
      return;
    }
    await this.scene.removePlayerCard(this.player.name, military.name);
    const next = await this.scene.takeDeckCard(this.player.name);
    await this.activateCard(next, 'instant');
  }

  lock() {
    this._lock += 1;
    if (this._lock === 1) {
      this.setActionInputs(false);
      this.scene.publish();
    }
  }

  unlock() {
    this._lock = Math.max(0, this._lock - 1);
    if (!this._lock) {
      this.setActionInputs();
      this.scene.publish();
    }
  }

  setActionInputs(enable = true) {
    const inspect = enable && this.canInspect;
    const act = inspect && this.canAct;
    for (const child of this.commonInputs) {
      if (child.input) child.input.enabled = inspect;
    }
    this.view.harvestButton.input.enabled = act;
    this.view.harvestButton.setAlpha(act ? 1 : 0.45);
    this.view.harvestButton.text.setAlpha(act ? 1 : 0.45);
    for (const marker of this.view.playerMarkers.getChildren()) {
      marker.input.enabled = act && marker === this.marker && !marker.investing && this.player.resources.count > 0;
    }
  }
}

const CARD_TYPE_CN = {
  government: '政体',
  construction: '建筑',
  leader: '领袖',
  military: '部队',
  knowledge: '科技',
  wonder: '奇观',
};
