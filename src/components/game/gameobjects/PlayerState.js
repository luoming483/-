export default class PlayerState {
  constructor(name, color) {
    /** @type {String} */
    this.name = name;

    /** @type {String} */
    this.color = color;

    /** @type {import('./Counter').default} */
    this.resources;

    /** @type {import('./Card').Card[]} */
    this.cards = [];

    /** @type {Object<String, Number>} */
    this.tokens = this.getTokenCount();
  }

  get defenseBuff() {
    return this.getTopCard('leader')?.effect?.type === 'defense buff';
  }

  get attackBuff() {
    return this.getTopCard('leader')?.effect?.type === 'attack buff';
  }

  addCard(card) {
    card.owner = this;
    this.cards.push(card);
    card.setDepth(this.cards.length);
    this.tokens = this.getTokenCount();
    return this;
  }

  removeCard(card) {
    card.owner = undefined;
    card.setVisible(false);
    this.cards = this.cards.filter((item) => item !== card);
    this.cards.forEach((item, i) => item.setDepth(i + 1));
    this.tokens = this.getTokenCount();
    return this;
  }

  getTokenCount(skipTemporay = false) {
    const tokens = {
      culture: 0,
      trade: 0,
      science: 0,
      industry: 0,
      harvest: 0,
      attack: 0,
      defense: 0,
    };

    for (const card of this.cards) {
      for (const token in tokens) tokens[token] += card[token];
    }

    const tokenBuff = [];
    for (const cardType of ['government', 'construction', 'military', 'knowledge', 'leader']) {
      const topCard = this.getTopCard(cardType);
      if (!topCard) continue;

      const cardEffect = topCard.effect;
      if (!cardEffect) continue;

      if (cardEffect.type !== 'token buff') continue;

      // 先执行永久效果，再执行临时效果
      if (cardEffect.timing === 'permanent') {
        tokenBuff.unshift(cardEffect);
      } else if (cardEffect.timing === 'temporary' && !skipTemporay) {
        tokenBuff.push(cardEffect);
      }
    }

    for (const cardEffect of tokenBuff) {
      if (cardEffect.tokens) {
        // 1）直接加成
        for (const token in cardEffect.tokens) {
          tokens[token] += cardEffect.tokens[token];
        }
      } else if (cardEffect.cards) {
        // 2）通过卡牌加成
        let count = Math.min(...cardEffect.cards.map((cardType) => this.countCard(cardType)));
        tokens[cardEffect.token] += Math.floor(count * cardEffect.ratio);
      } else {
        // 3) 通过符号加成
        let count = Math.min(...cardEffect.icons.map((icon) => tokens[icon]));
        tokens[cardEffect.token] += Math.floor(count * cardEffect.ratio);
      }
    }

    return tokens;
  }

  getTopCard(type) {
    return this.cards.findLast((card) => card.type === type);
  }

  getCard(cardName) {
    return this.cards.find((card) => card.name === cardName);
  }

  getCards(type) {
    return this.cards.filter((card) => card.type === type);
  }

  countCard(type) {
    return this.cards.filter((card) => card.type === type).length;
  }
}
