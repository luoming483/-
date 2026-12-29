import Phaser from 'phaser';

/**
 * 获取一条水平线
 */
export function getHorizontal(x, y, length) {
  return new Phaser.Geom.Line(x, y, x + length, y);
}

export function DrawLine(scene, line, width = 1, color = 0xffffff) {
  return scene.add.graphics().lineStyle(width, color).lineBetween(line.x1, line.y1, line.x2, line.y2);
}
