/**
 * Client half of the prompt-mixer plugin.
 *
 * Adds a compact "预设" toggle beside the composer and a full-width panel above
 * it. The panel lists the preset library by category, lets the user multi-select
 * presets, create and edit them, mark some as sticky, drag them within or across
 * categories, and choose whether the text is injected before or after the next
 * message. A large status badge mirrors the current selection while the panel is
 * closed, and each completed turn shows what was actually attached.
 *
 * The Host half owns the durable library and performs the injection; this half
 * only reads and edits that state through one authenticated JSON route.
 */

window.__ModuleLoader__.load({
  id: 'dsh-prompt-mixer',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'promptMixer'
    const STATE_ROUTE = 'api/prompt-mixer/state'
    const TURN_ROUTE = 'api/prompt-mixer/turn'

    const DICT_ZH = {
      'toggle.label': '预设',
      'toggle.title': '打开或收起预设提示词面板',
      'badge.prefix': '将附加',
      'badge.unit': '条预设',
      'badge.before': '消息之前',
      'badge.after': '消息之后',
      'badge.open': '展开',
      'panel.title': '预设提示词',
      'panel.close': '收起',
      'panel.add': '＋ 新建预设',
      'panel.official': '官方预设',
      'panel.position': '插入位置',
      'panel.before': '之前',
      'panel.after': '之后',
      'panel.empty': '还没有预设。点「＋ 新建预设」添加第一条。',
      'panel.select': '选择',
      'panel.sticky': '常驻',
      'panel.stickyHint': '常驻：发送后仍保持选中',
      'panel.edit': '编辑',
      'panel.delete': '删除',
      'panel.drag': '拖动可排序或换分类',
      'panel.conflictTip': '与其他已选预设冲突：',
      'panel.catUp': '分类上移',
      'panel.catDown': '分类下移',
      'panel.catDelete': '删除分类',
      'panel.catDeleteConfirm': '再点一次确认删除分类',
      'panel.catLast': '至少保留一个分类',
      'panel.resize': '拖动调整面板高度',
      'panel.count': '条',
      'official.title': '官方预设',
      'official.hint': '点击「添加」会把该预设复制到你自己的预设库，之后可以继续编辑。',
      'official.add': '添加',
      'official.added': '已添加',
      'official.all': '全部添加',
      'official.allAdded': '已全部添加',
      'official.conflicts': '冲突：',
      'editor.newTitle': '新建预设',
      'editor.editTitle': '编辑预设',
      'editor.name': '名称',
      'editor.namePlaceholder': '例如：代码规范',
      'editor.content': '提示词内容',
      'editor.contentPlaceholder': '发送时会被附加到消息里的正文。',
      'editor.category': '分类',
      'editor.newCategory': '新分类名称（可选）',
      'editor.newCategoryPlaceholder': '留空则用所选分类',
      'editor.conflicts': '冲突预设',
      'editor.conflictsHint': '勾选与这条预设互斥的项；同时选中时会标红。',
      'editor.noConflicts': '当前没有可选的冲突预设。',
      'editor.sticky': '设为常驻（发送后保持选中）',
      'editor.save': '保存',
      'editor.cancel': '取消',
      'editor.delete': '删除',
      'editor.nameRequired': '请先填写名称',
      'status.loading': '读取中…',
      'status.error': '读取失败，点击重试',
      'status.saveError': '保存失败，点击重试',
      'status.retry': '重试',
      'status.saving': '保存中…',
      'panel.deleteConfirm': '再点一次确认删除',
      'panel.confirm': '确认',
      'editor.deleteConfirm': '再点一次确认删除',
      'turn.prefix': '本轮已附加',
      'turn.unit': '条预设',
    }

    const DICT_EN = {
      'toggle.label': 'Presets',
      'toggle.title': 'Open or close the preset-prompt panel',
      'badge.prefix': 'Will attach',
      'badge.unit': 'presets',
      'badge.before': 'before the message',
      'badge.after': 'after the message',
      'badge.open': 'Open',
      'panel.title': 'Preset prompts',
      'panel.close': 'Close',
      'panel.add': '+ New preset',
      'panel.official': 'Official presets',
      'panel.position': 'Insert',
      'panel.before': 'Before',
      'panel.after': 'After',
      'panel.empty': 'No presets yet. Use "+ New preset" to add the first one.',
      'panel.select': 'Select',
      'panel.sticky': 'Sticky',
      'panel.stickyHint': 'Sticky: stays selected after a send',
      'panel.edit': 'Edit',
      'panel.delete': 'Delete',
      'panel.drag': 'Drag to reorder or change category',
      'panel.conflictTip': 'Conflicts with selected presets: ',
      'panel.catUp': 'Move category up',
      'panel.catDown': 'Move category down',
      'panel.catDelete': 'Delete category',
      'panel.catDeleteConfirm': 'Click again to delete the category',
      'panel.catLast': 'Keep at least one category',
      'panel.resize': 'Drag to resize the panel',
      'panel.count': 'items',
      'official.title': 'Official presets',
      'official.hint': 'Adding copies the preset into your own library; you can edit it afterwards.',
      'official.add': 'Add',
      'official.added': 'Added',
      'official.all': 'Add all',
      'official.allAdded': 'All added',
      'official.conflicts': 'Conflicts: ',
      'editor.newTitle': 'New preset',
      'editor.editTitle': 'Edit preset',
      'editor.name': 'Name',
      'editor.namePlaceholder': 'For example: coding conventions',
      'editor.content': 'Prompt body',
      'editor.contentPlaceholder': 'The text appended to the message when you send.',
      'editor.category': 'Category',
      'editor.newCategory': 'New category name (optional)',
      'editor.newCategoryPlaceholder': 'Leave empty to use the selected category',
      'editor.conflicts': 'Conflicting presets',
      'editor.conflictsHint': 'Tick the presets that exclude this one; selecting both marks them red.',
      'editor.noConflicts': 'No other presets are available yet.',
      'editor.sticky': 'Mark as sticky (stays selected after a send)',
      'editor.save': 'Save',
      'editor.cancel': 'Cancel',
      'editor.delete': 'Delete',
      'editor.nameRequired': 'Name is required',
      'status.loading': 'Reading…',
      'status.error': 'Read failed, click to retry',
      'status.saveError': 'Save failed, click to retry',
      'status.retry': 'Retry',
      'status.saving': 'Saving…',
      'panel.deleteConfirm': 'Click again to delete',
      'panel.confirm': 'Sure',
      'editor.deleteConfirm': 'Click again to delete',
      'turn.prefix': 'Attached this turn:',
      'turn.unit': 'presets',
    }

    // Official presets, reviewed and finalized from the draft. Adding one copies
    // it into the user's own library where its conflicts can still be edited.
    const OFFICIAL_PRESETS = [
      // 行为约束
      { key: 'behav-only-think', name: '仅思考', category: '行为约束', content: '本次不写代码、不改文件，只做思考与分析。', conflicts: ['half-github', 'full-github', 'half-npm', 'half-npm-stage', 'full-npm', 'out-file', 'backup', 'behav-read-only'] },
      { key: 'behav-read-only', name: '只读模式', category: '行为约束', content: '只读取和分析，不修改、创建或删除任何文件。', conflicts: ['full-github', 'full-npm', 'half-github', 'half-npm', 'half-npm-stage', 'out-file', 'backup', 'behav-only-think'] },
      { key: 'behav-no-unrelated', name: '禁改无关文件', category: '行为约束', content: '只改与任务直接相关的文件，不顺手改动其它内容。', conflicts: [] },
      { key: 'behav-min-change', name: '最小改动', category: '行为约束', content: '用完成任务所需的最小改动，不做无关重构。', conflicts: [] },
      { key: 'behav-no-dep', name: '禁新增依赖', category: '行为约束', content: '不安装、不引入新的依赖；必须引入时先说明理由并等确认。', conflicts: [] },
      { key: 'behav-no-comment', name: '禁注释', category: '行为约束', content: '不给文件添加任何注释。', conflicts: [] },
      { key: 'behav-no-fabricate', name: '禁编造', category: '行为约束', content: '无法确认的问题先查权威来源；仍无法确认时标注“推测”，不得编造。', conflicts: ['allow-guess', 'no-network'] },
      { key: 'behav-no-delete', name: '禁删除', category: '行为约束', content: '不删除任何文件；确需删除时，在完成后列出清单，由我执行。', conflicts: [] },
      // 执行方式
      { key: 'plan-first', name: '先计划后执行', category: '执行方式', content: '先给出步骤计划，等我确认后再开始执行。', conflicts: ['direct-exec'] },
      { key: 'stepwise', name: '步步为营', category: '执行方式', content: '每完成一个步骤就停下，等我验收后再继续。', conflicts: ['full-github', 'full-npm', 'direct-exec', 'continuous'] },
      { key: 'plan-only', name: '只给方案不执行', category: '执行方式', content: '只输出方案或代码，不实际修改文件、不执行命令。', conflicts: ['full-github', 'full-npm', 'half-github', 'half-npm', 'half-npm-stage', 'backup', 'out-file'] },
      { key: 'direct-exec', name: '直接执行', category: '执行方式', content: '不要先问，按你的最佳判断直接做完，最后一次性汇报。', conflicts: ['plan-first', 'stepwise', 'no-guess', 'final-confirm'] },
      { key: 'continuous', name: '连续执行', category: '执行方式', content: '中间不要停下来等我，直到任务完成或遇到必须由我决定的问题。', conflicts: ['stepwise', 'plan-first'] },
      { key: 'self-check', name: '完成后自检', category: '执行方式', content: '完成后自行检查结果，列出你验证了什么、还剩什么风险。', conflicts: [] },
      { key: 'run-tests', name: '跑测试', category: '执行方式', content: '修改后运行相关测试，并报告结果；没有测试就说明原因。', conflicts: ['behav-only-think', 'behav-read-only', 'plan-only'] },
      { key: 'pre-explain', name: '预解释', category: '执行方式', content: '先解释你将用什么方法、什么流程完成，等我确认后再开始。', conflicts: ['direct-exec'] },
      { key: 'manual-finish', name: '人工收尾', category: '执行方式', content: '完成后附上运行步骤，以及需要我手动完成的事项。', conflicts: [] },
      { key: 'backup', name: '预备份', category: '执行方式', content: '在开始操作前，先备份所有将被修改的文件。', conflicts: ['behav-only-think', 'behav-read-only', 'plan-only'] },
      // 发布与交付
      { key: 'half-github', name: '半自动GitHub', category: '发布与交付', content: '写好 GitHub 必需文件，并给出完整上传命令，由我执行上传。', conflicts: ['full-github', 'behav-only-think', 'behav-read-only', 'plan-only'] },
      { key: 'full-github', name: '全自动GitHub', category: '发布与交付', content: '写好 GitHub 必需文件，并用 PowerShell 替我完成上传。', conflicts: ['half-github', 'limit-powershell', 'stepwise', 'behav-only-think', 'behav-read-only'] },
      { key: 'half-npm', name: '半自动npm', category: '发布与交付', content: '写好 npm 必需文件，给出完整 npm publish 命令，由我执行。', conflicts: ['half-npm-stage', 'full-npm', 'behav-only-think', 'behav-read-only', 'plan-only'] },
      { key: 'half-npm-stage', name: '半自动npm（stage）', category: '发布与交付', content: '写好 npm 必需文件，给出 stage publish 的完整命令，由我执行并确认。', conflicts: ['half-npm', 'full-npm', 'behav-only-think', 'behav-read-only', 'plan-only'] },
      { key: 'full-npm', name: '全自动npm', category: '发布与交付', content: '写好 npm 必需文件，并用 PowerShell 替我完成发布。', conflicts: ['half-npm', 'half-npm-stage', 'limit-powershell', 'stepwise', 'behav-only-think', 'behav-read-only'] },
      // 输出格式
      { key: 'out-file', name: '输出文件', category: '输出格式', content: '完成后把结果写成 txt 放在工作区，不要在对话里重复。', conflicts: ['behav-only-think', 'behav-read-only', 'plan-only'] },
      { key: 'key-info', name: '关键信息', category: '输出格式', content: '只提取关键内容输出，不复述原文。', conflicts: ['detailed'] },
      { key: 'detailed', name: '详细展开', category: '输出格式', content: '完整详细阐述每一个步骤和每一次变化。', conflicts: ['key-info', 'concise'] },
      { key: 'concise', name: '简洁回答', category: '输出格式', content: '尽量短，先给结论，不写客套话，能列点就列点。', conflicts: ['detailed'] },
      { key: 'chinese-first', name: '中文优先', category: '输出格式', content: '除非我明确要求其它语言，否则始终用简体中文。', conflicts: [] },
      { key: 'cite-source', name: '附来源', category: '输出格式', content: '引用外部信息时给出来源链接；无法给出处时明确说明。', conflicts: [] },
      // 交互与确认
      { key: 'no-guess', name: '防范猜测', category: '交互与确认', content: '遇到不确定的地方停下来问我，不要猜。', conflicts: ['allow-guess', 'direct-exec'] },
      { key: 'allow-guess', name: '允许猜测', category: '交互与确认', content: '信息不足时按你的最佳判断先做，事后标注哪些是推测。', conflicts: ['no-guess', 'behav-no-fabricate'] },
      { key: 'offer-options', name: '提供选择', category: '交互与确认', content: '给出多个可行方案和取舍，让我来选。', conflicts: ['direct-exec'] },
      { key: 'push-back', name: '防范顺应', category: '交互与确认', content: '如果我的理解有误或要求不合适，直接指出并说明原因，不要一味顺着我。', conflicts: [] },
      { key: 'final-confirm', name: '最后确认', category: '交互与确认', content: '涉及敏感信息的改动，先告诉我并等我确认，不要直接动手。', conflicts: ['direct-exec'] },
      // 权限与安全
      { key: 'limit-powershell', name: '限制PowerShell', category: '权限与安全', content: '尽量不使用 PowerShell，除非确实必须，并先说明原因。', conflicts: ['full-github', 'full-npm'] },
      { key: 'no-network', name: '禁联网', category: '权限与安全', content: '不访问网络；需要外部信息时告诉我，由我提供。', conflicts: ['allow-network', 'behav-no-fabricate'] },
      { key: 'allow-network', name: '允许联网', category: '权限与安全', content: '可以联网搜索和获取资料，优先使用权威来源。', conflicts: ['no-network'] },
      { key: 'no-credentials', name: '禁改凭据', category: '权限与安全', content: '不读取、不修改密钥、令牌、账号等敏感配置；需要改动时先告知。', conflicts: [] },
      { key: 'no-unknown-scripts', name: '禁跑未知脚本', category: '权限与安全', content: '不执行来源不明或未经我确认的脚本。', conflicts: [] },
    ]

    /** Resolve one key through a translator, then the built-in copy. */
    function makeTranslator(bound) {
      return function translate(key) {
        if (typeof bound === 'function') {
          try {
            const value = bound(key)
            if (typeof value === 'string' && value !== '' && value !== key) return value
          } catch (_translatorFailed) {
            // Fall through to the built-in copy.
          }
        }
        const fallback = DICT_ZH[key]
        return fallback === undefined ? key : fallback
      }
    }

    /** One JSON round trip through the authenticated channel. */
    async function requestJson(route, init) {
      const url = new URL(route, document.baseURI)
      const options = Object.assign({ headers: {}, cache: 'no-store' }, init)
      if (typeof options.body === 'string') {
        options.headers = Object.assign({}, options.headers, { 'content-type': 'application/json' })
      }
      const carrier = globalThis.__DSH_TRANSPORT__ !== undefined && globalThis.__DSH_TRANSPORT__ !== null
        ? globalThis.__DSH_TRANSPORT__.fetch
        : undefined
      const response = typeof carrier === 'function' ? await carrier(url.href, options) : await fetch(url.href, options)
      if (!response.ok) return { ok: false, error: { code: `http/${String(response.status)}` } }
      return response.json()
    }

    /** A stable id for a new preset or category. */
    function genId() {
      try {
        if (globalThis.crypto !== undefined && typeof globalThis.crypto.randomUUID === 'function') {
          return `pp-${globalThis.crypto.randomUUID()}`
        }
      } catch (_noCrypto) {
        // Fall through to the timestamp form.
      }
      return `pp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    }

    /** Stable conflict identity: an official origin key, otherwise the preset id. */
    function keyOfPreset(preset) {
      if (preset !== null && preset !== undefined && typeof preset.origin === 'string' && preset.origin !== '') return preset.origin
      return preset !== null && preset !== undefined ? preset.id : ''
    }

    /** Map preset id -> names of other selected presets it conflicts with. */
    function conflictMapFor(presets, selected) {
      const chosen = presets.filter(preset => selected instanceof Set && selected.has(preset.id))
      const result = new Map()
      for (const preset of chosen) {
        const names = []
        for (const other of chosen) {
          if (other.id === preset.id) continue
          const mine = Array.isArray(preset.conflictKeys) ? preset.conflictKeys : []
          const theirs = Array.isArray(other.conflictKeys) ? other.conflictKeys : []
          if (mine.includes(keyOfPreset(other)) || theirs.includes(keyOfPreset(preset))) names.push(other.name)
        }
        if (names.length > 0) result.set(preset.id, names)
      }
      return result
    }

    // -----------------------------------------------------------------------
    // Per-Session store
    // -----------------------------------------------------------------------
    const EMPTY_SNAPSHOT = {
      loaded: false,
      saving: false,
      error: null,
      presets: [],
      categories: [],
      position: 'after',
      selected: new Set(),
      expanded: false,
      editor: null,
    }

    const stores = new Map()

    function snapshotOf(store) {
      return {
        loaded: store.loaded,
        saving: store.saving,
        error: store.error,
        presets: store.presets,
        categories: store.categories,
        position: store.position,
        selected: store.selected,
        expanded: store.expanded,
        editor: store.editor,
      }
    }

    function storeFor(sessionId) {
      let store = stores.get(sessionId)
      if (store === undefined) {
        store = {
          sessionId,
          loaded: false,
          loading: false,
          saving: false,
          error: null,
          presets: [],
          categories: [],
          position: 'after',
          selected: new Set(),
          expanded: false,
          editor: null,
          queue: Promise.resolve(),
          listeners: new Set(),
          snapshot: EMPTY_SNAPSHOT,
        }
        store.snapshot = snapshotOf(store)
        stores.set(sessionId, store)
      }
      return store
    }

    function publish(store) {
      store.snapshot = snapshotOf(store)
      for (const listener of Array.from(store.listeners)) listener()
    }

    function applyValue(store, value) {
      if (value === null || typeof value !== 'object') return
      store.presets = Array.isArray(value.presets) ? value.presets.map(preset => Object.assign({}, preset)) : []
      store.categories = Array.isArray(value.categories)
        ? value.categories.map(category => Object.assign({}, category)).sort((left, right) => left.order - right.order)
        : []
      store.position = value.settings !== null && typeof value.settings === 'object' && value.settings.position === 'before' ? 'before' : 'after'
      store.selected = new Set(Array.isArray(value.selection) ? value.selection : [])
    }

    async function load(sessionId) {
      const store = storeFor(sessionId)
      if (store.loading) return
      store.loading = true
      publish(store)
      try {
        const response = await requestJson(`${STATE_ROUTE}?session=${encodeURIComponent(sessionId)}`, { method: 'GET' })
        if (response !== null && response.ok === true && response.value !== null && typeof response.value === 'object') {
          applyValue(store, response.value)
          store.error = null
        } else {
          store.error = 'load'
        }
      } catch (_unreachable) {
        store.error = 'load'
      }
      store.loading = false
      store.loaded = true
      publish(store)
    }

    function ensure(sessionId) {
      const store = storeFor(sessionId)
      if (store.loaded || store.loading) return
      void load(sessionId)
    }

    function refresh(sessionId) {
      const store = storeFor(sessionId)
      if (store.saving) return
      store.loaded = false
      void load(sessionId)
    }

    async function post(sessionId, payload) {
      try {
        const response = await requestJson(`${STATE_ROUTE}?session=${encodeURIComponent(sessionId)}`, {
          method: 'POST',
          body: JSON.stringify(payload),
        })
        return response !== null && response.ok === true ? response : null
      } catch (_unreachable) {
        return null
      }
    }

    /** Queue one write behind the previous write for this Session. */
    function enqueuePost(sessionId, payload) {
      const store = storeFor(sessionId)
      store.queue = store.queue.then(() => post(sessionId, payload))
      return store.queue
    }

    function setExpanded(sessionId, expanded) {
      const store = storeFor(sessionId)
      store.expanded = expanded === true
      if (store.expanded) {
        store.editor = null
        ensure(sessionId)
        refresh(sessionId)
      }
      publish(store)
    }

    function setEditor(sessionId, editor) {
      const store = storeFor(sessionId)
      store.editor = editor
      publish(store)
    }

    function selectIds(sessionId, selected) {
      const store = storeFor(sessionId)
      store.selected = new Set(selected)
      publish(store)
      store.saving = true
      publish(store)
      void enqueuePost(sessionId, { action: 'select', selected: Array.from(store.selected) }).then((response) => {
        store.saving = false
        store.error = response === null ? 'save' : null
        publish(store)
        if (response === null) void load(sessionId)
      })
    }

    function toggleSelect(sessionId, id) {
      const store = storeFor(sessionId)
      const next = new Set(store.selected)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      selectIds(sessionId, Array.from(next))
    }

    function setPosition(sessionId, position) {
      const store = storeFor(sessionId)
      store.position = position === 'before' ? 'before' : 'after'
      publish(store)
      void enqueuePost(sessionId, { action: 'position', position: store.position }).then((response) => {
        store.error = response === null ? 'save' : null
        publish(store)
        if (response === null) void load(sessionId)
      })
    }

    function saveLibrary(sessionId, presets, categories) {
      const store = storeFor(sessionId)
      store.presets = presets.map(preset => Object.assign({}, preset))
      store.categories = categories.map(category => Object.assign({}, category))
      const known = new Set(store.presets.map(preset => preset.id))
      const next = new Set()
      for (const id of store.selected) if (known.has(id)) next.add(id)
      store.selected = next
      store.saving = true
      publish(store)
      void enqueuePost(sessionId, { action: 'library', presets: store.presets, categories: store.categories }).then((response) => {
        store.saving = false
        if (response !== null && response.value !== null && typeof response.value === 'object') {
          applyValue(store, response.value)
          store.error = null
        } else {
          store.error = 'save'
        }
        publish(store)
        if (response === null) void load(sessionId)
      })
    }

    function toggleSticky(sessionId, id) {
      const store = storeFor(sessionId)
      const presets = store.presets.map(preset => (preset.id === id ? Object.assign({}, preset, { sticky: preset.sticky !== true }) : preset))
      saveLibrary(sessionId, presets, store.categories)
    }

    function deletePreset(sessionId, id) {
      const store = storeFor(sessionId)
      saveLibrary(sessionId, store.presets.filter(preset => preset.id !== id), store.categories)
    }

    function movePreset(sessionId, dragId, targetId, targetCategoryId) {
      const store = storeFor(sessionId)
      const categories = store.categories.slice().sort((left, right) => left.order - right.order)
      const groups = new Map(categories.map(category => [category.id, []]))
      for (const preset of store.presets) {
        if (!groups.has(preset.categoryId)) groups.set(preset.categoryId, [])
        groups.get(preset.categoryId).push(Object.assign({}, preset))
      }
      for (const list of groups.values()) list.sort((left, right) => left.order - right.order)

      let dragged
      for (const list of groups.values()) {
        const index = list.findIndex(preset => preset.id === dragId)
        if (index >= 0) {
          dragged = list.splice(index, 1)[0]
          break
        }
      }
      if (dragged === undefined) return

      if (!groups.has(targetCategoryId)) groups.set(targetCategoryId, [])
      const targetList = groups.get(targetCategoryId)
      dragged.categoryId = targetCategoryId
      if (typeof targetId === 'string') {
        const index = targetList.findIndex(preset => preset.id === targetId)
        if (index >= 0) targetList.splice(index, 0, dragged)
        else targetList.push(dragged)
      } else {
        targetList.push(dragged)
      }

      const ordered = []
      for (const category of categories) {
        const list = groups.get(category.id)
        if (list === undefined) continue
        list.forEach((preset, index) => {
          preset.order = index
          ordered.push(preset)
        })
      }
      saveLibrary(sessionId, ordered, categories)
    }

    function moveCategory(sessionId, categoryId, delta) {
      const store = storeFor(sessionId)
      const categories = store.categories.slice().sort((left, right) => left.order - right.order)
      const index = categories.findIndex(category => category.id === categoryId)
      const target = index + delta
      if (index < 0 || target < 0 || target >= categories.length) return
      const moved = categories.splice(index, 1)[0]
      categories.splice(target, 0, moved)
      categories.forEach((category, order) => {
        category.order = order
      })
      saveLibrary(sessionId, store.presets, categories)
    }

    /** Copy one official preset into the library, creating the 官方 category. */
    function addOfficial(sessionId, item) {
      const store = storeFor(sessionId)
      const categories = store.categories.map(category => Object.assign({}, category))
      const categoryName = typeof item.category === 'string' && item.category !== '' ? `官方·${item.category}` : '官方'
      let category = categories.find(entry => entry.name === categoryName)
      if (category === undefined) {
        category = { id: genId(), name: categoryName, order: categories.length }
        categories.push(category)
      }
      const presets = store.presets.map(preset => Object.assign({}, preset))
      if (presets.some(preset => preset.name === item.name)) return
      const order = presets.filter(preset => preset.categoryId === category.id).length
      presets.push({
        id: genId(),
        name: item.name,
        content: item.content,
        categoryId: category.id,
        sticky: false,
        order,
        origin: item.key,
        conflictKeys: Array.isArray(item.conflicts) ? item.conflicts.slice() : [],
      })
      saveLibrary(sessionId, presets, categories)
    }

    /** Delete one category, moving its presets into the first remaining one. */
    function deleteCategory(sessionId, categoryId) {
      const store = storeFor(sessionId)
      const categories = store.categories.slice().sort((left, right) => left.order - right.order)
      if (categories.length <= 1) return
      const remaining = categories
        .filter(category => category.id !== categoryId)
        .map((category, order) => Object.assign({}, category, { order }))
      const target = remaining[0]
      const presets = store.presets.map(preset => Object.assign({}, preset, {
        categoryId: preset.categoryId === categoryId ? target.id : preset.categoryId,
      }))
      const grouped = new Map()
      for (const preset of presets) {
        if (!grouped.has(preset.categoryId)) grouped.set(preset.categoryId, [])
        grouped.get(preset.categoryId).push(preset)
      }
      const ordered = []
      for (const category of remaining) {
        const list = grouped.get(category.id)
        if (list === undefined) continue
        list.sort((left, right) => left.order - right.order)
        list.forEach((preset, order) => {
          preset.order = order
          ordered.push(preset)
        })
      }
      saveLibrary(sessionId, ordered, remaining)
    }

    // -----------------------------------------------------------------------
    // Styles
    // -----------------------------------------------------------------------
    const CSS = `
.dpp-root{--dpp-gap:8px}
.dpp-toggle{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 9px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);
  font:inherit;font-size:12px;cursor:pointer}
.dpp-toggle:hover{background:var(--dsw-alias-bg-layer-2)}
.dpp-toggle[data-open="true"]{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}
.dpp-toggle-count{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 5px;
  border-radius:999px;background:var(--dsw-alias-brand-primary);color:#fff;font-size:11px;font-weight:600}
.dpp-toggle-caret{font-size:10px;opacity:.7;transition:transform .12s ease}
.dpp-toggle-caret[data-open="true"]{transform:rotate(180deg)}
.dpp-badge{display:flex;align-items:center;gap:12px;width:100%;padding:10px 14px;margin-bottom:7px;
  border:1px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);
  background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,var(--dsw-alias-bg-layer-1));
  border-radius:12px;box-shadow:0 1px 3px rgba(0,0,0,.06)}
.dpp-badge-icon{font-size:22px;line-height:1}
.dpp-badge-error{border-color:var(--dsw-alias-state-error-primary);
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 10%,var(--dsw-alias-bg-layer-1))}
.dpp-badge-main{display:flex;flex-direction:column;gap:4px;min-width:0;flex:1 1 auto}
.dpp-badge-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dpp-badge-chips{display:flex;flex-wrap:wrap;gap:5px}
.dpp-chip{display:inline-flex;align-items:center;max-width:220px;padding:1px 8px;border-radius:999px;
  background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l1);
  font-size:11.5px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dpp-badge-open{flex:0 0 auto;height:28px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-brand-primary);
  background:var(--dsw-alias-brand-primary);color:#fff;font:inherit;font-size:12px;cursor:pointer}
.dpp-panel{display:flex;flex-direction:column;gap:10px;width:100%;padding:12px 14px;margin-bottom:7px;
  border:1px solid var(--dsw-alias-border-l1);border-radius:12px;background:var(--dsw-alias-bg-layer-1)}
.dpp-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.dpp-title{font-size:14px;font-weight:600;color:var(--dsw-alias-label-primary)}
.dpp-seg{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:8px;background:var(--dsw-alias-bg-layer-2);
  border:1px solid var(--dsw-alias-border-l1)}
.dpp-seg-label{padding:0 6px;font-size:11px;color:var(--dsw-alias-label-secondary)}
.dpp-seg button{height:24px;padding:0 9px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-secondary);
  font:inherit;font-size:11.5px;cursor:pointer}
.dpp-seg button[data-on="true"]{background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-weight:600;
  box-shadow:0 1px 2px rgba(0,0,0,.08)}
.dpp-spacer{flex:1 1 auto}
.dpp-add{height:28px;padding:0 11px;border-radius:8px;border:1px solid var(--dsw-alias-brand-primary);
  background:transparent;color:var(--dsw-alias-brand-primary);font:inherit;font-size:12px;cursor:pointer}
.dpp-add:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent)}
.dpp-close{height:28px;width:28px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);
  background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);font:inherit;cursor:pointer}
.dpp-cats{display:flex;flex-direction:column;gap:10px;max-height:46vh;overflow:auto;padding-right:2px}
.dpp-resize{height:14px;margin-top:-2px;display:flex;align-items:center;justify-content:center;cursor:ns-resize;
  color:var(--dsw-alias-label-secondary);opacity:.55;user-select:none;touch-action:none}
.dpp-resize:hover{opacity:1}
.dpp-resize-grip{font-size:14px;letter-spacing:2px;line-height:1}
.dpp-official-list{display:flex;flex-direction:column;gap:5px;padding-right:2px}
.dpp-official-cats{display:flex;flex-direction:column;gap:10px;max-height:52vh;overflow:auto;padding-right:2px}
.dpp-official-cat{border:1px dashed var(--dsw-alias-border-l1);border-radius:10px;padding:6px 8px 8px}
.dpp-official-name{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;color:var(--dsw-alias-label-primary)}
.dpp-official-conf{font-size:10.5px;color:var(--dsw-alias-label-secondary);line-height:1.4}
.dpp-warn{flex:0 0 auto;color:var(--dsw-alias-state-error-primary);font-size:12px;line-height:1}
.dpp-item[data-conflict="true"]{border-color:var(--dsw-alias-state-error-primary);
  background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 9%,var(--dsw-alias-bg-base))}
.dpp-item[data-conflict="true"] .dpp-name{color:var(--dsw-alias-state-error-primary)}
.dpp-item[data-conflict="true"] .dpp-check{border-color:var(--dsw-alias-state-error-primary)}
.dpp-conflict-list{display:flex;flex-direction:column;gap:6px;max-height:180px;overflow:auto;
  padding:7px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-base)}
.dpp-conflict-group{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px}
.dpp-conflict-cat{font-size:11px;color:var(--dsw-alias-label-secondary);min-width:64px}
.dpp-conflict-item{font-size:12px}
.dpp-official{display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base)}
.dpp-official .dpp-main{flex:1 1 auto;min-width:0}
.dpp-cat{border:1px dashed var(--dsw-alias-border-l1);border-radius:10px;padding:7px 8px 8px}
.dpp-cat-head{display:flex;align-items:center;gap:8px;padding:2px 4px 6px}
.dpp-cat-name{font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary);letter-spacing:.02em}
.dpp-cat-count{font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.8}
.dpp-cat-actions{margin-left:auto;display:flex;gap:3px}
.dpp-iconbtn{display:inline-flex;align-items:center;justify-content:center;height:22px;min-width:22px;padding:0 5px;
  border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dsw-alias-label-secondary);
  font:inherit;font-size:12px;cursor:pointer}
.dpp-iconbtn:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.dpp-iconbtn[data-danger="true"]{color:#fff;background:var(--dsw-alias-state-error-primary);
  border-color:var(--dsw-alias-state-error-primary);font-weight:600}
.dpp-list{display:flex;flex-direction:column;gap:5px;min-height:14px}
.dpp-item{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;
  border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);cursor:grab}
.dpp-item:hover{background:var(--dsw-alias-bg-layer-2)}
.dpp-item[data-selected="true"]{border-color:var(--dsw-alias-brand-primary);
  background:color-mix(in srgb,var(--dsw-alias-brand-primary) 8%,var(--dsw-alias-bg-base))}
.dpp-item[data-drag="true"]{opacity:.45}
.dpp-grip{flex:0 0 auto;font-size:11px;color:var(--dsw-alias-label-secondary);opacity:.55;cursor:grab}
.dpp-check{flex:0 0 auto;width:16px;height:16px;border-radius:5px;border:1.5px solid var(--dsw-alias-border-l2);
  background:var(--dsw-alias-bg-layer-1);position:relative}
.dpp-item[data-selected="true"] .dpp-check{background:var(--dsw-alias-brand-primary);border-color:var(--dsw-alias-brand-primary)}
.dpp-item[data-selected="true"] .dpp-check::after{content:"";position:absolute;left:4px;top:1px;width:4px;height:8px;
  border:solid #fff;border-width:0 2px 2px 0;transform:rotate(45deg)}
.dpp-main{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:1px}
.dpp-name{font-size:12.5px;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dpp-preview{font-size:11px;color:var(--dsw-alias-label-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dpp-star{flex:0 0 auto;height:24px;min-width:24px;padding:0 5px;border-radius:6px;border:1px solid transparent;
  background:transparent;font:inherit;font-size:13px;cursor:pointer;color:var(--dsw-alias-label-secondary);opacity:.6}
.dpp-star[data-on="true"]{color:#d79a16;opacity:1}
.dpp-star:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.dpp-empty{padding:14px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary)}
.dpp-status{font-size:11px;color:var(--dsw-alias-label-secondary)}
.dpp-status-error{color:var(--dsw-alias-state-error-primary);cursor:pointer}
.dpp-form{display:flex;flex-direction:column;gap:9px;padding:4px 2px 2px}
.dpp-field{display:flex;flex-direction:column;gap:4px}
.dpp-field-label{font-size:11px;color:var(--dsw-alias-label-secondary)}
.dpp-input,.dpp-textarea{width:100%;box-sizing:border-box;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);
  background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;padding:7px 9px;outline:none}
.dpp-input:focus,.dpp-textarea:focus{border-color:var(--dsw-alias-brand-primary)}
.dpp-textarea{min-height:120px;resize:vertical;line-height:1.55;font-family:var(--ds-font-family-code,monospace)}
.dpp-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.dpp-select{height:30px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-base);
  color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;padding:0 8px}
.dpp-check-line{display:inline-flex;align-items:center;gap:7px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer}
.dpp-form-foot{display:flex;align-items:center;gap:8px;padding-top:2px}
.dpp-primary{height:30px;padding:0 14px;border-radius:8px;border:1px solid var(--dsw-alias-brand-primary);
  background:var(--dsw-alias-brand-primary);color:#fff;font:inherit;font-size:12px;cursor:pointer}
.dpp-secondary{height:30px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);
  background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-primary);font:inherit;font-size:12px;cursor:pointer}
.dpp-form-error{margin-left:auto;font-size:11px;color:var(--dsw-alias-state-error-primary)}
.dpp-turn{display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:3px 2px;font-size:11.5px;
  color:var(--dsw-alias-label-secondary)}
.dpp-turn-icon{font-size:13px}
`

    /** Resolve the per-Session store through React's external-store hook. */
    function useStore(sessionId) {
      const subscribe = React.useCallback(
        (listener) => (typeof sessionId === 'string' && sessionId !== '' ? subscribeStore(sessionId, listener) : () => {}),
        [sessionId],
      )
      const getSnapshot = React.useCallback(
        () => (typeof sessionId === 'string' && sessionId !== '' ? storeFor(sessionId).snapshot : EMPTY_SNAPSHOT),
        [sessionId],
      )
      return React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
    }

    function subscribeStore(sessionId, listener) {
      const store = storeFor(sessionId)
      store.listeners.add(listener)
      ensure(sessionId)
      return () => {
        store.listeners.delete(listener)
      }
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        let locale
        try {
          locale = ctx.get('locale')
        } catch (_noLocaleService) {
          locale = undefined
        }
        if (locale !== undefined && locale !== null && typeof locale.register === 'function') {
          ctx.effect(() => locale.register(NS, 'zh', DICT_ZH), 'prompt-mixer: zh copy')
          ctx.effect(() => locale.register(NS, 'en', DICT_EN), 'prompt-mixer: en copy')
        }
        let bound
        try {
          if (locale !== undefined && locale !== null && typeof locale.bind === 'function') bound = locale.bind(NS)
        } catch (_noBind) {
          bound = undefined
        }
        const t = makeTranslator(bound)

        // -------------------------------------------------------------------
        // Composer toggle
        // -------------------------------------------------------------------
        function Toggle(props) {
          const sessionId = props === null || props === undefined ? undefined : props.sessionId
          const snapshot = useStore(sessionId)
          const hasSession = typeof sessionId === 'string' && sessionId !== ''
          const count = snapshot.selected instanceof Set ? snapshot.selected.size : 0
          const open = snapshot.expanded === true
          return h(React.Fragment, null, [
            h('style', { key: 'css' }, CSS),
            h('button', {
              key: 'button',
              type: 'button',
              className: 'dpp-toggle',
              'data-open': open ? 'true' : 'false',
              title: t('toggle.title'),
              'aria-expanded': open ? 'true' : 'false',
              disabled: !hasSession,
              onClick: () => {
                if (hasSession) setExpanded(sessionId, !open)
              },
            }, [
              h('span', { key: 'icon', className: 'dpp-toggle-icon' }, '🧩'),
              h('span', { key: 'label' }, t('toggle.label')),
              count > 0 ? h('span', { key: 'count', className: 'dpp-toggle-count' }, String(count)) : null,
              h('span', { key: 'caret', className: 'dpp-toggle-caret', 'data-open': open ? 'true' : 'false' }, '▾'),
            ]),
          ])
        }

        // -------------------------------------------------------------------
        // Attachment badge (collapsed) and the full panel (expanded)
        // -------------------------------------------------------------------
        function Dock(props) {
          const sessionId = props === null || props === undefined ? undefined : props.sessionId
          const snapshot = useStore(sessionId)
          const hasSession = typeof sessionId === 'string' && sessionId !== ''
          const phase = props !== null && props !== undefined && props.input !== null && props.input !== undefined
            ? props.input.phase
            : undefined

          // While collapsed, refresh from the Host so consumed one-shot presets
          // disappear from the badge after a send (including sends from another tab).
          const activeCount = snapshot.selected instanceof Set ? snapshot.selected.size : 0
          React.useEffect(() => {
            if (!hasSession || activeCount === 0) return undefined
            const tick = () => {
              if (document.visibilityState === 'visible') refresh(sessionId)
            }
            const timer = window.setInterval(tick, 4000)
            window.addEventListener('focus', tick)
            return () => {
              window.clearInterval(timer)
              window.removeEventListener('focus', tick)
            }
          }, [hasSession, sessionId, activeCount === 0])

          // A send leaves `sending`; refresh shortly after so the badge and the
          // selection match what the Host consumed.
          const previousPhase = React.useRef(phase)
          React.useEffect(() => {
            const before = previousPhase.current
            previousPhase.current = phase
            if (!hasSession) return undefined
            if (before === 'sending' && phase !== 'sending') {
              const timer = window.setTimeout(() => refresh(sessionId), 500)
              return () => window.clearTimeout(timer)
            }
            return undefined
          }, [phase, hasSession, sessionId])

          if (!hasSession) return null
          if (snapshot.expanded !== true) {
            return h(AttachmentBadge, { key: 'badge', snapshot, sessionId, t })
          }
          return h(Panel, { key: 'panel', snapshot, sessionId, t })
        }

        function AttachmentBadge(props) {
          const { snapshot, sessionId, t } = props
          const selected = snapshot.selected instanceof Set ? snapshot.selected : new Set()
          const presets = snapshot.presets instanceof Array ? snapshot.presets : []
          const active = presets
            .filter(preset => selected.has(preset.id) && typeof preset.content === 'string' && preset.content.trim() !== '')
            .sort((left, right) => left.order - right.order)
          if (active.length === 0) {
            if (snapshot.error === null || snapshot.error === undefined) return null
            return h(React.Fragment, null, [
              h('style', { key: 'css' }, CSS),
              h('div', { key: 'error', className: 'dpp-badge dpp-badge-error', role: 'alert' }, [
                h('span', { key: 'icon', className: 'dpp-badge-icon', 'aria-hidden': 'true' }, '⚠️'),
                h('div', { key: 'main', className: 'dpp-badge-main' }, [
                  h('div', { key: 'title', className: 'dpp-badge-title' },
                    snapshot.error === 'save' ? t('status.saveError') : t('status.error')),
                ]),
                h('button', {
                  key: 'retry',
                  type: 'button',
                  className: 'dpp-badge-open',
                  onClick: () => load(sessionId),
                }, t('status.retry')),
              ]),
            ])
          }
          const names = active.map(preset => preset.name).filter(name => typeof name === 'string' && name !== '')
          const count = names.length
          const position = snapshot.position === 'before' ? t('badge.before') : t('badge.after')
          const chips = names.slice(0, 8).map((name, index) => h('span', { key: `chip-${String(index)}`, className: 'dpp-chip' }, name))
          if (names.length > 8) chips.push(h('span', { key: 'more', className: 'dpp-chip' }, `… +${String(names.length - 8)}`))
          return h(React.Fragment, null, [
            h('style', { key: 'css' }, CSS),
            h('div', { key: 'badge', className: 'dpp-badge', role: 'status' }, [
              h('span', { key: 'icon', className: 'dpp-badge-icon', 'aria-hidden': 'true' }, '🧩'),
              h('div', { key: 'main', className: 'dpp-badge-main' }, [
                h('div', { key: 'title', className: 'dpp-badge-title' },
                  `${t('badge.prefix')} ${String(count)} ${t('badge.unit')}（${position}）`),
                h('div', { key: 'chips', className: 'dpp-badge-chips' }, chips),
              ]),
              h('button', {
                key: 'open',
                type: 'button',
                className: 'dpp-badge-open',
                onClick: () => setExpanded(sessionId, true),
              }, t('badge.open')),
            ]),
          ])
        }

        function Panel(props) {
          const { snapshot, sessionId, t } = props
          const categories = (snapshot.categories instanceof Array ? snapshot.categories : [])
            .slice()
            .sort((left, right) => left.order - right.order)
          const presets = snapshot.presets instanceof Array ? snapshot.presets : []
          const selected = snapshot.selected instanceof Set ? snapshot.selected : new Set()
          const position = snapshot.position === 'before' ? 'before' : 'after'

          const [bodyHeight, setBodyHeight] = React.useState(() => {
            try {
              const stored = Number(window.localStorage.getItem('dsh-prompt-mixer-height'))
              if (Number.isFinite(stored) && stored >= 120) return Math.min(stored, Math.round(window.innerHeight * 0.8))
            } catch (_noStorage) {
              // Fall through to the default height.
            }
            return 300
          })
          const bodyHeightRef = React.useRef(bodyHeight)
          React.useEffect(() => {
            bodyHeightRef.current = bodyHeight
          }, [bodyHeight])
          const dragCleanup = React.useRef(null)
          React.useEffect(() => () => {
            if (dragCleanup.current !== null) dragCleanup.current()
          }, [])
          const startResize = (event) => {
            event.preventDefault()
            const startY = event.clientY
            const startHeight = bodyHeightRef.current
            const move = (moveEvent) => {
              const next = Math.max(120, Math.min(Math.round(window.innerHeight * 0.8), startHeight + (moveEvent.clientY - startY)))
              bodyHeightRef.current = next
              setBodyHeight(next)
            }
            const stop = () => {
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', stop)
              dragCleanup.current = null
              try {
                window.localStorage.setItem('dsh-prompt-mixer-height', String(bodyHeightRef.current))
              } catch (_noStorage) {
                // Height simply is not remembered.
              }
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', stop)
            dragCleanup.current = stop
          }

          if (snapshot.editor !== null && snapshot.editor !== undefined) {
            const editor = snapshot.editor
            const content = editor.mode === 'official'
              ? h(OfficialPicker, { key: 'official', snapshot, categories, sessionId, t })
              : h(PresetEditor, {
                key: `editor-${String(editor.preset !== null && editor.preset !== undefined ? editor.preset.id : 'new')}`,
                mode: editor.mode,
                preset: editor.preset,
                categories,
                presets,
                sessionId,
                t,
              })
            return h(React.Fragment, null, [
              h('style', { key: 'css' }, CSS),
              h('div', { key: 'panel', className: 'dpp-panel' }, [content]),
            ])
          }

          const conflictMap = conflictMapFor(presets, selected)
          const sections = categories.map(category => {
            const rows = presets
              .filter(preset => preset.categoryId === category.id)
              .sort((left, right) => left.order - right.order)
            return h(CategorySection, {
              key: category.id,
              category,
              rows,
              categories,
              selected,
              conflictMap,
              sessionId,
              t,
            })
          })

          const body = presets.length === 0
            ? h('div', { key: 'empty', className: 'dpp-empty' }, t('panel.empty'))
            : h('div', {
              key: 'cats',
              className: 'dpp-cats',
              style: { height: `${String(bodyHeight)}px`, maxHeight: 'none' },
            }, sections)

          return h(React.Fragment, null, [
            h('style', { key: 'css' }, CSS),
            h('div', { key: 'panel', className: 'dpp-panel dpp-root' }, [
              h('div', { key: 'head', className: 'dpp-head' }, [
                h('span', { key: 'title', className: 'dpp-title' }, t('panel.title')),
                h('span', { key: 'seg', className: 'dpp-seg' }, [
                  h('span', { key: 'label', className: 'dpp-seg-label' }, t('panel.position')),
                  h('button', {
                    key: 'before',
                    type: 'button',
                    'data-on': position === 'before' ? 'true' : 'false',
                    onClick: () => setPosition(sessionId, 'before'),
                  }, t('panel.before')),
                  h('button', {
                    key: 'after',
                    type: 'button',
                    'data-on': position === 'after' ? 'true' : 'false',
                    onClick: () => setPosition(sessionId, 'after'),
                  }, t('panel.after')),
                ]),
                h('span', { key: 'spacer', className: 'dpp-spacer' }),
                h('button', {
                  key: 'official',
                  type: 'button',
                  className: 'dpp-add',
                  onClick: () => setEditor(sessionId, { mode: 'official', preset: null }),
                }, t('panel.official')),
                h('button', {
                  key: 'add',
                  type: 'button',
                  className: 'dpp-add',
                  onClick: () => setEditor(sessionId, { mode: 'new', preset: null }),
                }, t('panel.add')),
                h('button', {
                  key: 'close',
                  type: 'button',
                  className: 'dpp-close',
                  title: t('panel.close'),
                  onClick: () => setExpanded(sessionId, false),
                }, '✕'),
              ]),
              body,
              h('div', {
                key: 'resize',
                className: 'dpp-resize',
                title: t('panel.resize'),
                onPointerDown: startResize,
              }, h('span', { key: 'grip', className: 'dpp-resize-grip', 'aria-hidden': 'true' }, '⋯')),
              h('div', { key: 'status', className: 'dpp-status' }, [
                snapshot.saving === true
                  ? h('span', { key: 'saving' }, t('status.saving'))
                  : snapshot.error !== null && snapshot.error !== undefined
                    ? h('span', {
                      key: 'error',
                      className: 'dpp-status-error',
                      onClick: () => load(sessionId),
                    }, snapshot.error === 'save' ? t('status.saveError') : t('status.error'))
                    : h('span', { key: 'idle' }, t('panel.drag')),
              ]),
            ]),
          ])
        }

        function OfficialPicker(props) {
          const { snapshot, sessionId, t } = props
          const presets = snapshot.presets instanceof Array ? snapshot.presets : []
          const existing = new Set(presets.map(preset => preset.name))
          const byKey = new Map(OFFICIAL_PRESETS.map(item => [item.key, item]))
          const categoryNames = []
          const groups = new Map()
          for (const item of OFFICIAL_PRESETS) {
            if (!groups.has(item.category)) {
              groups.set(item.category, [])
              categoryNames.push(item.category)
            }
            groups.get(item.category).push(item)
          }
          const sections = categoryNames.map((name) => {
            const items = groups.get(name)
            const pending = items.filter(item => !existing.has(item.name)).length
            return h('div', { key: name, className: 'dpp-official-cat' }, [
              h('div', { key: 'head', className: 'dpp-cat-head' }, [
                h('span', { key: 'name', className: 'dpp-cat-name' }, name),
                h('span', { key: 'count', className: 'dpp-cat-count' }, `${String(items.length)} ${t('panel.count')}`),
                h('span', { key: 'spacer', className: 'dpp-spacer' }),
                pending > 0
                  ? h('button', {
                    key: 'all',
                    type: 'button',
                    className: 'dpp-add',
                    onClick: () => {
                      for (const item of items) addOfficial(sessionId, item)
                    },
                  }, t('official.all'))
                  : h('span', { key: 'done', className: 'dpp-status' }, t('official.allAdded')),
              ]),
              h('div', { key: 'list', className: 'dpp-official-list' }, items.map((item) => {
                const added = existing.has(item.name)
                const conflictNames = (Array.isArray(item.conflicts) ? item.conflicts : [])
                  .map(key => (byKey.has(key) ? byKey.get(key).name : key))
                  .filter(Boolean)
                return h('div', {
                  key: item.key,
                  className: 'dpp-official',
                  title: conflictNames.length > 0 ? `${t('official.conflicts')}${conflictNames.join('、')}` : undefined,
                }, [
                  h('div', { key: 'main', className: 'dpp-main' }, [
                    h('span', { key: 'name', className: 'dpp-official-name' }, item.name),
                    h('span', { key: 'preview', className: 'dpp-preview' }, item.content.replace(/\s+/g, ' ').trim()),
                    conflictNames.length > 0
                      ? h('span', { key: 'conf', className: 'dpp-official-conf' }, `${t('official.conflicts')}${conflictNames.join('、')}`)
                      : null,
                  ]),
                  h('button', {
                    key: 'add',
                    type: 'button',
                    className: added ? 'dpp-secondary' : 'dpp-add',
                    disabled: added,
                    onClick: () => addOfficial(sessionId, item),
                  }, added ? t('official.added') : t('official.add')),
                ])
              })),
            ])
          })
          return h('div', { className: 'dpp-form' }, [
            h('div', { key: 'head', className: 'dpp-head' }, [
              h('span', { key: 'title', className: 'dpp-title' }, t('official.title')),
              h('span', { key: 'spacer', className: 'dpp-spacer' }),
              h('button', {
                key: 'back',
                type: 'button',
                className: 'dpp-close',
                title: t('panel.close'),
                onClick: () => setEditor(sessionId, null),
              }, '✕'),
            ]),
            h('p', { key: 'hint', className: 'dpp-status' }, t('official.hint')),
            h('div', { key: 'cats', className: 'dpp-official-cats' }, sections),
          ])
        }

        function CategorySection(props) {
          const { category, rows, categories, selected, conflictMap, sessionId, t } = props
          const [armed, setArmed] = React.useState(false)
          const armTimer = React.useRef(null)
          React.useEffect(() => () => {
            if (armTimer.current !== null) window.clearTimeout(armTimer.current)
          }, [])
          const canDelete = categories instanceof Array && categories.length > 1
          const armDelete = (event) => {
            event.stopPropagation()
            if (!canDelete) return
            if (armed) {
              if (armTimer.current !== null) window.clearTimeout(armTimer.current)
              setArmed(false)
              deleteCategory(sessionId, category.id)
              return
            }
            setArmed(true)
            if (armTimer.current !== null) window.clearTimeout(armTimer.current)
            armTimer.current = window.setTimeout(() => setArmed(false), 3000)
          }
          return h('div', {
            className: 'dpp-cat',
            onDragOver: (event) => {
              event.preventDefault()
            },
            onDrop: (event) => {
              event.preventDefault()
              const dragId = event.dataTransfer.getData('text/plain')
              if (typeof dragId === 'string' && dragId !== '') movePreset(sessionId, dragId, null, category.id)
            },
          }, [
            h('div', { key: 'head', className: 'dpp-cat-head' }, [
              h('span', { key: 'name', className: 'dpp-cat-name' }, category.name),
              h('span', { key: 'count', className: 'dpp-cat-count' }, `${String(rows.length)} ${t('panel.count')}`),
              h('span', { key: 'actions', className: 'dpp-cat-actions' }, [
                h('button', {
                  key: 'up',
                  type: 'button',
                  className: 'dpp-iconbtn',
                  title: t('panel.catUp'),
                  onClick: () => moveCategory(sessionId, category.id, -1),
                }, '↑'),
                h('button', {
                  key: 'down',
                  type: 'button',
                  className: 'dpp-iconbtn',
                  title: t('panel.catDown'),
                  onClick: () => moveCategory(sessionId, category.id, 1),
                }, '↓'),
                h('button', {
                  key: 'delete',
                  type: 'button',
                  className: 'dpp-iconbtn',
                  'data-danger': armed ? 'true' : 'false',
                  title: !canDelete ? t('panel.catLast') : (armed ? t('panel.catDeleteConfirm') : t('panel.catDelete')),
                  disabled: !canDelete,
                  onClick: armDelete,
                }, armed ? t('panel.confirm') : '⌫'),
              ]),
            ]),
            h('div', { key: 'list', className: 'dpp-list' },
              rows.map(preset => h(PresetRow, {
                key: preset.id,
                preset,
                selected: selected instanceof Set && selected.has(preset.id),
                conflictNames: conflictMap instanceof Map ? conflictMap.get(preset.id) : undefined,
                sessionId,
                t,
              }))),
          ])
        }

        function PresetRow(props) {
          const { preset, selected, conflictNames, sessionId, t } = props
          const dragRef = React.useRef(null)
          const [armed, setArmed] = React.useState(false)
          const armTimer = React.useRef(null)
          React.useEffect(() => () => {
            if (armTimer.current !== null) window.clearTimeout(armTimer.current)
          }, [])
          const armDelete = (event) => {
            event.stopPropagation()
            if (armed) {
              if (armTimer.current !== null) window.clearTimeout(armTimer.current)
              setArmed(false)
              deletePreset(sessionId, preset.id)
              return
            }
            setArmed(true)
            if (armTimer.current !== null) window.clearTimeout(armTimer.current)
            armTimer.current = window.setTimeout(() => setArmed(false), 3000)
          }
          const preview = typeof preset.content === 'string' ? preset.content.replace(/\s+/g, ' ').trim() : ''
          const conflicts = Array.isArray(conflictNames) ? conflictNames : []
          const rowTitle = conflicts.length > 0
            ? `${t('panel.conflictTip')}${conflicts.join('、')}`
            : t('panel.drag')
          return h('div', {
            className: 'dpp-item',
            'data-selected': selected ? 'true' : 'false',
            'data-conflict': conflicts.length > 0 ? 'true' : 'false',
            draggable: true,
            title: rowTitle,
            onDragStart: (event) => {
              dragRef.current = preset.id
              try {
                event.dataTransfer.setData('text/plain', preset.id)
                event.dataTransfer.effectAllowed = 'move'
              } catch (_noDataTransfer) {
                // Some browsers refuse custom data; the ref still carries the id.
              }
            },
            onDragEnd: () => {
              dragRef.current = null
            },
            onDragOver: (event) => {
              event.preventDefault()
              event.stopPropagation()
            },
            onDrop: (event) => {
              event.preventDefault()
              event.stopPropagation()
              let dragId = ''
              try {
                dragId = event.dataTransfer.getData('text/plain')
              } catch (_noDataTransfer) {
                dragId = ''
              }
              if (dragId === '' && dragRef.current !== null) dragId = dragRef.current
              if (typeof dragId === 'string' && dragId !== '' && dragId !== preset.id) {
                movePreset(sessionId, dragId, preset.id, preset.categoryId)
              }
            },
            onClick: () => toggleSelect(sessionId, preset.id),
          }, [
            h('span', { key: 'grip', className: 'dpp-grip', 'aria-hidden': 'true' }, '⠿'),
            h('span', { key: 'check', className: 'dpp-check', 'aria-hidden': 'true' }),
            conflicts.length > 0
              ? h('span', { key: 'warn', className: 'dpp-warn', 'aria-hidden': 'true' }, '⚠')
              : null,
            h('div', { key: 'main', className: 'dpp-main' }, [
              h('span', { key: 'name', className: 'dpp-name' }, preset.name),
              h('span', { key: 'preview', className: 'dpp-preview' }, preview === '' ? '—' : preview),
            ]),
            h('button', {
              key: 'star',
              type: 'button',
              className: 'dpp-star',
              'data-on': preset.sticky === true ? 'true' : 'false',
              title: t('panel.stickyHint'),
              'aria-label': t('panel.sticky'),
              onClick: (event) => {
                event.stopPropagation()
                toggleSticky(sessionId, preset.id)
              },
            }, preset.sticky === true ? '★' : '☆'),
            h('button', {
              key: 'edit',
              type: 'button',
              className: 'dpp-iconbtn',
              title: t('panel.edit'),
              'aria-label': t('panel.edit'),
              onClick: (event) => {
                event.stopPropagation()
                setEditor(sessionId, { mode: 'edit', preset })
              },
            }, '✎'),
            h('button', {
              key: 'delete',
              type: 'button',
              className: 'dpp-iconbtn',
              'data-danger': armed ? 'true' : 'false',
              title: armed ? t('panel.deleteConfirm') : t('panel.delete'),
              'aria-label': armed ? t('panel.deleteConfirm') : t('panel.delete'),
              onClick: armDelete,
            }, armed ? t('panel.confirm') : '✕'),
          ])
        }

        function PresetEditor(props) {
          const { mode, preset, categories, presets, sessionId, t } = props
          const [name, setName] = React.useState(preset !== null && preset !== undefined ? String(preset.name ?? '') : '')
          const [content, setContent] = React.useState(preset !== null && preset !== undefined ? String(preset.content ?? '') : '')
          const [categoryId, setCategoryId] = React.useState(
            preset !== null && preset !== undefined && typeof preset.categoryId === 'string'
              ? preset.categoryId
              : (categories[0] !== undefined ? categories[0].id : 'general'),
          )
          const [newCategory, setNewCategory] = React.useState('')
          const [sticky, setSticky] = React.useState(preset !== null && preset !== undefined && preset.sticky === true)
          const [error, setError] = React.useState('')
          const [armEditorDelete, setArmEditorDelete] = React.useState(false)
          const [conflictKeys, setConflictKeys] = React.useState(() => {
            const initial = preset !== null && preset !== undefined && Array.isArray(preset.conflictKeys) ? preset.conflictKeys : []
            return initial.slice()
          })

          const cancel = () => setEditor(sessionId, null)

          const save = () => {
            const trimmedName = name.trim()
            if (trimmedName === '') {
              setError(t('editor.nameRequired'))
              return
            }
            const store = storeFor(sessionId)
            const nextCategories = store.categories.map(category => Object.assign({}, category))
            let nextCategoryId = categoryId
            const newName = newCategory.trim()
            if (newName !== '') {
              const created = { id: genId(), name: newName, order: nextCategories.length }
              nextCategories.push(created)
              nextCategoryId = created.id
            }
            const nextPresets = store.presets.map(item => Object.assign({}, item))
            if (mode === 'edit' && preset !== null && preset !== undefined) {
              const index = nextPresets.findIndex(item => item.id === preset.id)
              if (index >= 0) {
                nextPresets[index] = Object.assign({}, nextPresets[index], {
                  name: trimmedName,
                  content,
                  categoryId: nextCategoryId,
                  sticky,
                  conflictKeys,
                })
              }
            } else {
              const order = nextPresets.filter(item => item.categoryId === nextCategoryId).length
              nextPresets.push({
                id: genId(),
                name: trimmedName,
                content,
                categoryId: nextCategoryId,
                sticky,
                order,
                origin: '',
                conflictKeys,
              })
            }
            setEditor(sessionId, null)
            saveLibrary(sessionId, nextPresets, nextCategories)
          }

          const remove = () => {
            if (mode === 'edit' && preset !== null && preset !== undefined) deletePreset(sessionId, preset.id)
            setEditor(sessionId, null)
          }

          const otherPresets = (presets instanceof Array ? presets : []).filter(item => !(mode === 'edit' && preset !== null && preset !== undefined && item.id === preset.id))
          const conflictGroups = (categories instanceof Array ? categories : [])
            .map(category => ({ category, items: otherPresets.filter(item => item.categoryId === category.id) }))
            .filter(group => group.items.length > 0)

          return h('div', { className: 'dpp-form' }, [
            h('div', { key: 'title', className: 'dpp-title' }, mode === 'edit' ? t('editor.editTitle') : t('editor.newTitle')),
            h('label', { key: 'name', className: 'dpp-field' }, [
              h('span', { key: 'label', className: 'dpp-field-label' }, t('editor.name')),
              h('input', {
                key: 'input',
                className: 'dpp-input',
                type: 'text',
                value: name,
                placeholder: t('editor.namePlaceholder'),
                onChange: (event) => setName(event.target.value),
              }),
            ]),
            h('label', { key: 'content', className: 'dpp-field' }, [
              h('span', { key: 'label', className: 'dpp-field-label' }, t('editor.content')),
              h('textarea', {
                key: 'area',
                className: 'dpp-textarea',
                value: content,
                placeholder: t('editor.contentPlaceholder'),
                onChange: (event) => setContent(event.target.value),
              }),
            ]),
            h('div', { key: 'row', className: 'dpp-row' }, [
              h('label', { key: 'cat', className: 'dpp-field', style: { flexDirection: 'row', alignItems: 'center', gap: '7px' } }, [
                h('span', { key: 'label', className: 'dpp-field-label' }, t('editor.category')),
                h('select', {
                  key: 'select',
                  className: 'dpp-select',
                  value: categoryId,
                  onChange: (event) => setCategoryId(event.target.value),
                }, categories.map(category => h('option', { key: category.id, value: category.id }, category.name))),
              ]),
              h('label', { key: 'newcat', className: 'dpp-field', style: { flex: '1 1 180px', flexDirection: 'row', alignItems: 'center', gap: '7px' } }, [
                h('span', { key: 'label', className: 'dpp-field-label' }, t('editor.newCategory')),
                h('input', {
                  key: 'input',
                  className: 'dpp-input',
                  type: 'text',
                  value: newCategory,
                  placeholder: t('editor.newCategoryPlaceholder'),
                  onChange: (event) => setNewCategory(event.target.value),
                }),
              ]),
            ]),
            h('label', { key: 'sticky', className: 'dpp-check-line' }, [
              h('input', {
                key: 'box',
                type: 'checkbox',
                checked: sticky,
                onChange: (event) => setSticky(event.target.checked === true),
              }),
              h('span', { key: 'text' }, t('editor.sticky')),
            ]),
            h('div', { key: 'conflicts', className: 'dpp-field' }, [
              h('span', { key: 'label', className: 'dpp-field-label' }, t('editor.conflicts')),
              conflictGroups.length === 0
                ? h('span', { key: 'empty', className: 'dpp-status' }, t('editor.noConflicts'))
                : h('div', { key: 'list', className: 'dpp-conflict-list' }, conflictGroups.map(group => h('div', {
                  key: group.category.id,
                  className: 'dpp-conflict-group',
                }, [
                  h('span', { key: 'cat', className: 'dpp-conflict-cat' }, group.category.name),
                  ...group.items.map(item => {
                    const key = keyOfPreset(item)
                    const checked = conflictKeys.includes(key)
                    return h('label', { key: item.id, className: 'dpp-check-line dpp-conflict-item' }, [
                      h('input', {
                        key: 'box',
                        type: 'checkbox',
                        checked,
                        onChange: () => setConflictKeys(current => (checked ? current.filter(value => value !== key) : [...current, key])),
                      }),
                      h('span', { key: 'text' }, item.name),
                    ])
                  }),
                ]))),
              h('span', { key: 'hint', className: 'dpp-status' }, t('editor.conflictsHint')),
            ]),
            h('div', { key: 'foot', className: 'dpp-form-foot' }, [
              h('button', { key: 'save', type: 'button', className: 'dpp-primary', onClick: save }, t('editor.save')),
              h('button', { key: 'cancel', type: 'button', className: 'dpp-secondary', onClick: cancel }, t('editor.cancel')),
              mode === 'edit'
                ? h('button', {
                  key: 'delete',
                  type: 'button',
                  className: 'dpp-secondary',
                  onClick: () => {
                    if (armEditorDelete) remove()
                    else setArmEditorDelete(true)
                  },
                }, armEditorDelete ? t('editor.deleteConfirm') : t('editor.delete'))
                : null,
              error !== '' ? h('span', { key: 'error', className: 'dpp-form-error' }, error) : null,
            ]),
          ])
        }

        // -------------------------------------------------------------------
        // Per-turn badge in Chat
        // -------------------------------------------------------------------
        function TurnBadge(props) {
          const sessionId = props === null || props === undefined ? undefined : props.sessionId
          const turn = props !== null && props !== undefined && props.turn !== null && props.turn !== undefined
            ? props.turn.turn
            : undefined
          const [names, setNames] = React.useState(null)
          React.useEffect(() => {
            if (typeof sessionId !== 'string' || sessionId === '' || typeof turn !== 'number') return undefined
            let alive = true
            void (async () => {
              try {
                const response = await requestJson(
                  `${TURN_ROUTE}?session=${encodeURIComponent(sessionId)}&turn=${String(turn)}`,
                  { method: 'GET' },
                )
                if (alive && response !== null && response.ok === true && response.value !== null && typeof response.value === 'object' && Array.isArray(response.value.names)) {
                  setNames(response.value.names)
                }
              } catch (_unreachable) {
                // The badge simply stays absent.
              }
            })()
            return () => {
              alive = false
            }
          }, [sessionId, turn])

          if (!Array.isArray(names) || names.length === 0) return null
          return h(React.Fragment, null, [
            h('style', { key: 'css' }, CSS),
            h('div', { key: 'turn', className: 'dpp-turn' }, [
              h('span', { key: 'icon', className: 'dpp-turn-icon', 'aria-hidden': 'true' }, '🧩'),
              h('span', { key: 'text' }, `${t('turn.prefix')} ${String(names.length)} ${t('turn.unit')}：${names.join('、')}`),
            ]),
          ])
        }

        // -------------------------------------------------------------------
        // Slot registration
        // -------------------------------------------------------------------
        ctx.slots.inject('conversation.input.left', () => ctx.slots.register({
          name: 'conversation.input.left',
          id: 'prompt-mixer-toggle',
          order: 30,
          label: () => t('toggle.label'),
          locale: NS,
        }, Toggle))

        ctx.slots.inject('conversation.input.dock', () => ctx.slots.register({
          name: 'conversation.input.dock',
          id: 'prompt-mixer-dock',
          order: 30,
          locale: NS,
        }, Dock))

        ctx.slots.inject('conversation.chat.turnTail', () => ctx.slots.register({
          name: 'conversation.chat.turnTail',
          id: 'prompt-mixer-turn',
          order: 30,
          locale: NS,
        }, TurnBadge))

        // Keep the map from growing without bound while the page stays open.
        ctx.effect(() => () => {
          stores.clear()
        }, 'prompt-mixer: session stores')
      },
    }
  },
})
