<script setup>
const emits = defineEmits(['done']);

const dialogVisible = defineModel();

function confirm() {
  emits('done', true);
  dialogVisible.value = false;
}

function cancel() {
  emits('done', false);
  dialogVisible.value = false;
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="300"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :lock-scroll="false"
  >
    <slot></slot>
    <template #footer>
      <el-button @click="cancel">取消</el-button>
      <el-button type="primary" @click="confirm">确认</el-button>
    </template>
  </el-dialog>
</template>
