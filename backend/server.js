// backend/server.js
const express = require('express')
const cors = require('cors')
const app = express()

const words = require('./data/words.json')

app.use(cors())

// 访问日志（排错好用，可选）
app.use((req, _res, next) => { 
  console.log('[backend]', req.method, req.url) 
  next() 
})

// 单题接口（保留）
app.get('/api/word', (req, res) => {
  const item = words[Math.floor(Math.random() * words.length)]
  res.json(item)
})

/**
 * 新增：批量接口
 * GET /api/words?size=10
 * - size：请求的题目数量（默认10，1~50）
 * - 返回 { items: Array<WordItem> }
 */
app.get('/api/words', (req, res) => {
  let size = parseInt(req.query.size, 10)
  if (Number.isNaN(size) || size <= 0) size = 10
  const MIN = 1, MAX = 50
  size = Math.max(MIN, Math.min(MAX, size))

  // 为了可重复请求，采用“打乱后循环取”策略（避免请求 size>词库长度时报错）
  const shuffled = [...words]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }

  const out = []
  let idx = 0
  while (out.length < size) {
    out.push(shuffled[idx])
    idx++
    if (idx >= shuffled.length) {
      // 需要继续时再洗一次牌，避免每批次都同一个顺序
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
      }
      idx = 0
    }
  }

  res.json({ items: out })
})

app.listen(3000, () => {
  console.log('Server listening on http://localhost:3000')
})
