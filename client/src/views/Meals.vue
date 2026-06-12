<template>
  <div class="page-container">
    <div class="page-title">
      <el-icon :size="24" color="#409eff"><KnifeFork /></el-icon>
      饮食记录
    </div>

    <el-empty v-if="!userStore.userId" description="请先创建或选择用户" />
    <template v-else>
      <div class="card-section header-section">
        <div class="header-left">
          <el-date-picker
            v-model="selectedDate"
            type="date"
            placeholder="选择日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            :clearable="false"
            style="width: 180px; margin-right: 16px;"
            @change="loadData"
          />
          <el-button type="primary" :icon="Plus" @click="openAddDialog(null)">
            添加记录
          </el-button>
          <el-button :icon="Plus" @click="openCustomFoodDialog">
            添加自定义食物
          </el-button>
        </div>
        <div class="header-right">
          <div class="total-calories">
            <span class="label">今日总热量</span>
            <span class="value">{{ summary.total.calories || 0 }}</span>
            <span class="unit">大卡</span>
          </div>
        </div>
      </div>

      <el-row :gutter="20">
        <el-col :span="10">
          <div class="card-section">
            <div class="section-title">食物库</div>

            <div class="search-bar">
              <el-input
                v-model="searchKeyword"
                placeholder="搜索食物名称..."
                :prefix-icon="Search"
                clearable
                style="flex: 1; margin-right: 12px;"
                @input="debounceSearch"
              />
              <el-select
                v-model="selectedCategory"
                placeholder="分类"
                clearable
                style="width: 140px;"
                @change="loadFoods"
              >
                <el-option
                  v-for="cat in categories"
                  :key="cat"
                  :label="cat"
                  :value="cat"
                />
              </el-select>
            </div>

            <div v-if="recentFoods.length > 0" class="recent-section">
              <div class="recent-title">
                <el-icon><Clock /></el-icon>
                最近使用
              </div>
              <div class="recent-list">
                <div
                  v-for="food in recentFoods"
                  :key="'recent-' + food.id"
                  class="recent-item"
                  @click="openAddDialog(food)"
                >
                  <div class="recent-name">{{ food.name }}</div>
                  <div class="recent-cal">{{ food.calories_per_100g }}大卡/100g</div>
                </div>
              </div>
            </div>

            <div class="food-list">
              <el-scrollbar max-height="520px">
                <div
                  v-for="food in foods"
                  :key="food.id"
                  class="food-item"
                  @click="openAddDialog(food)"
                >
                  <div class="food-info">
                    <div class="food-name">
                      <span>{{ food.name }}</span>
                      <el-tag v-if="food.is_custom" size="small" type="warning" style="margin-left: 8px;">
                        自定义
                      </el-tag>
                    </div>
                    <div class="food-meta">
                      <span class="food-category">{{ food.category }}</span>
                      <span class="food-dot">·</span>
                      <span class="food-unit">单位: {{ food.default_unit || '克' }}</span>
                    </div>
                  </div>
                  <div class="food-nutrition">
                    <div class="calories">{{ food.calories_per_100g }}<span>大卡</span></div>
                    <div class="nutrients">
                      <span class="protein">蛋白{{ food.protein_per_100g || 0 }}g</span>
                      <span class="carbs">碳水{{ food.carbs_per_100g || 0 }}g</span>
                      <span class="fat">脂肪{{ food.fat_per_100g || 0 }}g</span>
                    </div>
                  </div>
                  <div class="food-action">
                    <el-button type="primary" :icon="Plus" circle size="small" />
                  </div>
                </div>
                <el-empty v-if="foods.length === 0 && !loadingFoods" description="未找到食物" />
                <div v-if="loadingFoods" class="loading-center">
                  <el-icon class="is-loading" :size="32"><Loading /></el-icon>
                </div>
              </el-scrollbar>
            </div>
          </div>
        </el-col>

        <el-col :span="14">
          <div class="card-section">
            <div class="section-title">各餐次汇总</div>
            <el-row :gutter="12">
              <el-col :span="6" v-for="mealType in mealTypes" :key="mealType.key">
                <div :class="['meal-summary-card', mealType.tag]">
                  <div class="ms-header">
                    <span :class="['meal-tag', mealType.tag]">{{ mealType.name }}</span>
                  </div>
                  <div class="ms-calories">{{ byMealData[mealType.key]?.calories || 0 }}<span>大卡</span></div>
                  <div class="ms-nutrients">
                    <div><span class="dot protein"></span>{{ byMealData[mealType.key]?.protein || 0 }}g</div>
                    <div><span class="dot carbs"></span>{{ byMealData[mealType.key]?.carbs || 0 }}g</div>
                    <div><span class="dot fat"></span>{{ byMealData[mealType.key]?.fat || 0 }}g</div>
                  </div>
                </div>
              </el-col>
            </el-row>
          </div>

          <div class="card-section">
            <div class="section-title">
              当日记录
              <span class="record-count">({{ mealRecords.length }}条)</span>
            </div>

            <div v-for="mealType in mealTypes" :key="'section-' + mealType.key" class="meal-section">
              <div v-if="getMealsByType(mealType.key).length > 0">
                <div class="meal-section-header">
                  <span :class="['meal-tag', mealType.tag]">{{ mealType.name }}</span>
                  <span class="section-cal">
                    {{ byMealData[mealType.key]?.calories || 0 }} 大卡
                  </span>
                </div>
                <el-table
                  :data="getMealsByType(mealType.key)"
                  size="default"
                  style="width: 100%"
                  :show-header="true"
                >
                  <el-table-column prop="food_name" label="食物" min-width="150">
                    <template #default="{ row }">
                      <div class="food-cell">
                        <div class="fc-name">{{ row.food_name }}</div>
                        <div class="fc-time">{{ formatTime(row.meal_time) }}</div>
                      </div>
                    </template>
                  </el-table-column>
                  <el-table-column label="份量" width="120" align="center">
                    <template #default="{ row }">
                      {{ row.portion }} {{ row.unit }}
                    </template>
                  </el-table-column>
                  <el-table-column label="热量" width="90" align="center">
                    <template #default="{ row }">
                      <span class="highlight">{{ row.calories }}</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="蛋白" width="80" align="center">
                    <template #default="{ row }">
                      <span class="protein-text">{{ row.protein }}g</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="碳水" width="80" align="center">
                    <template #default="{ row }">
                      <span class="carbs-text">{{ row.carbs }}g</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="脂肪" width="80" align="center">
                    <template #default="{ row }">
                      <span class="fat-text">{{ row.fat }}g</span>
                    </template>
                  </el-table-column>
                  <el-table-column label="操作" width="120" align="center" fixed="right">
                    <template #default="{ row }">
                      <el-button type="primary" link size="small" @click="openEditDialog(row)">
                        编辑
                      </el-button>
                      <el-button type="danger" link size="small" @click="handleDelete(row)">
                        删除
                      </el-button>
                    </template>
                  </el-table-column>
                </el-table>
              </div>
            </div>

            <el-empty v-if="mealRecords.length === 0" description="今日还没有饮食记录，快去添加吧~" />
          </div>
        </el-col>
      </el-row>

      <el-dialog
        v-model="mealDialogVisible"
        :title="isEditMode ? '编辑饮食记录' : '添加饮食记录'"
        width="560px"
        :close-on-click-modal="false"
      >
        <el-form
          ref="mealFormRef"
          :model="mealForm"
          :rules="mealFormRules"
          label-width="100px"
        >
          <el-form-item label="餐次" prop="meal_type">
            <el-select v-model="mealForm.meal_type" placeholder="请选择餐次" style="width: 100%">
              <el-option
                v-for="mt in mealTypes"
                :key="mt.key"
                :label="mt.name"
                :value="mt.key"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="食物" prop="food_name">
            <el-select
              v-model="mealForm.food_id"
              placeholder="请选择食物"
              filterable
              clearable
              style="width: 100%;"
              :disabled="isEditMode && editingId"
              @change="onFoodSelect"
            >
              <el-option
                v-for="food in allFoods"
                :key="food.id"
                :label="food.name + ' (' + food.category + ') - ' + food.calories_per_100g + '大卡/100g'"
                :value="food.id"
              >
                <span style="float: left">{{ food.name }}</span>
                <span style="float: right; color: #8492a6; font-size: 12px;">
                  {{ food.calories_per_100g }}大卡/100g
                </span>
              </el-option>
            </el-select>
            <el-input
              v-if="isEditMode && editingId && !mealForm.food_id"
              v-model="mealForm.food_name"
              placeholder="请输入食物名称"
              style="margin-top: 8px;"
            />
          </el-form-item>
          <el-form-item label="份量" prop="portion">
            <el-input-number
              v-model="mealForm.portion"
              :min="0.1"
              :step="10"
              :precision="1"
              controls-position="right"
              @change="calcNutrition"
              style="width: 200px;"
            />
            <el-select
              v-model="mealForm.unit"
              placeholder="单位"
              style="width: 120px; margin-left: 8px;"
              @change="calcNutrition"
            >
              <el-option label="克" value="克" />
              <el-option label="个" value="个" />
              <el-option label="碗" value="碗" />
              <el-option label="份" value="份" />
              <el-option label="杯" value="杯" />
              <el-option label="ml" value="ml" />
            </el-select>
          </el-form-item>
          <el-form-item label="用餐时间" prop="meal_time">
            <el-date-picker
              v-model="mealForm.meal_time"
              type="datetime"
              placeholder="选择用餐时间"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm:ss"
              style="width: 100%"
            />
          </el-form-item>

          <div class="nutrition-calc-box">
            <div class="calc-title">
              <el-icon><Coin /></el-icon>
              营养估算
            </div>
            <el-row :gutter="12">
              <el-col :span="6">
                <el-input-number
                  v-model="mealForm.calories"
                  :min="0"
                  :step="10"
                  :precision="1"
                  controls-position="right"
                  size="small"
                  placeholder="热量"
                />
                <div class="calc-label">热量 (大卡)</div>
              </el-col>
              <el-col :span="6">
                <el-input-number
                  v-model="mealForm.protein"
                  :min="0"
                  :step="1"
                  :precision="1"
                  controls-position="right"
                  size="small"
                  placeholder="蛋白质"
                />
                <div class="calc-label">蛋白质 (g)</div>
              </el-col>
              <el-col :span="6">
                <el-input-number
                  v-model="mealForm.carbs"
                  :min="0"
                  :step="1"
                  :precision="1"
                  controls-position="right"
                  size="small"
                  placeholder="碳水"
                />
                <div class="calc-label">碳水 (g)</div>
              </el-col>
              <el-col :span="6">
                <el-input-number
                  v-model="mealForm.fat"
                  :min="0"
                  :step="1"
                  :precision="1"
                  controls-position="right"
                  size="small"
                  placeholder="脂肪"
                />
                <div class="calc-label">脂肪 (g)</div>
              </el-col>
            </el-row>
            <div class="calc-tip" v-if="selectedFood">
              已根据「{{ selectedFood.default_unit || '克' }}」为单位自动计算，可手动调整
            </div>
          </div>
        </el-form>

        <template #footer>
          <el-button @click="mealDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submitting" @click="handleSubmitMeal">
            {{ isEditMode ? '保存修改' : '确认添加' }}
          </el-button>
        </template>
      </el-dialog>

      <el-dialog
        v-model="customFoodDialogVisible"
        title="添加自定义食物"
        width="560px"
        :close-on-click-modal="false"
      >
        <el-form
          ref="customFoodFormRef"
          :model="customFoodForm"
          :rules="customFoodFormRules"
          label-width="110px"
        >
          <el-form-item label="食物名称" prop="name">
            <el-input v-model="customFoodForm.name" placeholder="请输入食物名称" />
          </el-form-item>
          <el-form-item label="分类" prop="category">
            <el-input v-model="customFoodForm.category" placeholder="如：主食、水果..." />
          </el-form-item>
          <el-form-item label="默认单位" prop="default_unit">
            <el-select v-model="customFoodForm.default_unit" placeholder="选择单位" style="width: 100%">
              <el-option label="克" value="克" />
              <el-option label="个" value="个" />
              <el-option label="碗" value="碗" />
              <el-option label="份" value="份" />
              <el-option label="杯" value="杯" />
            </el-select>
          </el-form-item>
          <el-form-item label="热量 (大卡)" prop="calories_per_100g">
            <el-input-number
              v-model="customFoodForm.calories_per_100g"
              :min="0"
              :step="10"
              :precision="1"
              controls-position="right"
              style="width: 100%;"
              placeholder="每100g热量"
            />
          </el-form-item>
          <el-form-item label="蛋白质 (g)">
            <el-input-number
              v-model="customFoodForm.protein_per_100g"
              :min="0"
              :step="1"
              :precision="1"
              controls-position="right"
              style="width: 100%;"
            />
          </el-form-item>
          <el-form-item label="碳水 (g)">
            <el-input-number
              v-model="customFoodForm.carbs_per_100g"
              :min="0"
              :step="1"
              :precision="1"
              controls-position="right"
              style="width: 100%;"
            />
          </el-form-item>
          <el-form-item label="脂肪 (g)">
            <el-input-number
              v-model="customFoodForm.fat_per_100g"
              :min="0"
              :step="1"
              :precision="1"
              controls-position="right"
              style="width: 100%;"
            />
          </el-form-item>
        </el-form>

        <template #footer>
          <el-button @click="customFoodDialogVisible = false">取消</el-button>
          <el-button type="primary" :loading="submittingFood" @click="handleSubmitCustomFood">
            保存
          </el-button>
        </template>
      </el-dialog>
    </template>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import {
  KnifeFork, Plus, Search, Clock, Loading, Coin, Delete, Edit
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useUserStore } from '@/stores/user'
import api from '@/api'
import dayjs from 'dayjs'

const userStore = useUserStore()

const selectedDate = ref(dayjs().format('YYYY-MM-DD'))
const searchKeyword = ref('')
const selectedCategory = ref('')
const categories = ref([])
const foods = ref([])
const allFoods = ref([])
const recentFoods = ref([])
const loadingFoods = ref(false)
const mealRecords = ref([])
const summary = ref({ total: {}, by_meal: {} })
const submitting = ref(false)
const submittingFood = ref(false)

const mealTypes = [
  { key: '早餐', name: '早餐', tag: 'breakfast' },
  { key: '午餐', name: '午餐', tag: 'lunch' },
  { key: '晚餐', name: '晚餐', tag: 'dinner' },
  { key: '加餐', name: '加餐', tag: 'snack' }
]

const byMealData = computed(() => summary.value.by_meal || {})

const mealDialogVisible = ref(false)
const isEditMode = ref(false)
const editingId = ref(null)
const selectedFood = ref(null)
const mealFormRef = ref(null)

const defaultMealForm = () => ({
  meal_type: '',
  food_id: null,
  food_name: '',
  portion: 100,
  unit: '克',
  meal_time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0
})
const mealForm = reactive(defaultMealForm())

const mealFormRules = {
  meal_type: [{ required: true, message: '请选择餐次', trigger: 'change' }],
  food_id: [{ required: true, message: '请选择食物', trigger: 'change' }],
  food_name: [{ required: true, message: '请输入食物名称', trigger: 'blur' }],
  portion: [{ required: true, message: '请输入份量', trigger: 'blur' }],
  meal_time: [{ required: true, message: '请选择用餐时间', trigger: 'change' }]
}

const customFoodDialogVisible = ref(false)
const customFoodFormRef = ref(null)

const defaultCustomFoodForm = () => ({
  name: '',
  category: '自定义',
  default_unit: '克',
  calories_per_100g: 0,
  protein_per_100g: 0,
  carbs_per_100g: 0,
  fat_per_100g: 0
})
const customFoodForm = reactive(defaultCustomFoodForm())

const customFoodFormRules = {
  name: [{ required: true, message: '请输入食物名称', trigger: 'blur' }],
  category: [{ required: true, message: '请输入分类', trigger: 'blur' }],
  default_unit: [{ required: true, message: '请选择单位', trigger: 'change' }],
  calories_per_100g: [{ required: true, message: '请输入热量', trigger: 'blur' }]
}

function getMealsByType(type) {
  return mealRecords.value.filter(r => r.meal_type === type)
}

function formatTime(t) {
  return dayjs(t).format('HH:mm')
}

function onFoodSelect(foodId) {
  if (!foodId) {
    selectedFood.value = null
    mealForm.food_name = ''
    mealForm.calories = 0
    mealForm.protein = 0
    mealForm.carbs = 0
    mealForm.fat = 0
    return
  }
  const food = allFoods.value.find(f => f.id === foodId)
  if (food) {
    selectedFood.value = food
    mealForm.food_name = food.name
    mealForm.unit = food.default_unit || '克'
    if (!mealForm.portion) {
      mealForm.portion = 100
    }
    calcNutrition()
  }
}

function calcNutrition() {
  if (!selectedFood.value) return
  const food = selectedFood.value
  const unit = mealForm.unit
  let portion = mealForm.portion

  if (unit !== '克' && food.default_unit === unit) {
    portion = portion * 100
  } else if (unit !== '克' && food.default_unit !== unit && food.default_unit !== '克') {
    const ratio = 100
    const nutr = calcNutrient(food, portion)
    mealForm.calories = nutr.calories
    mealForm.protein = nutr.protein
    mealForm.carbs = nutr.carbs
    mealForm.fat = nutr.fat
    return
  }

  const nutr = calcNutrient(food, portion)
  mealForm.calories = nutr.calories
  mealForm.protein = nutr.protein
  mealForm.carbs = nutr.carbs
  mealForm.fat = nutr.fat
}

function calcNutrient(food, portion) {
  const ratio = portion / 100
  return {
    calories: Math.round((food.calories_per_100g || 0) * ratio * 10) / 10,
    protein: Math.round((food.protein_per_100g || 0) * ratio * 10) / 10,
    carbs: Math.round((food.carbs_per_100g || 0) * ratio * 10) / 10,
    fat: Math.round((food.fat_per_100g || 0) * ratio * 10) / 10
  }
}

let searchTimer = null
function debounceSearch() {
  if (searchTimer) clearTimeout(searchTimer)
  searchTimer = setTimeout(loadFoods, 300)
}

async function loadCategories() {
  try {
    categories.value = await api.get('/foods/categories')
  } catch (e) {
    console.error(e)
  }
}

async function loadAllFoods() {
  if (!userStore.userId) return
  try {
    const params = {
      user_id: userStore.userId,
      limit: 500
    }
    allFoods.value = await api.get('/foods', { params })
  } catch (e) {
    console.error(e)
  }
}

async function loadFoods() {
  if (!userStore.userId) return
  loadingFoods.value = true
  try {
    const params = {
      user_id: userStore.userId,
      limit: 200
    }
    if (searchKeyword.value) params.search = searchKeyword.value
    if (selectedCategory.value) params.category = selectedCategory.value
    foods.value = await api.get('/foods', { params })
  } catch (e) {
    console.error(e)
  } finally {
    loadingFoods.value = false
  }
}

async function loadRecentFoods() {
  if (!userStore.userId) return
  try {
    recentFoods.value = await api.get(`/foods/user/${userStore.userId}/recent`, {
      params: { limit: 10 }
    })
  } catch (e) {
    console.error(e)
  }
}

async function loadMealRecords() {
  if (!userStore.userId) return
  try {
    mealRecords.value = await api.get(`/meals/user/${userStore.userId}`, {
      params: { date: selectedDate.value }
    })
  } catch (e) {
    console.error(e)
  }
}

async function loadSummary() {
  if (!userStore.userId) return
  try {
    summary.value = await api.get(`/meals/user/${userStore.userId}/summary`, {
      params: { date: selectedDate.value }
    })
  } catch (e) {
    console.error(e)
  }
}

function loadData() {
  loadAllFoods()
  loadFoods()
  loadRecentFoods()
  loadMealRecords()
  loadSummary()
}

function openAddDialog(food) {
  isEditMode.value = false
  editingId.value = null
  Object.assign(mealForm, defaultMealForm())

  if (food) {
    selectedFood.value = food
    mealForm.food_id = food.id
    mealForm.food_name = food.name
    mealForm.unit = food.default_unit || '克'
    mealForm.portion = 100
    mealForm.meal_time = dayjs(selectedDate.value).format('YYYY-MM-DD') + ' ' + dayjs().format('HH:mm:ss')
    calcNutrition()
  } else {
    selectedFood.value = null
    mealForm.meal_time = dayjs(selectedDate.value).format('YYYY-MM-DD') + ' ' + dayjs().format('HH:mm:ss')
  }

  const hour = dayjs().hour()
  if (hour < 10) mealForm.meal_type = '早餐'
  else if (hour < 14) mealForm.meal_type = '午餐'
  else if (hour < 18) mealForm.meal_type = '晚餐'
  else mealForm.meal_type = '加餐'

  mealDialogVisible.value = true
}

function openEditDialog(row) {
  isEditMode.value = true
  editingId.value = row.id
  if (row.food_id) {
    const food = allFoods.value.find(f => f.id === row.food_id)
    selectedFood.value = food || null
  } else {
    selectedFood.value = null
  }
  Object.assign(mealForm, {
    meal_type: row.meal_type,
    food_id: row.food_id,
    food_name: row.food_name,
    portion: row.portion,
    unit: row.unit,
    meal_time: row.meal_time,
    calories: row.calories,
    protein: row.protein,
    carbs: row.carbs,
    fat: row.fat
  })
  mealDialogVisible.value = true
}

async function handleSubmitMeal() {
  if (!mealFormRef.value) return

  if (!isEditMode.value && !mealForm.food_id) {
    ElMessage.warning('请选择食物')
    return
  }
  if (!mealForm.food_name || !mealForm.food_name.trim()) {
    ElMessage.warning('请输入食物名称')
    return
  }

  await mealFormRef.value.validate(async (valid) => {
    if (!valid) return
    submitting.value = true
    try {
      const payload = {
        user_id: userStore.userId,
        ...mealForm
      }
      if (isEditMode.value) {
        await api.put(`/meals/${editingId.value}`, payload)
        ElMessage.success('记录更新成功')
      } else {
        await api.post('/meals', payload)
        ElMessage.success('记录添加成功')
      }
      mealDialogVisible.value = false
      loadData()
    } catch (e) {
      ElMessage.error(e.message || '操作失败')
    } finally {
      submitting.value = false
    }
  })
}

async function handleDelete(row) {
  try {
    await ElMessageBox.confirm(`确定删除「${row.food_name}」的记录吗？`, '提示', {
      type: 'warning',
      confirmButtonText: '确定删除',
      cancelButtonText: '取消'
    })
    await api.delete(`/meals/${row.id}`)
    ElMessage.success('删除成功')
    loadData()
  } catch (e) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '删除失败')
    }
  }
}

function openCustomFoodDialog() {
  Object.assign(customFoodForm, defaultCustomFoodForm())
  customFoodDialogVisible.value = true
}

async function handleSubmitCustomFood() {
  if (!customFoodFormRef.value) return
  await customFoodFormRef.value.validate(async (valid) => {
    if (!valid) return
    submittingFood.value = true
    try {
      const payload = {
        ...customFoodForm,
        user_id: userStore.userId
      }
      await api.post('/foods', payload)
      ElMessage.success('自定义食物添加成功')
      customFoodDialogVisible.value = false
      loadAllFoods()
      loadFoods()
    } catch (e) {
      ElMessage.error(e.message || '添加失败')
    } finally {
      submittingFood.value = false
    }
  })
}

watch(() => userStore.userId, (val) => {
  if (val) {
    loadCategories()
    loadData()
  }
}, { immediate: true })

onMounted(() => {
  if (userStore.userId) {
    loadCategories()
    loadData()
  }
})
</script>

<style scoped>
.header-section {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}
.header-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.header-right {
  display: flex;
  align-items: center;
}
.total-calories {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: var(--bg-secondary);
  padding: 12px 24px;
  border-radius: 10px;
  display: flex;
  align-items: baseline;
  gap: 6px;
  transition: background 0.3s;
}
.total-calories .label {
  font-size: 13px;
  opacity: 0.9;
  margin-right: 4px;
}
.total-calories .value {
  font-size: 26px;
  font-weight: 700;
}
.total-calories .unit {
  font-size: 13px;
  opacity: 0.85;
}

.search-bar {
  display: flex;
  align-items: center;
  margin-bottom: 16px;
}

.recent-section {
  margin-bottom: 16px;
  padding-bottom: 16px;
  border-bottom: 1px dashed var(--border-color);
}
.recent-title {
  font-size: 13px;
  color: var(--text-placeholder);
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 4px;
}
.recent-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.recent-item {
  background: var(--bg-primary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  padding: 8px 12px;
  cursor: pointer;
  transition: all 0.3s;
}
.recent-item:hover {
  background: var(--item-recent-hover-bg);
  border-color: var(--item-hover-border);
}
.recent-name {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
}
.recent-cal {
  font-size: 11px;
  color: var(--text-placeholder);
  margin-top: 2px;
}

.food-list {
  max-height: 520px;
}
.food-item {
  display: flex;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  margin-bottom: 10px;
  cursor: pointer;
  transition: all 0.3s;
}
.food-item:hover {
  border-color: var(--item-hover-border);
  background: var(--item-hover-bg);
  box-shadow: var(--shadow-hover);
}
.food-info {
  flex: 1;
  min-width: 0;
}
.food-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}
.food-meta {
  font-size: 12px;
  color: var(--text-placeholder);
  display: flex;
  align-items: center;
  gap: 6px;
}
.food-dot {
  color: var(--border-color-light);
}
.food-nutrition {
  text-align: right;
  margin: 0 12px;
  min-width: 110px;
}
.food-nutrition .calories {
  font-size: 16px;
  font-weight: 700;
  color: #f56c6c;
}
.food-nutrition .calories span {
  font-size: 11px;
  font-weight: 400;
  color: var(--text-placeholder);
  margin-left: 2px;
}
.nutrients {
  font-size: 11px;
  color: var(--text-placeholder);
  margin-top: 2px;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.nutrients .protein { color: #67c23a; }
.nutrients .carbs { color: #409eff; }
.nutrients .fat { color: #e6a23c; }

.food-action {
  width: 36px;
}

.loading-center {
  display: flex;
  justify-content: center;
  padding: 40px 0;
  color: var(--text-placeholder);
}

.meal-summary-card {
  background: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 14px;
  border-top: 3px solid transparent;
  transition: all 0.3s;
}
.meal-summary-card:hover {
  box-shadow: var(--shadow-card);
}
.meal-summary-card.breakfast { border-top-color: #409eff; }
.meal-summary-card.lunch { border-top-color: #e6a23c; }
.meal-summary-card.dinner { border-top-color: #67c23a; }
.meal-summary-card.snack { border-top-color: #f56c6c; }

.ms-header {
  margin-bottom: 8px;
}
.ms-calories {
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
  margin-bottom: 8px;
}
.ms-calories span {
  font-size: 12px;
  font-weight: 400;
  color: var(--text-placeholder);
  margin-left: 2px;
}
.ms-nutrients {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-secondary);
}
.ms-nutrients .dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-right: 4px;
  vertical-align: middle;
}
.dot.protein { background: #67c23a; }
.dot.carbs { background: #409eff; }
.dot.fat { background: #e6a23c; }

.record-count {
  font-size: 13px;
  color: var(--text-placeholder);
  font-weight: 400;
}

.meal-section {
  margin-bottom: 20px;
}
.meal-section:last-child {
  margin-bottom: 0;
}
.meal-section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding: 0 4px;
}
.section-cal {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 500;
}

.food-cell {
  padding: 4px 0;
}
.fc-name {
  font-size: 14px;
  font-weight: 500;
  color: var(--text-primary);
}
.fc-time {
  font-size: 11px;
  color: var(--text-placeholder);
  margin-top: 2px;
}
.highlight {
  color: #f56c6c;
  font-weight: 600;
}
.protein-text { color: #67c23a; }
.carbs-text { color: #409eff; }
.fat-text { color: #e6a23c; }

.nutrition-calc-box {
  background: var(--bg-primary);
  border-radius: 10px;
  padding: 16px;
  margin-top: 8px;
  transition: background 0.3s;
}
.calc-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.calc-label {
  font-size: 11px;
  color: var(--text-placeholder);
  text-align: center;
  margin-top: 4px;
}
.calc-tip {
  font-size: 12px;
  color: var(--text-placeholder);
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px dashed var(--border-color-light);
}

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
