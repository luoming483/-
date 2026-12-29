<script setup>
const props=defineProps(['results']);
const high=Math.max(...props.results.map(p=>p.total));
const winners=props.results.filter(p=>p.total===high).map(p=>p.name);
const emit = defineEmits(['done']);
const dialogVisible = defineModel();

function confirm() {
  dialogVisible.value = false;
  emit('done');
}

const labelMap = {
  culture: '文化',
  trade: '贸易',
  science: '科技',
  industry: '工业',
  harvest: '农业',
  attack: '攻击',
  defense: '防御',
};

function getCellStyle() {
  return {
    textAlign: 'center',
  };
}

function getHeaderCellStyle() {
  return {
    textAlign: 'center',
  };
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="min(860px, 96vw)"
    title="游戏结果"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :lock-scroll="false"
  >
    <p style="font-size:20px;color:#243e62;font-weight:bold">{{winners.join('、')}}{{winners.length>1?' 并列第一':' 获胜'}} · {{high}} 分</p>
    <el-table :data="results"  :cell-style="getCellStyle" :header-cell-style="getHeaderCellStyle" border>
      <el-table-column label="玩家" prop="name" width="100" />
      <el-table-column
        v-for="token in ['culture', 'trade', 'science', 'industry', 'harvest', 'attack', 'defense']"
        :key="token"
        :label="labelMap[token]"
        :prop="token"
        width="60"
      />
      <el-table-column label="非文化得分" prop="others" width="100" />
      <el-table-column label="终局加分" prop="omega" width="90" />
      <el-table-column label="总分" prop="total" />
    </el-table>
    <template #footer>
      <el-button type="primary" @click="confirm">确定</el-button>
    </template>
  </el-dialog>
</template>
