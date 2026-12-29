import { Scene, Tweens } from 'phaser';

export default class BaseScene extends Scene {
  async playTween(...tweens) {
    return Promise.all(tweens.map((t) => this.buildTween(t)));
  }

  buildTween(config) {
    return new Promise((resolve) => {
      if (config instanceof Tweens.Tween) {
        const onComplete = config.callbacks.onComplete;
        config.setCallback('onComplete', () => {
          if (onComplete) {
            onComplete.func(onComplete.params);
          }
          resolve();
        });
        config.play();
      } else {
        const onComplete = config.onComplete;
        config.onComplete = (...args) => {
          if (onComplete) onComplete(...args);
          resolve();
        };
        this.tweens.add(config);
      }
    });
  }
}
