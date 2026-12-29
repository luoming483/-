import { GameObjects } from 'phaser';

export default class Counter extends GameObjects.BitmapText {
  constructor(scene, x, y, font, size, color = 0xffffff) {
    super(scene, x, y, font, '0', size);
    this.scene.add.existing(this);
    this.val = 0;
    this.setTint(color);
  }

  setCount(n) {
    this.count = n;
    return this;
  }

  get count() {
    return this.val;
  }

  set count(n) {
    this.val = n;
    this.setText(`${this.val}`);
  }
}
