<template>
  <div class="game-container">
    <!-- 上半部分：划龙舟动画区域 -->
    <div class="animation">
      <img
        class="boat"
        :style="{ left: boatLeft + 'px' }"
        src="/dragon.png"
        alt="dragon boat"
      />
    </div>

    <!-- 下半部分：题目与选项 -->
    <div class="quiz">
      <div class="score">Score: {{ score }}</div>

      <div class="status" v-if="error">
        ❌ {{ error }}
      </div>
      <div class="status" v-else-if="loading">
        ⏳ 加载中...
      </div>

      <div class="word">
        {{ current.word || (loading ? '加载中...' : '—') }}
      </div>

      <div class="buttons">
        <button
          class="btn"
          :disabled="loading || !answer1.text"
          @click="check(answer1.correct)"
        >
          {{ answer1.text || '——' }}
        </button>

        <button
          class="btn"
          :disabled="loading || !answer2.text"
          @click="check(answer2.correct)"
        >
          {{ answer2.text || '——' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'

// 组件名（可选，但有助于调试）
defineOptions({ name: 'GameView' })

const current = ref({ word: '' })
const score = ref(0)
const boatLeft = ref(0)

// 提供安全初始值，避免渲染期访问到 undefined
const answer1 = ref({ text: '', correct: false })
const answer2 = ref({ text: '', correct: false })

const loading = ref(false)
const error = ref('')

async function loadWord() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch('/api/word', { cache: 'no-store' })
    if (!res.ok) throw new Error(`接口返回异常：${res.status}`)
    const data = await res.json()

    // 最基本的字段校验
    if (
      !data ||
      typeof data.word !== 'string' ||
      typeof data.correct !== 'string' ||
      typeof data.wrong !== 'string'
    ) {
      throw new Error('数据格式不正确，请检查后端 /api/word 返回值')
    }

    current.value = { word: data.word }

    // 随机化答案顺序
    const options = [
      { text: data.correct, correct: true },
      { text: data.wrong, correct: false }
    ]
    options.sort(() => Math.random() - 0.5)

    answer1.value = options[0]
    answer2.value = options[1]
  } catch (e) {
    error.value = e?.message || '加载单词失败'
    // 出错时也给占位，避免按钮为空报错
    answer1.value = { text: '（加载失败）', correct: false }
    answer2.value = { text: '（加载失败）', correct: false }
  } finally {
    loading.value = false
  }
}

function check(isCorrect) {
  if (loading.value) return
  if (isCorrect) {
    score.value++
    boatLeft.value = Math.max(0, boatLeft.value + 40)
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

.animation {
  flex: 2;
  position: relative;
  background: linear-gradient(to top, #29b6f6, #81d4fa);
  overflow: hidden;
}

.boat {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 150px;
  transition: left 0.5s ease;
  user-select: none;
  -webkit-user-drag: none;
}

.quiz {
  flex: 1;
  background: #fff;
  padding: 20px;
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
  margin: 16px 0 8px;
  min-height: 32px;
}

.status {
  margin: 4px 0 8px;
  font-size: 14px;
  color: #ef4444;
}

.buttons {
  display: flex;
  gap: 12px;
  margin-top: 8px;
}

.btn {
  padding: 10px 18px;
  font-size: 18px;
  border: none;
  border-radius: 8px;
  background-color: #22c55e;
  color: white;
  cursor: pointer;
}

.btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn:hover:not(:disabled) {
  filter: brightness(0.95);
}
</style>
