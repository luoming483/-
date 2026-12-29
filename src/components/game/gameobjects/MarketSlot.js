import { Card } from './Card';
import Counter from './Counter';
import ResourceToken from './ResourceToken';

export class MarketSlot {
  constructor(scene, x, y) {
    this.x = x;
    this.y = y;

    /** @type {Card} */
    this.card;

    /** @type {import('./PlayerState.js').default} */
    this.investor;

    // 投资价格
    new ResourceToken(scene, x - 28, y + Card.HEIGHT / 2 + 26);
    this.resources = new Counter(scene, x + 20, y + Card.HEIGHT / 2 + 24, 'vcr', 20).setOrigin(0.5);
  }
}
