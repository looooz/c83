<template>
  <el-container class="layout-container">
    <el-aside width="220px" class="sidebar">
      <div class="logo">
        <span class="logo-icon">💪</span>
        <span class="logo-text">健康管理</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        router
        :background-color="sidebarBg"
        :text-color="sidebarText"
        active-text-color="#409EFF"
        class="menu"
      >
        <el-menu-item index="/dashboard">
          <el-icon><DataAnalysis /></el-icon>
          <span>数据总览</span>
        </el-menu-item>
        <el-menu-item index="/profile">
          <el-icon><User /></el-icon>
          <span>用户档案</span>
        </el-menu-item>
        <el-menu-item index="/meals">
          <el-icon><Food /></el-icon>
          <span>饮食记录</span>
        </el-menu-item>
        <el-menu-item index="/workouts">
          <el-icon><Sunny /></el-icon>
          <span>健身计划</span>
        </el-menu-item>
        <el-menu-item index="/recipes">
          <el-icon><Notebook /></el-icon>
          <span>食谱建议</span>
        </el-menu-item>
        <el-menu-item index="/stats">
          <el-icon><TrendCharts /></el-icon>
          <span>数据统计</span>
        </el-menu-item>
        <el-menu-item index="/progress">
          <el-icon><Trophy /></el-icon>
          <span>进度追踪</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentPageName }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <div class="theme-toggle-btn" @click="toggleTheme" :title="themeStore.isDark ? '切换到亮色模式' : '切换到暗色模式'">
            <el-icon v-if="!themeStore.isDark"><Moon /></el-icon>
            <el-icon v-else><Sunny /></el-icon>
          </div>
          <el-select
            v-if="users.length"
            v-model="currentUserId"
            size="small"
            style="width: 160px; margin-left: 12px"
            @change="switchUser"
          >
            <el-option
              v-for="u in users"
              :key="u.id"
              :label="`${u.name} (${u.goal})`"
              :value="u.id"
            />
          </el-select>
          <el-button type="primary" size="small" style="margin-left: 12px" @click="showCreateUser = true">
            <el-icon><Plus /></el-icon>新建用户
          </el-button>
        </div>
      </el-header>
      <el-main class="main-content">
        <router-view />
      </el-main>
    </el-container>
  </el-container>

  <el-dialog v-model="showCreateUser" title="创建用户档案" width="520px">
    <UserProfileForm @created="onUserCreated" @close="showCreateUser = false" />
  </el-dialog>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'
import { useThemeStore } from '@/stores/theme'
import UserProfileForm from '@/components/UserProfileForm.vue'
import api from '@/api'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const themeStore = useThemeStore()

const users = ref([])
const currentUserId = ref(null)
const showCreateUser = ref(false)

const sidebarBg = computed(() => themeStore.isDark ? '#0d0d0d' : '#1f2d3d')
const sidebarText = computed(() => themeStore.isDark ? '#a3a6ad' : '#bfcbd9')

const activeMenu = computed(() => route.path)
const currentPageName = computed(() => {
  const map = {
    '/dashboard': '数据总览',
    '/profile': '用户档案',
    '/meals': '饮食记录',
    '/workouts': '健身计划',
    '/recipes': '食谱建议',
    '/stats': '数据统计',
    '/progress': '进度追踪'
  }
  return map[route.path] || ''
})

function toggleTheme() {
  themeStore.toggleTheme()
}

async function loadUsers() {
  try {
    const res = await api.get('/users')
    users.value = res
    if (users.value.length && !userStore.userId) {
      switchUser(users.value[0].id)
    } else if (userStore.userId) {
      currentUserId.value = userStore.userId
    }
    if (!users.value.length) {
      showCreateUser.value = true
    }
  } catch (e) {
    console.error(e)
  }
}

function switchUser(id) {
  currentUserId.value = id
  userStore.setUserId(id)
  ElMessage.success('已切换用户')
}

function onUserCreated(data) {
  showCreateUser.value = false
  loadUsers()
  switchUser(data.id)
  router.push('/profile')
}

onMounted(loadUsers)
</script>

<style scoped>
.layout-container {
  height: 100vh;
}
.sidebar {
  background: var(--sidebar-bg);
  overflow-y: auto;
  transition: background 0.3s;
}
.logo {
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #fff;
  border-bottom: 1px solid rgba(255,255,255,0.1);
}
.logo-icon { font-size: 28px; }
.logo-text { font-size: 18px; font-weight: 600; }
.menu {
  border-right: none;
}
:deep(.el-menu-item) {
  height: 52px;
  line-height: 52px;
}
.header {
  background: var(--header-bg);
  border-bottom: 1px solid var(--header-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  transition: background 0.3s, border-color 0.3s;
}
.header-right {
  display: flex;
  align-items: center;
}
.main-content {
  background: var(--bg-primary);
  overflow-y: auto;
  padding: 0;
  transition: background 0.3s;
}

:deep(.el-breadcrumb__item) {
  color: var(--text-secondary);
}
:deep(.el-breadcrumb__inner) {
  color: var(--text-secondary);
}
:deep(.el-breadcrumb__inner.is-link) {
  color: var(--text-primary);
}
:deep(.el-breadcrumb__inner.is-link:hover) {
  color: var(--primary-color);
}
</style>
