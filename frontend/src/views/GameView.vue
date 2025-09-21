<template>
  <div class="game-container">
    <!-- 背景会动，龙舟固定 -->
    <div class="animation" :style="{ backgroundPositionX: bgPos + 'px' }">
      <img class="boat" src="/dragon.png" alt="dragon boat" />
    </div>

    <div class="quiz">
      <div class="score">Score: {{ score }}</div>

      <div class="word">{{ current.word || '加载中…' }}</div>

      <!-- 固定布局的按钮区：两列等宽，加载时不抖动 -->
      <div class="buttons">
        <button
          class="btn"
          :disabled="loading"
          @click="check(answer1.correct)"
        >
          {{ loading ? loadingText : (answer1.text || '——') }}
        </button>
        <button
          class="btn"
          :disabled="loading"
          @click="check(answer2.correct)"
        >
          {{ loading ? loadingText : (answer2.text || '——') }}
        </button>
      </div>

      <div class="status" v-if="error">❌ {{ error }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'

defineOptions({ name: 'GameView' })

const current = ref({ word: '' })
const score = ref(0)
const answer1 = ref({ text: '', correct: false })
const answer2 = ref({ text: '', correct: false })

// 背景偏移（越大越往右偏移，看起来龙舟向左前进）
const bgPos = ref(0)
const loading = ref(false)
const error = ref('')
const loadingText = '加载中…'

async function loadWord() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch('/api/word', { cache: 'no-store' })
    if (!res.ok) throw new Error(`接口异常：${res.status}`)
    const data = await res.json()

    if (!data || !data.word || !data.correct || !data.wrong) {
      throw new Error('数据格式不正确，请检查后端 /api/word 返回值')
    }

    current.value = { word: data.word }
    // 预先生成答案，避免渲染期为空导致 UI 抖动
    const options = [
      { text: data.correct, correct: true },
      { text: data.wrong, correct: false }
    ].sort(() => Math.random() - 0.5)

    answer1.value = options[0]
    answer2.value = options[1]
  } catch (e) {
    error.value = e?.message || '加载失败'
    // 出错时也保持按钮布局稳定
    answer1.value = { text: '（重试）', correct: false }
    answer2.value = { text: '（重试）', correct: false }
  } finally {
    loading.value = false
  }
}

function check(isCorrect) {
  if (loading.value) return
  if (isCorrect) {
    score.value++
    // 背景向右移动，看起来龙舟向左前进（从右→左）
    bgPos.value += 80
  }
  loadWord()
}

onMounted(loadWord)
</script>

<style scoped>
.game-container {
  height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial,
    'Apple Color Emoji', 'Segoe UI Emoji';
}

/* 背景：使用可 repeat-x 的 water.png；保持贴底滚动 */
.animation {
  flex: 2;
  position: relative;
  background-image: url('/water.png');
  background-repeat: repeat-x;
  background-position: left bottom;
  background-size: auto 100%; /* 只在垂直方向铺满，高度自适应；水平重复 */
  overflow: hidden;
  transition: background-position-x 0.6s ease-out;
}

/* 龙舟固定位置，不随背景移动 */
.boat {
  position: absolute;
  bottom: 0;
  left: 28%;
  width: 150px;
  user-select: none;
  -webkit-user-drag: none;
}

/* 题目区 */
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
  min-height: 30px; /* 固定高度，避免文字换题时跳动 */
}

/* 固定布局的按钮容器：两列等宽，宽度固定避免抖动 */
.buttons {
  display: flex;
  gap: 12px;
  width: 520px;     /* 固定宽度：加载/换文案都不抖动 */
  max-width: 90vw;  /* 小屏自适应 */
  min-height: 52px; /* 固定高度，避免按钮高度变化 */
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
  white-space: nowrap;   /* 防止换行导致抖动 */
  overflow: hidden;
  text-overflow: ellipsis;
}

.btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.btn:hover:not(:disabled) {
  filter: brightness(0.96);
}

.status {
  margin-top: 8px;
  font-size: 14px;
  color: #ef4444;
}
</style>
