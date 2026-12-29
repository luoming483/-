import { GameObjects } from 'phaser';

export default class Token extends GameObjects.Image {
  constructor(scene, x, y, name) {
    super(scene, x, y, 'token', name);
    this.scene.add.existing(this);
  }
}
