<script setup>
import { ref, computed } from 'vue';

const emits = defineEmits(['done']);

const props = defineProps(['cards', 'title']);

const dialogVisible = defineModel();

function confirm() {
  emits('done', selected.value ? selected.value.name : undefined);
  dialogVisible.value = false;
}

const selected = ref(null);

function handleCurrentChange(row) {
  selected.value = row;
}

const noSelected = computed(() => {
  return props.cards.length > 0 && selected.value === null;
});
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="min(600px, 94vw)"
    :title="title || '选择卡牌'"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :lock-scroll="false"
  >
    <el-table ref="table" :data="cards" empty-text="暂无可选卡牌" highlight-current-row @current-change="handleCurrentChange">
      <el-table-column type="expand">
        <template #default="{ row }">
          <el-descriptions direction="vertical" :column="7" size="small" border>
            <el-descriptions-item label="文化">{{ row.culture || 0 }}</el-descriptions-item>
            <el-descriptions-item label="贸易">{{ row.trade || 0 }}</el-descriptions-item>
            <el-descriptions-item label="科技">{{ row.science || 0 }}</el-descriptions-item>
            <el-descriptions-item label="工业">{{ row.industry || 0 }}</el-descriptions-item>
            <el-descriptions-item label="农业">{{ row.harvest || 0 }}</el-descriptions-item>
            <el-descriptions-item label="攻击">{{ row.attack || 0 }}</el-descriptions-item>
            <el-descriptions-item label="防御">{{ row.defense || 0 }}</el-descriptions-item>
          </el-descriptions>
        </template>
      </el-table-column>
      <el-table-column label="卡牌" prop="name" width="130" />
      <el-table-column label="类型" prop="type" width="80" />
      <el-table-column label="效果" prop="effect" />
    </el-table>
    <template #footer>
      <el-button type="primary" :disabled="noSelected" @click="confirm">确定</el-button>
    </template>
  </el-dialog>
</template>

<style scoped>
:deep(.el-table__body .current-row > td) {
  color: white;
  background: rgba(54, 128, 57, 0.7) !important;
}
:deep(.el-table__body .cell){font-size:16px;line-height:1.6;}
</style>
