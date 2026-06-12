<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><DataAnalysis /></el-icon>
      数据总览
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <el-row :gutter="16" class="mb-12">
        <el-col :span="6">
          <div class="stat-card">
            <div class="label">当前体重</div>
            <div class="value">{{ user?.weight || '--' }}<span class="unit">kg</span></div>
            <div class="sub">目标: {{ user?.target_weight || '--' }} kg</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card green">
            <div class="label">今日已摄入</div>
            <div class="value">{{ summary.meals.total.calories }}<span class="unit">大卡</span></div>
            <div class="sub">预算: {{ summary.calories_budget || user?.daily_calories_budget || '--' }} 大卡</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card orange">
            <div class="label">今日运动消耗</div>
            <div class="value">{{ summary.workouts.calories_burned }}<span class="unit">大卡</span></div>
            <div class="sub">时长: {{ summary.workouts.duration }} 分钟</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card blue">
            <div class="label">净热量</div>
            <div class="value">{{ summary.net_calories >= 0 ? '+' : '' }}{{ summary.net_calories }}<span class="unit">大卡</span></div>
            <div class="sub">{{ summary.net_calories < 0 ? '热量缺口 👍' : '热量盈余' }}</div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16">
        <el-col :span="14">
          <div class="card-section">
            <div class="section-title">今日营养素摄入</div>
            <div v-if="nutrientTotal > 0" style="height:260px" ref="nutrientPieRef"></div>
            <el-empty v-else description="暂无饮食记录" />
          </div>
        </el-col>
        <el-col :span="10">
          <div class="card-section">
            <div class="section-title">各餐次摄入</div>
            <div v-for="meal in mealList" :key="meal.type" class="meal-item">
              <div class="flex-between mb-8">
                <span>
                  <span :class="['meal-tag', meal.tag]">{{ meal.name }}</span>
                  <span class="text-gray text-sm ml-8">{{ meal.calories }} 大卡</span>
                </span>
                <span class="text-sm text-gray">{{ meal.percent }}%</span>
              </div>
              <el-progress
                :percentage="meal.percent"
                :stroke-width="8"
                :show-text="false"
                :color="meal.color"
              />
            </div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16" class="mt-20">
        <el-col :span="14">
          <div class="card-section">
            <div class="section-title">近7天热量摄入 vs 消耗</div>
            <div style="height:300px" ref="weekChartRef"></div>
          </div>
        </el-col>
        <el-col :span="10">
          <div class="card-section">
            <div class="section-title">本周训练日历</div>
            <workout-calendar :user-id="userStore.userId" />
          </div>
        </el-col>
      </el-row>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import * as echarts from 'echarts'
import { useUserStore } from '@/stores/user'
import WorkoutCalendar from '@/components/WorkoutCalendar.vue'
import api from '@/api'
import dayjs from 'dayjs'

const userStore = useUserStore()
const user = ref(null)
const summary = ref({ meals: { total: {}, by_meal: {} }, workouts: {}, calories_budget: 0, net_calories: 0 })
const weeklyData = ref([])

const nutrientPieRef = ref(null)
const weekChartRef = ref(null)
let pieChart = null
let weekChart = null

const mealList = computed(() => {
  const types = [
    { key: '早餐', tag: 'breakfast', color: '#409eff' },
    { key: '午餐', tag: 'lunch', color: '#e6a23c' },
    { key: '晚餐', tag: 'dinner', color: '#67c23a' },
    { key: '加餐', tag: 'snack', color: '#f56c6c' }
  ]
  const total = summary.value.meals.total.calories || 1
  return types.map(t => ({
    type: t.key, name: t.key, tag: t.tag, color: t.color,
    calories: Math.round(summary.value.meals.by_meal[t.key]?.calories || 0),
    percent: Math.round(((summary.value.meals.by_meal[t.key]?.calories || 0) / total) * 100)
  }))
})

const nutrientTotal = computed(() => {
  const t = summary.value.meals.total
  return (t.protein || 0) * 4 + (t.carbs || 0) * 4 + (t.fat || 0) * 9
})

async function loadData() {
  if (!userStore.userId) return
  try {
    [user.value, summary.value, weeklyData.value] = await Promise.all([
      api.get(`/users/${userStore.userId}`),
      api.get(`/stats/user/${userStore.userId}/daily`, { params: { date: dayjs().format('YYYY-MM-DD') } }),
      api.get(`/stats/user/${userStore.userId}/weekly`, { params: { weeks: 1 } })
    ])
  } catch (e) {
    console.error(e)
  }
  await nextTick()
  renderCharts()
}

function renderCharts() {
  if (nutrientPieRef.value && nutrientTotal.value > 0) {
    if (!pieChart) pieChart = echarts.init(nutrientPieRef.value)
    const t = summary.value.meals.total
    pieChart.setOption({
      tooltip: { trigger: 'item', formatter: '{b}: {c} 大卡 ({d}%)' },
      legend: { bottom: 0, icon: 'circle' },
      series: [{
        type: 'pie',
        radius: ['45%', '70%'],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
        label: { show: true, formatter: '{b}\n{d}%' },
        data: [
          { value: Math.round((t.protein || 0) * 4), name: '蛋白质', itemStyle: { color: '#67c23a' } },
          { value: Math.round((t.carbs || 0) * 4), name: '碳水', itemStyle: { color: '#409eff' } },
          { value: Math.round((t.fat || 0) * 9), name: '脂肪', itemStyle: { color: '#e6a23c' } }
        ]
      }]
    })
  }

  if (weekChartRef.value) {
    if (!weekChart) weekChart = echarts.init(weekChartRef.value)
    const data = weeklyData.value.daily_data || []
    weekChart.setOption({
      tooltip: { trigger: 'axis' },
      legend: { data: ['摄入热量', '消耗热量', '预算线'], bottom: 0 },
      grid: { left: 40, right: 20, top: 20, bottom: 40 },
      xAxis: {
        type: 'category',
        data: data.map(d => d.date.slice(5)),
        axisLine: { lineStyle: { color: '#dcdfe6' } }
      },
      yAxis: {
        type: 'value',
        name: '大卡',
        axisLine: { show: false },
        splitLine: { lineStyle: { color: '#f0f2f5' } }
      },
      series: [
        {
          name: '摄入热量', type: 'bar',
          data: data.map(d => d.calories || 0),
          itemStyle: { color: '#409eff', borderRadius: [4, 4, 0, 0] },
          barWidth: 24
        },
        {
          name: '消耗热量', type: 'bar',
          data: data.map(d => d.calories_burned || 0),
          itemStyle: { color: '#f56c6c', borderRadius: [4, 4, 0, 0] },
          barWidth: 24
        },
        {
          name: '预算线', type: 'line',
          data: data.map(() => user.value?.daily_calories_budget || 0),
          lineStyle: { color: '#67c23a', type: 'dashed', width: 2 },
          symbol: 'none'
        }
      ]
    })
  }
}

watch(() => userStore.userId, loadData, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', () => {
    pieChart?.resize()
    weekChart?.resize()
  })
})
</script>

<style scoped>
.meal-item {
  padding: 12px 0;
  border-bottom: 1px dashed var(--border-color);
  transition: all 0.3s;
}
.meal-item:last-child {
  border-bottom: none;
}
.ml-8 { margin-left: 8px; }
</style>
