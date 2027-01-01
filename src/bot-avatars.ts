// Reads bot avatar metadata and images from the local Orca bot folders (read-only).
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { findOrcaCli } from './orca-cli.ts'

export type BotAvatarPayload =
  | { kind: 'image'; dataUrl: string }
  | { kind: 'emoji'; emoji: string }

export type BotAvatarProfile = {
  avatar: string | null
  dir: string
}

export type BotAvatarStore = {
  profiles(): Promise<Record<string, string | null>>
  resolve(botId: string, avatarHint?: string | null): Promise<BotAvatarPayload | null>
  close?(): void
}

export type BotAvatarStoreOptions = {
  botsRoot?: string
  assetsDir?: string | null
  home?: string
  env?: NodeJS.ProcessEnv
  platform?: NodeJS.Platform
  ttlMs?: number
  now?: () => number
  log?: (message: string) => void
}

const MAX_AVATAR_BYTES = 4 * 1024 * 1024
const MAX_EMOJI_CHARS = 16

function cleanText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function readJsonObject(path: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'))
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed as Record<string, unknown>
      : null
  } catch {
    return null
  }
}

/** Finds the Orca renderer assets folder, where mascot SVGs live. */
export function resolveMascotAssetsDir(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
): string | null {
  const candidates: string[] = []
  const cli = findOrcaCli(env, platform)
  if (cli) {
    const resources = dirname(dirname(cli))
    candidates.push(join(resources, 'app.asar.unpacked', 'out', 'renderer', 'assets'))
  }
  if (platform === 'darwin') {
    candidates.push(
      '/Applications/Orca.app/Contents/Resources/app.asar.unpacked/out/renderer/assets',
    )
  } else if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA
      || (env.USERPROFILE ? join(env.USERPROFILE, 'AppData', 'Local') : '')
    if (localAppData) {
      candidates.push(join(localAppData, 'Programs', 'orca', 'resources', 'app.asar.unpacked', 'out', 'renderer', 'assets'))
    }
  } else {
    candidates.push(
      '/opt/Orca/resources/app.asar.unpacked/out/renderer/assets',
      join(env.HOME || homedir(), '.local', 'share', 'orca', 'resources', 'app.asar.unpacked', 'out', 'renderer', 'assets'),
    )
  }
  for (const candidate of candidates) {
    try {
      if (existsSync(candidate) && statSync(candidate).isDirectory()) return candidate
    } catch {
      // Try the next location.
    }
  }
  return null
}

function imageDataUrl(mime: string, buffer: Buffer): string {
  return `data:${mime};base64,${buffer.toString('base64')}`
}

export function createBotAvatarStore(options: BotAvatarStoreOptions = {}): BotAvatarStore {
  const env = options.env ?? process.env
  const platform = options.platform ?? process.platform
  const home = options.home ?? homedir()
  const botsRoot = options.botsRoot ?? join(home, '.orca', 'bots')
  const ttlMs = options.ttlMs ?? 5_000
  const now = options.now ?? (() => Date.now())
  const log = options.log ?? (() => {})
  let assetsDirResolved: string | null | undefined = options.assetsDir
  let assetsIndex: Map<string, string> | null = null
  let profilesCache: Map<string, BotAvatarProfile> | null = null
  let profilesAt = -Infinity
  const payloadCache = new Map<string, { value: BotAvatarPayload | null; at: number }>()
  let loggedReadError = false

  const assets = (): string | null => {
    if (assetsDirResolved === undefined) assetsDirResolved = resolveMascotAssetsDir(env, platform)
    return assetsDirResolved
  }

  const mascotFile = (id: string): string | null => {
    const dir = assets()
    if (!dir) return null
    if (!assetsIndex) {
      assetsIndex = new Map()
      try {
        for (const name of readdirSync(dir)) {
          if (!name.toLowerCase().endsWith('.svg')) continue
          const key = name.slice(0, -4).split('-', 1)[0]
          if (!assetsIndex.has(key)) assetsIndex.set(key, join(dir, name))
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        if (!loggedReadError) {
          loggedReadError = true
          log(`无法读取 Orca 头像资源目录：${message}`)
        }
      }
    }
    return assetsIndex.get(id) ?? null
  }

  const loadProfiles = (): Map<string, BotAvatarProfile> => {
    const at = now()
    if (profilesCache && at - profilesAt < ttlMs) return profilesCache
    const map = new Map<string, BotAvatarProfile>()
    try {
      for (const entry of readdirSync(botsRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue
        const dir = join(botsRoot, entry.name)
        const bot = readJsonObject(join(dir, 'bot.json'))
        const id = cleanText(bot?.id)
        if (!id) continue
        map.set(id, { avatar: cleanText(bot?.avatar), dir })
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (!loggedReadError && (error as NodeJS.ErrnoException).code !== 'ENOENT') {
        loggedReadError = true
        log(`无法读取本机 Bot 头像信息：${message}`)
      }
    }
    profilesCache = map
    profilesAt = at
    return map
  }

  const readImage = (path: string): string | null => {
    try {
      const stat = statSync(path)
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_AVATAR_BYTES) return null
      const data = readFileSync(path)
      const ext = path.toLowerCase()
      const mime = ext.endsWith('.svg') ? 'image/svg+xml'
        : ext.endsWith('.webp') ? 'image/webp'
          : ext.endsWith('.jpg') || ext.endsWith('.jpeg') ? 'image/jpeg'
            : ext.endsWith('.gif') ? 'image/gif'
              : 'image/png'
      return imageDataUrl(mime, data)
    } catch {
      return null
    }
  }

  const resolveNow = (profile: BotAvatarProfile | undefined, botId: string, avatarHint?: string | null): BotAvatarPayload | null => {
    const raw = cleanText(profile?.avatar) ?? cleanText(avatarHint)
    if (!raw) return null
    if (raw.startsWith('mascot:')) {
      const id = raw.slice('mascot:'.length).trim()
      if (!/^[A-Z][0-9]+$/.test(id)) return null
      const file = mascotFile(id)
      if (!file) return null
      const dataUrl = readImage(file)
      return dataUrl ? { kind: 'image', dataUrl } : null
    }
    if (raw.startsWith('upload:')) {
      if (!profile?.dir) return null
      const rootPng = join(profile.dir, 'avatar.png')
      const file = existsSync(rootPng) ? rootPng : join(profile.dir, 'assets', 'avatar.png')
      const dataUrl = readImage(file)
      return dataUrl ? { kind: 'image', dataUrl } : null
    }
    const emoji = Array.from(raw)
    if (emoji.length === 0 || emoji.length > MAX_EMOJI_CHARS) return null
    return { kind: 'emoji', emoji: raw }
  }

  return {
    async profiles(): Promise<Record<string, string | null>> {
      const out: Record<string, string | null> = {}
      for (const [id, profile] of loadProfiles()) out[id] = profile.avatar
      return out
    },

    async resolve(botId: string, avatarHint?: string | null): Promise<BotAvatarPayload | null> {
      const key = `${botId}|${avatarHint ?? ''}`
      const at = now()
      const cached = payloadCache.get(key)
      if (cached && at - cached.at < ttlMs) return cached.value
      let map = loadProfiles()
      let profile = map.get(botId)
      if (!profile) {
        profilesAt = -Infinity
        map = loadProfiles()
        profile = map.get(botId)
      }
      const value = resolveNow(profile, botId, avatarHint)
      payloadCache.set(key, { value, at })
      return value
    },

    close(): void {
      profilesCache = null
      assetsIndex = null
      payloadCache.clear()
    },
  }
}
