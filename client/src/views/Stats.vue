<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><DataAnalysis /></el-icon>
      数据统计
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <div class="card-section filter-section">
        <div class="flex-between">
          <div class="section-title" style="margin-bottom: 0; border-left: none; padding-left: 0;">统计周期</div>
          <el-radio-group v-model="periodType" @change="onPeriodChange">
            <el-radio-button label="week">本周</el-radio-button>
            <el-radio-button label="month">本月</el-radio-button>
            <el-radio-button label="quarter">本季度</el-radio-button>
          </el-radio-group>
        </div>
      </div>

      <el-row :gutter="16" class="mb-12">
        <el-col :span="6">
          <div class="stat-card">
            <div class="label">平均每日摄入</div>
            <div class="value">{{ summary.avg_calories || 0 }}<span class="unit">大卡</span></div>
            <div class="sub">预算: {{ user?.daily_calories_budget || '--' }} 大卡</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card green">
            <div class="label">运动天数</div>
            <div class="value">{{ summary.active_days || 0 }}<span class="unit">天</span></div>
            <div class="sub">共 {{ periodDays }} 天周期</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card orange">
            <div class="label">训练总时长</div>
            <div class="value">{{ summary.total_workout_duration || 0 }}<span class="unit">分钟</span></div>
            <div class="sub">总消耗 {{ summary.total_calories_burned || 0 }} 大卡</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card blue">
            <div class="label">训练总次数</div>
            <div class="value">{{ summary.total_workouts || 0 }}<span class="unit">次</span></div>
            <div class="sub">有记录饮食: {{ summary.meal_days || 0 }} 天</div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16" class="mb-12">
        <el-col :span="16">
          <div class="card-section">
            <div class="section-title">每日热量摄入 vs 消耗</div>
            <div v-if="hasCaloriesData" style="height: 320px" ref="caloriesBarRef"></div>
            <el-empty v-else description="暂无数据" />
          </div>
        </el-col>
        <el-col :span="8">
          <div class="card-section">
            <div class="section-title">三大营养素占比</div>
            <div v-if="hasNutrientData" style="height: 320px" ref="nutrientPieRef"></div>
            <el-empty v-else description="暂无饮食记录" />
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16" class="mb-12">
        <el-col :span="16">
          <div class="card-section">
            <div class="section-title">营养素摄入时间轴</div>
            <div v-if="hasNutrientTimeline" style="height: 300px" ref="nutrientLineRef"></div>
            <el-empty v-else description="暂无数据" />
          </div>
        </el-col>
        <el-col :span="8">
          <div class="card-section">
            <div class="section-title">体重变化趋势</div>
            <div v-if="hasWeightData" style="height: 300px" ref="weightLineRef"></div>
            <el-empty v-else description="暂无体重记录" />
          </div>
        </el-col>
      </el-row>

      <div class="card-section">
        <div class="section-title">训练打卡日历</div>
        <div v-if="hasCalendarData" style="height: auto" ref="calendarHeatmapRef"></div>
        <el-empty v-else description="暂无训练记录" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, nextTick, watch } from 'vue'
import * as echarts from 'echarts'
import { useUserStore } from '@/stores/user'
import api from '@/api'
import dayjs from 'dayjs'

const userStore = useUserStore()
const user = ref(null)
const periodType = ref('week')
const summary = ref({
  avg_calories: 0, avg_protein: 0, avg_carbs: 0, avg_fat: 0,
  total_workout_duration: 0, total_calories_burned: 0, total_workouts: 0,
  active_days: 0, meal_days: 0
})
const dailyData = ref([])
const nutrientRatios = ref(null)
const calendarData = ref(null)
const weightRecords = ref([])

const caloriesBarRef = ref(null)
const nutrientPieRef = ref(null)
const weightLineRef = ref(null)
const nutrientLineRef = ref(null)
const calendarHeatmapRef = ref(null)

let caloriesBarChart = null
let nutrientPieChart = null
let weightLineChart = null
let nutrientLineChart = null
let calendarHeatmapChart = null

const periodDays = computed(() => {
  switch (periodType.value) {
    case 'month': return 30
    case 'quarter': return 90
    default: return 7
  }
})

const weeksParam = computed(() => {
  switch (periodType.value) {
    case 'month': return 5
    case 'quarter': return 13
    default: return 1
  }
})

const hasCaloriesData = computed(() => {
  return dailyData.value.some(d => d.calories > 0 || d.calories_burned > 0)
})

const hasNutrientData = computed(() => {
  return nutrientRatios.value && (
    nutrientRatios.value.protein_calories > 0 ||
    nutrientRatios.value.carbs_calories > 0 ||
    nutrientRatios.value.fat_calories > 0
  )
})

const hasWeightData = computed(() => {
  return weightRecords.value.length > 0
})

const hasNutrientTimeline = computed(() => {
  return dailyData.value.some(d => d.protein > 0 || d.carbs > 0 || d.fat > 0)
})

const hasCalendarData = computed(() => {
  return calendarData.value && calendarData.value.total_workouts > 0
})

function onPeriodChange() {
  loadData()
}

async function loadData() {
  if (!userStore.userId) return
  try {
    const now = dayjs()
    const startDate = now.subtract(periodDays.value, 'day').format('YYYY-MM-DD')
    const endDate = now.format('YYYY-MM-DD')

    const [userData, weeklyRes, nutrientRes, calendarRes, weightRes] = await Promise.all([
      api.get(`/users/${userStore.userId}`),
      api.get(`/stats/user/${userStore.userId}/weekly`, { params: { weeks: weeksParam.value } }),
      api.get(`/stats/user/${userStore.userId}/nutrient_ratios`, { params: { start_date: startDate, end_date: endDate } }),
      api.get(`/stats/user/${userStore.userId}/workout_calendar`, { params: { year: now.year(), month: now.month() + 1 } }),
      api.get(`/users/${userStore.userId}/weight-records`, { params: { start_date: startDate, end_date: endDate } })
    ])

    user.value = userData
    summary.value = { ...summary.value, ...weeklyRes.summary }
    dailyData.value = weeklyRes.daily_data || []
    nutrientRatios.value = nutrientRes
    calendarData.value = calendarRes
    weightRecords.value = weightRes || []
  } catch (e) {
    console.error(e)
  }
  await nextTick()
  renderCharts()
}

function renderCharts() {
  renderCaloriesBar()
  renderNutrientPie()
  renderWeightLine()
  renderNutrientLine()
  renderCalendarHeatmap()
}

function renderCaloriesBar() {
  if (!caloriesBarRef.value || !hasCaloriesData.value) return
  if (!caloriesBarChart) caloriesBarChart = echarts.init(caloriesBarRef.value)

  const data = dailyData.value
  caloriesBarChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    legend: {
      data: ['摄入热量', '消耗热量', '预算线'],
      bottom: 0,
      icon: 'roundRect'
    },
    grid: { left: 50, right: 30, top: 20, bottom: 50 },
    xAxis: {
      type: 'category',
      data: data.map(d => d.date.slice(5)),
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisLabel: { color: '#606266', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      name: '大卡',
      nameTextStyle: { color: '#909399', padding: [0, 0, 0, -30] },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f0f2f5', type: 'dashed' } }
    },
    series: [
      {
        name: '摄入热量', type: 'bar',
        data: data.map(d => d.calories || 0),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#69b1ff' },
            { offset: 1, color: '#409eff' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        barWidth: 18,
        barGap: '30%'
      },
      {
        name: '消耗热量', type: 'bar',
        data: data.map(d => d.calories_burned || 0),
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#f89898' },
            { offset: 1, color: '#f56c6c' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        barWidth: 18
      },
      {
        name: '预算线', type: 'line',
        data: data.map(() => user.value?.daily_calories_budget || 0),
        lineStyle: { color: '#67c23a', type: 'dashed', width: 2 },
        symbol: 'none',
        z: 10
      }
    ]
  })
}

function renderNutrientPie() {
  if (!nutrientPieRef.value || !hasNutrientData.value) return
  if (!nutrientPieChart) nutrientPieChart = echarts.init(nutrientPieRef.value)

  const n = nutrientRatios.value
  nutrientPieChart.setOption({
    tooltip: {
      trigger: 'item',
      formatter: (params) => {
        const items = {
          '蛋白质': { g: n.protein_grams, cal: n.protein_calories, pct: n.protein_percent },
          '碳水化合物': { g: n.carbs_grams, cal: n.carbs_calories, pct: n.carbs_percent },
          '脂肪': { g: n.fat_grams, cal: n.fat_calories, pct: n.fat_percent }
        }
        const item = items[params.name]
        return `${params.name}<br/>${item.g}g (${item.cal}大卡)<br/>占比: ${item.pct}%`
      }
    },
    legend: { bottom: 0, icon: 'circle', itemWidth: 10 },
    series: [{
      type: 'pie',
      radius: ['45%', '72%'],
      center: ['50%', '45%'],
      avoidLabelOverlap: true,
      itemStyle: {
        borderRadius: 10,
        borderColor: '#fff',
        borderWidth: 3
      },
      label: {
        show: true,
        formatter: '{b}\n{d}%',
        fontSize: 12,
        lineHeight: 18
      },
      labelLine: { length: 8, length2: 6 },
      data: [
        { value: n.protein_calories, name: '蛋白质', itemStyle: { color: '#67c23a' } },
        { value: n.carbs_calories, name: '碳水化合物', itemStyle: { color: '#409eff' } },
        { value: n.fat_calories, name: '脂肪', itemStyle: { color: '#e6a23c' } }
      ]
    }]
  })
}

function renderWeightLine() {
  if (!weightLineRef.value || !hasWeightData.value) return
  if (!weightLineChart) weightLineChart = echarts.init(weightLineRef.value)

  const records = weightRecords.value
  const targetWeight = user.value?.target_weight

  weightLineChart.setOption({
    tooltip: {
      trigger: 'axis',
      formatter: (params) => {
        let html = `${params[0].axisValue}<br/>`
        params.forEach(p => {
          if (p.value !== null && p.value !== undefined) {
            html += `${p.marker}${p.seriesName}: ${p.value} kg<br/>`
          }
        })
        return html
      }
    },
    legend: {
      data: ['体重', '目标体重'],
      bottom: 0,
      icon: 'roundRect'
    },
    grid: { left: 50, right: 30, top: 20, bottom: 50 },
    xAxis: {
      type: 'category',
      data: records.map(r => r.record_date.slice(5)),
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisLabel: { color: '#606266', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      name: 'kg',
      nameTextStyle: { color: '#909399', padding: [0, 0, 0, -20] },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f0f2f5', type: 'dashed' } },
      scale: true
    },
    series: [
      {
        name: '体重', type: 'line',
        data: records.map(r => r.weight),
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { color: '#9b59b6', width: 3 },
        itemStyle: { color: '#9b59b6', borderColor: '#fff', borderWidth: 2 },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(155, 89, 182, 0.3)' },
            { offset: 1, color: 'rgba(155, 89, 182, 0.02)' }
          ])
        }
      },
      {
        name: '目标体重', type: 'line',
        data: records.map(() => targetWeight),
        lineStyle: { color: '#f56c6c', type: 'dashed', width: 2 },
        symbol: 'none'
      }
    ]
  })
}

function renderNutrientLine() {
  if (!nutrientLineRef.value || !hasNutrientTimeline.value) return
  if (!nutrientLineChart) nutrientLineChart = echarts.init(nutrientLineRef.value)

  const data = dailyData.value
  nutrientLineChart.setOption({
    tooltip: { trigger: 'axis' },
    legend: {
      data: ['蛋白质', '碳水化合物', '脂肪'],
      bottom: 0,
      icon: 'roundRect'
    },
    grid: { left: 50, right: 30, top: 20, bottom: 50 },
    xAxis: {
      type: 'category',
      data: data.map(d => d.date.slice(5)),
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisLabel: { color: '#606266', fontSize: 11 }
    },
    yAxis: {
      type: 'value',
      name: 'g',
      nameTextStyle: { color: '#909399', padding: [0, 0, 0, -10] },
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f0f2f5', type: 'dashed' } }
    },
    series: [
      {
        name: '蛋白质', type: 'line', smooth: true,
        data: data.map(d => d.protein || null),
        symbol: 'circle', symbolSize: 6,
        lineStyle: { color: '#67c23a', width: 2.5 },
        itemStyle: { color: '#67c23a' },
        connectNulls: true
      },
      {
        name: '碳水化合物', type: 'line', smooth: true,
        data: data.map(d => d.carbs || null),
        symbol: 'circle', symbolSize: 6,
        lineStyle: { color: '#409eff', width: 2.5 },
        itemStyle: { color: '#409eff' },
        connectNulls: true
      },
      {
        name: '脂肪', type: 'line', smooth: true,
        data: data.map(d => d.fat || null),
        symbol: 'circle', symbolSize: 6,
        lineStyle: { color: '#e6a23c', width: 2.5 },
        itemStyle: { color: '#e6a23c' },
        connectNulls: true
      }
    ]
  })
}

function renderCalendarHeatmap() {
  if (!calendarHeatmapRef.value || !calendarData.value) return
  if (!calendarHeatmapChart) calendarHeatmapChart = echarts.init(calendarHeatmapRef.value)

  const cal = calendarData.value.calendar || {}
  const year = cal.year || calendarData.value.year || dayjs().year()
  const month = (cal.month || calendarData.value.month || dayjs().month() + 1) - 1

  const firstDay = new Date(year, month, 1)
  const lastDay = new Date(year, month + 1, 0)
  const startWeekday = firstDay.getDay()
  const totalDays = lastDay.getDate()

  const weekdays = ['日', '一', '二', '三', '四', '五', '六']
  const weeks = Math.ceil((startWeekday + totalDays) / 7)

  const gridData = []
  for (let w = 0; w < weeks; w++) {
    for (let d = 0; d < 7; d++) {
      const dayIdx = w * 7 + d - startWeekday + 1
      if (dayIdx >= 1 && dayIdx <= totalDays) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayIdx).padStart(2, '0')}`
        const workoutInfo = cal[dateStr]
        const value = workoutInfo ? Math.min(workoutInfo.duration || 0, 180) : 0
        gridData.push([d, w, value, dayIdx, dateStr, workoutInfo])
      } else {
        gridData.push([d, w, -1, null, null, null])
      }
    }
  }

  const maxVal = Math.max(...gridData.filter(d => d[2] > 0).map(d => d[2]), 60)

  calendarHeatmapChart.setOption({
    tooltip: {
      formatter: (params) => {
        const d = params.data
        if (!d || !d[4]) return ''
        if (d[5]) {
          return `${d[4]}<br/>训练时长: ${d[5].duration} 分钟<br/>消耗: ${d[5].calories_burned} 大卡<br/>动作数: ${d[5].exercises} 个`
        }
        return `${d[4]}<br/>无训练记录`
      }
    },
    grid: { left: 60, right: 40, top: 40, bottom: 60 },
    xAxis: {
      type: 'category',
      data: weekdays,
      position: 'top',
      splitArea: { show: true, areaStyle: { color: ['#fafbfc', '#fff'] } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#909399', fontSize: 12 }
    },
    yAxis: {
      type: 'category',
      data: Array.from({ length: weeks }, (_, i) => `第${i + 1}周`),
      inverse: true,
      splitArea: { show: true, areaStyle: { color: ['#fafbfc', '#fff'] } },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: '#909399', fontSize: 11 }
    },
    visualMap: {
      min: 0,
      max: maxVal,
      calculable: true,
      orient: 'horizontal',
      left: 'center',
      bottom: 10,
      inRange: {
        color: ['#f0f9eb', '#c2e7b0', '#95d475', '#67c23a', '#529b2e']
      },
      text: ['时长高', '时长低'],
      textStyle: { color: '#909399', fontSize: 11 },
      itemWidth: 12,
      itemHeight: 120
    },
    series: [{
      name: '训练时长',
      type: 'heatmap',
      data: gridData.filter(d => d[2] >= 0).map(d => [d[0], d[1], d[2], d[3], d[4], d[5]]),
      label: {
        show: true,
        formatter: (params) => params.data[3] || '',
        color: '#303133',
        fontSize: 12
      },
      itemStyle: {
        borderRadius: 6,
        borderWidth: 2,
        borderColor: '#fff'
      },
      emphasis: {
        itemStyle: {
          borderColor: '#409eff',
          borderWidth: 2,
          shadowBlur: 10,
          shadowColor: 'rgba(64, 158, 255, 0.3)'
        }
      }
    }]
  })
}

function handleResize() {
  caloriesBarChart?.resize()
  nutrientPieChart?.resize()
  weightLineChart?.resize()
  nutrientLineChart?.resize()
  calendarHeatmapChart?.resize()
}

watch(() => userStore.userId, loadData, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
})
</script>

<style scoped>
.filter-section {
  display: flex;
  align-items: center;
  transition: all 0.3s;
}

:deep(.el-table th.el-table__cell) {
  background: var(--table-header-bg);
  color: var(--text-secondary);
  font-weight: 600;
  transition: background 0.3s;
}
</style>
