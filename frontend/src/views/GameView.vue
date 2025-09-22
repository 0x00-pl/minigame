<template>
  <div class="game-container">
    <!-- 背景平滑移动，龙舟固定 -->
    <div class="animation" :style="{ backgroundPositionX: bgPos + 'px' }">
      <img class="boat" src="/dragon.png" alt="dragon boat" />
    </div>

    <div class="quiz">
      <div class="score">Score: {{ score }}</div>

      <div class="word">
        <!-- 当前题为空且显示等待 -->
        <span v-if="!currentQ.word && showLoader">⏳ 正在加载...</span>
        <span v-else>{{ currentQ.word || ' ' }}</span>
      </div>

      <div class="buttons">
        <button
          class="btn"
          :disabled="!currentQ.word || isWaiting"
          @click="check(currentQ.opt1.correct)"
        >
          {{ currentQ.opt1.text || (showLoader ? '加载中...' : '——') }}
        </button>
        <button
          class="btn"
          :disabled="!currentQ.word || isWaiting"
          @click="check(currentQ.opt2.correct)"
        >
          {{ currentQ.opt2.text || (showLoader ? '加载中...' : '——') }}
        </button>
      </div>

      <div class="status" v-if="netError">⚠️ {{ netError }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, watchEffect } from 'vue'

defineOptions({ name: 'GameView' })

/** ===== 可调参数 ===== */
const PREFETCH_TARGET = 6          // 队列目标长度
const MAX_CONCURRENCY = 2          // 预取并发上限
const FETCH_TIMEOUT_MS = 3000
const LOADING_UI_DELAY_MS = 400

/** ===== 状态 ===== */
const score = ref(0)
const bgPos = ref(0)
const netError = ref('')

const currentQ = ref({
  word: '',
  opt1: { text: '', correct: false },
  opt2: { text: '', correct: false }
})
const queue = ref([])              // 缓存队列
const inflight = new Set()         // 正在请求的 Promise
const inflightCount = ref(0)       // ⚠️ 响应式地记录 in-flight 数量，便于观测“健康度”
let isRefilling = false
let destroyed = false

const isWaiting = ref(false)
const showLoader = ref(false)
let loaderTimer = null

/** ===== 工具函数 ===== */
function toQuestion(data) {
  const opts = [
    { text: data.correct, correct: true },
    { text: data.wrong, correct: false }
  ].sort(() => Math.random() - 0.5)
  return { word: data.word, opt1: opts[0], opt2: opts[1] }
}

function fetchWithTimeout(url, ms, init = {}) {
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), ms)
  return fetch(url, { ...init, signal: ctrl.signal, cache: 'no-store' })
    .finally(() => clearTimeout(t))
}

async function fetchOne() {
  const res = await fetchWithTimeout('/api/word', FETCH_TIMEOUT_MS)
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const data = await res.json()
  if (!data?.word || !data?.correct || !data?.wrong) {
    throw new Error('数据格式不正确')
  }
  return toQuestion(data)
}

/** “健康度”恢复即清空错误提示 */
function clearErrorIfHealthy() {
  if ((queue.value.length + inflightCount.value) >= PREFETCH_TARGET) {
    netError.value = ''
  }
}
// 任何时刻队列长度或 in-flight 数变化，都尝试清理错误
watchEffect(clearErrorIfHealthy)

/** 仅在等待超过一定时长才显示“等待中”（防闪烁） */
function startLoaderDelay() {
  stopLoaderDelay()
  loaderTimer = setTimeout(() => { showLoader.value = true }, LOADING_UI_DELAY_MS)
  showLoader.value = false
}
function stopLoaderDelay() {
  if (loaderTimer) clearTimeout(loaderTimer)
  loaderTimer = null
  showLoader.value = false
}

/** ===== 队列补齐（稳定版） */
async function fillQueue() {
  if (isRefilling || destroyed) return
  isRefilling = true
  try {
    while (!destroyed && (queue.value.length + inflightCount.value) < PREFETCH_TARGET) {
      // 启动新请求直到并发/目标受限
      while (!destroyed
        && inflightCount.value < MAX_CONCURRENCY
        && (queue.value.length + inflightCount.value) < PREFETCH_TARGET) {

        const p = (async () => {
          try {
            inflightCount.value++
            const q = await fetchOne()
            if (!destroyed) {
              queue.value.push(q)
              clearErrorIfHealthy() // ✅ 入队后检查是否“健康”，健康则清错
            }
          } catch (e) {
            // 网络慢时才给出提示；填满后自动清除
            netError.value = '网络较慢，请稍候…'
          } finally {
            inflightCount.value--
          }
        })()
        inflight.add(p)
        // 完成后移除（不触发再填的递归）
        p.finally(() => inflight.delete(p))
      }

      // 等任意一个请求完成再进入下一轮，避免忙等
      if (inflight.size > 0) {
        await Promise.race(Array.from(inflight))
      }
    }
  } finally {
    isRefilling = false
    clearErrorIfHealthy() // ✅ 本轮结束再检查一次
  }
}

/** 取下一题：优先用缓存；若为空则单次等待网络 */
async function takeNext() {
  if (queue.value.length > 0) return queue.value.shift()

  isWaiting.value = true
  startLoaderDelay()
  try {
    inflightCount.value++
    const q = await fetchOne()
    return q
  } finally {
    inflightCount.value--
    isWaiting.value = false
    stopLoaderDelay()
    // 取到题后异步补齐
    fillQueue()
  }
}

/** ===== 交互 ===== */
async function check(correct) {
  if (correct) {
    score.value++
    bgPos.value += 40 // 平滑偏移（CSS 有 transition）
  }

  try {
    const next = await takeNext()
    if (next) currentQ.value = next
  } catch {
    // 忽略错误；UI 会根据 isWaiting/showLoader 呈现
  }

  // 尝试后台补齐（有锁不会重入）
  fillQueue()
}

/** ===== 生命周期 ===== */
onMounted(async () => {
  await fillQueue()
  if (queue.value.length > 0) {
    currentQ.value = queue.value.shift()
  } else {
    try { currentQ.value = await takeNext() } catch {}
  }
  fillQueue()
})
</script>

<style scoped>
.game-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial,
    'Apple Color Emoji', 'Segoe UI Emoji';
}

/* 背景：平滑过渡，repeat-x */
.animation {
  flex: 2;
  position: relative;
  background-image: url('/water.png');
  background-repeat: repeat-x;
  background-position: left bottom;
  background-size: auto 100%;
  overflow: hidden;
  transition: background-position-x 0.6s ease-out;
}

/* 龙舟固定 */
.boat {
  position: absolute;
  bottom: 0;
  left: 28%;
  width: 150px;
  user-select: none;
  -webkit-user-drag: none;
}

/* 题面 */
.quiz {
  flex: 1;
  background: #fff;
  padding: 20px 16px 28px;
  border-top: 1px solid #e5e7eb;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.score {
  font-size: 18px;
  margin-bottom: 8px;
}

.word {
  font-size: 24px;
  margin: 14px 0 12px;
  min-height: 30px; /* 避免换题抖动 */
}

/* 按钮区：两列等宽，固定高，避免内容变化导致抖动 */
.buttons {
  display: flex;
  gap: 12px;
  width: 520px;
  max-width: 90vw;
  min-height: 52px;
}

.btn {
  flex: 1;
  padding: 12px 16px;
  font-size: 18px;
  border: none;
  border-radius: 10px;
  background-color: #22c55e;
  color: #fff;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn:hover:enabled {
  filter: brightness(0.96);
}

.status {
  margin-top: 8px;
  font-size: 14px;
  color: #ef4444;
}
</style>
