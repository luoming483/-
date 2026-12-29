<script setup>
import { reactive, computed } from 'vue';

const props = defineProps(['limit']);
const emits = defineEmits(['done']);

const dialogVisible = defineModel();

const form = reactive({
  resources: 1,
});

const valid = computed(() => Number.isInteger(form.resources) && form.resources >= 1 && form.resources <= props.limit);

function confirm() {
  if (!valid.value) return;
  emits('done', { resources: form.resources });
  dialogVisible.value = false;
}

function cancel() {
  emits('done');
  dialogVisible.value = false;
}
</script>

<template>
  <el-dialog
    v-model="dialogVisible"
    width="300"
    title="投资"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    :lock-scroll="false"
  >
    <el-form @submit.prevent="confirm">
      <el-form-item label="资源">
        <el-input-number v-model="form.resources" :min="1" :max="limit" :precision="0" :step="1" />
      </el-form-item>
    </el-form>
    <template #footer>
      <el-button @click="cancel">取消</el-button>
      <el-button type="primary" :disabled="!valid" @click="confirm">确认</el-button>
    </template>
  </el-dialog>
</template>
