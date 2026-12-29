import CardDetail from './CardDetail.vue';
import 'element-plus/es/components/dialog/style/css';
import { h, render } from 'vue';
import SimpleDialog from './SimpleDialog.vue';
import InvestDialog from './InvestDialog.vue';
import AttackDialog from './AttackDialog.vue';
import CardInfoDialog from './CardInfoDialog.vue';
import GameResultDialog from './GameResultDialog.vue';

async function createComponent(scene, func) {
  // 创建一个遮罩层，阻止在组件弹出的过程中，对游戏进行操作
  const modal = scene.add.rectangle(0, 0, scene.game.config.width, scene.game.config.height, 0, 0);
  modal.setDepth(200).setOrigin(0).setInteractive();

  const container = document.createElement('div');
  document.body.appendChild(container);

  try {
    return await new Promise((resolve) => {
      render(func(resolve), container);
    });
  } finally {
    render(null, container);
    modal.destroy();
    container.remove();
  }
}

export async function useDialog(scene, title, message) {
  return createComponent(scene, (done) => {
    return h(
      SimpleDialog,
      {
        modelValue: true,
        onDone: (data) => done(data),
        title,
      },
      () => message,
    );
  });
}

export async function useInvestDialog(scene, limit) {
  return createComponent(scene, (done) => {
    return h(InvestDialog, {
      modelValue: true,
      onDone: (data) => done(data),
      limit,
    });
  });
}

export async function useAttackDialog(scene, intent, targets, power, all) {
  return createComponent(scene, (done) => {
    return h(AttackDialog, {
      modelValue: true,
      onDone: (data) => done(data),
      intent,
      targets,
      power,
      all,
    });
  });
}

export async function useCardInfoDialog(scene, cards, options) {
  return createComponent(scene, (done) => {
    return h(CardInfoDialog, {
      modelValue: true,
      onDone: (data) => done(data),
      cards,
      ...options,
    });
  });
}

export async function useGameResultsDialog(scene, results, options) {
  return createComponent(scene, (done) => {
    return h(GameResultDialog, {
      modelValue: true,
      onDone: (data) => done(data),
      results,
      ...options,
    });
  });
}

export function showCardDetail(scene, name, options = {}) {
  const card = scene.cache.json.get('cards').find(entry => entry.name === name);
  const image = scene.textures.getBase64('card', name);
  return createComponent(scene, done => h(CardDetail, {card, image, ...options, onDone: done}));
}
