import { createHash, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import dotenv from 'dotenv'
import express from 'express'
import MongoStore from 'connect-mongo'
import rateLimit from 'express-rate-limit'
import session from 'express-session'
import helmet from 'helmet'
import mongoose from 'mongoose'

const backendDirectory = path.dirname(fileURLToPath(import.meta.url))
const projectDirectory = path.resolve(backendDirectory, '..')
dotenv.config({ path: path.join(backendDirectory, '.env') })

const requiredEnvironment = ['MONGODB_URI', 'ADMIN_PASSWORD', 'SESSION_SECRET']
const missingEnvironment = requiredEnvironment.filter((key) => !process.env[key])

if (missingEnvironment.length > 0) {
  throw new Error(`Missing required backend configuration: ${missingEnvironment.join(', ')}`)
}

if (process.env.ADMIN_PASSWORD === 'replace-with-your-admin-password') {
  throw new Error('Replace the example ADMIN_PASSWORD before starting the backend.')
}

if (
  process.env.SESSION_SECRET.length < 32 ||
  process.env.SESSION_SECRET === 'replace-with-a-long-random-secret'
) {
  throw new Error('SESSION_SECRET must be a unique random value of at least 32 characters.')
}

const port = Number(process.env.PORT || 4000)
const adminUsername = process.env.ADMIN_USERNAME || 'admin'
const adminPassword = process.env.ADMIN_PASSWORD

const registrationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 254 },
    phone: { type: String, required: true, maxlength: 30 },
    college: { type: String, required: true, maxlength: 200 },
    course: { type: String, required: true, maxlength: 120 },
    studyYear: { type: String, required: true, maxlength: 40 },
    location: { type: String, required: true, maxlength: 120 },
    socialProfile: { type: String, maxlength: 500, default: '' },
    experience: { type: String, maxlength: 2000, default: '' },
    motivation: { type: String, required: true, maxlength: 3000 },
  },
  { timestamps: true }
)

const Registration = mongoose.model('Registration', registrationSchema)
const app = express()
const sessionCookie = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 1000 * 60 * 60 * 8,
  path: '/',
}

app.disable('x-powered-by')
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
      },
    },
  })
)
app.use(express.json({ limit: '16kb' }))
app.use(
  session({
    name: 'sync5.admin',
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URI,
      collectionName: 'adminSessions',
      ttl: 60 * 60 * 8,
    }),
    cookie: sessionCookie,
  })
)

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many applications. Please try again later.' },
})

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Please try again later.' },
})

function fixedTimeMatches(candidate, expected) {
  const candidateHash = createHash('sha256').update(candidate).digest()
  const expectedHash = createHash('sha256').update(expected).digest()
  return timingSafeEqual(candidateHash, expectedHash)
}

function requireAdmin(req, res, next) {
  if (!req.session.adminUsername) {
    return res.status(401).json({ error: 'Sign in to access the admin dashboard.' })
  }
  return next()
}

function validateRegistration(body) {
  const fieldLimits = {
    name: 120,
    email: 254,
    phone: 30,
    college: 200,
    course: 120,
    studyYear: 40,
    location: 120,
    socialProfile: 500,
    experience: 2000,
    motivation: 3000,
  }
  const requiredFields = [
    'name',
    'email',
    'phone',
    'college',
    'course',
    'studyYear',
    'location',
    'motivation',
  ]
  const registration = {}

  for (const [field, limit] of Object.entries(fieldLimits)) {
    const value = typeof body[field] === 'string' ? body[field].trim() : ''
    if (value.length > limit) {
      return { error: `${field} exceeds the maximum length of ${limit} characters.` }
    }
    registration[field] = value
  }

  const missingField = requiredFields.find((field) => !registration[field])
  if (missingField) {
    return { error: 'Please complete all required application fields.' }
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registration.email)) {
    return { error: 'Enter a valid email address.' }
  }

  if (registration.phone.length < 7) {
    return { error: 'Enter a valid phone number.' }
  }

  const allowedStudyYears = ['1st year', '2nd year', '3rd year', '4th year', 'Postgraduate', 'Other']
  if (!allowedStudyYears.includes(registration.studyYear)) {
    return { error: 'Select a valid year of study.' }
  }

  if (registration.socialProfile) {
    try {
      const profileUrl = new URL(registration.socialProfile)
      if (!['http:', 'https:'].includes(profileUrl.protocol)) {
        return { error: 'Enter a valid social profile URL.' }
      }
    } catch {
      return { error: 'Enter a valid social profile URL.' }
    }
  }

  return { registration }
}

app.post('/api/registrations', registrationLimiter, async (req, res, next) => {
  const { registration, error } = validateRegistration(req.body || {})
  if (error) {
    return res.status(400).json({ error })
  }

  try {
    await Registration.create(registration)
    return res.status(201).json({ message: 'Application received.' })
  } catch (saveError) {
    return next(saveError)
  }
})

app.get('/api/admin/session', (req, res) => {
  res.json({ authenticated: Boolean(req.session.adminUsername) })
})

app.post('/api/admin/login', loginLimiter, async (req, res, next) => {
  const { username, password } = req.body || {}
  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !fixedTimeMatches(username, adminUsername) ||
    !fixedTimeMatches(password, adminPassword)
  ) {
    return res.status(401).json({ error: 'Invalid username or password.' })
  }

  try {
    await new Promise((resolve, reject) => {
      req.session.regenerate((error) => (error ? reject(error) : resolve()))
    })
    req.session.adminUsername = adminUsername
    await new Promise((resolve, reject) => {
      req.session.save((error) => (error ? reject(error) : resolve()))
    })
    return res.json({ authenticated: true })
  } catch (error) {
    return next(error)
  }
})

app.post('/api/admin/logout', requireAdmin, (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error)
    res.clearCookie('sync5.admin', { ...sessionCookie, maxAge: undefined })
    return res.json({ authenticated: false })
  })
})

app.get('/api/admin/registrations', requireAdmin, async (req, res, next) => {
  try {
    const registrations = await Registration.find().sort({ createdAt: -1 }).lean()
    return res.json({ registrations })
  } catch (error) {
    return next(error)
  }
})

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' })
})

const distributionDirectory = path.join(projectDirectory, 'dist')
app.use(express.static(distributionDirectory))
app.get(/^(?!\/api).*/, (req, res, next) => {
  res.sendFile(path.join(distributionDirectory, 'index.html'), (error) => {
    if (error) next(error)
  })
})

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error)
  if (error instanceof SyntaxError && 'body' in error) {
    return res.status(400).json({ error: 'Request body must be valid JSON.' })
  }
  console.error('Request failed:', error.message)
  return res.status(500).json({ error: 'The server could not complete the request.' })
})

try {
  await mongoose.connect(process.env.MONGODB_URI)
  app.listen(port, () => {
    console.log(`Synchronize5 backend listening on port ${port}`)
  })
} catch (error) {
  console.error('Unable to connect to MongoDB:', error.message)
  process.exitCode = 1
}
