// backend/server.js
const express = require('express')
const cors = require('cors')
const app = express()

const words = require('./data/words.json')

app.use(cors())

app.use((req, _res, next) => {
  console.log('[backend]', req.method, req.url)
  next()
})

// 单题接口（保留）
app.get('/api/word', (req, res) => {
  const item = words[Math.floor(Math.random() * words.length)]
  res.json(item)
})

// ✅ 批量接口：最小批量 16
app.get('/api/words', (req, res) => {
  const MIN_BATCH = 16
  const MAX_BATCH = 50

  let size = parseInt(req.query.size, 10)
  if (Number.isNaN(size) || size <= 0) size = 10
  size = Math.max(MIN_BATCH, Math.min(size, MAX_BATCH))

  // 打乱+循环取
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
