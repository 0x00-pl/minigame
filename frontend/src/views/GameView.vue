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
import { getWordsBatch } from '../api'

defineOptions({ name: 'GameView' })

/** ===== 可调参数 ===== */
const PREFETCH_TARGET = 32           // 队列目标长度（建议 6~12）
const FETCH_TIMEOUT_MS = 2500       // 批量请求的超时（批量可适当放宽）
const LOADING_UI_DELAY_MS = 400     // “等待中”延迟展示
const MIN_BATCH_SIZE = 16
const MAX_BATCH_SIZE = 32           // 每次最大批量（避免一次塞太多）

/** ===== 状态 ===== */
const score = ref(0)
const bgPos = ref(0)
const netError = ref('')

const currentQ = ref({
  word: '',
  opt1: { text: '', correct: false },
  opt2: { text: '', correct: false }
})
const queue = ref([])               // 题目缓存队列
let isRefilling = false
let destroyed = false

const isWaiting = ref(false)
const showLoader = ref(false)
let loaderTimer = null

/** ===== 工具函数 ===== */
function toQuestion(item) {
  const opts = [
    { text: item.correct, correct: true },
    { text: item.wrong, correct: false }
  ].sort(() => Math.random() - 0.5)
  return { word: item.word, opt1: opts[0], opt2: opts[1] }
}

/** 健康则清错 */
function clearErrorIfHealthy() {
  if (queue.value.length >= PREFETCH_TARGET) netError.value = ''
}
watchEffect(clearErrorIfHealthy)

/** 延迟显示“等待中” */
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

/** ===== 批量补队列（一次一批，稳定不卡顿） ===== */
async function fillQueue() {
  if (isRefilling || destroyed) return
  isRefilling = true
  try {
    const need = Math.max(0, PREFETCH_TARGET - queue.value.length)
    if (need === 0) return

    // 计算本次批量大小：缺口*2，最多 MAX_BATCH_SIZE
    const batchSize = Math.max(MIN_BATCH_SIZE, Math.min(need * 2, MAX_BATCH_SIZE))

    const items = await getWordsBatch(batchSize, FETCH_TIMEOUT_MS)
    // 映射成题目结构，压入队列
    for (const it of items) queue.value.push(toQuestion(it))
    clearErrorIfHealthy()
  } catch (e) {
    // 注意：如果是 Abort（超时），这里也会走到 catch。可以只提示“网络慢”，恢复后自动清除。
    netError.value = '网络较慢，请稍候…'
  } finally {
    isRefilling = false
  }
}

/** 从队列里取下一题；若为空则单次批量拉取（不显示多条日志） */
async function takeNext() {
  if (queue.value.length > 0) return queue.value.shift()

  // 队列空：进入等待（延迟显示文案）
  isWaiting.value = true
  startLoaderDelay()
  try {
    // 直接批量拉一批（比如半个目标）
    const batchSize = Math.max(1, Math.ceil(PREFETCH_TARGET / 2))
    const items = await getWordsBatch(batchSize, FETCH_TIMEOUT_MS)
    for (const it of items) queue.value.push(toQuestion(it))
    clearErrorIfHealthy()
    return queue.value.shift()
  } catch (e) {
    netError.value = '网络较慢，请稍候…'
    throw e
  } finally {
    isWaiting.value = false
    stopLoaderDelay()
    // 后台再补一次，争取达成目标容量
    fillQueue()
  }
}

/** ===== 交互 ===== */
async function check(correct) {
  if (correct) {
    score.value++
    bgPos.value += 40 // CSS 有 transition: background-position-x 实现平滑
  }

  try {
    const next = await takeNext()
    if (next) currentQ.value = next
  } catch {
    // 忽略，UI 会显示等待
  }

  // 试着后台补队列（有锁不会重入）
  fillQueue()
}

/** ===== 生命周期 ===== */
onMounted(async () => {
  // 首屏先批量补足，再出第一题（尽量避免首屏等待）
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
