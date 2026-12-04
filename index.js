/**
 * Host half of the prompt-mixer plugin.
 *
 * Responsibilities:
 *
 * 1. Own the persistent preset library and the per-session selection. The
 *    library (name, body, category, sticky flag, order) plus the global
 *    before/after position live in one small JSON file beside this package.
 * 2. Serve that state to the Client half over one authenticated Fetch route.
 * 3. Join the `agent/pre-step` waterfall for every Agent and prepend or append
 *    the selected preset bodies to the user message that enters the next step.
 *    Non-sticky selections are consumed after that one send; sticky ones stay.
 *
 * The injection never rewrites the draft and never touches another plugin's
 * state: it only replaces the `messages` array the loop is about to use.
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Services required before the routes and listeners can register. */
export const inject = ['connection', 'agents']

/** Route below `/api` that carries the library, position and selection. */
const STATE_ROUTE = '/api/prompt-mixer/state'

/** Route below `/api` that carries the per-turn record used by the chat badge. */
const TURN_ROUTE = '/api/prompt-mixer/turn'

/** Largest accepted request body; the library is a few kilobytes in practice. */
const MAX_BODY_BYTES = 1024 * 1024

/** Bounds that keep a hand-edited or hostile file from bloating a request. */
const MAX_PRESETS = 500
const MAX_CATEGORIES = 100
const MAX_NAME = 200
const MAX_CONTENT = 40000
const MAX_SESSIONS = 500
const MAX_SELECTED = 500
const MAX_TURN_RECORDS = 200

const ID_RE = /^[A-Za-z0-9._:-]{1,120}$/
const SESSION_RE = /^[A-Za-z0-9._:-]{1,200}$/

/** Default location: this package's own directory, never the user's home. */
function defaultStorePath() {
  return join(dirname(fileURLToPath(import.meta.url)), 'presets.json')
}

/** A fresh library with one placeholder category. */
function defaultState() {
  return {
    version: 1,
    settings: { position: 'after' },
    categories: [{ id: 'general', name: '通用', order: 0 }],
    presets: [],
    sessions: {},
  }
}

/** Coerce one value into a bounded integer. */
function toOrder(value, fallback) {
  const numeric = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(numeric) ? Math.round(numeric) : fallback
}

/** Keep a string field short and safe. */
function text(value, max) {
  if (typeof value !== 'string') return ''
  const trimmed = value.trim()
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed
}

/** Copy an incoming document into the canonical shape. */
function sanitize(value) {
  const source = value !== null && typeof value === 'object' ? value : {}

  const position = source.settings !== null && typeof source.settings === 'object' && source.settings.position === 'before'
    ? 'before'
    : 'after'

  const categories = []
  const seenCategories = new Set()
  const rawCategories = Array.isArray(source.categories) ? source.categories : []
  for (const raw of rawCategories) {
    if (categories.length >= MAX_CATEGORIES) break
    if (raw === null || typeof raw !== 'object') continue
    const id = text(raw.id, 120)
    if (!ID_RE.test(id) || seenCategories.has(id)) continue
    seenCategories.add(id)
    categories.push({ id, name: text(raw.name, MAX_NAME) || id, order: toOrder(raw.order, categories.length) })
  }
  if (categories.length === 0) categories.push({ id: 'general', name: '通用', order: 0 })
  const categoryIds = new Set(categories.map(category => category.id))

  const presets = []
  const seenPresets = new Set()
  const rawPresets = Array.isArray(source.presets) ? source.presets : []
  for (const raw of rawPresets) {
    if (presets.length >= MAX_PRESETS) break
    if (raw === null || typeof raw !== 'object') continue
    const id = text(raw.id, 120)
    if (!ID_RE.test(id) || seenPresets.has(id)) continue
    const name = text(raw.name, MAX_NAME)
    if (name === '') continue
    const content = typeof raw.content === 'string' ? raw.content.slice(0, MAX_CONTENT) : ''
    const categoryId = categoryIds.has(raw.categoryId) ? raw.categoryId : categories[0].id
    const origin = text(raw.origin, 120)
    const conflictKeys = []
    if (Array.isArray(raw.conflictKeys)) {
      for (const key of raw.conflictKeys) {
        if (conflictKeys.length >= 100) break
        if (typeof key === 'string' && ID_RE.test(key) && !conflictKeys.includes(key)) conflictKeys.push(key)
      }
    }
    seenPresets.add(id)
    presets.push({
      id,
      name,
      content,
      categoryId,
      sticky: raw.sticky === true,
      order: toOrder(raw.order, presets.length),
      origin: ID_RE.test(origin) ? origin : '',
      conflictKeys,
    })
  }

  const sessions = {}
  const rawSessions = source.sessions !== null && typeof source.sessions === 'object' ? source.sessions : {}
  let sessionCount = 0
  for (const [key, value] of Object.entries(rawSessions)) {
    if (sessionCount >= MAX_SESSIONS) break
    if (!SESSION_RE.test(key)) continue
    const selected = []
    const rawSelected = value !== null && typeof value === 'object' && Array.isArray(value.selected) ? value.selected : []
    for (const id of rawSelected) {
      if (selected.length >= MAX_SELECTED) break
      if (typeof id === 'string' && seenPresets.has(id) && !selected.includes(id)) selected.push(id)
    }
    sessions[key] = { selected }
    sessionCount += 1
  }

  return { version: 1, settings: { position }, categories, presets, sessions }
}

/** One JSON response. */
function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

/** Read one string field from a query URL. */
function queryOf(request, name) {
  try {
    return new URL(request.url).searchParams.get(name) ?? ''
  } catch (error) {
    return ''
  }
}

/**
 * Host plugin body.
 * @param ctx - host context.
 * @param config - optional `{ storePath }` from the bundle row.
 */
export function apply(ctx, config) {
  const configured = config !== null && typeof config === 'object' ? config.storePath : undefined
  const storePath = typeof configured === 'string' && configured.trim() !== '' ? configured.trim() : defaultStorePath()

  let state = defaultState()
  let loaded = false

  const ready = (async () => {
    try {
      const content = await readFile(storePath, 'utf8')
      state = sanitize(JSON.parse(content))
    } catch (error) {
      // A missing file is a fresh library; a corrupt file is also treated as
      // empty rather than crashing, and the next write repairs it.
      state = defaultState()
    }
    loaded = true
  })()

  let writeQueue = Promise.resolve()

  /** Persist the current document, serialized after any earlier write. */
  function persist() {
    const snapshot = `${JSON.stringify(state, null, 2)}\n`
    writeQueue = writeQueue
      .then(async () => {
        await mkdir(dirname(storePath), { recursive: true })
        await writeFile(storePath, snapshot, 'utf8')
      })
      .catch(() => {})
    return writeQueue
  }

  /** sessionId -> ordered preset ids, or an empty list. */
  function selectionOf(sessionId) {
    const record = state.sessions[sessionId]
    return record !== undefined && Array.isArray(record.selected) ? record.selected : []
  }

  /** The ordered preset rows named by one selection. */
  function chosenFor(selected) {
    const wanted = new Set(selected)
    return state.presets
      .filter(preset => wanted.has(preset.id))
      .sort((left, right) => left.order - right.order)
  }

  /** The ordered preset rows with a non-blank body. */
  function effectiveFor(selected) {
    return chosenFor(selected).filter(preset => typeof preset.content === 'string' && preset.content.trim() !== '')
  }

  /** Compose the injected body from the ordered selection. */
  function bodyFor(selected) {
    return effectiveFor(selected)
      .map(preset => preset.content.trim())
      .join('\n\n')
  }

  /** Insert the body into one user message without dropping its other blocks. */
  function injectInto(message, body, position) {
    if (body === '') return message
    const content = Array.isArray(message.content)
      ? message.content.slice()
      : (typeof message.content === 'string' ? [{ type: 'text', text: message.content }] : [])
    if (position === 'before') {
      const first = content[0]
      if (first !== null && first !== undefined && first.type === 'text' && typeof first.text === 'string') {
        content[0] = { ...first, text: `${body}\n\n${first.text}` }
      } else {
        content.unshift({ type: 'text', text: body })
      }
    } else {
      const last = content[content.length - 1]
      if (last !== null && last !== undefined && last.type === 'text' && typeof last.text === 'string') {
        content[content.length - 1] = { ...last, text: `${last.text}\n\n${body}` }
      } else {
        content.push({ type: 'text', text: body })
      }
    }
    return { ...message, content }
  }

  /**
   * Indexes of the messages a person actually authored. Synthetic user-role
   * messages (runtime context, time snapshots, skill catalog, reminders) must
   * never receive preset bodies, or the presets land in context instead of on
   * the message the user sent.
   */
  function actualUserIndexes(messages) {
    const indexes = []
    for (let index = 0; index < messages.length; index += 1) {
      const message = messages[index]
      if (message === null || typeof message !== 'object' || message.role !== 'user') continue
      const source = message.source
      if (source !== null && source !== undefined && typeof source === 'object' && typeof source.kind === 'string' && source.kind !== 'user') continue
      indexes.push(index)
    }
    return indexes
  }

  /** Identify the Session and SessionEvent regardless of argument order. */
  function pickSessionEvent(args) {
    let session
    let event
    for (const arg of args) {
      if (arg === null || typeof arg !== 'object') continue
      if (event === undefined && typeof arg.type === 'string' && arg.seq !== undefined && arg.data !== undefined) {
        event = arg
        continue
      }
      if (session === undefined && arg.header !== undefined && typeof arg.id === 'string') session = arg
    }
    return { session, event }
  }

  // Per-turn record kept only in memory: it feeds the chat badge and is not
  // part of the persisted library.
  const turnRecords = new Map()

  function recordTurn(sessionId, turn, names) {
    let records = turnRecords.get(sessionId)
    if (records === undefined) {
      records = new Map()
      turnRecords.set(sessionId, records)
    }
    records.set(turn, { names, at: Date.now() })
    if (records.size > MAX_TURN_RECORDS) {
      const oldest = records.keys().next().value
      records.delete(oldest)
    }
  }

  function turnRecordOf(sessionId, turn) {
    const records = turnRecords.get(sessionId)
    const record = records === undefined ? undefined : records.get(turn)
    return record === undefined ? null : record.names
  }

  /** sessionId -> disposers registered on that Agent's scoped context. */
  const installed = new Map()
  /** sessionId -> { turn, ids: Set<messageId> } injected in that turn. */
  const injectedIds = new Map()
  /** sessionId -> { turn, ids: Set<presetId> } presets used in that turn. */
  const turnCache = new Map()

  /** Install the pre-step listener on one Agent. */
  function ensureAgent(agent) {
    if (agent === null || typeof agent !== 'object' || typeof agent.id !== 'string') return
    if (installed.has(agent.id)) return
    const scoped = agent.ctx
    if (scoped === null || typeof scoped !== 'object' || typeof scoped.on !== 'function') return

    const disposers = []
    try {
      const off = scoped.on('agent/pre-step', async (payload, next) => {
        const decision = await next()
        if (decision === null || typeof decision !== 'object' || decision.kind !== 'enter') return decision

        const sessionId = agent.id
        const turn = payload !== null && typeof payload === 'object' && typeof payload.turn === 'number' ? payload.turn : 0
        const step = payload !== null && typeof payload === 'object' && typeof payload.step === 'number' ? payload.step : 0

        // Per-turn bookkeeping resets itself when a different turn appears, so
        // it never depends on a session event being delivered.
        let injected = injectedIds.get(sessionId)
        if (injected === undefined || injected.turn !== turn) {
          injected = { turn, ids: new Set() }
          injectedIds.set(sessionId, injected)
        }
        let cache = turnCache.get(sessionId)
        if (cache === undefined || cache.turn !== turn) {
          cache = { turn, ids: new Set() }
          turnCache.set(sessionId, cache)
        }

        const selected = selectionOf(sessionId)
        // A steering message later in the same turn reuses what that turn
        // already sent, even after the visible one-shot selection was cleared.
        // Newly selected presets join the same batch.
        const effectiveSet = new Set(cache.ids)
        for (const id of selected) effectiveSet.add(id)
        const effective = Array.from(effectiveSet)
        if (effective.length === 0) return decision

        const body = bodyFor(effective)
        if (body === '') return decision

        const messages = Array.isArray(decision.messages) ? decision.messages.slice() : []
        let changed = false

        for (const index of actualUserIndexes(messages)) {
          const message = messages[index]
          const key = message !== null && typeof message === 'object' && typeof message.id === 'string' && message.id !== ''
            ? message.id
            : `${String(turn)}:${String(step)}:${String(index)}`
          if (injected.ids.has(key)) continue
          messages[index] = injectInto(message, body, state.settings.position)
          injected.ids.add(key)
          changed = true
        }

        if (!changed) return decision
        for (const id of effective) cache.ids.add(id)
        recordTurn(sessionId, turn, effectiveFor(effective).map(preset => preset.name))

        // Clear one-shot presets from the visible selection as soon as the send
        // is accepted; the turn cache still feeds steering messages.
        if (selected.length > 0) {
          const sticky = new Set(state.presets.filter(preset => preset.sticky).map(preset => preset.id))
          const kept = selected.filter(id => sticky.has(id))
          if (kept.length !== selected.length) {
            state.sessions[sessionId] = { selected: kept }
            void persist()
          }
        }

        return { ...decision, messages }
      })
      if (typeof off === 'function') disposers.push(off)
    } catch (error) {
      // Without the listener the library still works; only injection is lost.
    }

    if (disposers.length > 0) installed.set(agent.id, disposers)
  }

  /** Register both routes inside this plugin's effect scope. */
  ctx.effect(() => ctx.connection.fetch.register({
    path: STATE_ROUTE,
    methods: ['GET', 'HEAD', 'POST'],
    requestBody: 'buffered',
    fetch: async (request) => {
      await ready
      const sessionId = queryOf(request, 'session')

      if (request.method === 'GET' || request.method === 'HEAD') {
        return json(200, {
          ok: true,
          value: {
            settings: { ...state.settings },
            categories: state.categories.map(category => ({ ...category })),
            presets: state.presets.map(preset => ({ ...preset })),
            selection: SESSION_RE.test(sessionId) ? selectionOf(sessionId) : [],
          },
        })
      }
      if (request.method !== 'POST') {
        return json(405, { ok: false, error: { code: 'prompt-mixer/method', message: 'state accepts GET and POST' } })
      }

      const declared = Number(request.headers.get('content-length') ?? '0')
      if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
        return json(413, { ok: false, error: { code: 'prompt-mixer/too-large', message: 'body exceeds the size limit' } })
      }

      let body
      try {
        body = await request.json()
      } catch (error) {
        return json(400, { ok: false, error: { code: 'prompt-mixer/invalid-json', message: 'the body is not JSON' } })
      }
      if (body === null || typeof body !== 'object') {
        return json(400, { ok: false, error: { code: 'prompt-mixer/invalid', message: 'the body must be an object' } })
      }

      const action = typeof body.action === 'string' ? body.action : ''
      if (action === 'select') {
        if (!SESSION_RE.test(sessionId)) {
          return json(400, { ok: false, error: { code: 'prompt-mixer/session', message: 'a Session id is required' } })
        }
        const known = new Set(state.presets.map(preset => preset.id))
        const selected = []
        for (const id of Array.isArray(body.selected) ? body.selected : []) {
          if (selected.length >= MAX_SELECTED) break
          if (typeof id === 'string' && known.has(id) && !selected.includes(id)) selected.push(id)
        }
        state.sessions[sessionId] = { selected }
        await persist()
        return json(200, { ok: true, value: { selection: selected } })
      }

      if (action === 'position') {
        state.settings = { position: body.position === 'before' ? 'before' : 'after' }
        await persist()
        return json(200, { ok: true, value: { settings: { ...state.settings } } })
      }

      if (action === 'library') {
        const merged = sanitize({
          settings: state.settings,
          categories: body.categories,
          presets: body.presets,
          sessions: state.sessions,
        })
        state = merged
        await persist()
        return json(200, {
          ok: true,
          value: {
            settings: { ...state.settings },
            categories: state.categories.map(category => ({ ...category })),
            presets: state.presets.map(preset => ({ ...preset })),
            selection: SESSION_RE.test(sessionId) ? selectionOf(sessionId) : [],
          },
        })
      }

      return json(400, { ok: false, error: { code: 'prompt-mixer/unknown-action', message: 'unknown action' } })
    },
  }), 'prompt-mixer: state route')

  ctx.effect(() => ctx.connection.fetch.register({
    path: TURN_ROUTE,
    methods: ['GET', 'HEAD'],
    requestBody: 'buffered',
    fetch: async (request) => {
      const sessionId = queryOf(request, 'session')
      const turn = Number(queryOf(request, 'turn'))
      if (!SESSION_RE.test(sessionId) || !Number.isFinite(turn)) {
        return json(400, { ok: false, error: { code: 'prompt-mixer/invalid', message: 'session and turn are required' } })
      }
      return json(200, { ok: true, value: { names: turnRecordOf(sessionId, turn) } })
    },
  }), 'prompt-mixer: turn route')

  // Reach live Agents and every Agent that appears later.
  try {
    for (const agent of ctx.agents.list()) ensureAgent(agent)
  } catch (error) {
    // The registry may still be settling; agent/created covers the rest.
  }

  ctx.on('agent/created', (payload) => {
    if (payload !== null && typeof payload === 'object') ensureAgent(payload.agent)
  })

  ctx.on('agent/disposed', (payload) => {
    const id = payload !== null && typeof payload === 'object' && payload.agent !== null && payload.agent !== undefined
      ? payload.agent.id
      : undefined
    if (typeof id !== 'string') return
    const disposers = installed.get(id)
    if (disposers !== undefined) {
      for (const dispose of disposers) {
        try {
          dispose()
        } catch (error) {
          // Already disposed with its Agent.
        }
      }
    }
    installed.delete(id)
    injectedIds.delete(id)
    turnCache.delete(id)
    turnRecords.delete(id)
  })

  ctx.effect(() => () => {
    for (const disposers of installed.values()) {
      for (const dispose of disposers) {
        try {
          dispose()
        } catch (error) {
          // Already disposed with its Agent.
        }
      }
    }
    installed.clear()
    injectedIds.clear()
    turnCache.clear()
    turnRecords.clear()
  }, 'prompt-mixer: scoped registrations')

  ctx.logger?.info?.(`prompt-mixer: library at ${storePath}`)
  void loaded
}
