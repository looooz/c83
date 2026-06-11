import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  { path: '/', redirect: '/dashboard' },
  { path: '/dashboard', component: () => import('@/views/Dashboard.vue') },
  { path: '/profile', component: () => import('@/views/Profile.vue') },
  { path: '/meals', component: () => import('@/views/Meals.vue') },
  { path: '/workouts', component: () => import('@/views/Workouts.vue') },
  { path: '/recipes', component: () => import('@/views/Recipes.vue') },
  { path: '/stats', component: () => import('@/views/Stats.vue') },
  { path: '/progress', component: () => import('@/views/Progress.vue') }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

export default router
