import { GameObjects } from 'phaser';

export default class PlayerMarker extends GameObjects.Image {
  static STATUS_FREE = 0;
  static STATUS_INVESTING = 1;

  constructor(scene, x, y, color) {
    super(scene, x, y, 'token', `${color}-player`);
    this.scene.add.existing(this);

    this.setDepth(100);
    this.initPosition = { x, y };
    this.dragging = false;
    this.investing = false;
  }

  setInvesting(flag) {
    this.investing = flag;
    // 归还后的操作权限在回合切换完成时统一刷新。
    if (this.investing) this.disableInteractive();
    return this;
  }

  reset() {
    this.setScale(1);
    this.setPosition(this.initPosition.x, this.initPosition.y);
    this.dragging = false;
    if (this.input) this.input.draggable = true;
    return this;
  }
}
