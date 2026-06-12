<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><Notebook /></el-icon>
      食谱建议
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <div class="card-section suggestion-section">
        <div class="section-title">
          <el-icon :size="18" color="#409eff"><MagicStick /></el-icon>
          个性化饮食建议
          <el-tag v-if="suggestionData" :class="['goal-tag', goalTagClass]" style="margin-left: 12px;">
            {{ userGoal }}
          </el-tag>
        </div>

        <el-row :gutter="20" v-if="suggestionData">
          <el-col :span="16">
            <div class="tips-card">
              <div class="tips-header">
                <el-icon :size="18" color="#e6a23c"><Star /></el-icon>
                <span class="tips-title">专属小贴士</span>
              </div>
              <div class="tips-grid">
                <div
                  v-for="(tip, idx) in suggestionData.tips"
                  :key="idx"
                  class="tip-item"
                >
                  <div class="tip-num">{{ idx + 1 }}</div>
                  <div class="tip-text">{{ tip }}</div>
                </div>
              </div>
            </div>

            <div class="allocation-card">
              <div class="allocation-header">
                <el-icon :size="18" color="#67c23a"><Histogram /></el-icon>
                <span class="allocation-title">每日餐次热量分配</span>
              </div>
              <div class="meal-allocation">
                <div
                  v-for="meal in mealAllocationList"
                  :key="meal.key"
                  class="meal-allocation-item"
                >
                  <div class="ma-info">
                    <span :class="['meal-tag', meal.tag]">{{ meal.name }}</span>
                    <span class="ma-cal">{{ meal.calories }} 大卡</span>
                    <span class="ma-percent">{{ meal.percent }}%</span>
                  </div>
                  <div class="ma-bar">
                    <div
                      :class="['ma-bar-fill', meal.tag]"
                      :style="{ width: meal.percent + '%' }"
                    />
                  </div>
                </div>
              </div>
            </div>
          </el-col>

          <el-col :span="8">
            <div class="nutrition-card">
              <div class="nutrition-header">
                <el-icon :size="18" color="#f56c6c"><Cpu /></el-icon>
                <span class="nutrition-title">营养素比例建议</span>
              </div>
              <div ref="pieChartRef" class="pie-chart" />
              <div class="nutrition-stats">
                <div class="ns-item protein">
                  <div class="ns-label">蛋白质</div>
                  <div class="ns-value">{{ suggestionData.daily_allocation.protein }}g</div>
                  <div class="ns-ratio">{{ suggestionData.daily_allocation.ratios.p }}%</div>
                </div>
                <div class="ns-item carbs">
                  <div class="ns-label">碳水</div>
                  <div class="ns-value">{{ suggestionData.daily_allocation.carbs }}g</div>
                  <div class="ns-ratio">{{ suggestionData.daily_allocation.ratios.c }}%</div>
                </div>
                <div class="ns-item fat">
                  <div class="ns-label">脂肪</div>
                  <div class="ns-value">{{ suggestionData.daily_allocation.fat }}g</div>
                  <div class="ns-ratio">{{ suggestionData.daily_allocation.ratios.f }}%</div>
                </div>
              </div>
              <div class="total-calories-box">
                <div class="tcb-label">每日推荐热量</div>
                <div class="tcb-value">
                  {{ suggestionData.daily_allocation.calories }}
                  <span class="tcb-unit">大卡</span>
                </div>
              </div>
            </div>
          </el-col>
        </el-row>

        <div v-if="loadingSuggestion" class="loading-center">
          <el-icon class="is-loading" :size="32"><Loading /></el-icon>
        </div>
      </div>

      <div class="card-section filter-section">
        <div class="section-title">
          <el-icon :size="18" color="#409eff"><Filter /></el-icon>
          筛选食谱
        </div>
        <div class="filter-bar">
          <div class="filter-group">
            <span class="filter-label">目标类型：</span>
            <el-radio-group v-model="filterGoal" @change="loadRecipes">
              <el-radio-button value="">全部</el-radio-button>
              <el-radio-button value="减脂">减脂</el-radio-button>
              <el-radio-button value="增肌">增肌</el-radio-button>
              <el-radio-button value="保持健康">保持健康</el-radio-button>
            </el-radio-group>
          </div>
          <div class="filter-group">
            <span class="filter-label">餐次：</span>
            <el-radio-group v-model="filterMeal" @change="loadRecipes">
              <el-radio-button value="">全部</el-radio-button>
              <el-radio-button value="早餐">早餐</el-radio-button>
              <el-radio-button value="午餐">午餐</el-radio-button>
              <el-radio-button value="晚餐">晚餐</el-radio-button>
              <el-radio-button value="加餐">加餐</el-radio-button>
            </el-radio-group>
          </div>
          <div class="filter-group">
            <el-input
              v-model="searchKeyword"
              placeholder="搜索食谱名称..."
              :prefix-icon="Search"
              clearable
              style="width: 260px;"
              @input="debounceSearch"
            />
          </div>
        </div>
      </div>

      <div class="card-section recipes-section">
        <div class="section-title">
          <el-icon :size="18" color="#409eff"><List /></el-icon>
          食谱列表
          <span class="recipe-count">({{ recipes.length }} 道)</span>
        </div>

        <div v-if="loadingRecipes" class="loading-center">
          <el-icon class="is-loading" :size="32"><Loading /></el-icon>
        </div>

        <el-row v-else :gutter="20">
          <el-col
            v-for="recipe in recipes"
            :key="recipe.id"
            :span="6"
            style="margin-bottom: 20px;"
          >
            <div class="recipe-card" @click="openRecipeDetail(recipe)">
              <div :class="['rc-header', 'rc-bg-' + getGoalBgClass(recipe.goal_type)]">
                <div class="rc-emoji">{{ getRecipeEmoji(recipe) }}</div>
              </div>
              <div class="rc-body">
                <div class="rc-top">
                  <el-tag :class="['goal-tag', getGoalTagClass(recipe.goal_type)]" size="small">
                    {{ recipe.goal_type }}
                  </el-tag>
                  <el-tag :class="['meal-tag', getMealTagClass(recipe.meal_type)]" size="small">
                    {{ recipe.meal_type }}
                  </el-tag>
                </div>
                <div class="rc-name">{{ recipe.name }}</div>
                <div class="rc-calories">
                  <el-icon :size="14" color="#e6a23c"><Star /></el-icon>
                  <span class="rc-cal-value">{{ recipe.calories }}</span>
                  <span class="rc-cal-unit">大卡</span>
                </div>
                <div class="rc-nutrients">
                  <div class="rcn-item">
                    <span class="rcn-dot protein" />
                    <span>蛋白 {{ recipe.protein }}g</span>
                  </div>
                  <div class="rcn-item">
                    <span class="rcn-dot carbs" />
                    <span>碳水 {{ recipe.carbs }}g</span>
                  </div>
                  <div class="rcn-item">
                    <span class="rcn-dot fat" />
                    <span>脂肪 {{ recipe.fat }}g</span>
                  </div>
                </div>
              </div>
              <div class="rc-hover-mask">
                <el-button type="primary" :icon="View">
                  查看详情
                </el-button>
              </div>
            </div>
          </el-col>
        </el-row>

        <el-empty v-if="recipes.length === 0 && !loadingRecipes" description="暂无符合条件的食谱" />
      </div>

      <el-dialog
        v-model="detailDialogVisible"
        :title="currentRecipe?.name || '食谱详情'"
        width="780px"
        class="recipe-detail-dialog"
        :close-on-click-modal="false"
      >
        <div v-if="currentRecipe" class="recipe-detail">
          <div class="rd-header">
            <div :class="['rd-emoji-box', 'rc-bg-' + getGoalBgClass(currentRecipe.goal_type)]">
              <span class="rd-emoji">{{ getRecipeEmoji(currentRecipe) }}</span>
            </div>
            <div class="rd-basic">
              <div class="rd-tags">
                <el-tag :class="['goal-tag', getGoalTagClass(currentRecipe.goal_type)]">
                  {{ currentRecipe.goal_type }}
                </el-tag>
                <el-tag :class="['meal-tag', getMealTagClass(currentRecipe.meal_type)]">
                  {{ currentRecipe.meal_type }}
                </el-tag>
              </div>
              <div class="rd-calories">
                <el-icon :size="20" color="#e6a23c"><Star /></el-icon>
                <span class="rd-cal-value">{{ currentRecipe.calories }}</span>
                <span class="rd-cal-unit">大卡 / 每份</span>
              </div>
            </div>
          </div>

          <el-row :gutter="20">
            <el-col :span="12">
              <div class="rd-section">
                <div class="rd-section-title">
                  <el-icon :size="16" color="#409eff"><Goods /></el-icon>
                  食材清单
                </div>
                <div class="ingredients-list">
                  <div
                    v-for="(ing, idx) in currentRecipe.ingredients"
                    :key="idx"
                    class="ingredient-item"
                  >
                    <span class="ing-name">{{ ing.name }}</span>
                    <span class="ing-amount">{{ ing.amount }}{{ ing.unit || '克' }}</span>
                  </div>
                </div>
              </div>
            </el-col>

            <el-col :span="12">
              <div class="rd-section">
                <div class="rd-section-title">
                  <el-icon :size="16" color="#67c23a"><DataAnalysis /></el-icon>
                  营养数据
                </div>
                <div ref="detailPieRef" class="detail-pie-chart" />
                <div class="detail-nutrition-grid">
                  <div class="dng-item protein">
                    <div class="dng-label">蛋白质</div>
                    <div class="dng-value">{{ currentRecipe.protein }}<span>g</span></div>
                  </div>
                  <div class="dng-item carbs">
                    <div class="dng-label">碳水化合物</div>
                    <div class="dng-value">{{ currentRecipe.carbs }}<span>g</span></div>
                  </div>
                  <div class="dng-item fat">
                    <div class="dng-label">脂肪</div>
                    <div class="dng-value">{{ currentRecipe.fat }}<span>g</span></div>
                  </div>
                </div>
              </div>
            </el-col>
          </el-row>

          <div class="rd-section">
            <div class="rd-section-title">
              <el-icon :size="16" color="#e6a23c"><List /></el-icon>
              制作步骤
            </div>
            <div class="steps-list">
              <div
                v-for="(step, idx) in currentRecipe.steps"
                :key="idx"
                class="step-item"
              >
                <div class="step-num">{{ idx + 1 }}</div>
                <div class="step-content">{{ step }}</div>
              </div>
            </div>
          </div>

          <div v-if="currentRecipe.substitutions && currentRecipe.substitutions.length > 0" class="rd-section">
            <div class="rd-section-title">
              <el-icon :size="16" color="#909399"><RefreshRight /></el-icon>
              替换建议（食物过敏替代）
            </div>
            <div class="substitutions-list">
              <div
                v-for="(sub, idx) in currentRecipe.substitutions"
                :key="idx"
                class="substitution-item"
              >
                <div class="sub-original">
                  <el-icon :size="14"><Warning /></el-icon>
                  <span>{{ sub.original }}</span>
                </div>
                <el-icon :size="16" color="#409eff" class="sub-arrow"><Right /></el-icon>
                <div class="sub-replace">
                  <el-icon :size="14" color="#67c23a"><CircleCheck /></el-icon>
                  <span>{{ sub.replace }}</span>
                </div>
                <div v-if="sub.reason" class="sub-reason">{{ sub.reason }}</div>
              </div>
            </div>
          </div>
        </div>
      </el-dialog>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch, nextTick, onBeforeUnmount } from 'vue'
import {
  Notebook, MagicStick, Star, Histogram, Cpu, Filter, List, Search,
  Loading, View, Goods, DataAnalysis, RefreshRight, Warning,
  Right, CircleCheck
} from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import api from '@/api'
import * as echarts from 'echarts'

const userStore = useUserStore()

const suggestionData = ref(null)
const loadingSuggestion = ref(false)
const recipes = ref([])
const loadingRecipes = ref(false)
const filterGoal = ref('')
const filterMeal = ref('')
const searchKeyword = ref('')

const detailDialogVisible = ref(false)
const currentRecipe = ref(null)
const pieChartRef = ref(null)
const detailPieRef = ref(null)
let pieChartInstance = null
let detailPieInstance = null

const mealTypeList = [
  { key: '早餐', name: '早餐', tag: 'breakfast', percent: 30 },
  { key: '午餐', name: '午餐', tag: 'lunch', percent: 40 },
  { key: '晚餐', name: '晚餐', tag: 'dinner', percent: 20 },
  { key: '加餐', name: '加餐', tag: 'snack', percent: 10 }
]

const userGoal = computed(() => {
  if (!suggestionData.value) return ''
  return filterGoal.value || suggestionData.value._goal || '保持健康'
})

const goalTagClass = computed(() => {
  const g = userGoal.value
  if (g === '减脂') return 'lose'
  if (g === '增肌') return 'gain'
  return 'maintain'
})

const mealAllocationList = computed(() => {
  if (!suggestionData.value?.meal_allocation) return []
  return mealTypeList.map(m => ({
    ...m,
    calories: suggestionData.value.meal_allocation[m.key] || 0
  }))
})

function getGoalTagClass(goal) {
  if (goal === '减脂') return 'lose'
  if (goal === '增肌') return 'gain'
  return 'maintain'
}

function getGoalBgClass(goal) {
  if (goal === '减脂') return 'lose'
  if (goal === '增肌') return 'gain'
  return 'maintain'
}

function getMealTagClass(meal) {
  if (meal === '早餐') return 'breakfast'
  if (meal === '午餐') return 'lunch'
  if (meal === '晚餐') return 'dinner'
  return 'snack'
}

function getRecipeEmoji(recipe) {
  const meal = recipe.meal_type
  if (meal === '早餐') return '🍳'
  if (meal === '午餐') return '🥗'
  if (meal === '晚餐') return '🍲'
  return '🍎'
}

let searchTimer = null
function debounceSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(loadRecipes, 300)
}

async function loadSuggestion() {
  if (!userStore.userId) return
  loadingSuggestion.value = true
  try {
    const data = await api.get(`/recipes/suggest/${userStore.userId}`)
    suggestionData.value = data
    await nextTick()
    initPieChart()
  } catch (e) {
    console.error(e)
    ElMessage.error(e.message || '加载建议失败')
  } finally {
    loadingSuggestion.value = false
  }
}

async function loadRecipes() {
  if (!userStore.userId) return
  loadingRecipes.value = true
  try {
    const params = {}
    if (filterGoal.value) params.goal_type = filterGoal.value
    if (filterMeal.value) params.meal_type = filterMeal.value
    if (searchKeyword.value) params.search = searchKeyword.value
    recipes.value = await api.get('/recipes', { params })
  } catch (e) {
    console.error(e)
    ElMessage.error(e.message || '加载食谱失败')
  } finally {
    loadingRecipes.value = false
  }
}

async function loadRecipeDetail(id) {
  try {
    currentRecipe.value = await api.get(`/recipes/${id}`)
    detailDialogVisible.value = true
    await nextTick()
    initDetailPieChart()
  } catch (e) {
    console.error(e)
    ElMessage.error(e.message || '加载食谱详情失败')
  }
}

function openRecipeDetail(recipe) {
  currentRecipe.value = recipe
  detailDialogVisible.value = true
  nextTick(() => {
    initDetailPieChart()
  })
}

function initPieChart() {
  if (!pieChartRef.value || !suggestionData.value) return
  if (pieChartInstance) pieChartInstance.dispose()
  pieChartInstance = echarts.init(pieChartRef.value)
  const ratios = suggestionData.value.daily_allocation.ratios
  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {d}%'
    },
    legend: {
      show: false
    },
    series: [
      {
        type: 'pie',
        radius: ['55%', '75%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 6,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          position: 'outside',
          formatter: '{b}\n{d}%',
          fontSize: 11,
          color: '#606266'
        },
        labelLine: {
          length: 8,
          length2: 6
        },
        data: [
          { value: ratios.p, name: '蛋白质', itemStyle: { color: '#67c23a' } },
          { value: ratios.c, name: '碳水', itemStyle: { color: '#409eff' } },
          { value: ratios.f, name: '脂肪', itemStyle: { color: '#e6a23c' } }
        ]
      }
    ]
  }
  pieChartInstance.setOption(option)
}

function initDetailPieChart() {
  if (!detailPieRef.value || !currentRecipe.value) return
  if (detailPieInstance) detailPieInstance.dispose()
  detailPieInstance = echarts.init(detailPieRef.value)
  const p = Number(currentRecipe.value.protein) || 0
  const c = Number(currentRecipe.value.carbs) || 0
  const f = Number(currentRecipe.value.fat) || 0
  const totalCal = p * 4 + c * 4 + f * 9
  const pRatio = totalCal > 0 ? Math.round((p * 4 / totalCal) * 100) : 0
  const cRatio = totalCal > 0 ? Math.round((c * 4 / totalCal) * 100) : 0
  const fRatio = totalCal > 0 ? Math.round((f * 9 / totalCal) * 100) : 0

  const option = {
    tooltip: {
      trigger: 'item',
      formatter: '{b}: {d}%'
    },
    legend: {
      show: false
    },
    series: [
      {
        type: 'pie',
        radius: ['50%', '72%'],
        center: ['50%', '50%'],
        avoidLabelOverlap: false,
        itemStyle: {
          borderRadius: 5,
          borderColor: '#fff',
          borderWidth: 2
        },
        label: {
          show: true,
          position: 'center',
          formatter: () => {
            return `{total|${totalCal}}\n{unit|大卡}`
          },
          rich: {
            total: {
              fontSize: 22,
              fontWeight: 'bold',
              color: '#303133',
              lineHeight: 28
            },
            unit: {
              fontSize: 12,
              color: '#909399',
              lineHeight: 18
            }
          }
        },
        data: [
          { value: pRatio, name: '蛋白质', itemStyle: { color: '#67c23a' } },
          { value: cRatio, name: '碳水', itemStyle: { color: '#409eff' } },
          { value: fRatio, name: '脂肪', itemStyle: { color: '#e6a23c' } }
        ]
      }
    ]
  }
  detailPieInstance.setOption(option)
}

function handleResize() {
  pieChartInstance?.resize()
  detailPieInstance?.resize()
}

watch(() => userStore.userId, (val) => {
  if (val) {
    loadSuggestion()
    loadRecipes()
  }
}, { immediate: true })

watch(detailDialogVisible, (val) => {
  if (val) {
    nextTick(() => {
      setTimeout(() => {
        detailPieInstance?.resize()
      }, 100)
    })
  }
})

onMounted(() => {
  window.addEventListener('resize', handleResize)
  if (userStore.userId) {
    loadSuggestion()
    loadRecipes()
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  pieChartInstance?.dispose()
  detailPieInstance?.dispose()
})
</script>

<style scoped>
.suggestion-section {
  background: var(--suggestion-bg);
  transition: background 0.3s;
}

.tips-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 18px;
  margin-bottom: 18px;
  transition: all 0.3s;
}
.tips-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.tips-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.tips-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}
.tip-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 10px 12px;
  background: var(--bg-tertiary);
  border-radius: 8px;
  border: 1px solid var(--border-color-light);
  transition: all 0.3s;
}
.tip-num {
  min-width: 22px;
  height: 22px;
  background: linear-gradient(135deg, #409eff 0%, #66b1ff 100%);
  color: var(--bg-secondary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  flex-shrink: 0;
}
.tip-text {
  font-size: 13px;
  color: var(--text-secondary);
  line-height: 1.5;
}

.allocation-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 18px;
  transition: all 0.3s;
}
.allocation-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}
.allocation-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.meal-allocation {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.meal-allocation-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ma-info {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ma-cal {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}
.ma-percent {
  margin-left: auto;
  font-size: 12px;
  color: var(--text-placeholder);
  background: var(--bg-primary);
  padding: 2px 8px;
  border-radius: 10px;
}
.ma-bar {
  height: 10px;
  background: var(--border-color-light);
  border-radius: 5px;
  overflow: hidden;
}
.ma-bar-fill {
  height: 100%;
  border-radius: 5px;
  transition: width 0.4s ease, background 0.3s;
}
.ma-bar-fill.breakfast {
  background: linear-gradient(90deg, #409eff 0%, #79bbff 100%);
}
.ma-bar-fill.lunch {
  background: linear-gradient(90deg, #e6a23c 0%, #f0c78a 100%);
}
.ma-bar-fill.dinner {
  background: linear-gradient(90deg, #67c23a 0%, #95d475 100%);
}
.ma-bar-fill.snack {
  background: linear-gradient(90deg, #f56c6c 0%, #f89898 100%);
}

.nutrition-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 18px;
  height: 100%;
  transition: all 0.3s;
}
.nutrition-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.nutrition-title {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}
.pie-chart {
  height: 200px;
}
.nutrition-stats {
  display: flex;
  justify-content: space-around;
  margin: 12px 0;
  padding: 12px 0;
  border-top: 1px dashed var(--border-color);
  border-bottom: 1px dashed var(--border-color);
}
.ns-item {
  text-align: center;
}
.ns-label {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-bottom: 4px;
}
.ns-value {
  font-size: 18px;
  font-weight: 700;
  color: var(--text-primary);
}
.ns-ratio {
  font-size: 11px;
  color: var(--text-placeholder);
  margin-top: 2px;
}
.ns-item.protein .ns-value { color: #67c23a; }
.ns-item.carbs .ns-value { color: #409eff; }
.ns-item.fat .ns-value { color: #e6a23c; }

.total-calories-box {
  text-align: center;
  padding-top: 12px;
}
.tcb-label {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-bottom: 4px;
}
.tcb-value {
  font-size: 26px;
  font-weight: 700;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.tcb-unit {
  font-size: 13px;
  color: var(--text-placeholder);
  -webkit-text-fill-color: var(--text-placeholder);
  margin-left: 2px;
  font-weight: 400;
}

.filter-section {
  padding-bottom: 12px;
}
.filter-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 20px;
}
.filter-group {
  display: flex;
  align-items: center;
  gap: 8px;
}
.filter-label {
  font-size: 14px;
  color: var(--text-secondary);
  font-weight: 500;
}

.recipe-count {
  font-size: 13px;
  color: var(--text-placeholder);
  font-weight: 400;
  margin-left: 8px;
}

.recipe-card {
  position: relative;
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  overflow: hidden;
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.recipe-card:hover {
  box-shadow: var(--shadow-hover);
  transform: translateY(-4px);
  border-color: #409eff;
}
.rc-header {
  height: 110px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  overflow: hidden;
  transition: background 0.3s;
}
.rc-header::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4), transparent 60%);
}
.rc-bg-lose {
  background: linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%);
}
.rc-bg-gain {
  background: linear-gradient(135deg, #a1ffce 0%, #faffd1 100%);
}
.rc-bg-maintain {
  background: linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%);
}
.rc-emoji {
  font-size: 46px;
  position: relative;
  z-index: 1;
  filter: drop-shadow(0 2px 6px rgba(0,0,0,0.1));
}
.rc-body {
  padding: 14px;
}
.rc-top {
  display: flex;
  gap: 6px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.rc-name {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 10px;
  line-height: 1.3;
  min-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
}
.rc-calories {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 12px;
  padding: 8px 12px;
  background: #fef0f0;
  border-radius: 8px;
  transition: background 0.3s;
}
.rc-cal-value {
  font-size: 20px;
  font-weight: 700;
  color: #f56c6c;
  line-height: 1;
}
.rc-cal-unit {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-left: 2px;
}
.rc-nutrients {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.rcn-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--text-secondary);
}
.rcn-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
}
.rcn-dot.protein { background: #67c23a; }
.rcn-dot.carbs { background: #409eff; }
.rcn-dot.fat { background: #e6a23c; }

.rc-hover-mask {
  position: absolute;
  inset: 0;
  background: rgba(64, 158, 255, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition: opacity 0.3s;
}
.recipe-card:hover .rc-hover-mask {
  opacity: 1;
}

.loading-center {
  display: flex;
  justify-content: center;
  padding: 40px 0;
  color: var(--text-placeholder);
}

.recipe-detail {
  padding: 4px;
}
.rd-header {
  display: flex;
  gap: 20px;
  align-items: center;
  padding: 16px;
  background: var(--bg-tertiary);
  border-radius: 12px;
  margin-bottom: 20px;
  transition: background 0.3s;
}
.rd-emoji-box {
  width: 90px;
  height: 90px;
  border-radius: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  position: relative;
  overflow: hidden;
}
.rd-emoji-box::after {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 30% 30%, rgba(255,255,255,0.4), transparent 60%);
}
.rd-emoji {
  font-size: 48px;
  position: relative;
  z-index: 1;
}
.rd-basic {
  flex: 1;
  min-width: 0;
}
.rd-tags {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.rd-calories {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.rd-cal-value {
  font-size: 32px;
  font-weight: 700;
  color: #f56c6c;
  line-height: 1;
}
.rd-cal-unit {
  font-size: 13px;
  color: var(--text-placeholder);
}

.rd-section {
  margin-bottom: 22px;
}
.rd-section:last-child {
  margin-bottom: 0;
}
.rd-section-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 14px;
  padding-left: 10px;
  border-left: 3px solid #409eff;
}

.ingredients-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ingredient-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  background: var(--bg-tertiary);
  border-radius: 8px;
  border: 1px solid var(--border-color-light);
  transition: all 0.3s;
}
.ingredient-item:hover {
  background: #f5faff;
  border-color: #c6e2ff;
}
.ing-name {
  font-size: 13px;
  color: var(--text-primary);
  font-weight: 500;
}
.ing-amount {
  font-size: 13px;
  color: #409eff;
  font-weight: 600;
  background: #ecf5ff;
  padding: 3px 10px;
  border-radius: 12px;
}

.detail-pie-chart {
  height: 180px;
}

.detail-nutrition-grid {
  display: flex;
  justify-content: space-around;
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color);
}
.dng-item {
  text-align: center;
}
.dng-label {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-bottom: 4px;
}
.dng-value {
  font-size: 20px;
  font-weight: 700;
  line-height: 1;
}
.dng-value span {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-placeholder);
  margin-left: 2px;
}
.dng-item.protein .dng-value { color: #67c23a; }
.dng-item.carbs .dng-value { color: #409eff; }
.dng-item.fat .dng-value { color: #e6a23c; }

.steps-list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.step-item {
  display: flex;
  gap: 14px;
  align-items: flex-start;
  padding: 14px;
  background: var(--step-bg);
  border-radius: 10px;
  border: 1px solid var(--border-color);
  position: relative;
  transition: background 0.3s;
}
.step-num {
  min-width: 30px;
  height: 30px;
  background: linear-gradient(135deg, #409eff 0%, #66b1ff 100%);
  color: var(--bg-secondary);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(64, 158, 255, 0.3);
}
.step-content {
  flex: 1;
  font-size: 14px;
  color: var(--text-primary);
  line-height: 1.6;
  padding-top: 4px;
}

.substitutions-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.substitution-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px;
  background: var(--substitution-bg);
  border: 1px solid var(--substitution-border);
  border-radius: 10px;
  flex-wrap: wrap;
  transition: all 0.3s;
}
.sub-original {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--bg-secondary);
  border: 1px solid var(--substitution-border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--substitution-text);
  font-weight: 500;
}
.sub-arrow {
  flex-shrink: 0;
}
.sub-replace {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: var(--substitution-replace-bg);
  border: 1px solid var(--substitution-replace-border);
  border-radius: 20px;
  font-size: 13px;
  color: var(--substitution-replace-text);
  font-weight: 500;
}
.sub-reason {
  width: 100%;
  font-size: 12px;
  color: var(--substitution-text);
  padding-top: 8px;
  border-top: 1px dashed var(--substitution-border);
  margin-top: 4px;
}

:deep(.recipe-detail-dialog .el-dialog__body) {
  padding-top: 10px;
}

:deep(.el-table th.el-table__cell) {
  background: var(--table-header-bg);
  color: var(--text-secondary);
  font-weight: 600;
  transition: background 0.3s;
}
</style>
