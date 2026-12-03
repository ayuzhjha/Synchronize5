import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const VIRTUAL_SONGS_ID = 'virtual:public-songs'
const RESOLVED_VIRTUAL_SONGS_ID = `\0${VIRTUAL_SONGS_ID}`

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

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), publicSongsPlugin()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:4000',
    },
    watch: {
      usePolling: true,
    },
  },
})
