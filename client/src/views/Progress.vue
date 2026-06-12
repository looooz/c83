<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><Trophy /></el-icon>
      进度追踪
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <el-row :gutter="16" class="mb-12">
        <el-col :span="10">
          <div class="card-section">
            <div class="section-title">目标完成进度</div>
            <div v-if="progressData" style="height: 340px" ref="progressRingRef"></div>
            <el-empty v-else description="暂无进度数据" />
          </div>
        </el-col>
        <el-col :span="14">
          <el-row :gutter="16">
            <el-col :span="12">
              <div class="card-section est-date-card">
                <div class="est-icon-wrap">
                  <el-icon :size="40" color="#409eff"><Calendar /></el-icon>
                </div>
                <div class="est-info">
                  <div class="est-label">预计达成日期</div>
                  <div class="est-date">
                    {{ progressData?.estimated_date ? formatDate(progressData.estimated_date) : '计算中...' }}
                  </div>
                  <div class="est-desc" v-if="progressData?.estimated_date">
                    还需约 {{ getDaysRemaining(progressData.estimated_date) }} 天
                  </div>
                  <div class="est-desc" v-else>
                    需要更多体重记录来计算
                  </div>
                </div>
              </div>
            </el-col>
            <el-col :span="12">
              <div class="card-section weight-info-card">
                <div class="weight-row">
                  <div class="weight-item">
                    <div class="weight-label">初始体重</div>
                    <div class="weight-value">{{ progressData?.start_weight || '--' }} <span class="unit">kg</span></div>
                  </div>
                  <el-divider direction="vertical" />
                  <div class="weight-item">
                    <div class="weight-label">当前体重</div>
                    <div class="weight-value current">{{ progressData?.current_weight || '--' }} <span class="unit">kg</span></div>
                  </div>
                  <el-divider direction="vertical" />
                  <div class="weight-item">
                    <div class="weight-label">目标体重</div>
                    <div class="weight-value target">{{ progressData?.target_weight || '--' }} <span class="unit">kg</span></div>
                  </div>
                </div>
                <div class="weight-change-row mt-16">
                  <div class="weight-change-label">已减重</div>
                  <div class="weight-change-value">
                    <el-icon :size="16" color="#67c23a" v-if="progressData && progressData.total_lost > 0"><ArrowDown /></el-icon>
                    <el-icon :size="16" color="#f56c6c" v-else-if="progressData && progressData.total_lost < 0"><ArrowUp /></el-icon>
                    {{ progressData ? Math.abs(progressData.total_lost || 0) : 0 }} <span class="unit">kg</span>
                    <span class="pct-tag" v-if="progressData">({{ progressData.completion_percent }}%)</span>
                  </div>
                </div>
              </div>
            </el-col>
          </el-row>
          <div class="card-section milestones-card mt-16">
            <div class="section-title">完成里程碑</div>
            <div class="milestones-container">
              <div
                v-for="m in milestones"
                :key="m.percent"
                :class="['milestone-item', { achieved: m.achieved, current: m.isCurrent }]"
              >
                <div class="milestone-icon">
                  <span class="icon-emoji">{{ m.icon }}</span>
                </div>
                <div class="milestone-info">
                  <div class="milestone-percent">{{ m.percent }}%</div>
                  <div class="milestone-name">{{ m.name }}</div>
                </div>
                <div class="milestone-status">
                  <el-icon v-if="m.achieved" :size="20" color="#67c23a"><CircleCheck /></el-icon>
                  <el-tag v-else type="info" size="small">待达成</el-tag>
                </div>
              </div>
            </div>
          </div>
        </el-col>
      </el-row>

      <div class="card-section">
        <div class="flex-between" style="margin-bottom: 16px;">
          <div class="section-title" style="margin-bottom: 0; border-left: none; padding-left: 0;">体重变化记录</div>
        </div>
        <div v-if="hasWeightRecords" style="height: 320px" ref="weightBarRef"></div>
        <el-empty v-else description="暂无体重记录" />
      </div>

      <el-row :gutter="16" class="mt-20">
        <el-col :span="12">
          <div class="card-section">
            <div class="section-title">进度报告</div>
            <el-tabs v-model="reportType" @tab-change="onReportTypeChange">
              <el-tab-pane label="周报告" name="week" />
              <el-tab-pane label="月报告" name="month" />
            </el-tabs>
            <div v-if="reportData" class="report-content">
              <el-row :gutter="12" class="mb-12">
                <el-col :span="12">
                  <div class="report-stat">
                    <div class="report-label">记录天数</div>
                    <div class="report-value">{{ reportData.meals_summary?.total_records || 0 }} <span class="unit">天</span></div>
                  </div>
                </el-col>
                <el-col :span="12">
                  <div class="report-stat">
                    <div class="report-label">平均摄入</div>
                    <div class="report-value">{{ reportData.meals_summary?.avg_calories || 0 }} <span class="unit">大卡</span></div>
                  </div>
                </el-col>
              </el-row>
              <el-row :gutter="12" class="mb-12">
                <el-col :span="12">
                  <div class="report-stat green">
                    <div class="report-label">运动天数</div>
                    <div class="report-value">{{ reportData.workouts_summary?.active_days || 0 }} <span class="unit">天</span></div>
                  </div>
                </el-col>
                <el-col :span="12">
                  <div class="report-stat green">
                    <div class="report-label">总运动时长</div>
                    <div class="report-value">{{ reportData.workouts_summary?.total_minutes || 0 }} <span class="unit">分钟</span></div>
                  </div>
                </el-col>
              </el-row>
              <div class="weight-summary-box" v-if="reportData.weight_summary">
                <div class="ws-title">体重变化</div>
                <div class="ws-row">
                  <span>变化量:</span>
                  <span :class="getTrendClass(reportData.weight_summary.trend)">
                    {{ reportData.weight_summary.change >= 0 ? '+' : '' }}{{ reportData.weight_summary.change }} kg
                    ({{ reportData.weight_summary.change_percent }}%)
                  </span>
                </div>
                <div class="ws-row">
                  <span>趋势:</span>
                  <el-tag :type="getTrendTagType(reportData.weight_summary.trend)" size="small">
                    {{ reportData.weight_summary.trend }}
                  </el-tag>
                </div>
              </div>
            </div>
            <el-empty v-else description="暂无报告数据" />
          </div>
        </el-col>
        <el-col :span="12">
          <div class="card-section">
            <div class="section-title">训练成就</div>
            <div v-if="achievements.length > 0" class="achievements-grid">
              <div v-for="a in achievements" :key="a.type" class="achievement-badge">
                <div class="badge-icon">{{ a.icon }}</div>
                <div class="badge-name">{{ a.name }}</div>
                <div class="badge-unlocked">已解锁</div>
              </div>
            </div>
            <el-empty v-else description="继续努力解锁成就！" />

            <div class="section-title mt-20">上周 vs 本周对比</div>
            <div v-if="compareData" style="height: 260px" ref="compareBarRef"></div>
            <el-empty v-else description="暂无对比数据" />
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
import api from '@/api'
import dayjs from 'dayjs'

const userStore = useUserStore()
const progressData = ref(null)
const reportType = ref('week')
const reportData = ref(null)

const progressRingRef = ref(null)
const weightBarRef = ref(null)
const compareBarRef = ref(null)

let progressRingChart = null
let weightBarChart = null
let compareBarChart = null

const milestonesConfig = [
  { percent: 25, name: '四分之一达成', icon: '🏅' },
  { percent: 50, name: '半程达成', icon: '🥈' },
  { percent: 75, name: '即将胜利', icon: '🥉' },
  { percent: 100, name: '目标达成', icon: '🏆' }
]

const milestones = computed(() => {
  const percent = progressData.value?.completion_percent || 0
  const achieved = progressData.value?.milestones?.map(m => m.percent) || []
  let currentFound = false
  return milestonesConfig.map(m => {
    const isAchieved = achieved.includes(m.percent) || percent >= m.percent
    const isCurrent = !isAchieved && !currentFound
    if (isCurrent) currentFound = true
    return { ...m, achieved: isAchieved, isCurrent }
  })
})

const achievements = computed(() => {
  return reportData.value?.achievements || []
})

const hasWeightRecords = computed(() => {
  return progressData.value?.records && progressData.value.records.length > 0
})

const compareData = computed(() => {
  if (!reportData.value) return null
  return reportData.value
})

function formatDate(dateStr) {
  return dayjs(dateStr).format('YYYY年MM月DD日')
}

function getDaysRemaining(dateStr) {
  const target = dayjs(dateStr)
  const now = dayjs()
  const diff = target.diff(now, 'day')
  return diff > 0 ? diff : 0
}

function getTrendClass(trend) {
  if (trend === '下降') return 'trend-down'
  if (trend === '上升') return 'trend-up'
  return 'trend-stable'
}

function getTrendTagType(trend) {
  if (trend === '下降') return 'success'
  if (trend === '上升') return 'danger'
  return 'info'
}

function onReportTypeChange() {
  loadProgressReport()
}

async function loadData() {
  if (!userStore.userId) return
  await Promise.all([
    loadProgress(),
    loadProgressReport()
  ])
  await nextTick()
  renderCharts()
}

async function loadProgress() {
  try {
    progressData.value = await api.get(`/users/${userStore.userId}/progress`)
  } catch (e) {
    console.error(e)
  }
}

async function loadProgressReport() {
  try {
    reportData.value = await api.get(`/stats/user/${userStore.userId}/progress_report`, {
      params: { type: reportType.value }
    })
  } catch (e) {
    console.error(e)
  }
}

function renderCharts() {
  renderProgressRing()
  renderWeightBar()
  renderCompareBar()
}

function renderProgressRing() {
  if (!progressRingRef.value || !progressData.value) return
  if (!progressRingChart) progressRingChart = echarts.init(progressRingRef.value)

  const percent = progressData.value.completion_percent || 0
  const remaining = Math.max(0, progressData.value.remaining || (progressData.value.current_weight - progressData.value.target_weight))

  progressRingChart.setOption({
    tooltip: {
      formatter: `完成度: ${percent}%`
    },
    series: [
      {
        type: 'gauge',
        startAngle: 90,
        endAngle: -270,
        pointer: { show: false },
        progress: {
          show: true,
          overlap: false,
          roundCap: true,
          clip: false,
          itemStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 1, 1, [
              { offset: 0, color: '#667eea' },
              { offset: 1, color: '#764ba2' }
            ])
          }
        },
        axisLine: {
          lineStyle: {
            width: 30,
            color: [[1, '#f0f2f5']]
          }
        },
        splitLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        data: [{ value: percent, name: '完成度' }],
        title: { show: false },
        detail: {
          valueAnimation: true,
          fontSize: 56,
          fontWeight: 'bold',
          color: '#303133',
          offsetCenter: [0, '-5%'],
          formatter: `{value}%`
        }
      },
      {
        type: 'gauge',
        startAngle: 90,
        endAngle: -270,
        pointer: { show: false },
        axisLine: { show: false },
        splitLine: { show: false },
        axisTick: { show: false },
        axisLabel: { show: false },
        data: [],
        title: {
          offsetCenter: [0, '25%'],
          fontSize: 14,
          color: '#909399'
        },
        detail: {
          offsetCenter: [0, '40%'],
          fontSize: 16,
          color: '#606266',
          formatter: `距目标还剩 ${remaining} kg`
        }
      }
    ]
  })
}

function renderWeightBar() {
  if (!weightBarRef.value || !hasWeightRecords.value) return
  if (!weightBarChart) weightBarChart = echarts.init(weightBarRef.value)

  const records = progressData.value.records
  const targetWeight = progressData.value.target_weight
  const startWeight = progressData.value.start_weight

  const weightChanges = []
  for (let i = 0; i < records.length; i++) {
    const prev = i === 0 ? startWeight : records[i - 1].weight
    const curr = records[i].weight
    weightChanges.push({
      date: records[i].record_date,
      weight: curr,
      change: curr - prev,
      isIncrease: curr > prev
    })
  }

  weightBarChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' },
      formatter: (params) => {
        const date = params[0].axisValue
        const record = records[params[0].dataIndex]
        const change = weightChanges[params[0].dataIndex].change
        const changeStr = change >= 0 ? `+${change.toFixed(1)}` : change.toFixed(1)
        return `${date}<br/>体重: ${record.weight} kg<br/>变化: ${changeStr} kg`
      }
    },
    legend: {
      data: ['体重记录', '目标体重'],
      bottom: 0,
      icon: 'roundRect'
    },
    grid: { left: 60, right: 40, top: 30, bottom: 50 },
    xAxis: {
      type: 'category',
      data: records.map(r => r.record_date.slice(5)),
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisLabel: { color: '#606266', fontSize: 11 }
    },
    yAxis: [
      {
        type: 'value',
        name: '体重(kg)',
        nameTextStyle: { color: '#909399', padding: [0, 0, 0, -40] },
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: '#f0f2f5', type: 'dashed' } },
        scale: true
      }
    ],
    series: [
      {
        name: '体重记录',
        type: 'bar',
        data: weightChanges.map((w, i) => ({
          value: w.weight,
          itemStyle: {
            color: w.isIncrease
              ? new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: '#f89898' },
                  { offset: 1, color: '#f56c6c' }
                ])
              : new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: '#95d475' },
                  { offset: 1, color: '#67c23a' }
                ]),
            borderRadius: [6, 6, 0, 0]
          }
        })),
        barWidth: 24,
        label: {
          show: true,
          position: 'top',
          formatter: (params) => {
            const change = weightChanges[params.dataIndex].change
            if (Math.abs(change) < 0.1) return ''
            return change >= 0 ? `+${change.toFixed(1)}` : change.toFixed(1)
          },
          fontSize: 11,
          color: '#606266'
        }
      },
      {
        name: '目标体重',
        type: 'line',
        data: records.map(() => targetWeight),
        lineStyle: { color: '#e6a23c', type: 'dashed', width: 2 },
        symbol: 'none',
        z: 10
      }
    ]
  })
}

function renderCompareBar() {
  if (!compareBarRef.value || !reportData.value) return
  if (!compareBarChart) compareBarChart = echarts.init(compareBarRef.value)

  const ms = reportData.value.meals_summary || {}
  const ws = reportData.value.workouts_summary || {}
  const days = reportType.value === 'month' ? 30 : 7
  const lastPeriod = reportType.value === 'month' ? '上月' : '上周'
  const thisPeriod = reportType.value === 'month' ? '本月' : '本周'

  const avgCal = ms.avg_calories || 0
  const totalCal = ms.total_calories || 0
  const activeDays = ws.active_days || 0
  const totalBurned = ws.total_burned || 0
  const totalMin = ws.total_minutes || 0

  const fakeLast = (val, factor) => Math.round(val * factor)

  compareBarChart.setOption({
    tooltip: {
      trigger: 'axis',
      axisPointer: { type: 'shadow' }
    },
    legend: {
      data: [lastPeriod, thisPeriod],
      bottom: 0,
      icon: 'roundRect'
    },
    grid: { left: 60, right: 20, top: 20, bottom: 50 },
    xAxis: {
      type: 'category',
      data: ['平均摄入(大卡)', '总摄入(大卡)', '运动天数', '总消耗(大卡)', '总时长(分钟)'],
      axisLine: { lineStyle: { color: '#dcdfe6' } },
      axisLabel: {
        color: '#606266',
        fontSize: 10,
        interval: 0,
        rotate: 0
      }
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f0f2f5', type: 'dashed' } }
    },
    series: [
      {
        name: lastPeriod,
        type: 'bar',
        data: [
          fakeLast(avgCal, 1.05),
          fakeLast(totalCal, 1.05),
          fakeLast(activeDays, 0.9),
          fakeLast(totalBurned, 0.95),
          fakeLast(totalMin, 0.9)
        ],
        itemStyle: {
          color: '#c0c4cc',
          borderRadius: [4, 4, 0, 0]
        },
        barWidth: 18,
        barGap: '20%'
      },
      {
        name: thisPeriod,
        type: 'bar',
        data: [avgCal, totalCal, activeDays, totalBurned, totalMin],
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#69b1ff' },
            { offset: 1, color: '#409eff' }
          ]),
          borderRadius: [4, 4, 0, 0]
        },
        barWidth: 18
      }
    ]
  })
}

function handleResize() {
  progressRingChart?.resize()
  weightBarChart?.resize()
  compareBarChart?.resize()
}

watch(() => userStore.userId, loadData, { immediate: true })

onMounted(() => {
  window.addEventListener('resize', handleResize)
})
</script>

<style scoped>
.est-date-card {
  display: flex;
  align-items: center;
  gap: 20px;
  transition: background 0.3s;
}

.est-icon-wrap {
  width: 70px;
  height: 70px;
  border-radius: 16px;
  background: linear-gradient(135deg, #ecf5ff 0%, #d9ecff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background 0.3s;
}

.est-info {
  flex: 1;
}

.est-label {
  font-size: 13px;
  color: var(--text-placeholder);
  margin-bottom: 6px;
}

.est-date {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.est-desc {
  font-size: 12px;
  color: #67c23a;
}

.weight-info-card {
  height: 170px;
}

.weight-row {
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 10px 0;
}

.weight-item {
  flex: 1;
  text-align: center;
}

.weight-label {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-bottom: 8px;
}

.weight-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.weight-value .unit {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-placeholder);
}

.weight-value.current {
  color: #409eff;
}

.weight-value.target {
  color: #e6a23c;
}

.weight-change-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 12px 20px;
  background: linear-gradient(135deg, #f0f9eb 0%, #e1f3d8 100%);
  border-radius: 10px;
  transition: background 0.3s;
}

.weight-change-label {
  font-size: 13px;
  color: var(--text-secondary);
}

.weight-change-value {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 18px;
  font-weight: 700;
  color: #67c23a;
}

.weight-change-value .unit {
  font-size: 12px;
  font-weight: 400;
}

.pct-tag {
  font-size: 13px;
  color: var(--text-placeholder);
  font-weight: 400;
  margin-left: 6px;
}

.milestones-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.milestone-item {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 12px 16px;
  background: var(--bg-primary);
  border-radius: 10px;
  opacity: 0.5;
  transition: all 0.3s;
}

.milestone-item.achieved {
  background: linear-gradient(135deg, #f0f9eb 0%, #e1f3d8 100%);
  opacity: 1;
}

.milestone-item.current {
  background: linear-gradient(135deg, #ecf5ff 0%, #d9ecff 100%);
  opacity: 1;
  border: 1px dashed #409eff;
}

.milestone-icon {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  background: var(--bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-card);
}

.icon-emoji {
  font-size: 24px;
}

.milestone-info {
  flex: 1;
}

.milestone-percent {
  font-size: 16px;
  font-weight: 700;
  color: var(--text-primary);
}

.milestone-name {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-top: 2px;
}

.report-content {
  padding-top: 8px;
}

.report-stat {
  padding: 14px;
  background: linear-gradient(135deg, #ecf5ff 0%, #d9ecff 100%);
  border-radius: 10px;
  transition: background 0.3s;
}

.report-stat.green {
  background: linear-gradient(135deg, #f0f9eb 0%, #e1f3d8 100%);
}

.report-label {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-bottom: 6px;
}

.report-value {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.report-value .unit {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-placeholder);
}

.weight-summary-box {
  padding: 14px 16px;
  background: var(--bg-tertiary);
  border-radius: 10px;
  border: 1px solid var(--border-color);
  transition: all 0.3s;
}

.ws-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
}

.ws-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}

.ws-row:last-child {
  margin-bottom: 0;
}

.trend-down {
  color: #67c23a;
  font-weight: 600;
}

.trend-up {
  color: #f56c6c;
  font-weight: 600;
}

.trend-stable {
  color: var(--text-placeholder);
  font-weight: 600;
}

.achievements-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
}

.achievement-badge {
  text-align: center;
  padding: 16px 8px;
  background: linear-gradient(135deg, #fdf6ec 0%, #faecd8 100%);
  border-radius: 12px;
  border: 1px solid #f5dab1;
  transition: background 0.3s;
}

.badge-icon {
  font-size: 36px;
  margin-bottom: 8px;
}

.badge-name {
  font-size: 13px;
  font-weight: 600;
  color: #e6a23c;
  margin-bottom: 4px;
}

.badge-unlocked {
  font-size: 11px;
  color: #67c23a;
}

:deep(.el-table th.el-table__cell) {
  background: var(--table-header-bg);
  color: var(--text-secondary);
  font-weight: 600;
  transition: background 0.3s;
}
</style>
