import { GameObjects } from 'phaser';

export default class NamedZone extends GameObjects.Zone {
  constructor(scene, name, x, y, width, height, radius) {
    super(scene, x, y, width, height);
    this.scene.add.existing(this);
    this.name = name;
    this.frame = this.scene.add.graphics();
    this.radius = radius;
    this.setLineStyle(4, 0x00ffff);
  }

  static check(zone, name) {
    if (typeof name === 'object') name = name.name;
    return zone instanceof NamedZone && zone.name === name;
  }

  setLineStyle(width, color, alpha = 1) {
    this.lineStyle = { width, color, alpha };
    return this;
  }

  setFillStyle(color, alpha = 1) {
    this.fillStyle = { color, alpha };
    return this;
  }

  setVisible(value = true, fill = false) {
    if (!value) {
      this.frame.clear();
    } else if (fill) {
      this.fill();
    } else {
      this.stroke();
    }
    return this;
  }

  stroke() {
    this.frame.lineStyle(this.lineStyle.width, this.lineStyle.color, this.lineStyle.alpha);
    if (this.radius) {
      this.frame.strokeRoundedRect(
        this.x - this.width / 2,
        this.y - this.height / 2,
        this.width,
        this.height,
        this.radius,
      );
    } else {
      this.frame.strokeRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    }
  }

  fill() {
    this.frame.fillStyle(this.fillStyle.color, this.fillStyle.alpha);
    if (this.radius) {
      this.frame.fillRoundedRect(
        this.x - this.width / 2,
        this.y - this.height / 2,
        this.width,
        this.height,
        this.radius,
      );
    } else {
      this.frame.fillRect(this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
    }
  }

  contains(x, y) {
    if (typeof x === 'object') {
      const obj = x;
      x = obj.x;
      y = obj.y;
    }
    return this.getBounds().contains(x, y);
  }

  destroy() {
    this.frame.destroy();
    super.destroy();
  }
}
