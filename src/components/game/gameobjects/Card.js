import { GameObjects } from 'phaser';

export class Card extends GameObjects.Image {
  static WIDTH = 100;
  static HEIGHT = 150;

  static TYPES = ['government', 'construction', 'military', 'knowledge', 'leader', 'wonder'];

  constructor(scene, x, y, detail, isBack) {
    super(scene, x, y, 'card', isBack ? detail.age : detail.name);
    this.scene.add.existing(this);

    /**
     * 卡牌时代
     * @type {String}
     */
    this.age = detail.age;

    /**
     * 卡牌类型
     * @type {String}
     */
    this.type = detail.type;

    /**
     * 卡牌名称
     * @type {String}
     */
    this.name = detail.name;

    /** @type {import('./PlayerState').PlayerState | import('./MarketSlot').MarketSlot}*/
    this.owner;

    this.effect = detail.effect;

    this.culture = detail.culture || 0;
    this.trade = detail.trade || 0;
    this.harvest = detail.harvest || 0;
    this.science = detail.science || 0;
    this.industry = detail.industry || 0;
    this.attack = detail.attack || 0;
    this.defense = detail.defense || 0;

    /**
     * 是否牌背向上
     * @type {Boolean}
     */
    this.isBack = isBack;

    /**
     * 展示卡牌时的角度，leader跟wonder是横版绘制的，需要旋转90度
     *
     * @type {Number}
     */
    this.displayAngle = this.type === 'leader' || this.type === 'wonder' ? -90 : 0;

    this.setDisplaySize(Card.WIDTH, Card.HEIGHT);
  }

  reset() {
    return this.setAngle(0).setDisplaySize(Card.WIDTH, Card.HEIGHT); // scale == 0.4;
  }

  flip() {
    this.isBack = !this.isBack;
    return this.setFrame(this.isBack ? this.age : this.name);
  }

  showFace() {
    this.isBack = false;
    return this.setFrame(this.name);
  }

  glow(show = true) {
    if (!this.preFX || !this.scene.game.renderer.gl) {
      this.setAlpha(show ? 0.78 : 1);
      return;
    }
    if (show) {
      if (this.glowTween) return;
      const fx = this.preFX.addGlow(0xdce2f1, 4);
      this.glowTween = this.scene.tweens.add({
        targets: fx,
        outerStrength: 2,
        yoyo: true,
        loop: -1,
        ease: 'sine.inout',
      });
    } else {
      this.glowTween?.stop();
      this.glowTween = null;
      this.preFX.clear();
    }
  }
}

export class Placeholder extends GameObjects.Image {
  constructor(scene, x, y, type) {
    super(scene, x, y, 'card', 'placeholder');
    this.scene.add.existing(this);

    this.type = type;

    if (type) {
      this.setTint(0xffffff, this.getCardColor(type), this.getCardColor(type), 0xffffff);
    }

    this.setDisplaySize(Card.WIDTH, Card.HEIGHT);
  }

  getCardColor(type) {
    switch (type) {
      case 'military':
        return 0xc8171e;
      case 'construction':
        return 0xed6d00;
      case 'knowledge':
        return 0x019334;
      case 'government':
        return 0x3a4fa0;
      case 'leader':
        return 0xedc53b;
      case 'wonder':
        return 0x2d2623;
    }
  }
}
