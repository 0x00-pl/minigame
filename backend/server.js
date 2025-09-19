const express = require('express');
const cors = require('cors');
const app = express();
const words = require('./data/words.json');

app.use(cors());
app.get('/api/word', (req, res) => {
  const random = words[Math.floor(Math.random() * words.length)];
  res.json(random);
});

app.listen(3000, () => {
  console.log('Server listening on http://localhost:3000');
});
