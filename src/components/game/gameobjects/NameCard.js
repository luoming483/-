import { GameObjects, Geom } from 'phaser';

export default class NameCard extends GameObjects.Container {
  constructor(scene, x, y, player) {
    super(scene, x, y);
    this.scene.add.existing(this);

    this.player = player;

    this.board = this.scene.add.image(0, 0, 'namecard');
    this.add(this.board);

    this.name = this.scene.add
      .text(x, y, player.name, {
        color: player.color === 'yellow' ? '#142038' : '#ffffff',
        fontFamily:'Microsoft YaHei, sans-serif',fontStyle:'bold',
        fontSize: '14px',
      })
      .setOrigin(0.5);
    if (this.name.width>87) this.name.setScale(87/this.name.width);
    this.add(this.name);

    this.setColor(player.color);
  }

  setColor(color) {
    let value;
    switch (color) {
      case 'yellow':
        value = 0xedc53b;
        break;
      case 'blue':
        value = 0x3a4fa0;
        break;
      case 'orange':
        value = 0xed6d00;
        break;
      case 'red':
        value = 0xc8171e;
        break;
      case 'green':
        value = 0x019334;
        break;
      default:
        value = 0x000000;
    }

    this.board.setTint(value);
    return this;
  }

  setInteractive() {
    const x=-this.board.width/2, y=-this.board.height/2;
    super.setInteractive(new Geom.Rectangle(x, y, this.board.width, this.board.height), Geom.Rectangle.Contains);
  }
}
