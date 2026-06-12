<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><Trophy /></el-icon>
      健身计划
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <el-row :gutter="16" class="stats-row">
        <el-col :span="8">
          <div class="stat-card">
            <div class="label">训练总次数</div>
            <div class="value">{{ overallSummary.total_sessions || 0 }}<span class="unit">次</span></div>
            <div class="sub">累计坚持，棒棒哒！</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="stat-card green">
            <div class="label">训练总时长</div>
            <div class="value">{{ overallSummary.total_duration || 0 }}<span class="unit">分钟</span></div>
            <div class="sub">每一分钟都是蜕变</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="stat-card orange">
            <div class="label">总消耗热量</div>
            <div class="value">{{ overallSummary.total_calories || 0 }}<span class="unit">大卡</span></div>
            <div class="sub">燃烧脂肪，塑造身材</div>
          </div>
        </el-col>
      </el-row>

      <el-tabs v-model="activeTab" class="workout-tabs">
        <el-tab-pane label="预设计划" name="presets">
          <div class="preset-list">
            <el-row :gutter="16">
              <el-col :span="12" v-for="preset in presetPlans" :key="preset.type">
                <div :class="['preset-card', preset.type]">
                  <div class="preset-icon">
                    <el-icon :size="40"><component :is="getPresetIcon(preset.type)" /></el-icon>
                  </div>
                  <div class="preset-content">
                    <div class="preset-name">{{ preset.name }}</div>
                    <div class="preset-desc">{{ preset.description }}</div>
                    <div class="preset-meta">
                      <el-tag size="small" type="info">{{ preset.frequency }}</el-tag>
                    </div>
                  </div>
                  <div class="preset-actions">
                    <el-button type="primary" :icon="View" size="small" @click="viewPresetDetail(preset)">
                      查看
                    </el-button>
                    <el-button type="success" :icon="Plus" size="small" @click="assignPlan(preset)">
                      分配
                    </el-button>
                  </div>
                </div>
              </el-col>
            </el-row>
          </div>
        </el-tab-pane>

        <el-tab-pane label="我的计划" name="mine">
          <div v-if="myPlans.length === 0" class="empty-wrapper">
            <el-empty description="还没有分配任何计划，快去「预设计划」选择一个吧~" />
          </div>
          <div v-else class="my-plans-list">
            <div v-for="plan in myPlans" :key="plan.id" class="my-plan-card">
              <div class="plan-header">
                <div class="plan-icon">
                  <el-icon :size="28"><component :is="getPresetIcon(plan.plan_type)" /></el-icon>
                </div>
                <div class="plan-info">
                  <div class="plan-name">{{ plan.name }}</div>
                  <div class="plan-meta">
                    <el-tag size="small">{{ plan.frequency }}</el-tag>
                    <span class="plan-count">{{ plan.exercise_count || 0 }}个动作</span>
                    <span class="plan-date">分配于 {{ formatDate(plan.created_at) }}</span>
                  </div>
                </div>
                <div class="plan-actions">
                  <el-button type="primary" :icon="View" link @click="viewPlanDetail(plan)">
                    详情
                  </el-button>
                  <el-button type="danger" :icon="Delete" link @click="deletePlan(plan)">
                    删除
                  </el-button>
                </div>
              </div>
              <div class="plan-desc">{{ plan.description }}</div>
            </div>
          </div>
        </el-tab-pane>

        <el-tab-pane label="训练打卡" name="log">
          <el-row :gutter="16">
            <el-col :span="10">
              <div class="card-section">
                <div class="section-title">
                  <el-icon><Calendar /></el-icon>
                  训练日历
                </div>
                <WorkoutCalendar
                  v-model="selectedDate"
                  :workout-dates="workoutDates"
                  @date-change="onDateChange"
                />
              </div>
            </el-col>

            <el-col :span="14">
              <div class="card-section">
                <div class="section-title flex-between">
                  <span><el-icon><EditPen /></el-icon> 记录训练 - {{ selectedDate }}</span>
                  <el-button type="primary" :icon="Plus" size="small" @click="openLogDialog">
                    添加打卡
                  </el-button>
                </div>

                <div v-if="selectedDateLogs.length === 0" class="empty-wrapper">
                  <el-empty description="当天还没有训练记录" />
                </div>
                <div v-else class="daily-logs">
                  <div
                    v-for="log in selectedDateLogs"
                    :key="log.id"
                    class="log-item"
                  >
                    <div class="log-left">
                      <div class="log-icon"><el-icon><Sunny /></el-icon></div>
                      <div class="log-info">
                        <div class="log-name">{{ log.exercise_name }}</div>
                        <div class="log-meta">
                          <span>{{ log.sets_completed }}组</span>
                          <span class="divider">·</span>
                          <span>{{ log.duration }}分钟</span>
                          <span class="divider">·</span>
                          <span class="calories-text">{{ log.calories_burned }}大卡</span>
                        </div>
                        <div v-if="log.notes" class="log-notes">{{ log.notes }}</div>
                      </div>
                    </div>
                    <div class="log-actions">
                      <el-button type="danger" :icon="Delete" link size="small" @click="deleteLog(log)">
                        删除
                      </el-button>
                    </div>
                  </div>
                </div>
              </div>
            </el-col>
          </el-row>
        </el-tab-pane>

        <el-tab-pane label="训练日志" name="history">
          <el-row :gutter="16">
            <el-col :span="8">
              <div class="card-section">
                <div class="section-title">
                  <el-icon><Calendar /></el-icon>
                  日历概览
                </div>
                <WorkoutCalendar
                  v-model="historySelectedDate"
                  :workout-dates="workoutDates"
                  @date-change="onHistoryDateChange"
                />
              </div>
            </el-col>

            <el-col :span="16">
              <div class="card-section">
                <div class="section-title flex-between">
                  <span><el-icon><List /></el-icon> 训练记录</span>
                  <span class="text-sm text-gray">共 {{ workoutLogs.length }} 条记录</span>
                </div>

                <el-table
                  :data="workoutLogs"
                  size="default"
                  style="width: 100%"
                  :max-height="560"
                >
                  <el-table-column prop="log_date" label="日期" width="120">
                    <template #default="{ row }">
                      <div class="date-cell">
                        <div class="date-main">{{ formatDate(row.log_date) }}</div>
                        <div class="date-week">{{ getWeekDay(row.log_date) }}</div>
                      </div>
                    </template>
                  </el-table-column>
                  <el-table-column prop="exercise_name" label="动作" min-width="140">
                    <template #default="{ row }">
                      <span class="exercise-name">{{ row.exercise_name }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="组数" width="80" align="center">
                    <template #default="{ row }">
                      <el-tag size="small" type="primary">{{ row.sets_completed }}</el-tag>
                    </template>
                  </el-table-column>
                  <el-table-column label="时长" width="100" align="center">
                    <template #default="{ row }">
                      <span>{{ row.duration }} <span class="text-gray">分钟</span></span>
                    </template>
                  </el-table-column>
                  <el-table-column label="消耗" width="100" align="center">
                    <template #default="{ row }">
                      <span class="calories-text">{{ row.calories_burned }}</span>
                      <span class="text-gray">大卡</span>
                    </template>
                  </el-table-column>
                  <el-table-column prop="notes" label="备注" min-width="120" show-overflow-tooltip>
                    <template #default="{ row }">
                      <span class="text-gray">{{ row.notes || '-' }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="操作" width="80" align="center" fixed="right">
                    <template #default="{ row }">
                      <el-button type="danger" :icon="Delete" link size="small" @click="deleteLog(row)">
                        删除
                      </el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
            </el-col>
          </el-row>
        </el-tab-pane>
      </el-tabs>

      <el-dialog
        v-model="planDetailVisible"
        :title="currentPlanDetail?.name || '计划详情'"
        width="680px"
        :close-on-click-modal="false"
      >
        <div v-if="currentPlanDetail" class="plan-detail">
          <div class="pd-header">
            <div class="pd-icon">
              <el-icon :size="36"><component :is="getPresetIcon(currentPlanDetail.plan_type || currentPlanDetail.type)" /></el-icon>
            </div>
            <div class="pd-info">
              <div class="pd-name">{{ currentPlanDetail.name }}</div>
              <div class="pd-desc">{{ currentPlanDetail.description }}</div>
              <div class="pd-meta">
                <el-tag type="primary" size="small">{{ currentPlanDetail.frequency }}</el-tag>
              </div>
            </div>
          </div>

          <div class="pd-week-list">
            <div v-for="(exercises, day) in displayExercises" :key="day" class="pd-day-block">
              <div class="pd-day-header">
                <el-icon><Sunny /></el-icon>
                周{{ getDayName(day) }}
                <el-tag size="small" type="info" style="margin-left: 8px;">
                  {{ exercises.length }}个动作
                </el-tag>
              </div>
              <div class="pd-exercise-list">
                <div v-for="(ex, idx) in exercises" :key="idx" class="pd-exercise-item">
                  <div class="pd-ex-number">{{ idx + 1 }}</div>
                  <div class="pd-ex-info">
                    <div class="pd-ex-name">{{ ex.name }}</div>
                    <div class="pd-ex-meta">
                      <el-tag size="small" type="success">{{ ex.sets }}组</el-tag>
                      <el-tag size="small" type="warning" style="margin-left: 6px;">{{ ex.reps }}</el-tag>
                      <span v-if="ex.description" class="pd-ex-desc">{{ ex.description }}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <template #footer>
          <el-button @click="planDetailVisible = false">关闭</el-button>
        </template>
      </el-dialog>

      <el-dialog
        v-model="logDialogVisible"
        title="添加训练打卡"
        width="520px"
        :close-on-click-modal="false"
      >
        <el-form
          ref="logFormRef"
          :model="logForm"
          :rules="logFormRules"
          label-width="100px"
        >
          <el-form-item label="训练日期" prop="log_date">
            <el-date-picker
              v-model="logForm.log_date"
              type="date"
              placeholder="选择日期"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="动作名称" prop="exercise_name">
            <el-select
              v-model="logForm.exercise_name"
              placeholder="选择或输入动作"
              filterable
              allow-create
              style="width: 100%"
            >
              <el-option
                v-for="name in exerciseSuggestions"
                :key="name"
                :label="name"
                :value="name"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="完成组数" prop="sets_completed">
            <el-input-number
              v-model="logForm.sets_completed"
              :min="1"
              :max="99"
              :step="1"
              controls-position="right"
              style="width: 160px;"
            />
            <span class="unit-text">组</span>
          </el-form-item>
          <el-form-item label="训练时长" prop="duration">
            <el-input-number
              v-model="logForm.duration"
              :min="1"
              :max="600"
              :step="5"
              controls-position="right"
              style="width: 160px;"
            />
            <span class="unit-text">分钟</span>
          </el-form-item>
          <el-form-item label="消耗热量" prop="calories_burned">
            <el-input-number
              v-model="logForm.calories_burned"
              :min="0"
              :max="9999"
              :step="10"
              controls-position="right"
              style="width: 160px;"
            />
            <span class="unit-text">大卡</span>
          </el-form-item>
          <el-form-item label="备注">
            <el-input
              v-model="logForm.notes"
              type="textarea"
              :rows="3"
              placeholder="可记录训练感受、状态等"
              maxlength="200"
              show-word-limit
            />
          </el-form-item>
        </el-form>

        <template #footer>
          <el-button @click="logDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submittingLog" @click="handleSubmitLog">
            确认打卡
          </el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import {
  Trophy, View, Plus, Delete, Calendar, EditPen, List, Sunny,
  Lightning, HomeFilled, Guide, Loading
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import api from '@/api'
import dayjs from 'dayjs'
import WorkoutCalendar from '@/components/WorkoutCalendar.vue'

const userStore = useUserStore()

const activeTab = ref('presets')

const presetPlans = ref([])
const myPlans = ref([])
const workoutLogs = ref([])
const workoutDates = ref([])
const overallSummary = ref({})

const selectedDate = ref(dayjs().format('YYYY-MM-DD'))
const historySelectedDate = ref(dayjs().format('YYYY-MM-DD'))

const selectedDateLogs = computed(() =>
  workoutLogs.value.filter(l => l.log_date === selectedDate.value)
)

const exerciseSuggestions = [
  '跑步', '跳绳', '游泳', '动感单车', '椭圆机', '开合跳', '高抬腿', '波比跳',
  '深蹲', '箭步蹲', '臀桥', '硬拉', '腿举',
  '俯卧撑', '平板支撑', '卷腹', '仰卧起坐', '俄罗斯转体', '登山跑',
  '卧推', '引体向上', '杠铃划船', '哑铃肩推', '二头弯举', '三头下压',
  '篮球', '羽毛球', '足球', '瑜伽', '普拉提'
]

const planDetailVisible = ref(false)
const currentPlanDetail = ref(null)
const displayExercises = ref({})

const logDialogVisible = ref(false)
const logFormRef = ref(null)
const submittingLog = ref(false)
const defaultLogForm = () => ({
  log_date: dayjs().format('YYYY-MM-DD'),
  exercise_name: '',
  sets_completed: 3,
  duration: 30,
  calories_burned: 150,
  notes: ''
})
const logForm = reactive(defaultLogForm())

const logFormRules = {
  log_date: [{ required: true, message: '请选择训练日期', trigger: 'change' }],
  exercise_name: [{ required: true, message: '请输入动作名称', trigger: 'change' }],
  sets_completed: [{ required: true, message: '请输入组数', trigger: 'blur' }],
  duration: [{ required: true, message: '请输入时长', trigger: 'blur' }],
  calories_burned: [{ required: true, message: '请输入消耗热量', trigger: 'blur' }]
}

const PRESET_ICON_MAP = {
  '减脂计划': Sunny,
  '增肌计划': Lightning,
  '居家计划': HomeFilled,
  '新手入门': Guide
}

function getPresetIcon(type) {
  return PRESET_ICON_MAP[type] || Trophy
}

function formatDate(d) {
  return dayjs(d).format('YYYY-MM-DD')
}

function getWeekDay(d) {
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return days[dayjs(d).day()]
}

function getDayName(day) {
  const d = parseInt(day)
  const names = { 1: '一', 2: '二', 3: '三', 4: '四', 5: '五', 6: '六', 7: '日', 0: '日' }
  return names[d] || d
}

async function loadPresetPlans() {
  try {
    presetPlans.value = await api.get('/workouts/presets')
  } catch (e) {
    console.error(e)
  }
}

async function loadMyPlans() {
  if (!userStore.userId) return
  try {
    myPlans.value = await api.get(`/workouts/user/${userStore.userId}`)
  } catch (e) {
    console.error(e)
  }
}

async function loadWorkoutLogs() {
  if (!userStore.userId) return
  try {
    workoutLogs.value = await api.get(`/workouts/logs/user/${userStore.userId}`)
  } catch (e) {
    console.error(e)
  }
}

async function loadWorkoutDates() {
  if (!userStore.userId) return
  try {
    workoutDates.value = await api.get(`/workouts/logs/summary/user/${userStore.userId}`)
  } catch (e) {
    console.error(e)
  }
}

async function loadOverallSummary() {
  if (!userStore.userId) return
  try {
    const summaries = await api.get(`/workouts/logs/summary/user/${userStore.userId}`)
    const totalSessions = summaries.length
    const totalDuration = summaries.reduce((s, r) => s + (r.duration || 0), 0)
    const totalCalories = summaries.reduce((s, r) => s + (r.calories || 0), 0)
    overallSummary.value = {
      total_sessions: totalSessions,
      total_duration: totalDuration,
      total_calories: totalCalories
    }
  } catch (e) {
    console.error(e)
  }
}

function loadAllData() {
  loadPresetPlans()
  loadMyPlans()
  loadWorkoutLogs()
  loadWorkoutDates()
  loadOverallSummary()
}

function viewPresetDetail(preset) {
  currentPlanDetail.value = { ...preset }
  displayExercises.value = {}
  api.get(`/workouts/presets`).then(() => {
    const detailMap = {
      '减脂计划': {
        1: [
          { name: '跑步', sets: 1, reps: '40分钟', description: '中等强度有氧' },
          { name: '开合跳', sets: 4, reps: '30次', description: '全身热身' },
          { name: '平板支撑', sets: 4, reps: '45秒', description: '核心稳定' },
          { name: '卷腹', sets: 4, reps: '20次', description: '腹部训练' }
        ],
        2: [
          { name: '椭圆机', sets: 1, reps: '45分钟', description: '低冲击有氧' },
          { name: '高抬腿', sets: 4, reps: '30次', description: '腿部+心肺' },
          { name: '俄罗斯转体', sets: 4, reps: '20次/边', description: '腹斜肌' },
          { name: '登山跑', sets: 4, reps: '20次', description: '核心+有氧' }
        ],
        3: [
          { name: '跳绳', sets: 1, reps: '30分钟', description: '高效燃脂' },
          { name: '深蹲跳', sets: 4, reps: '15次', description: '下肢爆发' },
          { name: '仰卧起坐', sets: 4, reps: '25次', description: '腹肌' },
          { name: '侧平板支撑', sets: 3, reps: '30秒/边', description: '侧腹' }
        ],
        4: [
          { name: '动感单车', sets: 1, reps: '50分钟', description: '间歇有氧' },
          { name: '波比跳', sets: 4, reps: '12次', description: '全身燃脂' },
          { name: '反向卷腹', sets: 4, reps: '15次', description: '下腹肌' },
          { name: '俯卧撑', sets: 4, reps: '15次', description: '上肢力量' }
        ],
        5: [
          { name: '游泳', sets: 1, reps: '45分钟', description: '全身有氧' },
          { name: '箭步蹲', sets: 4, reps: '15次/边', description: '腿部塑形' },
          { name: '哑铃划船', sets: 4, reps: '15次', description: '背部训练' },
          { name: '站立提踵', sets: 4, reps: '25次', description: '小腿塑形' }
        ]
      },
      '增肌计划': {
        1: [
          { name: '杠铃卧推', sets: 5, reps: '8-10次', description: '胸大肌主训练' },
          { name: '上斜哑铃卧推', sets: 4, reps: '10-12次', description: '上胸训练' },
          { name: '龙门架夹胸', sets: 3, reps: '12-15次', description: '胸肌中缝' },
          { name: '哑铃肩推', sets: 4, reps: '10次', description: '三角肌前束' },
          { name: '侧平举', sets: 4, reps: '15次', description: '三角肌中束' },
          { name: '三头下压', sets: 4, reps: '12次', description: '肱三头肌' }
        ],
        2: [
          { name: '深蹲', sets: 5, reps: '8-10次', description: '腿部主力训练' },
          { name: '腿举', sets: 4, reps: '10-12次', description: '股四头肌' },
          { name: '罗马尼亚硬拉', sets: 4, reps: '10次', description: '腘绳肌+臀' },
          { name: '腿弯举', sets: 3, reps: '12次', description: '腘绳肌孤立' },
          { name: '坐姿提踵', sets: 4, reps: '15-20次', description: '小腿' },
          { name: '悬垂举腿', sets: 4, reps: '15次', description: '下腹肌' }
        ],
        3: [
          { name: '引体向上', sets: 5, reps: '8-10次', description: '背部宽度' },
          { name: '杠铃划船', sets: 4, reps: '10次', description: '背部厚度' },
          { name: '坐姿划船', sets: 4, reps: '12次', description: '中背训练' },
          { name: '高位下拉', sets: 4, reps: '12次', description: '背阔肌' },
          { name: '二头弯举', sets: 4, reps: '12次', description: '肱二头肌' },
          { name: '锤式弯举', sets: 3, reps: '12次', description: '肱肌' }
        ],
        4: [
          { name: '硬拉', sets: 5, reps: '5-8次', description: '全身力量' },
          { name: '臀推', sets: 4, reps: '12次', description: '臀大肌' },
          { name: '哑铃弓步蹲', sets: 4, reps: '12次/边', description: '下肢综合' },
          { name: '面拉', sets: 4, reps: '15次', description: '后束+上背' },
          { name: '农夫行走', sets: 3, reps: '40米', description: '核心+握力' },
          { name: '负重平板支撑', sets: 4, reps: '60秒', description: '核心稳定' }
        ]
      },
      '居家计划': {
        1: [
          { name: '开合跳', sets: 5, reps: '40次', description: '全身热身有氧' },
          { name: '标准俯卧撑', sets: 4, reps: '15次', description: '胸部+三头' },
          { name: '徒手深蹲', sets: 4, reps: '20次', description: '腿部训练' },
          { name: '平板支撑', sets: 4, reps: '60秒', description: '核心训练' },
          { name: '登山跑', sets: 4, reps: '30次', description: '核心+有氧' }
        ],
        2: [
          { name: '波比跳', sets: 5, reps: '12次', description: '全身燃脂' },
          { name: '跪姿俯卧撑', sets: 4, reps: '15次', description: '上肢力量' },
          { name: '箭步蹲', sets: 4, reps: '15次/边', description: '腿部塑形' },
          { name: '仰卧起坐', sets: 4, reps: '25次', description: '腹肌训练' },
          { name: '开合跳', sets: 4, reps: '50次', description: '心肺训练' }
        ],
        3: [
          { name: '高抬腿', sets: 5, reps: '40次', description: '腿部+心肺' },
          { name: '靠墙静蹲', sets: 4, reps: '60秒', description: '大腿耐力' },
          { name: '臂屈伸(椅子)', sets: 4, reps: '15次', description: '肱三头肌' },
          { name: '俄罗斯转体', sets: 4, reps: '30次', description: '腹斜肌' },
          { name: '原地跳跃', sets: 4, reps: '30次', description: '爆发训练' }
        ],
        4: [
          { name: '跳绳', sets: 5, reps: '100次', description: '高效燃脂有氧' },
          { name: '宽距俯卧撑', sets: 4, reps: '12次', description: '胸肌外侧' },
          { name: '臀桥', sets: 4, reps: '25次', description: '臀部训练' },
          { name: '卷腹', sets: 4, reps: '20次', description: '上腹肌' },
          { name: '俯卧撑跳', sets: 4, reps: '10次', description: '爆发+力量' }
        ],
        5: [
          { name: 'Tabata训练', sets: 8, reps: '20秒+10秒', description: '高强度间歇' },
          { name: '超人式', sets: 4, reps: '15次', description: '下背+臀' },
          { name: '侧平板支撑', sets: 3, reps: '45秒/边', description: '侧腹训练' },
          { name: '爬楼梯', sets: 5, reps: '3层', description: '有氧+臀腿' },
          { name: '婴儿式拉伸', sets: 2, reps: '60秒', description: '放松恢复' }
        ]
      },
      '新手入门': {
        1: [
          { name: '快走热身', sets: 1, reps: '10分钟', description: '轻度热身' },
          { name: '墙壁俯卧撑', sets: 3, reps: '12次', description: '俯卧撑入门' },
          { name: '半蹲', sets: 3, reps: '15次', description: '深蹲基础' },
          { name: '跪姿平板支撑', sets: 3, reps: '30秒', description: '核心基础' },
          { name: '伸展放松', sets: 1, reps: '5分钟', description: '全身拉伸' }
        ],
        2: [
          { name: '原地踏步', sets: 1, reps: '10分钟', description: '热身运动' },
          { name: '椅子辅助深蹲', sets: 3, reps: '12次', description: '腿部训练入门' },
          { name: '推墙训练', sets: 3, reps: '15次', description: '上肢训练入门' },
          { name: '简易卷腹', sets: 3, reps: '15次', description: '腹部训练' },
          { name: '散步放松', sets: 1, reps: '5分钟', description: '恢复放松' }
        ],
        3: [
          { name: '关节环绕热身', sets: 1, reps: '5分钟', description: '关节活动' },
          { name: '站立俯卧撑', sets: 3, reps: '12次', description: '过渡训练' },
          { name: '坐姿抬腿', sets: 3, reps: '15次', description: '腿部力量' },
          { name: '屈膝仰卧起坐', sets: 3, reps: '15次', description: '腹肌入门' },
          { name: '深呼吸放松', sets: 1, reps: '5分钟', description: '身心放松' }
        ]
      }
    }
    displayExercises.value = detailMap[preset.type] || {}
  })
  planDetailVisible.value = true
}

async function viewPlanDetail(plan) {
  try {
    const detail = await api.get(`/workouts/${plan.id}`)
    currentPlanDetail.value = detail
    displayExercises.value = detail.exercises || {}
    planDetailVisible.value = true
  } catch (e) {
    ElMessage.error(e.message || '加载计划详情失败')
  }
}

async function assignPlan(preset) {
  try {
    await ElMessageBox.confirm(
      `确定将「${preset.name}」分配给当前用户吗？`,
      '分配计划',
      { type: 'info', confirmButtonText: '确认分配', cancelButtonText: '取消' }
    )
    await api.post('/workouts/assign', {
      user_id: userStore.userId,
      plan_type: preset.type
    })
    ElMessage.success('计划分配成功')
    loadMyPlans()
    activeTab.value = 'mine'
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '分配失败')
    }
  }
}

async function deletePlan(plan) {
  try {
    await ElMessageBox.confirm(
      `确定删除计划「${plan.name}」吗？删除后无法恢复。`,
      '删除计划',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    await api.delete(`/workouts/${plan.id}`)
    ElMessage.success('删除成功')
    loadMyPlans()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '删除失败')
    }
  }
}

function onDateChange(date) {
  selectedDate.value = date
}

function onHistoryDateChange(date) {
  historySelectedDate.value = date
}

function openLogDialog() {
  Object.assign(logForm, defaultLogForm())
  logForm.log_date = selectedDate.value
  logDialogVisible.value = true
}

async function handleSubmitLog() {
  if (!logFormRef.value) return
  await logFormRef.value.validate(async (valid) => {
    if (!valid) return
    submittingLog.value = true
    try {
      await api.post('/workouts/log', {
        user_id: userStore.userId,
        ...logForm,
        completed: 1
      })
      ElMessage.success('训练打卡成功，继续加油！')
      logDialogVisible.value = false
      loadWorkoutLogs()
      loadWorkoutDates()
      loadOverallSummary()
    } catch (e) {
      ElMessage.error(e.message || '打卡失败')
    } finally {
      submittingLog.value = false
    }
  })
}

async function deleteLog(log) {
  try {
    await ElMessageBox.confirm(
      `确定删除「${log.exercise_name}」的训练记录吗？`,
      '删除记录',
      { type: 'warning', confirmButtonText: '确定删除', cancelButtonText: '取消' }
    )
    await api.delete(`/workouts/logs/${log.id}`)
    ElMessage.success('删除成功')
    loadWorkoutLogs()
    loadWorkoutDates()
    loadOverallSummary()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '删除失败')
    }
  }
}

watch(() => userStore.userId, (val) => {
  if (val) {
    loadAllData()
  }
}, { immediate: true })

onMounted(() => {
  if (userStore.userId) {
    loadAllData()
  }
})
</script>

<style scoped>
.stats-row {
  margin-bottom: 20px;
}

.workout-tabs :deep(.el-tabs__header) {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 0 16px;
  margin-bottom: 20px;
  box-shadow: var(--shadow-card);
  transition: background 0.3s;
}

.workout-tabs :deep(.el-tabs__item) {
  height: 52px;
  line-height: 52px;
  font-size: 14px;
  font-weight: 500;
}

.workout-tabs :deep(.el-tabs__nav-wrap::after) {
  display: none;
}

.preset-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.preset-card {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-card);
  border-left: 4px solid #409eff;
  transition: all 0.25s;
}

.preset-card:hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-2px);
}

.preset-card.减脂计划 { border-left-color: #f56c6c; }
.preset-card.增肌计划 { border-left-color: #e6a23c; }
.preset-card.居家计划 { border-left-color: #67c23a; }
.preset-card.新手入门 { border-left-color: #909399; }

.preset-icon {
  width: 72px;
  height: 72px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: var(--bg-secondary);
  transition: background 0.3s;
}

.减脂计划 .preset-icon { background: linear-gradient(135deg, #ff6b6b 0%, #ee5a6f 100%); }
.增肌计划 .preset-icon { background: linear-gradient(135deg, #f5af19 0%, #f12711 100%); }
.居家计划 .preset-icon { background: linear-gradient(135deg, #56ab2f 0%, #a8e063 100%); }
.新手入门 .preset-icon { background: linear-gradient(135deg, #636363 0%, #a2ab58 100%); }

.preset-content {
  flex: 1;
  min-width: 0;
}

.preset-name {
  font-size: 17px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.preset-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 10px;
  line-height: 1.5;
}

.preset-meta {
  display: flex;
  align-items: center;
  gap: 8px;
}

.preset-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}

.my-plans-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.my-plan-card {
  background: var(--bg-secondary);
  border-radius: 12px;
  padding: 18px 20px;
  box-shadow: var(--shadow-card);
  transition: all 0.3s;
}

.my-plan-card:hover {
  box-shadow: var(--shadow-hover);
}

.plan-header {
  display: flex;
  align-items: center;
  gap: 14px;
}

.plan-icon {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: var(--bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background 0.3s;
}

.plan-info {
  flex: 1;
  min-width: 0;
}

.plan-name {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.plan-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.plan-count {
  font-size: 12px;
  color: var(--text-placeholder);
}

.plan-date {
  font-size: 12px;
  color: var(--text-placeholder);
}

.plan-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.plan-desc {
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--border-color);
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.empty-wrapper {
  padding: 40px 0;
}

.daily-logs {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.log-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  transition: all 0.3s;
}

.log-item:hover {
  border-color: #409eff;
  background: #f5faff;
}

.log-left {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
}

.log-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: var(--bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background 0.3s;
}

.log-info {
  flex: 1;
  min-width: 0;
}

.log-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.log-meta {
  font-size: 12px;
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.log-meta .divider {
  color: var(--border-color-light);
}

.calories-text {
  color: #f56c6c;
  font-weight: 600;
}

.log-notes {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-top: 4px;
  padding-top: 4px;
  border-top: 1px dashed var(--border-color);
}

.log-actions {
  flex-shrink: 0;
}

.plan-detail {
  max-height: 70vh;
  overflow-y: auto;
}

.pd-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  background: linear-gradient(135deg, var(--bg-primary) 0%, #e8edf5 100%);
  border-radius: 12px;
  margin-bottom: 20px;
  transition: background 0.3s;
}

.pd-icon {
  width: 64px;
  height: 64px;
  border-radius: 16px;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: var(--bg-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  transition: background 0.3s;
}

.pd-info {
  flex: 1;
  min-width: 0;
}

.pd-name {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.pd-desc {
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 10px;
  line-height: 1.5;
}

.pd-week-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pd-day-block {
  border: 1px solid var(--border-color);
  border-radius: 10px;
  overflow: hidden;
}

.pd-day-header {
  padding: 10px 14px;
  background: var(--bg-tertiary);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  display: flex;
  align-items: center;
  gap: 6px;
  border-bottom: 1px solid var(--border-color);
  transition: background 0.3s;
}

.pd-exercise-list {
  padding: 10px 14px;
}

.pd-exercise-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px dashed var(--border-color);
}

.pd-exercise-item:last-child {
  border-bottom: none;
}

.pd-ex-number {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #409eff;
  color: var(--bg-secondary);
  font-size: 12px;
  font-weight: 600;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.pd-ex-info {
  flex: 1;
  min-width: 0;
}

.pd-ex-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 6px;
}

.pd-ex-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.pd-ex-desc {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-left: 6px;
}

.unit-text {
  margin-left: 8px;
  color: var(--text-placeholder);
  font-size: 13px;
}

.date-cell {
  padding: 4px 0;
}

.date-main {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.date-week {
  font-size: 11px;
  color: var(--text-placeholder);
  margin-top: 2px;
}

.exercise-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}

.flex-between {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.text-gray { color: var(--text-placeholder); }
.text-sm { font-size: 12px; }

:deep(.el-table) {
  border-radius: 8px;
  overflow: hidden;
}

:deep(.el-table th.el-table__cell) {
  background: var(--table-header-bg);
  color: var(--text-secondary);
  font-weight: 600;
  transition: background 0.3s;
}
</style>
