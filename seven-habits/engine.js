(function (global) {
  'use strict'

  var VERSION = 1
  var FALLBACK_COUNT = 15
  var MAX_LOGS = 400
  var KINDS = ['focus', 'review', 'circle', 'note']

  function chapterCount() {
    var list = global.CHAPTERS
    return list && list.length ? list.length : FALLBACK_COUNT
  }

  function pad(value) {
    return value < 10 ? '0' + value : String(value)
  }

  function dateStr(date) {
    var d = date || new Date()
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
  }

  function isObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value)
  }

  function uniqueInts(list, max) {
    var seen = {}
    var out = []
    ;(Array.isArray(list) ? list : []).forEach(function (item) {
      var n = Number(item)
      if (Number.isInteger(n) && n >= 0 && n < max && !seen[n]) {
        seen[n] = true
        out.push(n)
      }
    })
    return out.sort(function (a, b) { return a - b })
  }

  function stringList(value, limit) {
    if (!Array.isArray(value)) return []
    return value.filter(function (item) {
      return typeof item === 'string' && item.trim()
    }).map(function (item) {
      return item.trim().slice(0, 60)
    }).slice(0, limit || 20)
  }

  function createState(now) {
    return {
      version: VERSION,
      startedAt: dateStr(now),
      currentChapter: 0,
      completed: [],
      answers: {},
      reflections: {},
      checklist: {},
      plan: {
        goal: '',
        intention: '',
        question: '',
        anchorTime: '',
        anchorPlace: '',
        cue: '',
        minAction: '',
        disciplines: [],
        motto: ''
      },
      logs: []
    }
  }

  function normalizePlan(raw) {
    var plan = isObject(raw) ? raw : {}
    var goals = ['inout', 'proactive', 'begin', 'first', 'winwin', 'understand', 'synergy', 'sharpen', 'unsure']
    var times = ['morning', 'day', 'evening', 'flexible']
    return {
      goal: goals.indexOf(plan.goal) >= 0 ? plan.goal : '',
      intention: typeof plan.intention === 'string' ? plan.intention.slice(0, 160) : '',
      question: typeof plan.question === 'string' ? plan.question.slice(0, 200) : '',
      anchorTime: times.indexOf(plan.anchorTime) >= 0 ? plan.anchorTime : '',
      anchorPlace: typeof plan.anchorPlace === 'string' ? plan.anchorPlace.slice(0, 80) : '',
      cue: typeof plan.cue === 'string' ? plan.cue.slice(0, 160) : '',
      minAction: typeof plan.minAction === 'string' ? plan.minAction.slice(0, 160) : '',
      disciplines: stringList(plan.disciplines, 3),
      motto: typeof plan.motto === 'string' ? plan.motto.slice(0, 120) : ''
    }
  }

  function normalizeLog(raw) {
    if (!isObject(raw)) return null
    var createdAt = Number(raw.createdAt)
    if (!Number.isFinite(createdAt)) return null
    var kind = KINDS.indexOf(raw.kind) >= 0 ? raw.kind : 'note'
    var title = typeof raw.title === 'string' ? raw.title.trim().slice(0, 40) : ''
    if (!title) return null
    var minutes = Number(raw.minutes)
    return {
      id: typeof raw.id === 'string' ? raw.id : String(createdAt),
      createdAt: createdAt,
      kind: kind,
      title: title,
      minutes: Number.isFinite(minutes) ? Math.min(180, Math.max(0, Math.round(minutes))) : 0,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 600) : ''
    }
  }

  function normalizeState(raw) {
    var total = chapterCount()
    var base = createState()
    if (!isObject(raw)) return base

    var state = createState()
    state.startedAt = typeof raw.startedAt === 'string' && raw.startedAt ? raw.startedAt : base.startedAt
    state.completed = uniqueInts(raw.completed, total)
    state.currentChapter = Number.isInteger(raw.currentChapter)
      ? Math.min(total - 1, Math.max(0, raw.currentChapter))
      : 0
    state.answers = isObject(raw.answers) ? Object.assign({}, raw.answers) : {}
    state.reflections = isObject(raw.reflections) ? Object.assign({}, raw.reflections) : {}
    state.checklist = {}
    if (isObject(raw.checklist)) {
      Object.keys(raw.checklist).forEach(function (key) {
        state.checklist[key] = stringList(raw.checklist[key])
      })
    }
    state.plan = normalizePlan(raw.plan)
    state.logs = (Array.isArray(raw.logs) ? raw.logs : [])
      .map(normalizeLog)
      .filter(Boolean)
      .slice(0, MAX_LOGS)
    return state
  }

  function isChapterDone(state, index) {
    return state.completed.indexOf(index) >= 0
  }

  function isChapterUnlocked(state, index) {
    if (index === 0) return true
    return isChapterDone(state, index - 1)
  }

  function firstIncomplete(state) {
    var total = chapterCount()
    for (var i = 0; i < total; i += 1) {
      if (!isChapterDone(state, i)) return i
    }
    return total - 1
  }

  function getProgress(state) {
    var total = chapterCount()
    var done = state.completed.length
    return {
      done: done,
      total: total,
      percent: Math.round((done / total) * 100),
      nextIndex: firstIncomplete(state),
      courseDone: done >= total
    }
  }

  function setAnswer(state, key, value) {
    state.answers[key] = value
    return state
  }

  function setReflection(state, key, value) {
    state.reflections[key] = String(value || '')
    return state
  }

  function setChecklist(state, key, values) {
    state.checklist[key] = stringList(values)
    return state
  }

  function completeChapter(state, index) {
    var total = chapterCount()
    if (index < 0 || index >= total) {
      return { ok: false, error: '章节不存在', nextIndex: firstIncomplete(state) }
    }
    if (!isChapterUnlocked(state, index)) {
      return { ok: false, error: '先完成上一节', nextIndex: firstIncomplete(state) }
    }
    if (!isChapterDone(state, index)) {
      state.completed = uniqueInts(state.completed.concat([index]), total)
    }
    state.currentChapter = Math.min(total - 1, index + 1)
    return { ok: true, nextIndex: firstIncomplete(state) }
  }

  function addLog(state, entry) {
    var now = Date.now()
    var log = normalizeLog({
      id: String(now) + '-' + Math.random().toString(36).slice(2, 7),
      createdAt: now,
      kind: entry && entry.kind,
      title: entry && entry.title,
      minutes: entry && entry.minutes,
      note: entry && entry.note
    })
    if (!log) return null
    state.logs.unshift(log)
    state.logs = state.logs.slice(0, MAX_LOGS)
    return log
  }

  function deleteLog(state, id) {
    state.logs = state.logs.filter(function (log) {
      return log.id !== id
    })
    return state
  }

  function logStats(state, now) {
    var current = now || Date.now()
    var weekAgo = current - 7 * 24 * 60 * 60 * 1000
    var week = state.logs.filter(function (log) {
      return log.createdAt >= weekAgo
    })
    var focusMinutes = state.logs.reduce(function (sum, log) {
      return sum + (log.minutes || 0)
    }, 0)

    var days = {}
    state.logs.forEach(function (log) {
      days[dateStr(new Date(log.createdAt))] = true
    })
    var streak = 0
    var cursor = new Date(current)
    if (!days[dateStr(cursor)]) cursor.setDate(cursor.getDate() - 1)
    while (days[dateStr(cursor)]) {
      streak += 1
      cursor.setDate(cursor.getDate() - 1)
    }

    return {
      total: state.logs.length,
      week: week.length,
      focus: state.logs.filter(function (log) { return log.kind === 'focus' }).length,
      third: state.logs.filter(function (log) { return log.kind === 'circle' }).length,
      review: state.logs.filter(function (log) { return log.kind === 'review' }).length,
      focusMinutes: focusMinutes,
      streak: streak
    }
  }

  function planText(state) {
    var goals = {
      inout: '由内而外：先换眼光与动机',
      proactive: '习惯一 积极主动：选择与影响圈',
      begin: '习惯二 以终为始：使命与方向',
      first: '习惯三 要事第一：第二象限',
      winwin: '习惯四 双赢思维：成熟与富足',
      understand: '习惯五 知彼解己：先听懂',
      synergy: '习惯六 统合综效：第三选择',
      sharpen: '习惯七 不断更新：四个层面',
      unsure: '还没想好'
    }
    var times = { morning: '晨起', day: '白天', evening: '睡前', flexible: '不固定' }
    var plan = state.plan
    var lines = [
      '我的七个习惯练习计划',
      '我想先练：' + (goals[plan.goal] || '还没想好'),
      '我想成为的样子：' + (plan.intention || '还没填写'),
      '我带着的问题：' + (plan.question || '还没填写'),
      '固定时间：' + (times[plan.anchorTime] || '还没选择'),
      '固定地点：' + (plan.anchorPlace || '还没填写'),
      '提示线索：' + (plan.cue || '还没填写'),
      '这一周先练的三件小事：' + (plan.disciplines.length ? plan.disciplines.join('、') : '还没选择'),
      '最低限度行动：' + (plan.minAction || '还没填写'),
      '提醒自己的一句话：' + (plan.motto || '还没填写'),
      '',
      '高效能人士的七个习惯练习 · 本地生成'
    ]
    return lines.join('\n')
  }

  function exportState(state) {
    return JSON.stringify(state)
  }

  function validateImport(raw) {
    var data = raw
    if (typeof raw === 'string') {
      try {
        data = JSON.parse(raw)
      } catch (error) {
        return { ok: false, error: '不是有效的备份内容' }
      }
    }
    if (!isObject(data)) return { ok: false, error: '备份内容格式不对' }
    if (data.version !== VERSION) return { ok: false, error: '备份版本不匹配' }
    return { ok: true, state: normalizeState(data) }
  }

  global.Engine = {
    VERSION: VERSION,
    chapterCount: chapterCount,
    createState: createState,
    normalizeState: normalizeState,
    dateStr: dateStr,
    isChapterDone: isChapterDone,
    isChapterUnlocked: isChapterUnlocked,
    firstIncomplete: firstIncomplete,
    getProgress: getProgress,
    setAnswer: setAnswer,
    setReflection: setReflection,
    setChecklist: setChecklist,
    completeChapter: completeChapter,
    addLog: addLog,
    deleteLog: deleteLog,
    logStats: logStats,
    planText: planText,
    exportState: exportState,
    validateImport: validateImport
  }
})(window)
