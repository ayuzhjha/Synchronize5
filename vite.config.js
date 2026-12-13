import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const VIRTUAL_SONGS_ID = 'virtual:public-songs'
const RESOLVED_VIRTUAL_SONGS_ID = `\0${VIRTUAL_SONGS_ID}`
const VIRTUAL_ASSETS_ID = 'virtual:site-assets'
const RESOLVED_VIRTUAL_ASSETS_ID = `\0${VIRTUAL_ASSETS_ID}`
const VIRTUAL_JUMPSCARE_ID = 'virtual:jumpscare-frames'
const RESOLVED_VIRTUAL_JUMPSCARE_ID = `\0${VIRTUAL_JUMPSCARE_ID}`

const ASSET_EXT_REGEX = /\.(png|jpe?g|webp|svg|gif|mp3|wav|ogg|mp4|webm|otf|ttf|woff2?)$/i
const ASSET_REF_REGEX =
  /['"(](\/[a-zA-Z0-9_%.\-/ ]+\.(?:png|jpe?g|webp|svg|gif|mp3|wav|ogg|mp4|webm|otf|ttf|woff2?))['")]/gi

function classifyAssetType(relPath) {
  const lower = relPath.toLowerCase()
  if (/\.(otf|ttf|woff2?)$/.test(lower)) return 'font'
  if (/\.(mp3|wav|ogg)$/.test(lower)) return 'audio'
  if (/\.(mp4|webm)$/.test(lower)) return 'video'
  return 'image'
}

function classifyAssetPriority(relPath, type) {
  const lower = relPath.toLowerCase()
  if (lower === '/audio/sfx/intro.mp3' || type === 'font') return 0
  if (
    lower === '/images/brand/main-logo.webp' ||
    lower === '/images/backgrounds/hero-bg.webp' ||
    lower === '/images/hero/portal.webp' ||
    lower === '/images/hero/tv.webp' ||
    lower.startsWith('/images/hero/bricks/') ||
    lower === '/audio/sfx/intro-audio.mp3' ||
    lower === '/audio/sfx/clock.mp3' ||
    lower === '/audio/sfx/scroll-glitch.mp3' ||
    lower === '/audio/sfx/rocks-in-out.mp3' ||
    lower === '/audio/sfx/rock.mp3' ||
    lower === '/audio/sfx/portal-jump.mp3' ||
    lower === '/audio/sfx/magnetic-pulling.mp3'
  ) {
    return 1
  }
  if (type === 'video') return 3
  return 2
}

function walkFiles(dir, extensions, results = []) {
  if (!fs.existsSync(dir)) return results
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walkFiles(fullPath, extensions, results)
    } else if (entry.isFile() && extensions.test(entry.name)) {
      results.push(fullPath)
    }
  }
  return results
}

function readSiteAssets(rootDir) {
  const publicDir = path.resolve(rootDir, 'public')
  const srcDir = path.resolve(rootDir, 'src')
  const indexHtmlPath = path.resolve(rootDir, 'index.html')
  const discovered = new Map()

  const addCandidate = (rawUrl) => {
    if (!rawUrl || rawUrl.startsWith('//')) return
    let decoded
    try {
      decoded = decodeURIComponent(rawUrl)
    } catch {
      decoded = rawUrl
    }
    const cleanRel = decoded.replace(/^\/+/, '')
    if (!cleanRel || !ASSET_EXT_REGEX.test(cleanRel)) return
    const diskPath = path.resolve(publicDir, cleanRel)
    if (!diskPath.startsWith(publicDir + path.sep) && diskPath !== publicDir) return
    if (!fs.existsSync(diskPath)) return
    const stat = fs.statSync(diskPath)
    if (!stat.isFile()) return

    const normalizedKey = `/${cleanRel.replace(/\\/g, '/')}`
    const lowerKey = normalizedKey.toLowerCase()
    if (
      lowerKey.startsWith('/images/jumpscare-frames/') ||
      lowerKey.startsWith('/images/teams/') ||
      lowerKey === '/audio/sfx/jumpscare-full.mp3'
    ) {
      return
    }
    if (discovered.has(normalizedKey)) return

    const encodedUrl = `/${cleanRel
      .split(/[\\/]+/)
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/')}`
    const type = classifyAssetType(normalizedKey)
    if (type === 'video') return
    const priority = classifyAssetPriority(normalizedKey, type)

    discovered.set(normalizedKey, {
      url: encodedUrl,
      name: normalizedKey,
      type,
      priority,
      size: stat.size,
    })
  }

  const scanTargets = [
    ...(fs.existsSync(indexHtmlPath) ? [indexHtmlPath] : []),
    ...walkFiles(srcDir, /\.(js|jsx|ts|tsx|css)$/i),
  ]

  for (const filePath of scanTargets) {
    const content = fs.readFileSync(filePath, 'utf8')
    let match
    ASSET_REF_REGEX.lastIndex = 0
    while ((match = ASSET_REF_REGEX.exec(content)) !== null) {
      addCandidate(match[1])
    }
  }

  for (const song of readPublicSongs(rootDir)) {
    addCandidate(song.src)
  }

  return Array.from(discovered.values()).sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority
    return a.size - b.size
  })
}

function readPublicSongs(rootDir) {
  const songsDir = path.resolve(rootDir, 'public', 'audio', 'songs')
  if (!fs.existsSync(songsDir)) return []
  return fs
    .readdirSync(songsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.mp3$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map((fileName) => {
      const baseTitle = fileName
        .replace(/\.mp3$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim()
      return {
        id: fileName,
        title: baseTitle || fileName,
        src: `/audio/songs/${encodeURIComponent(fileName)}`,
      }
    })
}

function readJumpscareFrames(rootDir) {
  const framesDir = path.resolve(rootDir, 'public', 'images', 'jumpscare-frames')
  if (!fs.existsSync(framesDir)) return []
  return fs
    .readdirSync(framesDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.(png|webp)$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    .map((fileName) => `/images/jumpscare-frames/${encodeURIComponent(fileName)}`)
}

function readJumpscareManifest(rootDir) {
  const publicDir = path.resolve(rootDir, 'public')
  const items = []
  const audioDiskPath = path.join(publicDir, 'audio', 'sfx', 'jumpscare-full.mp3')
  if (fs.existsSync(audioDiskPath)) {
    const stat = fs.statSync(audioDiskPath)
    if (stat.isFile()) {
      items.push({
        url: '/audio/sfx/jumpscare-full.mp3',
        name: '/audio/sfx/jumpscare-full.mp3',
        type: 'audio',
        size: stat.size,
      })
    }
  }
  const frames = readJumpscareFrames(rootDir)
  for (let i = 0; i < frames.length; i += 1) {
    const url = frames[i]
    const fileName = decodeURIComponent(url.replace(/^\/images\/jumpscare-frames\//, ''))
    const diskPath = path.join(publicDir, 'images', 'jumpscare-frames', fileName)
    let size = 150 * 1024
    if (fs.existsSync(diskPath)) {
      const stat = fs.statSync(diskPath)
      if (stat.isFile()) size = stat.size
    }
    items.push({
      url,
      name: `/images/jumpscare-frames/${fileName}`,
      type: 'frame',
      frameIndex: i,
      size,
    })
  }
  return { frames, items }
}

function publicSongsPlugin() {
  let rootDir = process.cwd()
  return {
    name: 'public-songs-manifest',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === VIRTUAL_SONGS_ID) {
        return RESOLVED_VIRTUAL_SONGS_ID
      }
      return undefined
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_SONGS_ID) {
        const songs = readPublicSongs(rootDir)
        return `export const SONGS_LIST = ${JSON.stringify(songs)};\nexport default SONGS_LIST;\n`
      }
      return undefined
    },
    configureServer(server) {
      const songsDir = path.resolve(rootDir, 'public', 'audio', 'songs')
      server.watcher.add(songsDir)
      const invalidate = (changedPath) => {
        if (changedPath && path.resolve(changedPath).startsWith(songsDir)) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_SONGS_ID)
          if (mod) {
            server.moduleGraph.invalidateModule(mod)
          }
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

function siteAssetsPlugin() {
  let rootDir = process.cwd()
  return {
    name: 'site-assets-manifest',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === VIRTUAL_ASSETS_ID) {
        return RESOLVED_VIRTUAL_ASSETS_ID
      }
      return undefined
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_ASSETS_ID) {
        const assets = readSiteAssets(rootDir)
        return `export const SITE_ASSETS = ${JSON.stringify(assets)};\nexport default SITE_ASSETS;\n`
      }
      return undefined
    },
    configureServer(server) {
      const publicDir = path.resolve(rootDir, 'public')
      server.watcher.add(publicDir)
      const invalidate = (changedPath) => {
        if (changedPath && path.resolve(changedPath).startsWith(publicDir)) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_ASSETS_ID)
          if (mod) {
            server.moduleGraph.invalidateModule(mod)
          }
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

function jumpscareFramesPlugin() {
  let rootDir = process.cwd()
  return {
    name: 'jumpscare-frames-manifest',
    configResolved(config) {
      rootDir = config.root
    },
    resolveId(id) {
      if (id === VIRTUAL_JUMPSCARE_ID) {
        return RESOLVED_VIRTUAL_JUMPSCARE_ID
      }
      return undefined
    },
    load(id) {
      if (id === RESOLVED_VIRTUAL_JUMPSCARE_ID) {
        const { frames, items } = readJumpscareManifest(rootDir)
        return `export const JUMPSCARE_FRAMES = ${JSON.stringify(frames)};\nexport const JUMPSCARE_MANIFEST = ${JSON.stringify(items)};\nexport default JUMPSCARE_FRAMES;\n`
      }
      return undefined
    },
    configureServer(server) {
      const framesDir = path.resolve(rootDir, 'public', 'images', 'jumpscare-frames')
      server.watcher.add(framesDir)
      const invalidate = (changedPath) => {
        if (changedPath && path.resolve(changedPath).startsWith(framesDir)) {
          const mod = server.moduleGraph.getModuleById(RESOLVED_VIRTUAL_JUMPSCARE_ID)
          if (mod) {
            server.moduleGraph.invalidateModule(mod)
          }
        }
      }
      server.watcher.on('add', invalidate)
      server.watcher.on('unlink', invalidate)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), publicSongsPlugin(), siteAssetsPlugin(), jumpscareFramesPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'vendor-three'
          if (id.includes('node_modules/gsap')) return 'vendor-gsap'
          if (id.includes('node_modules/ogl')) return 'vendor-ogl'
          if (id.includes('node_modules/react')) return 'vendor-react'
          return undefined
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:4000',
    },
    watch: {
      usePolling: true,
    },
  },
})
