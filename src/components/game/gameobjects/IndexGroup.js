import { GameObjects } from 'phaser';

/**
 * @template T
 */
export default class IndexGroup extends GameObjects.Group {
  /**
   *
   * @param {Phaser.Scene} scene
   */
  constructor(scene) {
    super(scene);
    this.scene.add.existing(this);
    this.dict = Object.create(null);
  }

  /**
   * 如果没有传value，则将prop当做索引
   *
   * @param {string} prop
   * @param {T} value
   * @returns {T}
   */
  getChild(prop, value) {
    if (value === undefined) {
      return this.dict[prop];
    } else {
      return this.getMatching(prop, value)[0];
    }
  }

  /**
   * @param {T} child
   * @param {string} index
   */
  add(child, index) {
    super.add(child);
    this.dict[index] = child;
  }

  get indexes() {
    return Object.keys(this.dict);
  }
}
