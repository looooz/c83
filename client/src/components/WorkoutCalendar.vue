<template>
  <div class="workout-calendar">
    <div class="calendar-header">
      <el-button :icon="ArrowLeft" circle size="small" @click="prevMonth" />
      <div class="calendar-title">{{ currentYear }}年{{ currentMonth + 1 }}月</div>
      <el-button :icon="ArrowRight" circle size="small" @click="nextMonth" />
      <el-button type="primary" link size="small" @click="goToday">今天</el-button>
    </div>

    <div class="calendar-weekdays">
      <div v-for="day in weekDays" :key="day" class="weekday">{{ day }}</div>
    </div>

    <div class="calendar-grid">
      <div
        v-for="(cell, idx) in calendarCells"
        :key="idx"
        :class="getCellClass(cell)"
        @click="cell.date && handleDateClick(cell)"
      >
        <span class="day-number">{{ cell.day }}</span>
        <div v-if="cell.hasWorkout" class="workout-dot"></div>
        <div v-if="cell.workoutInfo" class="workout-info">
          <span>{{ cell.workoutInfo.calories }}卡</span>
        </div>
      </div>
    </div>

    <div class="calendar-legend">
      <div class="legend-item">
        <span class="legend-dot today-dot"></span>
        <span>今天</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot workout-dot-box"></span>
        <span>已训练</span>
      </div>
      <div class="legend-item">
        <span class="legend-dot selected-dot"></span>
        <span>已选择</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
import dayjs from 'dayjs'

const props = defineProps({
  modelValue: {
    type: String,
    default: () => dayjs().format('YYYY-MM-DD')
  },
  workoutDates: {
    type: Array,
    default: () => []
  }
})

const emit = defineEmits(['update:modelValue', 'date-change'])

const weekDays = ['日', '一', '二', '三', '四', '五', '六']

const currentYear = ref(dayjs().year())
const currentMonth = ref(dayjs().month())

const calendarCells = computed(() => {
  const firstDay = dayjs(`${currentYear.value}-${String(currentMonth.value + 1).padStart(2, '0')}-01`)
  const daysInMonth = firstDay.daysInMonth()
  const firstWeekDay = firstDay.day()
  const today = dayjs().format('YYYY-MM-DD')
  const selected = props.modelValue

  const workoutMap = {}
  props.workoutDates.forEach(w => {
    workoutMap[w.log_date] = w
  })

  const cells = []

  for (let i = 0; i < firstWeekDay; i++) {
    cells.push({ day: '', date: null, isCurrentMonth: false })
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${currentYear.value}-${String(currentMonth.value + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({
      day: d,
      date: dateStr,
      isCurrentMonth: true,
      isToday: dateStr === today,
      isSelected: dateStr === selected,
      hasWorkout: !!workoutMap[dateStr],
      workoutInfo: workoutMap[dateStr]
    })
  }

  while (cells.length % 7 !== 0) {
    cells.push({ day: '', date: null, isCurrentMonth: false })
  }

  return cells
})

function getCellClass(cell) {
  const classes = ['calendar-day']
  if (!cell.date) classes.push('empty')
  if (cell.isToday) classes.push('today')
  if (cell.isSelected) classes.push('selected')
  if (cell.hasWorkout) classes.push('has-workout')
  return classes
}

function prevMonth() {
  if (currentMonth.value === 0) {
    currentMonth.value = 11
    currentYear.value--
  } else {
    currentMonth.value--
  }
}

function nextMonth() {
  if (currentMonth.value === 11) {
    currentMonth.value = 0
    currentYear.value++
  } else {
    currentMonth.value++
  }
}

function goToday() {
  currentYear.value = dayjs().year()
  currentMonth.value = dayjs().month()
  const today = dayjs().format('YYYY-MM-DD')
  handleDateClick({ date: today })
}

function handleDateClick(cell) {
  if (!cell.date) return
  emit('update:modelValue', cell.date)
  emit('date-change', cell.date)
}

watch(() => props.modelValue, (val) => {
  if (val) {
    const d = dayjs(val)
    if (d.year() !== currentYear.value || d.month() !== currentMonth.value) {
      currentYear.value = d.year()
      currentMonth.value = d.month()
    }
  }
}, { immediate: true })
</script>

<style scoped>
.workout-calendar {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 16px;
  transition: background 0.3s;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  margin-bottom: 16px;
}

.calendar-title {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  min-width: 120px;
  text-align: center;
}

.calendar-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
  margin-bottom: 8px;
}

.weekday {
  text-align: center;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-placeholder);
  padding: 8px 0;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 6px;
}

.calendar-day {
  aspect-ratio: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  cursor: pointer;
  position: relative;
  transition: all 0.3s;
  font-size: 13px;
  padding: 4px;
  border: 2px solid transparent;
}

.calendar-day.empty {
  background: transparent;
  cursor: default;
}

.calendar-day.today {
  border-color: #409eff;
}

.calendar-day.selected {
  background: #ecf5ff;
  color: #409eff;
  font-weight: 600;
  border-color: #409eff;
}

.calendar-day.has-workout {
  background: linear-gradient(135deg, #67c23a 0%, #85ce61 100%);
  color: var(--bg-secondary);
  font-weight: 600;
  transition: background 0.3s;
}

.calendar-day.has-workout.selected {
  border-color: #529b2e;
}

.calendar-day:hover:not(.empty) {
  background: var(--bg-primary);
  transform: translateY(-1px);
}

.calendar-day.has-workout:hover {
  background: linear-gradient(135deg, #529b2e 0%, #67c23a 100%);
}

.day-number {
  font-size: 14px;
  line-height: 1.2;
}

.workout-dot {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--bg-secondary);
  margin-top: 3px;
}

.calendar-day:not(.has-workout) .workout-dot {
  display: none;
}

.workout-info {
  font-size: 10px;
  opacity: 0.9;
  margin-top: 2px;
  line-height: 1;
}

.calendar-legend {
  display: flex;
  justify-content: center;
  gap: 20px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--border-color);
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}

.legend-dot {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  border: 2px solid transparent;
}

.today-dot {
  border-color: #409eff;
  background: var(--bg-secondary);
}

.workout-dot-box {
  background: linear-gradient(135deg, #67c23a 0%, #85ce61 100%);
  transition: background 0.3s;
}

.selected-dot {
  background: #ecf5ff;
  border-color: #409eff;
}
</style>
