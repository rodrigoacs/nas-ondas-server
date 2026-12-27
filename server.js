import express from 'express'
import bodyParser from 'body-parser'
import jwt from 'jsonwebtoken'
import { query } from './database.js'
import cors from 'cors'
import path from 'path'
import { hashPassword, isHashed, verifyPassword } from './password.js'

const SECRET_KEY = process.env.SECRET_KEY
const app = express()

const corsOptions = {
  origin: ['https://www.nasondas.org', 'https://nasondas.org'],
  methods: ['GET', 'POST'],
  optionsSuccessStatus: 200
};

const CATEGORIES = ['youtube1', 'youtube2', 'instagram1', 'instagram2', 'instagram3', 'instagram4']

app.use(express.static(path.join(import.meta.dirname, 'public')))

app.use(bodyParser.json())
app.use(cors(corsOptions))

app.post('/login', async (req, res) => {
  const { username, password } = req.body

  if (!username || !password) {
    return res.status(400).json({ error: 'Username e password são obrigatórios.' })
  }

  try {
    const user = await getUser(username)

    if (!user || !verifyPassword(password, user.password)) {
      return res.status(400).json({ error: 'Username ou password inválidos.' })
    }

    // Converte a senha antiga, gravada em texto puro, no primeiro login
    if (!isHashed(user.password)) {
      await query('UPDATE users SET password = $1 WHERE username = $2', [hashPassword(password), username])
    }

    const token = jwt.sign({ username: user.username }, SECRET_KEY, { expiresIn: '1h' })

    return res.status(200).json({ message: 'Login efetuado com sucesso', token })
  } catch (err) {
    console.error('Erro no login:', err)
    return res.status(500).json({ error: 'Erro ao realizar o login do usuário.' })
  }
})

app.post('/config', async (req, res) => {
  if (!req.headers.authorization) {
    return res.status(401).json({ error: 'Token não informado' })
  }

  const token = req.headers.authorization.split(' ')[1]

  try {
    jwt.verify(token, SECRET_KEY)
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido' })
  }

  try {
    const updated = await saveSettings(req.body)

    return res.status(200).json({ updated })
  } catch (err) {
    console.error('Erro ao salvar configurações:', err)
    return res.status(500).json({ error: 'Erro ao salvar configurações' })
  }
})

app.get('/config', async (req, res) => {
  try {
    const result = await query('SELECT * FROM videos')

    const settings = result.rows.reduce((acc, row) => {
      acc[row.category] = row.url
      return acc
    }, {})

    return res.status(200).json(settings)
  } catch (err) {
    console.error('Erro ao buscar configurações:', err)
    return res.status(500).json({ error: 'Erro ao buscar configurações' })
  }
})

app.listen(3031, () => {
  console.log('Servidor rodando na porta 3031')
})

async function getUser(username) {
  const result = await query('SELECT * FROM users WHERE username = $1', [username])
  return result.rows[0]
}

function extractId(category, url) {
  const pattern = category.startsWith('youtube')
    ? /(?:watch\?v=|youtu\.be\/)([^?&]+)/
    : /(?:p|reel)\/([^/?]+)/
  const match = url.match(pattern)
  return match ? match[1] : url
}

// Campo vazio mantém o vídeo atual
async function saveSettings(settings) {
  const filled = CATEGORIES.filter((category) => settings[category])
  const ids = filled.map((category) => extractId(category, settings[category]))

  const result = await query(
    `UPDATE videos SET url = v.url
     FROM unnest($1::text[], $2::text[]) AS v(category, url)
     WHERE videos.category = v.category`,
    [filled, ids]
  )
  return result.rowCount
}
