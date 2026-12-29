<script setup>
import { ref, computed } from 'vue';

const emits = defineEmits(['done']);

const props = defineProps(['intent', 'targets', 'power', 'all']);

const dialogVisible = defineModel();

const selected = ref(null);
const eligible = computed(() => props.targets.filter(checkTarget));

function confirm() {
  if (props.all) {
    const data = eligible.value.map((target) => target.name);
    emits('done', data);
  } else {
    emits('done', selected.value ? [selected.value.name] : []);
  }

  dialogVisible.value = false;
}

function checkTarget(target) {
  if (target.defenseBuff) return false;
  return target.power < props.power;
}

function handleRowClick(row) {
  if (!props.all && checkTarget(row)) selected.value = row;
}

function tableRowClassName({ row }) {
  if (!checkTarget(row)) return 'disabled';
  if (props.all || row.name === selected.value?.name) return 'chosen';
  return 'selectable';
}

function powerFormatter(row) {
  if (row.defenseBuff) return '甘地保护';
  return row.power;
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="min(500px, 94vw)"
    :title="intent"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :lock-scroll="false"
  >
    <p v-if="!eligible.length">你的攻击力为 {{ power }}，暂无可攻击的玩家。</p>
    <p v-else-if="all">你的攻击力为 {{ power }}，将攻击所有军力更低的玩家。</p>
    <p v-else>你的攻击力为 {{ power }}，请选择一位军力更低的玩家。</p>
    <el-table :data="targets" @row-click="handleRowClick" :row-class-name="tableRowClassName">
      <el-table-column label="玩家" prop="name" />
      <el-table-column label="军力" prop="power" :formatter="powerFormatter" />
    </el-table>
    <template #footer>
      <el-button type="primary" :disabled="!all && eligible.length > 0 && !selected" @click="confirm">
        {{ eligible.length ? '攻击' : '继续' }}
      </el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
:deep(.el-table__body .selectable) {
  cursor: pointer;
}

:deep(.el-table__body .chosen > td) {
  color: white;
  background: rgba(211, 20, 52, 0.7) !important;
}

:deep(.el-table__body .disabled > td) {
  color: #747b84;
  background: #f2f4f6 !important;
}
</style>
