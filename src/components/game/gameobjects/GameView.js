import Phaser from 'phaser';
import { DrawLine, getHorizontal } from './geom';
import { Card, Placeholder } from './Card';
import Counter from './Counter';
import ResourceToken from './ResourceToken';
import { MarketSlot } from './MarketSlot';
import IndexGroup from './IndexGroup';
import NameCard from './NameCard';
import Button from './Button';
import Token from './Token';
import NamedZone from './NamedZone';
import PlayerMarker from './PlayerMarker';
import Icon from './Icon';

export default class GameView {
  COLOR_MAP = {
    blue: 0x13316f,
    red: 0xd31424,
    orange: 0xd76112,
    green: 0x368039,
    yellow: 0xfbd704,
  };

  TOP_CARD_TYPES = ['government', 'construction', 'military', 'knowledge', 'leader'];

  constructor(scene) {
    /** @type {import('../scenes/Game').default} */
    this.scene = scene;

    /** @type {MarketSlot[]} */
    this.marketSlots = [];

    /** @type {import('./PlayerState').default} */
    this._player = this.scene.local;

    this.supply;

    this.out;

    /** @type {Card[]} */
    this.deck = [];

    this.deckCounter;

    /** @type {IndexGroup<NameCard>} */
    this.namecards = new IndexGroup(this.scene);

    /** @type {IndexGroup<NamedZone>} */
    this.cardTabs = new IndexGroup(this.scene);

    /** @type {IndexGroup<Counter>} */
    this.cardCounters = new IndexGroup(this.scene);

    /** @type {IndexGroup<Placeholder>} */
    this.topCardPlaceholders = new IndexGroup(this.scene);

    /** @type {IndexGroup<Counter>} */
    this.tokenCounters = new IndexGroup(this.scene);

    /** @type {IndexGroup<PlayerMarker>} */
    this.playerMarkers = new IndexGroup(this.scene);

    this._display;

    this.create();
  }

  get player() {
    return this._player;
  }

  set player(value) {
    this._player = value;
    this._display = undefined;
    this.cardTabs.getChildren().forEach(c=>c.setVisible(false));
    this.updatePlayerView();
    this.scene.operation?.setActionInputs();
    this.scene.publish();

  }

  get display() {
    return this._display;
  }

  set display(value) {
    if (this._display === value) {
      this._display = undefined; // 相同表示切回顶层卡槽
    } else {
      this._display = value;
    }

    this.cardTabs.getChildren().forEach((child) => child.setVisible(false));
    if (this.display) {
      this.cardTabs.getChild(this.display).setVisible(true, true);
    }

    if (this.scene.cache.audio.exists('switch')) this.scene.sound.play('switch');
    this.updateDisplayCard();
  }

  create() {
    this.scene.add.image(0, 0, 'background').setOrigin(0).setAlpha(0.8, 0.9, 0.7, 0.9);

    this.createPlayerNameCards();
    this.createMarketView();
    this.createPlayerView();
    this.restore(this.scene.registry.get('snapshot'));
  }

  createMarketView() {
    const offsetX = 25;
    const offsetY = 30;
    const width = 972;
    const height = 270;

    // 底板
    this.scene.add.graphics().fillStyle(0, 0.5).fillRoundedRect(offsetX, offsetY, width, height, 10);

    // 卡槽水平基准线
    const base = getHorizontal(offsetX + Card.WIDTH / 2 + 50, offsetY + Card.HEIGHT / 2 + 20, width - 100 - Card.WIDTH);

    const points = Array(this.scene.players.length === 5 ? 6 : 5)
      .fill(0)
      .map(() => new Phaser.Geom.Point());
    Phaser.Actions.PlaceOnLine(points, base);
    for (const point of points) {
      this.marketSlots.push(new MarketSlot(this.scene, point.x, point.y));
    }

    // 牌堆
    this.createDeck(base.x2, base.y2);

    // 分隔线
    const divider = getHorizontal(offsetX + 10, offsetY + 220, width - 20);
    DrawLine(this.scene, divider);

    new ResourceToken(this.scene, width / 2 - 30, divider.y1 + 30).setScale(1.5);
    this.supply = new Counter(this.scene, width / 2 + 30, divider.y1 + 26, 'vcr', 30).setOrigin(0.5);
    this.out = new Counter(this.scene, -300, this.scene.game.config.height / 2, 'vcr', 30).setCount(9999999999999);
  }

  createDeck(x, y) {
    // Input handlers are bound to the complete set, including already dealt cards.
    this.allCards = this.scene.cache.json.get('cards').map(detail=>new Card(this.scene,x,y,detail,true).setVisible(false));
    this.deckCounter = new Counter(this.scene, x, y + 25, 'vcr', 40).setOrigin(.5).setDepth(5);
  }

  restore(state) {
    const lookup = new Map(this.allCards.map(c=>[c.name,c]));
    this.deck = state.deck.map(name=>lookup.get(name).setVisible(true));
    // Deck sits above the backdrop but below the market and player cards.
    this.deck.forEach((card,i)=>card.setDepth(0.01+i/1000));
    this.deckCounter.count = this.deck.length;
    this.supply.count = state.supply;
    state.players.forEach((saved,i)=>{
      const player=this.scene.players[i];
      player.resources.count = saved.resources;
      for (const name of saved.cards) {
        const card=lookup.get(name);
        card.showFace();
        player.addCard(card);
      }
    });
    state.market.forEach((entry,i)=>{
      const slot=this.marketSlots[i];
      if (!entry.card) return;
      const card=lookup.get(entry.card);
      card.showFace();
      card.setPosition(slot.x,slot.y).setVisible(true);
      card.owner=slot;
      slot.card=card;
      slot.resources.count=entry.resources;
      if(entry.investor) {
        slot.investor=this.scene.getPlayer(entry.investor);
        const marker=this.playerMarkers.getChild(entry.investor);
        marker.setPosition(slot.x,slot.y-32);
        marker.setInvesting(true);
      }
    });
    this.updatePlayerView();
  }

  createPlayerNameCards() {
    for (const player of this.scene.players) {
      this.namecards.add(new NameCard(this.scene, 0, 0, player), player.name);
    }

    Phaser.Actions.PlaceOnLine(
      this.namecards.getChildren(),
      new Phaser.Geom.Line(76, 320, 76, 320 + this.scene.players.length * 42),
    );
  }

  createPlayerView() {
    // 底板
    this.scene.add
      .graphics()
      .fillGradientStyle(0, 0, 0xebe7c6, 0xebe7c6, 0.4, 0.4, 1, 1)
      .fillRect(0, this.scene.game.config.height - 240, this.scene.game.config.width, 200);

    // 卡牌计数
    this.createCardCounters();

    // 顶层卡槽
    this.createTopCardSlots();

    // DrawLine(this.scene, getHorizontal(0, this.scene.game.config.height - 40, this.scene.game.config.width));

    // 资源计数
    this.createTokenCounters();

    // 休息按钮
    this.harvestButton = new Button(
      this.scene,
      this.scene.game.config.width - 80,
      this.scene.game.config.height - 64,
      100,
      30,
      '休息',
      0xebe7c6,
    );

    // 玩家token
    this.createPlayerMarkers();
  }

  createCardCounters() {
    const offsetX = 210;
    const offsetY = this.scene.game.config.height - 240;
    const cellWidth = 120;
    const cellHeight = 40;

    // // debug use
    // this.add
    //   .grid(offsetX, offsetY, cellWidth * Card.TYPES.length, cellHeight, cellWidth, cellHeight, 0x0000ff, 0.8)
    //   .setOrigin(0);

    const tokens = [];
    const counters = [];
    const tabs = [];
    for (const type of Card.TYPES) {
      tokens.push(new Token(this.scene, 0, 0, type));

      const counter = new Counter(this.scene, 0, 0, 'vcr', 20).setOrigin(0.5);
      counters.push(counter);
      this.cardCounters.add(counter, type);

      const tab = new NamedZone(this.scene, type, 0, 0, cellWidth - 20, cellHeight).setFillStyle(0x0000ff, 0.5);
      tabs.push(tab);
      this.cardTabs.add(tab, type);
    }

    Phaser.Actions.GridAlign(tokens, {
      x: offsetX,
      y: offsetY,
      width: -1,
      position: Phaser.Display.Align.LEFT_CENTER,
      cellWidth: cellWidth,
      cellHeight: cellHeight,
    });

    Phaser.Actions.GridAlign(counters, {
      x: offsetX - 30,
      y: offsetY,
      width: -1,
      position: Phaser.Display.Align.RIGHT_CENTER,
      cellWidth: cellWidth,
      cellHeight: cellHeight,
    });

    Phaser.Actions.GridAlign(tabs, {
      x: offsetX - 10,
      y: offsetY,
      width: -1,
      position: Phaser.Display.Align.CENTER,
      cellWidth: cellWidth,
      cellHeight: cellHeight,
    });
  }

  createTopCardSlots() {
    const points = Array(this.TOP_CARD_TYPES.length)
      .fill(0)
      .map(() => new Phaser.Geom.Point());
    Phaser.Actions.PlaceOnLine(
      points,
      getHorizontal(
        200 + Card.WIDTH / 2 + 10,
        this.scene.game.config.height - 200 + Card.HEIGHT / 2,
        5 * (20 + Card.WIDTH),
      ),
    );

    for (let i = 0; i < this.TOP_CARD_TYPES.length; i++) {
      const { x, y } = points[i];
      const type = this.TOP_CARD_TYPES[i];
      this.topCardPlaceholders.add(new Placeholder(this.scene, x, y, type), type);
    }
  }

  createTokenCounters() {
    // 符号栏
    this.scene.add
      .rectangle(0, this.scene.game.config.height - 40, this.scene.game.config.width, 40, 0xebe7c6, 1)
      .setOrigin(0);

    const offsetX = 120;

    const types = ['culture', 'trade', 'science', 'industry', 'harvest', 'attack', 'defense'];

    // debug use
    // this.add.grid(offsetX, this.game.config.height - 40, 100 * types.length, 40, 100, 40, 0xff0000, 0.3).setOrigin(0);

    // 图标
    const tokens = [];
    for (let type of types) {
      tokens.push(new Icon(this.scene, 0, 0, type));
    }
    tokens.push(new ResourceToken(this.scene, 0, 0));
    Phaser.Actions.GridAlign(tokens, {
      x: offsetX + 10,
      y: this.scene.game.config.height - 40,
      width: -1,
      position: Phaser.Display.Align.LEFT_CENTER,
      cellWidth: 100,
      cellHeight: 40,
    });

    // 计数器
    const counters = [];
    for (let type of types) {
      const counter = new Counter(this.scene, 0, 0, 'vcr', 20, 0).setOrigin(0.5);
      counters.push(counter);
      this.tokenCounters.add(counter, type);
    }
    // 资源计数
    counters.push(new Counter(this.scene, 0, 0, 'vcr', 20, 0).setOrigin(0.5)); // 占位用
    Phaser.Actions.GridAlign(counters, {
      x: offsetX - 20,
      y: this.scene.game.config.height - 40,
      width: -1,
      position: Phaser.Display.Align.RIGHT_CENTER,
      cellWidth: 100,
      cellHeight: 40,
    });

    // 为每个玩家创建一个资源计数器
    const placeholder = counters[counters.length - 1];
    for (let player of this.scene.players) {
      player.resources = new Counter(this.scene, placeholder.x, placeholder.y, 'vcr', 20, 0)
        .setOrigin(0.5)
        .setVisible(false)
        .setCount(4);
    }
    this.scene.player.resources.setVisible(true);
    placeholder.destroy();
  }

  createPlayerMarkers() {
    for(const player of this.scene.players) {
      this.playerMarkers.add(new PlayerMarker(this.scene,80,670,player.color),player.name);
    }
  }

  updatePlayerView() {
    const active = this.scene.current;
    for(const player of this.scene.players) {
      player.resources.setVisible(player===this.player);
      const marker=this.playerMarkers.getChild(player.name);
      marker.setVisible(marker.investing || (player===active && player===this.player));
      const namecard=this.namecards.getChild(player.name);
      namecard.setScale(player===active?1.15:1).setAlpha(player===this.player?1:0.8);
    }
    this.harvestButton.setVisible(this.player===active && !this.scene.gameOver);
    for(const type of Card.TYPES) this.cardCounters.getChild(type).count=this.player.countCard(type);
    this.updateDisplayCard();
    this.updateTokenCounters();
  }

  updateDisplayCard() {
    this.scene.players.forEach(p=>Phaser.Actions.SetVisible(p.cards,false));

    if (!this.display) {
      // 显示卡牌占位
      Phaser.Actions.SetVisible(this.topCardPlaceholders.getChildren(), true);

      // 展示顶层卡牌
      for (const type of this.TOP_CARD_TYPES) {
        const card=this.player.getTopCard(type);
        if(!card) continue;
        const slot = this.topCardPlaceholders.getChild(card.type);
        if (!slot) continue;
        card.setPosition(slot.x, slot.y).setVisible(true);
      }
    } else {
      // 隐藏卡牌占位
      Phaser.Actions.SetVisible(this.topCardPlaceholders.getChildren(), false);
      const cards = this.player.cards.filter((card) => card.type === this.display).reverse();
      Phaser.Actions.SetVisible(cards, true);

      Phaser.Actions.PlaceOnLine(
        cards,
        new Phaser.Geom.Line(
          Card.WIDTH / 2 + 210,
          this.scene.game.config.height - 210 + 10 + Card.HEIGHT / 2,
          Card.WIDTH / 2 + 210 + (Card.WIDTH + 10) * Math.min(5, cards.length),
          this.scene.game.config.height - 210 + 10 + Card.HEIGHT / 2,
        ),
      );
    }
  }

  updateTokenCounters() {
    for (let token of ['culture', 'trade', 'science', 'industry', 'harvest', 'attack', 'defense']) {
      this.tokenCounters.getChild(token).count = this.player.tokens[token];
    }
  }

  getMarketSlotByCard(cardName) {
    return this.marketSlots.find((slot) => slot.card && slot.card.name === cardName);
  }

  getMarketSlotByPlayer(playerName) {
    return this.marketSlots.find((slot) => slot.investor && slot.investor.name === playerName);
  }

  getIdleMarketSlot() {
    return this.marketSlots.filter((slot) => !slot.card);
  }

  getOutdatedMarketSlot(currentAge) {
    return this.marketSlots.filter((slot) => slot.card && !slot.investor && currentAge - this.getAgeValue(slot.card.age) > 1);
  }

  getAgeValue(age) {
    return { A: 0, I: 1, II: 2, III: 3, IV: 4, V: 5 }[age];
  }
}
