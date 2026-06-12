<template>
  <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
    <el-form-item label="昵称" prop="name">
      <el-input v-model="form.name" placeholder="请输入昵称" />
    </el-form-item>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="身高" prop="height">
          <el-input v-model.number="form.height" placeholder="cm">
            <template #append>cm</template>
          </el-input>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="体重" prop="weight">
          <el-input v-model.number="form.weight" placeholder="kg">
            <template #append>kg</template>
          </el-input>
        </el-form-item>
      </el-col>
    </el-row>
    <el-row :gutter="16">
      <el-col :span="12">
        <el-form-item label="年龄" prop="age">
          <el-input v-model.number="form.age" placeholder="岁">
            <template #append>岁</template>
          </el-input>
        </el-form-item>
      </el-col>
      <el-col :span="12">
        <el-form-item label="性别" prop="gender">
          <el-radio-group v-model="form.gender">
            <el-radio value="男">男</el-radio>
            <el-radio value="女">女</el-radio>
          </el-radio-group>
        </el-form-item>
      </el-col>
    </el-row>
    <el-form-item label="活动水平" prop="activity_level">
      <el-select v-model="form.activity_level" placeholder="请选择" style="width: 100%">
        <el-option label="久坐（几乎不运动）" value="久坐" />
        <el-option label="轻度（每周1-3次）" value="轻度" />
        <el-option label="中度（每周3-5次）" value="中度" />
        <el-option label="重度（每周6-7次）" value="重度" />
      </el-select>
    </el-form-item>
    <el-form-item label="目标" prop="goal">
      <el-radio-group v-model="form.goal">
        <el-radio value="减脂">减脂</el-radio>
        <el-radio value="增肌">增肌</el-radio>
        <el-radio value="保持健康">保持健康</el-radio>
      </el-radio-group>
    </el-form-item>
    <el-form-item label="目标体重" prop="target_weight">
      <el-input v-model.number="form.target_weight" placeholder="kg">
        <template #append>kg</template>
      </el-input>
    </el-form-item>

    <div v-if="previewTDEE > 0" class="tdee-preview card-section">
      <div class="section-title">TDEE 预算估算</div>
      <el-row :gutter="16">
        <el-col :span="8">
          <div class="text-gray text-sm">基础代谢 BMR</div>
          <div class="text-xl font-bold">{{ previewBMR }} <span class="text-sm text-gray">大卡</span></div>
        </el-col>
        <el-col :span="8">
          <div class="text-gray text-sm">每日消耗 TDEE</div>
          <div class="text-xl font-bold" style="color:#409eff">{{ previewTDEE }} <span class="text-sm text-gray">大卡</span></div>
        </el-col>
        <el-col :span="8">
          <div class="text-gray text-sm">每日目标热量</div>
          <div class="text-xl font-bold" style="color:#67c23a">{{ previewBudget }} <span class="text-sm text-gray">大卡</span></div>
        </el-col>
      </el-row>
    </div>

    <div class="flex-between mt-16">
      <el-button @click="handleCancel">取消</el-button>
      <el-button type="primary" @click="handleSubmit">确定保存</el-button>
    </div>
  </el-form>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import api from '@/api'

const props = defineProps({
  initialData: { type: Object, default: null },
  userId: { type: Number, default: null }
})

const emit = defineEmits(['created', 'updated', 'close'])

const formRef = ref(null)
const form = reactive({
  name: '用户',
  height: null,
  weight: null,
  age: null,
  gender: '男',
  activity_level: '轻度',
  goal: '减脂',
  target_weight: null
})

const rules = {
  height: [{ required: true, message: '请输入身高', trigger: 'blur' }],
  weight: [{ required: true, message: '请输入体重', trigger: 'blur' }],
  age: [{ required: true, message: '请输入年龄', trigger: 'blur' }],
  gender: [{ required: true, message: '请选择性别', trigger: 'change' }],
  activity_level: [{ required: true, message: '请选择活动水平', trigger: 'change' }],
  goal: [{ required: true, message: '请选择目标', trigger: 'change' }],
  target_weight: [{ required: true, message: '请输入目标体重', trigger: 'blur' }]
}

if (props.initialData) {
  Object.assign(form, props.initialData)
}

const activityMultipliers = { '久坐': 1.2, '轻度': 1.375, '中度': 1.55, '重度': 1.725 }

const previewBMR = computed(() => {
  if (!form.height || !form.weight || !form.age) return 0
  let bmr
  if (form.gender === '男') {
    bmr = 88.362 + (13.397 * form.weight) + (4.799 * form.height) - (5.677 * form.age)
  } else {
    bmr = 447.593 + (9.247 * form.weight) + (3.098 * form.height) - (4.330 * form.age)
  }
  return Math.round(bmr)
})

const previewTDEE = computed(() => {
  const mul = activityMultipliers[form.activity_level] || 1.2
  return Math.round(previewBMR.value * mul)
})

const previewBudget = computed(() => {
  switch (form.goal) {
    case '减脂': return Math.round(previewTDEE.value * 0.8)
    case '增肌': return Math.round(previewTDEE.value * 1.15)
    default: return previewTDEE.value
  }
})

async function handleSubmit() {
  await formRef.value.validate()
  try {
    if (props.userId) {
      await api.put(`/users/${props.userId}`, form)
      ElMessage.success('用户档案更新成功')
      emit('updated')
    } else {
      const res = await api.post('/users', form)
      ElMessage.success('用户档案创建成功')
      emit('created', res)
    }
  } catch (e) {
    ElMessage.error(e.message)
  }
}

function handleCancel() {
  emit('close')
}
</script>

<style scoped>
.tdee-preview {
  margin-top: 8px;
  padding: 16px;
  background: var(--bg-primary);
  border-radius: 8px;
  transition: background 0.3s;
}
</style>
