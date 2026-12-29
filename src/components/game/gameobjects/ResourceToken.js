import { GameObjects } from 'phaser';

export default class ResourceToken extends GameObjects.Image {
  constructor(scene, x, y) {
    super(scene, x, y, 'token', 'resource');
    this.scene.add.existing(this);
    this.setTint(0xedc53b);
  }
}
