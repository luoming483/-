import { GameObjects } from 'phaser';

export default class Button extends GameObjects.Image {
  constructor(scene, x, y, width, height, text, color = 0xffffff, textColor = '#000000') {
    super(scene, x, y, 'button');
    this.scene.add.existing(this);

    this.setDisplaySize(width, height);
    this.displayScaleX = this.scaleX;
    this.displayScaleY = this.scaleY;

    this.setTint(color);

    this.text = this.scene.add
      .text(x, y, text, {
        fontSize: 18,
        color: textColor,
      })
      .setOrigin(0.5);

    this.setInteractive();

    this.on('pointermove', () => {
      this.text.setScale(1.2);
      this.setScale(this.displayScaleX * 1.2, this.displayScaleY * 1.2);
    });

    this.on('pointerdown', () => {
      if (this.onClick) this.onClick();
    });

    this.on('pointerout', () => {
      this.text.setScale(1);
      this.setScale(this.displayScaleX, this.displayScaleY);
    });
  }

  set x(value) {
    super.x = value;
    if (!this.text) return;
    this.text.x = value;
  }

  set y(value) {
    super.y = value;
    if (!this.text) return;
    this.text.y = value;
  }

  setOnClick(handler) {
    this.onClick = handler;
  }

  setText(text) {
    this.text.setText(text);
    return this;
  }

  setDepth(value) {
    super.setDepth(value);
    this.text.setDepth(value);
    return this;
  }

  setVisible(value) {
    super.setVisible(value);
    this.text.setVisible(value);
  }

  destroy() {
    super.destroy();
    this.text.destroy();
  }
}
