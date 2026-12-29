import Phaser from 'phaser';
import GameScene from './scenes/Game';

export default function play(parent, snapshot, notify) {
  return new Phaser.Game({
    type: Phaser.AUTO, parent, width:1024, height:768, scene: [GameScene],
    banner: false, backgroundColor:'#132034',
    scale:{mode:Phaser.Scale.FIT,autoCenter:Phaser.Scale.CENTER_BOTH},
    callbacks:{preBoot(game) {
      game.registry.set('snapshot', snapshot);
      game.registry.set('notify', notify);
      const resize = new ResizeObserver(()=>{
        if (!game.canvas || !parent.isConnected) return;
        game.scale.getParentBounds();
        game.scale.refresh();
      });
      resize.observe(parent);
      game.events.once('destroy',()=>resize.disconnect());
    }},
  });
}
