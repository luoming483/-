import { GameObjects } from 'phaser';

export default class Icon extends GameObjects.Image {
  static FRAMES = ['attack', 'culture', 'defense', 'harvest', 'industry', 'science', 'trade'];
  constructor(scene, x, y, name) {
    super(scene, x, y, 'icon', Icon.FRAMES.indexOf(name));
    this.scene.add.existing(this);
    this.setScale(0.5);
  }
}
