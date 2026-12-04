import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const VIRTUAL_SONGS_ID = 'virtual:public-songs'
const RESOLVED_VIRTUAL_SONGS_ID = `\0${VIRTUAL_SONGS_ID}`
const VIRTUAL_ASSETS_ID = 'virtual:site-assets'
const RESOLVED_VIRTUAL_ASSETS_ID = `\0${VIRTUAL_ASSETS_ID}`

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
  if (lower === '/intro.mp3' || type === 'font') return 0
  if (
    lower === '/mainlogo.png' ||
    lower === '/imgs/bg.png' ||
    lower === '/imgs/portal.png' ||
    lower === '/imgs/tv.png' ||
    lower.startsWith('/imgs/bricks/') ||
    lower === '/introaudio.mp3' ||
    lower === '/clock.mp3' ||
    lower === '/scrollglitch.mp3' ||
    lower === '/rocksinout.mp3' ||
    lower === '/rock.mp3' ||
    lower === '/portaljump.mp3' ||
    lower === '/magneticpulling.mp3'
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
    if (discovered.has(normalizedKey)) return

    const encodedUrl = `/${cleanRel
      .split(/[\\/]+/)
      .filter(Boolean)
      .map(encodeURIComponent)
      .join('/')}`
    const type = classifyAssetType(normalizedKey)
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
  const songsDir = path.resolve(rootDir, 'public', 'songs')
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
        src: `/songs/${encodeURIComponent(fileName)}`,
      }
    })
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
      const songsDir = path.resolve(rootDir, 'public', 'songs')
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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), publicSongsPlugin(), siteAssetsPlugin()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:4000',
    },
    watch: {
      usePolling: true,
    },
  },
})
