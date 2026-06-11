import { defineStore } from 'pinia'

export const useUserStore = defineStore('user', {
  state: () => ({
    userId: localStorage.getItem('userId') ? parseInt(localStorage.getItem('userId')) : null
  }),
  actions: {
    setUserId(id) {
      this.userId = id
      localStorage.setItem('userId', id)
    },
    clearUserId() {
      this.userId = null
      localStorage.removeItem('userId')
    }
  }
})
