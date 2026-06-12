<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><User /></el-icon>
      用户档案
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <el-row :gutter="16">
        <el-col :span="10">
          <div class="card-section">
            <div class="section-title">
              基本信息
              <el-button type="primary" size="small" @click="isEditing = true" style="float:right">
                <el-icon><Edit /></el-icon>编辑
              </el-button>
            </div>
            <div v-if="user" class="info-list">
              <div class="info-item"><span class="label">昵称</span><span>{{ user.name }}</span></div>
              <div class="info-item"><span class="label">性别</span><span>{{ user.gender }}</span></div>
              <div class="info-item"><span class="label">年龄</span><span>{{ user.age }} 岁</span></div>
              <div class="info-item"><span class="label">身高</span><span>{{ user.height }} cm</span></div>
              <div class="info-item"><span class="label">当前体重</span><span>{{ user.weight }} kg</span></div>
              <div class="info-item"><span class="label">目标体重</span><span>{{ user.target_weight }} kg</span></div>
              <div class="info-item"><span class="label">活动水平</span><span>{{ user.activity_level }}</span></div>
              <div class="info-item">
                <span class="label">健身目标</span>
                <span :class="['goal-tag', goalTag]">{{ user.goal }}</span>
              </div>
            </div>
          </div>

          <div class="card-section mt-20">
            <div class="section-title">
              体重记录
              <el-button type="success" size="small" style="float:right" @click="showAddWeight = true">
                <el-icon><Plus /></el-icon>记录体重
              </el-button>
            </div>
            <el-table :data="weightRecords || []" size="small" max-height="260">
              <el-table-column prop="record_date" label="日期" width="120" />
              <el-table-column label="体重(kg)" prop="weight">
                <template #default="{ row }">
                  <span :class="{ 'text-danger': row.weight > (user?.weight || row.weight) }">
                    {{ row.weight }}
                  </span>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </el-col>

        <el-col :span="14">
          <div class="card-section">
            <div class="section-title">热量与营养目标</div>
            <el-row :gutter="16" class="mb-12">
              <el-col :span="8">
                <div class="metric-card" style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white">
                  <div class="metric-label">基础代谢 BMR</div>
                  <div class="metric-value">{{ Math.round(bmr) }}</div>
                  <div class="metric-unit">大卡/天</div>
                </div>
              </el-col>
              <el-col :span="8">
                <div class="metric-card" style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%); color: white">
                  <div class="metric-label">每日消耗 TDEE</div>
                  <div class="metric-value">{{ user?.tdee || '--' }}</div>
                  <div class="metric-unit">大卡/天</div>
                </div>
              </el-col>
              <el-col :span="8">
                <div class="metric-card" style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%); color: white">
                  <div class="metric-label">每日目标热量</div>
                  <div class="metric-value">{{ user?.daily_calories_budget || '--' }}</div>
                  <div class="metric-unit">大卡/天</div>
                </div>
              </el-col>
            </el-row>

            <div class="mb-12">
              <div class="section-title">营养素建议配比</div>
              <div class="nutrient-bar">
                <span class="label">蛋白质</span>
                <div class="bar"><div class="fill" :style="{ width: macros.proteinPct + '%', background: '#67c23a' }"></div></div>
                <span class="value-text">{{ macros.protein }}g ({{ macros.proteinPct }}%)</span>
              </div>
              <div class="nutrient-bar">
                <span class="label">碳水</span>
                <div class="bar"><div class="fill" :style="{ width: macros.carbsPct + '%', background: '#409eff' }"></div></div>
                <span class="value-text">{{ macros.carbs }}g ({{ macros.carbsPct }}%)</span>
              </div>
              <div class="nutrient-bar">
                <span class="label">脂肪</span>
                <div class="bar"><div class="fill" :style="{ width: macros.fatPct + '%', background: '#e6a23c' }"></div></div>
                <span class="value-text">{{ macros.fat }}g ({{ macros.fatPct }}%)</span>
              </div>
            </div>

            <div>
              <div class="section-title">餐次热量分配建议</div>
              <el-row :gutter="8">
                <el-col v-for="meal in mealPlan" :key="meal.name" :span="6">
                  <div :class="['meal-card', meal.tag]">
                    <div class="meal-name">{{ meal.name }}</div>
                    <div class="meal-cal">{{ meal.cal }} 大卡</div>
                    <div class="meal-ratio">{{ meal.ratio }}</div>
                  </div>
                </el-col>
              </el-row>
            </div>
          </div>

          <div class="card-section mt-20">
            <div class="section-title">体重变化趋势</div>
            <div style="height: 260px" ref="chartRef"></div>
          </div>
        </el-col>
      </el-row>
    </template>

    <el-dialog v-model="isEditing" title="编辑用户档案" width="520px" :close-on-click-modal="false">
      <UserProfileForm
        :initial-data="user"
        :user-id="userStore.userId"
        @updated="onUpdated"
        @close="isEditing = false"
      />
    </el-dialog>

    <el-dialog v-model="showAddWeight" title="记录体重" width="400px">
      <el-form :model="weightForm" label-width="80px">
        <el-form-item label="体重">
          <el-input v-model.number="weightForm.weight" placeholder="kg">
            <template #append>kg</template>
          </el-input>
        </el-form-item>
        <el-form-item label="日期">
          <el-date-picker v-model="weightForm.record_date" type="date" style="width:100%" value-format="YYYY-MM-DD" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showAddWeight = false">取消</el-button>
        <el-button type="primary" @click="saveWeight">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick, reactive } from 'vue'
import * as echarts from 'echarts'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import UserProfileForm from '@/components/UserProfileForm.vue'
import api from '@/api'
import dayjs from 'dayjs'

const userStore = useUserStore()
const user = ref(null)
const weightRecords = ref([])
const isEditing = ref(false)
const showAddWeight = ref(false)
const weightForm = reactive({ weight: null, record_date: dayjs().format('YYYY-MM-DD') })
const chartRef = ref(null)
let chart = null

const goalTag = computed(() => {
  const map = { '减脂': 'lose', '增肌': 'gain', '保持健康': 'maintain' }
  return map[user.value?.goal] || ''
})

const bmr = computed(() => {
  if (!user.value) return 0
  const u = user.value
  let b
  if (u.gender === '男') {
    b = 88.362 + (13.397 * u.weight) + (4.799 * u.height) - (5.677 * u.age)
  } else {
    b = 447.593 + (9.247 * u.weight) + (3.098 * u.height) - (4.330 * u.age)
  }
  return b
})

const macros = computed(() => {
  const budget = user.value?.daily_calories_budget || user.value?.tdee || 0
  let pct
  switch (user.value?.goal) {
    case '减脂': pct = { p: 35, c: 40, f: 25 }; break
    case '增肌': pct = { p: 30, c: 50, f: 20 }; break
    default: pct = { p: 25, c: 50, f: 25 }
  }
  return {
    protein: Math.round(budget * pct.p / 100 / 4),
    carbs: Math.round(budget * pct.c / 100 / 4),
    fat: Math.round(budget * pct.f / 100 / 9),
    proteinPct: pct.p, carbsPct: pct.c, fatPct: pct.f
  }
})

const mealPlan = computed(() => {
  const budget = user.value?.daily_calories_budget || 0
  return [
    { name: '早餐', cal: Math.round(budget * 0.3), ratio: '30%', tag: 'breakfast' },
    { name: '午餐', cal: Math.round(budget * 0.4), ratio: '40%', tag: 'lunch' },
    { name: '晚餐', cal: Math.round(budget * 0.2), ratio: '20%', tag: 'dinner' },
    { name: '加餐', cal: Math.round(budget * 0.1), ratio: '10%', tag: 'snack' }
  ]
})

async function loadData() {
  if (!userStore.userId) return
  try {
    user.value = await api.get(`/users/${userStore.userId}`)
    weightRecords.value = await api.get(`/users/${userStore.userId}/weight-records`)
  } catch (e) {
    console.error(e)
  }
  await nextTick()
  renderChart()
}

function renderChart() {
  if (!chartRef.value) return
  if (!weightRecords.value?.length) return
  if (!chart) chart = echarts.init(chartRef.value)
  const data = [...weightRecords.value].sort((a, b) => a.record_date.localeCompare(b.record_date))
  chart.setOption({
    tooltip: { trigger: 'axis' },
    grid: { left: 50, right: 20, top: 20, bottom: 40 },
    xAxis: { type: 'category', data: data.map(d => d.record_date.slice(5)), axisLine: { lineStyle: { color: '#dcdfe6' } } },
    yAxis: { type: 'value', name: 'kg', axisLine: { show: false }, splitLine: { lineStyle: { color: '#f0f2f5' } } },
    series: [{
      type: 'line', data: data.map(d => d.weight), smooth: true,
      symbol: 'circle', symbolSize: 8,
      lineStyle: { width: 3, color: '#667eea' },
      itemStyle: { color: '#667eea' },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: 'rgba(102,126,234,0.3)' },
          { offset: 1, color: 'rgba(102,126,234,0)' }
        ])
      }
    }]
  })
}

function onUpdated() {
  isEditing.value = false
  loadData()
  ElMessage.success('档案已更新')
}

async function saveWeight() {
  if (!weightForm.weight || !weightForm.record_date) {
    ElMessage.warning('请填写完整信息')
    return
  }
  try {
    await api.post(`/users/${userStore.userId}/weight-records`, weightForm)
    ElMessage.success('体重记录保存成功')
    showAddWeight.value = false
    weightForm.weight = null
    loadData()
  } catch (e) {
    ElMessage.error(e.message)
  }
}

watch(() => userStore.userId, loadData, { immediate: true })
onMounted(() => window.addEventListener('resize', () => chart?.resize()))
</script>

<style scoped>
.info-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px 16px;
}
.info-item {
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color);
  transition: all 0.3s;
}
.info-item .label {
  display: inline-block;
  width: 80px;
  color: var(--text-placeholder);
  font-size: 13px;
}
.text-danger { color: #f56c6c; }
.metric-card {
  padding: 20px;
  border-radius: 10px;
  transition: background 0.3s;
}
.metric-label { font-size: 13px; opacity: 0.9; margin-bottom: 8px; }
.metric-value { font-size: 28px; font-weight: 700; }
.metric-unit { font-size: 12px; opacity: 0.85; margin-top: 4px; }
.meal-card {
  padding: 14px 10px;
  border-radius: 10px;
  text-align: center;
  transition: background 0.3s;
}
.meal-card.breakfast { background: var(--tag-bg-breakfast); }
.meal-card.lunch { background: var(--tag-bg-lunch); }
.meal-card.dinner { background: var(--tag-bg-dinner); }
.meal-card.snack { background: var(--tag-bg-snack); }
.meal-name { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.meal-cal { font-size: 18px; font-weight: 700; }
.meal-ratio { font-size: 12px; color: var(--text-placeholder); }

:deep(.el-table th.el-table__cell) {
  background: var(--table-header-bg);
  color: var(--text-secondary);
  font-weight: 600;
  transition: background 0.3s;
}
</style>
