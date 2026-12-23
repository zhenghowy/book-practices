/* 拾级 · 走出创伤与成瘾练习室 —— 交互逻辑
   纯本地：所有答案只写入 localStorage('trauma-addiction.state.v1')，不发起任何网络请求。 */
(function () {
  'use strict'

  var CH = window.TA_CHAPTERS || []
  var PARTS = window.TA_PARTS || []
  var SKILLS = window.TA_SKILLS || []
  var SAFE_IDEAS = window.TA_SAFE_IDEAS || []
  var KEY = 'trauma-addiction.state.v1'
  var TOTAL = CH.length

  /* ---------- 静态资源文案（工具箱 / 着陆方法 / 冲动冲浪引导） ---------- */
  var GROUND_METHODS = [
    { id: 'room', name: '描述房间里的东西', prompts: ['环顾四周，说出你看到的 5 样东西：颜色、形状、数量。', '再看一遍，这次注意它们的材质和光线。', '慢慢地，把看到的一样一样说给自己听。'] },
    { id: 'cat', name: '分类游戏', prompts: ['在心里列举：狗的种类、城市的名字、水果……', '一个接一个，不用求快。', '卡住了就换一类：花、车、乐器、零食。'] },
    { id: 'safe', name: '安全陈述', prompts: ['轻轻说出：我叫……，我现在在哪里，今天是几号。', '再说一遍：此刻，我是安全的。', '如果还慌，继续重复你的名字和今天的日期。'] },
    { id: 'water', name: '冷水 / 热水冲手', prompts: ['去洗手池，让水慢慢冲过手掌。', '注意水的温度、声音、流过皮肤的感觉。', '冲 30 秒，然后把注意力放回呼吸。'] },
    { id: 'heel', name: '脚后跟抵地', prompts: ['双脚踩地，脚后跟用力向下抵住地板。', '感觉小腿和大腿在用力，停 5 秒，再放松。', '重复 3 次，每次放松时注意脚底的感觉。'] },
    { id: 'object', name: '摸随身小物件', prompts: ['摸一摸口袋或身边的一个物件：钥匙、手表、石头。', '注意它的温度、纹理、重量。', '把它握在手里，感受它的形状。'] },
    { id: 'kind', name: '温柔地对自己说一句话', prompts: ['在心里说：我现在很难受，但我正在照顾自己。', '再说一句：这种感觉会过去，我不会一直这样。', '把手放在胸口，感受呼吸的起伏。'] },
    { id: 'place', name: '回想一个安全的地方', prompts: ['想起一个让你安心的地方：真实的或想象的都可以。', '注意那里的颜色、声音、气味。', '在那里待一会儿，再慢慢回到这间屋子。'] },
    { id: 'photo', name: '看照片', prompts: ['看一张你喜欢的人或宠物的照片。', '注意照片里的表情、光线、细节。', '对照片里的它／他说一句想说的话。'] }
  ]

  var URGE_PROMPTS = [
    '冲动像一波浪：它会升起，到达顶点，然后自己落下去。',
    '你不需要现在行动，只需要待在这里，看着它。',
    '注意呼吸：吸气 4 秒，屏息 7 秒，呼气 8 秒；屏息不舒服就自然呼吸。',
    '把注意力放在胸口或肚子起伏的地方。',
    '如果脑子说「就这一次」，对它说：我知道你来了，但我先等一等。',
    '每撑过一分钟，冲动的峰值就会低一点。',
    '你可以想一件等会儿要做的小事：喝杯水、洗把脸、给谁发条消息。',
    '冲动不是命令，它只是一个提议。你可以说不。',
    '感受一下身体：肩膀、下巴、拳头，能不能松一点点？',
    '你已经在这里待了很久了，这本身就是一种胜利。',
    '想一想：十分钟后的你，会感谢现在的你没有跟着冲动走。',
    '把冲动想成天上的云，你只是看着它飘过。',
    '再慢一点呼吸，把呼气拉长一点点。',
    '你不必喜欢这种感觉，只要撑过它。',
    '快结束了。再给冲动打一次分，看看它变了没有。'
  ]

  var CHECK_OPTS = [
    { v: 'safe', t: '今天还算安全', d: '没有立刻的危险，我能照顾自己。' },
    { v: 'shaky', t: '有点不稳，但还撑得住', d: '情绪起伏大、很想做点什么来麻痹自己，但我现在还在。' },
    { v: 'crisis', t: '我现在不安全，可能伤害自己或别人', d: '需要马上有人陪着我，或立刻联系急救 / 热线。' }
  ]

  var BAL_GOALS = [
    { v: 'quit', t: '完全戒除' },
    { v: 'reduce', t: '减少伤害' },
    { v: 'control', t: '控制使用' }
  ]

  var IC = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10.5V20h13v-9.5"/></svg>',
    tool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l2.5 2.5"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v15H7.5A2.5 2.5 0 0 0 5 20.5z"/><path d="M5 20.5A2.5 2.5 0 0 0 7.5 23H19v-5"/></svg>',
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.9 2.9 0 1 1 4.3 2.5c-.9.5-1.5 1-1.5 2"/><circle cx="12" cy="17.2" r=".7" fill="currentColor"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>'
  }

  /* ---------- 小工具 ---------- */
  function esc (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    })
  }
  function $(sel, root) { return (root || document).querySelector(sel) }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)) }
  function pad2 (n) { return (n < 10 ? '0' : '') + n }
  function fmtDate (d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) }
  function todayStr () { return fmtDate(new Date()) }
  function parseDate (s) { var p = String(s).split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])) }
  function trunc (s, n) { s = String(s || ''); return s.length > n ? s.slice(0, n) + '…' : s }
  function findChapter (id) { for (var i = 0; i < CH.length; i++) if (CH[i].id === Number(id)) return CH[i]; return null }
  function partOf (pid) { for (var i = 0; i < PARTS.length; i++) if (PARTS[i].id === pid) return PARTS[i]; return PARTS[0] }
  function findStep (cid, sid) {
    var c = findChapter(cid); if (!c) return null
    for (var i = 0; i < c.steps.length; i++) if (c.steps[i].id === sid) return c.steps[i]
    return null
  }
  function ensureObj (o, k) { if (!o[k] || typeof o[k] !== 'object') o[k] = {}; return o[k] }
  function ensureFields (cid) { if (!state.fields[cid] || typeof state.fields[cid] !== 'object') state.fields[cid] = {}; return state.fields[cid] }
  function fieldValue (cid, fid) { var m = state.fields[cid]; return m ? m[fid] : undefined }
  function fieldOpts (f) {
    return (f.options || []).map(function (o) {
      return (o && typeof o === 'object') ? { v: o.v, t: o.t } : { v: o, t: o }
    })
  }
  function fieldFilled (f, v) {
    if (f.type === 'multi') return Array.isArray(v) && v.length > 0
    if (f.type === 'slider') return typeof v === 'number' && !isNaN(v)
    return typeof v === 'string' && v.trim().length > 0
  }
  function bucketLabel (step, v) {
    for (var i = 0; i < (step.buckets || []).length; i++) if (step.buckets[i].v === v) return step.buckets[i].t
    return v
  }
  function findGroundMethod (id) {
    for (var i = 0; i < GROUND_METHODS.length; i++) if (GROUND_METHODS[i].id === id) return GROUND_METHODS[i]
    return null
  }
  function checkLabel (v) { return v === 'safe' ? '还算安全' : (v === 'shaky' ? '有点不稳，但还撑得住' : '我现在不安全') }

  /* ---------- 状态 ---------- */
  function freshUrge () { return { running: false, finished: false, saved: false, startedAt: 0, before: 5, after: null, timer: null } }
  function freshBalancePlan () { return { unsafeText: '', freq: '', goalType: '', target: '', safe: [], hoursNow: 2, hoursGoal: 1, savedAt: 0 } }
  function freshState () {
    return {
      version: 1,
      fields: {},
      scales: {},
      sorters: {},
      cards: {},
      skills: [],
      matrix: {},
      grounding: null,
      balance: { plan: freshBalancePlan(), logs: [] },
      scenarios: {},
      quiz: {},
      safety: null,
      checkHistory: [],
      urgeLogs: [],
      completed: {},
      read: {},
      last: null,
      endSeen: null
    }
  }
  function normalize (o) {
    var s = freshState()
    if (!o || typeof o !== 'object') return s
    Object.keys(s).forEach(function (k) {
      if (o[k] !== undefined && o[k] !== null) s[k] = o[k]
    })
    if (!s.balance || typeof s.balance !== 'object') s.balance = { plan: freshBalancePlan(), logs: [] }
    var fp = freshBalancePlan()
    if (!s.balance.plan || typeof s.balance.plan !== 'object') s.balance.plan = fp
    Object.keys(fp).forEach(function (k) { if (s.balance.plan[k] === undefined || s.balance.plan[k] === null) s.balance.plan[k] = fp[k] })
    if (!Array.isArray(s.balance.plan.safe)) s.balance.plan.safe = []
    if (!Array.isArray(s.balance.logs)) s.balance.logs = []
    ;['skills', 'checkHistory', 'urgeLogs'].forEach(function (k) { if (!Array.isArray(s[k])) s[k] = [] })
    ;['fields', 'scales', 'sorters', 'cards', 'matrix', 'scenarios', 'quiz', 'completed', 'read'].forEach(function (k) {
      if (!s[k] || typeof s[k] !== 'object') s[k] = {}
    })
    s.version = 1
    return s
  }
  function loadState () {
    try {
      var raw = localStorage.getItem(KEY)
      if (!raw) return freshState()
      return normalize(JSON.parse(raw))
    } catch (e) { return freshState() }
  }
  var state = loadState()

  var ui = {
    openParts: null,
    sortReveal: {},
    grounds: {},
    flash: null,
    skill: null,
    sc: null,
    bal: { logUnsafe: 0, logSafe: [], safeCustom: '' },
    urge: freshUrge(),
    check: { pick: null, note: null },
    pendingImport: null,
    lastRouteKey: null
  }
  var route = { name: 'home' }

  var saveTimer = null
  function save () {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch (e) { /* 隐私模式或配额满：静默失败 */ }
  }
  function saveSoon () {
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(function () { saveTimer = null; save() }, 250)
  }

  var toastTimer = null
  function toast (msg) {
    var el = document.getElementById('toast'); if (!el) return
    el.textContent = msg
    el.classList.add('show')
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(function () { el.classList.remove('show') }, 2300)
  }

  /* ---------- 完成判定 ---------- */
  function knownCount () {
    var n = 0, m = state.cards || {}
    Object.keys(m).forEach(function (k) { if (m[k] === 'known') n++ })
    return n
  }
  function doneScenarioCount (step) {
    var st = state.scenarios || {}
    return step.scenarios.filter(function (sc) {
      var r = st[sc.id]
      return !!(r && r.done && String(r.q2 || '').trim())
    }).length
  }
  function quizStats (step) {
    var q = state.quiz || {}, ans = 0, ok = 0
    step.items.forEach(function (it) {
      if (typeof q[it.id] === 'boolean') { ans++; if (q[it.id] === it.a) ok++ }
    })
    return { ans: ans, ok: ok }
  }
  function matrixRowDone (r) { return !!(r && (r.br || r.bk || r.gr || r.gk)) }
  function matrixDoneCount (step) {
    var m = state.matrix[step.id] || {}
    return step.rows.filter(function (r) { return matrixRowDone(m[r.id]) }).length
  }
  function formFilledCount (cid, step) {
    var n = 0
    step.fields.forEach(function (f) { if (fieldFilled(f, fieldValue(cid, f.id))) n++ })
    return n
  }
  function stepDone (c, step) {
    if (!c || !step) return false
    var m, i
    switch (step.type) {
      case 'form':
        return formFilledCount(c.id, step) >= (step.minFilled || 1)
      case 'scale':
        m = state.scales[step.id] || {}
        for (i = 0; i < step.items.length; i++) if (m[step.items[i].id] === undefined || m[step.items[i].id] === null) return false
        return true
      case 'sorter':
        m = state.sorters[step.id] || {}
        for (i = 0; i < step.items.length; i++) if (!m[step.items[i].id]) return false
        return true
      case 'cards':
        return knownCount() >= (step.minRated || 12)
      case 'skills':
        return state.skills.length >= (step.min || 3)
      case 'matrix':
        return matrixDoneCount(step) >= step.rows.length
      case 'grounding':
        return !!(state.grounding && state.grounding.done)
      case 'balance':
        return !!(state.balance.plan && state.balance.plan.savedAt)
      case 'scenario':
        return doneScenarioCount(step) >= (step.min || 1)
      case 'quizset':
        m = state.quiz || {}
        for (i = 0; i < step.items.length; i++) if (typeof m[step.items[i].id] !== 'boolean') return false
        return true
    }
    return false
  }
  function chapterDone (c) {
    if (!c) return false
    for (var i = 0; i < c.steps.length; i++) if (!stepDone(c, c.steps[i])) return false
    return true
  }
  function completedCount () {
    var n = 0
    CH.forEach(function (c) { if (chapterDone(c)) n++ })
    return n
  }
  function syncCompleted () {
    var newly = []
    CH.forEach(function (c) {
      var d = chapterDone(c)
      if (d && !state.completed[c.id]) { state.completed[c.id] = Date.now(); newly.push(c.id) }
      else if (!d && state.completed[c.id]) { delete state.completed[c.id] }
    })
    return newly
  }
  function nextChapterId () {
    if (state.last && state.last.cid) {
      var lc = findChapter(state.last.cid)
      if (lc && !chapterDone(lc)) return lc.id
    }
    for (var i = 0; i < CH.length; i++) if (!chapterDone(CH[i])) return CH[i].id
    return 1
  }

  /* ---------- 量表计分 ---------- */
  function scaleResult (step, m) {
    var vals = step.options.map(function (o) { return o.v })
    var minV = Math.min.apply(null, vals), maxV = Math.max.apply(null, vals)
    var score = 0
    step.items.forEach(function (it) {
      var v = m[it.id]
      if (v === undefined || v === null) return
      if (it.rev) v = (minV + maxV) - v
      score += v
    })
    var band = step.bands[step.bands.length - 1]
    for (var i = 0; i < step.bands.length; i++) { if (score <= step.bands[i].max) { band = step.bands[i]; break } }
    return { score: score, band: band }
  }
  function scaleAnswered (step, m) {
    var n = 0
    step.items.forEach(function (it) { if (m[it.id] !== undefined && m[it.id] !== null) n++ })
    return n
  }

  /* ---------- 着陆 ---------- */
  function groundState (key) {
    var g = ui.grounds[key]
    if (!g) {
      var last = state.grounding
      g = ui.grounds[key] = {
        before: 5, after: null, methods: (last && Array.isArray(last.methods)) ? last.methods.slice(0, 4) : [],
        running: false, finished: false, saved: false, startedAt: 0, timer: null, prompts: [], secs: 60
      }
    }
    return g
  }
  function groundPrompts (methods) {
    var out = []
    methods.forEach(function (id) {
      var m = findGroundMethod(id)
      if (m) m.prompts.forEach(function (p) { out.push(p) })
    })
    if (!out.length) out.push('注意你的呼吸，慢慢把注意力放回此刻。')
    return out
  }
  function groundDelta (now) {
    var d = now.after - now.before
    if (d < 0) return '下降了 ' + (-d) + ' 分'
    if (d > 0) return '上升了 ' + d + ' 分'
    return '分数没有变化'
  }
  function stopAllTimers () {
    Object.keys(ui.grounds || {}).forEach(function (k) {
      var g = ui.grounds[k]
      if (g.timer) { clearInterval(g.timer); g.timer = null }
      g.running = false; g.finished = false
    })
    if (ui.urge) {
      if (ui.urge.timer) { clearInterval(ui.urge.timer); ui.urge.timer = null }
      ui.urge.running = false; ui.urge.finished = false
    }
  }

  /* ---------- 完成后入群卡片 ---------- */
  function wechatJoinCard () {
    return '' +
      '<div class="wechat-join" data-wechat-join>' +
      '<img class="wechat-join-qr" src="../assets/wechat-qr.png" alt="微信二维码" width="118" height="118" loading="lazy">' +
      '<div class="wechat-join-copy">' +
      '<strong>加微信好友<br>入群交流</strong>' +
      '<span>扫码添加，和一起练习的人交流心得、互相督促。</span>' +
      '</div>' +
      '</div>'
  }
  function endBlockHTML () {
    return '<div class="end-card">' +
      '<div class="end-kicker">35 章 · 全部完成</div>' +
      '<div class="end-title">这条路，你一步步走完了。</div>' +
      wechatJoinCard() +
      '</div>'
  }
  function showEndModal () {
    showModal('<h2>35 章练习全部完成</h2><p>这条路你走完了。这些练习会一直留在这台设备里，随时可以回来重看；如果某天又觉得不太稳，也可以从任何一章重新开始。</p>' + wechatJoinCard() + '<div class="modal-actions"><button type="button" class="btn btn-primary" data-act="modal-close">好，收下</button></div>')
  }

  /* ---------- 弹窗 / 求助 ---------- */
  function showModal (html) {
    var root = document.getElementById('modal-root')
    if (!root) return
    root.innerHTML = '<div class="modal-back" data-act="modal-back"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>'
    document.documentElement.style.overflow = 'hidden'
  }
  function closeModal () {
    var root = document.getElementById('modal-root')
    if (root) root.innerHTML = ''
    document.documentElement.style.overflow = ''
  }
  function crisisBoxHTML () {
    return '<div class="crisis-box"><strong>现在先做这几件事</strong>' +
      '1. 如果你身边有人，直接对他说：「我现在可能需要帮助。」不要独自待着。<br>' +
      '2. 拨打 120 或 110，或请人陪你去最近的医院急诊。<br>' +
      '3. 24 小时心理援助热线（请以当地最新公布为准）：北京心理危机研究与干预中心 010-82951332；希望 24 热线 400-161-9995。<br>' +
      '4. 如果你在喝酒或服镇静类药物，不要独自硬停——突然戒断可能危险，请让医生帮你。<br>' +
      '5. 把能伤害自己或别人的东西先放到够不着的地方。</div>'
  }
  function callBoxHTML () {
    return '<div class="crisis-box" style="background:var(--primary-soft);border-color:var(--primary-line);color:var(--primary-2)"><strong>现在就拨出去</strong>' +
      '只说一句也可以：「我现在不太好，你能陪我一会儿吗？」<br>如果不知道打给谁：可以打上面的热线，或者发给一个你信得过的人。把手机放在手边，不要一个人待着。</div>'
  }
  function promiseBoxHTML () {
    return '<div class="crisis-box"><strong>想报复的念头，不代表你一定会去做</strong>' +
      '但此刻情绪很烫，先别做任何决定。现在可以：给一个信得过的人打电话，说「我现在很气，能不能陪我聊聊」；离开让你愤怒的地方；把拳头松开，用冷水冲一下手；或者拨打 010-82951332 / 400-161-9995 聊几句。<br>如果你担心自己真的会伤害谁，请立即拨打 110 或 120，并告诉身边的人。</div>'
  }
  function openCrisis (expandRisk) {
    var opts = [
      { v: 'risk', t: '我可能有伤害自己或别人的危险', d: '请立刻拨打 120 / 110，或让身边的人陪你去最近的急诊', crisis: true, mark: '!' },
      { v: 'ground', t: '我想先做一轮 60 秒着陆', d: '把注意力带回此刻、这里', mark: '◌' },
      { v: 'call', t: '我想打电话给一个信任的人', d: '不知道说什么也没关系', mark: '☎' },
      { v: 'tool', t: '我想去「冲动驾驭」待一会儿', d: '跟着呼吸，等这波浪过去', mark: '≈' },
      { v: 'help', t: '我想看看这本书和热线怎么帮我', d: '求助页：热线、戒断提醒、怎么找咨询师', mark: '?' }
    ]
    var html = '<h2>你现在最需要什么？</h2><p>不用解释太多，选一个离你最近的。你随时可以关掉这个窗口。</p><div class="check-options">' +
      opts.map(function (o) {
        return '<button type="button" class="check-opt' + (o.crisis ? ' crisis' : '') + '" data-act="crisis-pick" data-v="' + o.v + '"><span class="co-mark">' + o.mark + '</span><span><strong>' + esc(o.t) + '</strong><small>' + esc(o.d) + '</small></span></button>'
      }).join('') +
      '</div><div id="crisis-extra">' + (expandRisk ? crisisBoxHTML() : '') + '</div>' +
      '<div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">先关掉</button><a class="btn btn-soft" href="#/help" data-act="go-help">打开求助页</a></div>'
    showModal(html)
    document.documentElement.style.overflow = 'hidden'
  }

  /* ================================================================
     步骤渲染
     ================================================================ */

  function renderField (cid, f, idx) {
    var v = fieldValue(cid, f.id)
    var head = '<label class="field-label"><span class="q-no">' + (idx + 1) + '.</span>' + esc(f.label) + (f.opt ? '<span class="opt-tag">可留空</span>' : '') + '</label>'
    var hint = f.ph ? '<div class="field-hint">' + esc(f.ph) + '</div>' : ''
    if (f.type === 'single') {
      var o = fieldOpts(f)
      return '<div class="field">' + head + '<div class="chips">' + o.map(function (x) {
        return '<button type="button" class="opt' + (v === x.v ? ' selected' : '') + '" data-act="field-single" data-f="' + esc(f.id) + '" data-v="' + esc(x.v) + '">' + esc(x.t) + '</button>'
      }).join('') + '</div>' + hint + '</div>'
    }
    if (f.type === 'multi') {
      var oo = fieldOpts(f)
      var arr = Array.isArray(v) ? v : []
      var h2 = (f.max ? '最多选 ' + f.max + ' 项' + (f.ph ? ' · ' : '') : '') + (f.ph || '')
      return '<div class="field">' + head + '<div class="chips">' + oo.map(function (x) {
        return '<button type="button" class="opt multi' + (arr.indexOf(x.v) >= 0 ? ' selected' : '') + '" data-act="field-multi" data-f="' + esc(f.id) + '" data-v="' + esc(x.v) + '">' + esc(x.t) + '</button>'
      }).join('') + '</div>' + (h2 ? '<div class="field-hint">' + esc(h2) + '</div>' : '') + '</div>'
    }
    if (f.type === 'slider') {
      var min = (typeof f.min === 'number') ? f.min : 0
      var max = (typeof f.max === 'number') ? f.max : 10
      var val = (typeof v === 'number') ? v : min
      return '<div class="field">' + head + '<div class="slider-row"><input type="range" min="' + min + '" max="' + max + '" step="1" value="' + val + '" data-in="field" data-f="' + esc(f.id) + '" data-slider="1" aria-label="' + esc(f.label) + '"><span class="slider-val">' + val + ' ' + esc(f.unit || '') + '</span></div>' + hint + '</div>'
    }
    if (f.type === 'area') {
      return '<div class="field">' + head + '<textarea class="textarea" rows="3" data-in="field" data-f="' + esc(f.id) + '" placeholder="' + esc(f.ph || '') + '">' + esc(v || '') + '</textarea>' + hint + '</div>'
    }
    return '<div class="field">' + head + '<input class="input" type="text" data-in="field" data-f="' + esc(f.id) + '" value="' + esc(v || '') + '" placeholder="' + esc(f.ph || '') + '">' + hint + '</div>'
  }

  function formFootText (cid, step) {
    if (!step.minFilled) return '写多少都可以，所有回答只保存在这台设备上。'
    return '至少填写 ' + step.minFilled + ' 项即可标记完成（现在已填 ' + formFilledCount(cid, step) + ' 项）。写多少都可以，所有回答只保存在这台设备上。'
  }
  function renderForm (c, step) {
    var h = '<div class="step-body">' + step.fields.map(function (f, i) { return renderField(c.id, f, i) }).join('') + '</div>'
    if (step.id === 'c29-form') {
      if (fieldValue(c.id, 'risk') === 'yes') h += crisisBoxHTML()
      else if (fieldValue(c.id, 'promise') === 'no') h += promiseBoxHTML()
    }
    h += '<div class="field-hint" style="margin-top:12px" data-fill-hint>' + esc(formFootText(c.id, step)) + '</div>'
    return h
  }

  function renderScale (c, step) {
    var m = state.scales[step.id] || {}
    var opts = step.options
    var items = step.items.map(function (it, i) {
      return '<div class="scale-item"><div class="scale-q"><span class="sq-no">' + (i + 1) + '.</span>' + esc(it.t) + '</div><div class="scale-opts">' +
        opts.map(function (o) {
          return '<button type="button" class="scale-pill' + (m[it.id] === o.v ? ' on' : '') + '" data-act="scale-pill" data-s="' + step.id + '" data-i="' + esc(it.id) + '" data-v="' + o.v + '">' + esc(o.t) + '</button>'
        }).join('') + '</div></div>'
    }).join('')
    var answered = scaleAnswered(step, m)
    var box
    if (answered === step.items.length) {
      var r = scaleResult(step, m)
      box = '<div class="score-box"><div class="sb-top"><span class="sb-score">' + r.score + '</span><span class="sb-band">分 · ' + esc(r.band.label) + '</span></div><div class="sb-text">' + esc(r.band.text) + '</div>' +
        (step.afterNote ? '<div class="sb-note">' + esc(step.afterNote) + '</div>' : '') + '</div>'
    } else {
      box = '<div class="score-box"><div class="sb-pending">已答 ' + answered + ' / ' + step.items.length + ' 题。全部答完后会自动显示分数与说明。</div></div>'
    }
    return '<div class="step-body">' + items + '</div>' + box
  }

  function renderSorter (c, step) {
    var m = state.sorters[step.id] || {}
    var defs = step.buckets || []
    var rows = step.items.map(function (it, i) {
      return '<div class="sorter-row"><div class="sorter-text"><span class="st-no">' + (i + 1) + '.</span>' + esc(it.t) + '</div><div class="seg">' +
        defs.map(function (b) {
          return '<button type="button" class="' + (m[it.id] === b.v ? 'on' : '') + '" data-act="seg" data-s="' + step.id + '" data-i="' + esc(it.id) + '" data-val="' + esc(b.v) + '">' + esc(b.t) + '</button>'
        }).join('') + '</div></div>'
    }).join('')
    var answered = 0, correct = 0
    step.items.forEach(function (it) { if (m[it.id]) { answered++; if (m[it.id] === it.key) correct++ } })
    var revealed = !!ui.sortReveal[step.id]
    var h = '<div class="step-body">' + rows + '</div>'
    h += '<div class="sorter-reveal"><button type="button" class="btn btn-soft btn-sm" data-act="sort-reveal" data-s="' + step.id + '">' + (revealed ? '收起对照' : '对一对答案') + '</button> <span class="field-hint" style="margin-left:8px">已标注 ' + answered + ' / ' + step.items.length + ' 条</span></div>'
    if (revealed) {
      var review = step.items.map(function (it, i) {
        var mine = m[it.id]
        var keyLabel = bucketLabel(step, it.key)
        var ok = mine === it.key
        var line
        if (!mine) {
          line = '<div class="rv"><strong>第 ' + (i + 1) + ' 条</strong>（还没标注）：参考「' + esc(keyLabel) + '」—— ' + esc(it.why) + '</div>'
        } else if (ok) {
          line = '<div class="rv"><strong>第 ' + (i + 1) + ' 条</strong> 你标了「' + esc(bucketLabel(step, mine)) + '」 ✓ 参考也是「' + esc(keyLabel) + '」。' + esc(it.why) + '</div>'
        } else {
          line = '<div class="rv wrong"><strong>第 ' + (i + 1) + ' 条</strong> 你标了「' + esc(bucketLabel(step, mine)) + '」，参考是「' + esc(keyLabel) + '」。' + esc(it.why) + '</div>'
        }
        return line
      }).join('')
      h += '<div class="sorter-result"><div class="sr-line"><span class="sr-tag ' + (answered && correct === answered ? 'safe' : '') + '">对照</span><div>你已标注 ' + answered + ' / ' + step.items.length + ' 条，其中答对 ' + correct + ' 条。' + esc(step.revealNote || '') + '</div></div><div class="sr-review">' + review + '</div></div>'
    }
    return h
  }

  function renderCards (c, step) {
    if (!ui.flash) ui.flash = { deck: 0, idx: 0, flipped: false }
    var fs = ui.flash
    var decks = step.decks
    if (fs.deck >= decks.length) fs.deck = 0
    var deck = decks[fs.deck]
    var cards = deck.cards
    if (fs.idx >= cards.length) fs.idx = 0
    if (fs.idx < 0) fs.idx = cards.length - 1
    var card = cards[fs.idx]
    var key = fs.deck + ':' + fs.idx
    var rated = state.cards[key]
    var known = knownCount()
    var total = decks.reduce(function (n, d) { return n + d.cards.length }, 0)
    var deckKnown = 0
    for (var i = 0; i < cards.length; i++) if (state.cards[fs.deck + ':' + i] === 'known') deckKnown++
    var tabs = decks.map(function (d, i) {
      return '<button type="button" class="deck-tab' + (i === fs.deck ? ' on' : '') + '" data-act="deck-tab" data-deck="' + i + '">' + esc(d.name) + '</button>'
    }).join('')
    var h = '<div class="deck-tabs">' + tabs + '</div>'
    h += '<div class="flash-wrap"><div class="flash-hint">' + esc(deck.name) + ' · 第 ' + (fs.idx + 1) + ' / ' + cards.length + ' 张' + (rated ? ' · 已标记「' + (rated === 'known' ? '记住了' : '再练') + '」' : '') + '</div>' +
      '<div class="flash-term">' + esc(card.t) + '</div><div class="flash-en">' + esc(card.en || '') + '</div>' +
      (fs.flipped ? '<div class="flash-def">' + esc(card.d) + '</div>' : '<div class="flash-hint">先在心里说说你的理解，再翻面看参考。</div>') + '</div>'
    h += '<div class="flash-actions">' +
      (fs.flipped
        ? '<button type="button" class="btn btn-primary btn-sm" data-act="flash-rate" data-r="known">记住了</button><button type="button" class="btn btn-soft btn-sm" data-act="flash-rate" data-r="later">再练</button><button type="button" class="btn btn-ghost btn-sm" data-act="flash-flip">收起</button>'
        : '<button type="button" class="btn btn-primary btn-sm" data-act="flash-flip">翻面看参考</button>') +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="flash-nav" data-d="-1">上一张</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="flash-nav" data-d="1">下一张</button></div>'
    h += '<div class="flash-progress"><span>' + esc(deck.name) + ' 已弄懂 ' + deckKnown + ' 张 · 两套共弄懂 <strong>' + known + '</strong> / ' + total + ' 张（至少 ' + step.minRated + ' 张）</span><div class="bar"><i style="width:' + Math.min(100, Math.round(known / step.minRated * 100)) + '%"></i></div></div>'
    return h
  }

  function filteredSkills () {
    var cat = ui.skill.cat, q = String(ui.skill.q || '').trim().toLowerCase()
    return SKILLS.filter(function (s) {
      if (cat !== '全部' && s.cat !== cat) return false
      if (!q) return true
      return (s.name + ' ' + s.text + ' ' + s.cat).toLowerCase().indexOf(q) >= 0
    })
  }
  function skillsGridHTML () {
    var list = filteredSkills()
    if (!list.length) return '<div class="hb-empty">没有找到匹配的技能，换个词或者切回「全部」。</div>'
    return list.map(function (s) {
      var on = state.skills.indexOf(s.id) >= 0
      return '<button type="button" class="skill' + (on ? ' on' : '') + '" data-act="skill-toggle" data-id="' + s.id + '"><span class="sk-star">★</span><span class="sk-body"><strong>' + esc(s.name) + '<span class="sk-cat">' + esc(s.cat) + '</span></strong><small>' + esc(s.text) + '</small></span></button>'
    }).join('')
  }
  function skillCountHTML (step) {
    var n = state.skills.length
    var max = step && step.min ? step.min : 3
    return '已收藏 <strong>' + n + '</strong> 张' + (n >= max ? '（已达标）' : '（至少收藏 ' + max + ' 张）') + '。收藏的技能会出现在「练习手册」里。'
  }

  function renderSkills (c, step) {
    if (!ui.skill) ui.skill = { cat: '全部', q: '', drawn: null }
    var cats = ['全部']
    SKILLS.forEach(function (s) { if (cats.indexOf(s.cat) < 0) cats.push(s.cat) })
    var drawn = null
    if (ui.skill.drawn) { for (var i = 0; i < SKILLS.length; i++) if (SKILLS[i].id === ui.skill.drawn) drawn = SKILLS[i] }
    var h = '<div class="toolbar"><input class="search" type="search" placeholder="搜索技能，比如：呼吸、边界、睡眠…" data-in="skill-q" value="' + esc(ui.skill.q) + '" aria-label="搜索技能">' +
      cats.map(function (ct) {
        return '<button type="button" class="filter' + (ui.skill.cat === ct ? ' on' : '') + '" data-act="skill-cat" data-cat="' + esc(ct) + '">' + esc(ct) + '</button>'
      }).join('') + '</div>'
    h += '<div class="toolbar"><button type="button" class="btn btn-warm btn-sm" data-act="skill-draw">给我抽一张</button></div>'
    if (drawn) {
      h += '<div class="drawn-card"><strong>' + esc(drawn.name) + ' <span class="sk-cat">' + esc(drawn.cat) + '</span></strong>' + esc(drawn.text) + '</div>'
    }
    h += '<div class="skills-grid" data-skills-grid>' + skillsGridHTML() + '</div>'
    h += '<div class="skill-count" data-skill-count>' + skillCountHTML(step) + '</div>'
    return h
  }

  function renderMatrix (c, step) {
    var m = state.matrix[step.id] || {}
    function cell (r, k, rs) {
      var pre = k === 'good' ? 'g' : 'b'
      return '<div class="mx-cell' + (k === 'good' ? ' good' : '') + '"><div class="mx-text">' + esc(r[k]) + '</div><div class="mx-btns">' +
        '<button type="button" class="mx-toggle' + (rs[pre + 'r'] ? ' on' : '') + '" data-act="mx" data-r="' + r.id + '" data-c="' + k + '" data-k="recv">小时候接收过</button>' +
        '<button type="button" class="mx-toggle keep' + (rs[pre + 'k'] ? ' on' : '') + '" data-act="mx" data-r="' + r.id + '" data-c="' + k + '" data-k="keep">现在保留</button>' +
        '</div></div>'
    }
    var rows = step.rows.map(function (r) {
      var rs = m[r.id] || {}
      return '<div class="mx-row">' + cell(r, 'bad', rs) + cell(r, 'good', rs) + '</div>'
    }).join('')
    var done = matrixDoneCount(step)
    return '<div class="step-body"><div class="mx-legend"><span>左边／右边是你小时候可能接收到的信息</span><span>每张卡片可勾选「小时候接收过」和「现在保留」</span></div>' + rows +
      '<div class="field-hint">已处理 ' + done + ' / ' + step.rows.length + ' 行；每行至少做一个选择，这一节就算完成。现在保留什么，由你决定。</div></div>'
  }

  function renderGrounding (key) {
    var g = groundState(key)
    var now = state.grounding
    var h = ''
    h += '<div class="rate-block"><div class="rb-label">练习前：此刻的痛苦 / 不安有多强？（0—10）</div><div class="rate-scale"><input type="range" min="0" max="10" step="1" value="' + g.before + '" data-in="ground" data-uk="' + key + '" data-which="before" aria-label="练习前打分"><output>' + g.before + '</output></div></div>'
    h += '<div class="g-group-title">选 2—4 种你愿意试的着陆方法（已选 ' + g.methods.length + ' 种）</div><div class="chips">' +
      GROUND_METHODS.map(function (m) {
        return '<button type="button" class="opt multi' + (g.methods.indexOf(m.id) >= 0 ? ' selected' : '') + '" data-act="ground-method" data-uk="' + key + '" data-v="' + m.id + '">' + esc(m.name) + '</button>'
      }).join('') + '</div>'
    if (g.running) {
      var secs = g.secs || 60
      h += '<div class="g-stage" data-uk="' + key + '"><div class="g-count">' + secs + '</div><div class="g-prompt">' + esc((g.prompts || [])[0] || '注意你的呼吸。') + '</div><button type="button" class="btn btn-sm" data-act="ground-stop" data-uk="' + key + '">提前结束</button></div>'
    } else if (g.finished && !g.saved) {
      var av = (typeof g.after === 'number') ? g.after : g.before
      h += '<div class="rate-block"><div class="rb-label">练习后：现在的痛苦 / 不安有多强？（0—10）</div><div class="rate-scale"><input type="range" min="0" max="10" step="1" value="' + av + '" data-in="ground" data-uk="' + key + '" data-which="after" aria-label="练习后打分"><output>' + av + '</output></div></div>'
      h += '<div class="cf-actions"><button type="button" class="btn btn-primary" data-act="ground-save" data-uk="' + key + '">保存这次练习</button><button type="button" class="btn btn-ghost" data-act="ground-reset" data-uk="' + key + '">再来一轮</button></div>'
    } else {
      h += '<div class="cf-actions"><button type="button" class="btn btn-primary" data-act="ground-start" data-uk="' + key + '">' + (g.methods.length < 2 ? '先选至少 2 种方法' : '开始 60 秒着陆') + '</button></div>'
    }
    if (now && now.done) {
      h += '<div class="g-result"><strong>最近一次：</strong>练习前 ' + now.before + ' 分 → 练习后 ' + now.after + ' 分（' + groundDelta(now) + '）。' +
        (now.methods && now.methods.length ? '用了：' + now.methods.map(function (id) { var mm = findGroundMethod(id); return mm ? mm.name : id }).join('、') + '。' : '') + '</div>'
    }
    return h
  }

  function balStats () {
    var logs = state.balance.logs || []
    var cutoff = new Date(); cutoff.setHours(0, 0, 0, 0); cutoff.setDate(cutoff.getDate() - 6)
    var u = 0, s = 0
    logs.forEach(function (l) {
      var d = parseDate(l.date)
      if (d && d >= cutoff) { u += Number(l.unsafe) || 0; if (Array.isArray(l.safe)) s += l.safe.length }
    })
    var set = {}
    logs.forEach(function (l) { set[l.date] = true })
    var streak = 0
    var d0 = new Date(); d0.setHours(0, 0, 0, 0)
    if (!set[fmtDate(d0)]) d0.setDate(d0.getDate() - 1)
    while (set[fmtDate(d0)]) { streak++; d0.setDate(d0.getDate() - 1) }
    var pct = (u + s === 0) ? 50 : Math.round(s / (u + s) * 100)
    pct = Math.max(4, Math.min(96, pct))
    return { unsafe7: u, safe7: s, streak: streak, pct: pct }
  }

  function renderBalance () {
    var plan = state.balance.plan
    var logs = state.balance.logs || []
    var st = balStats()
    var h = ''
    /* 第一步 */
    h += '<div class="bal-card"><div class="bal-step-no">第一步</div><h3>减少一项不安全行为</h3>' +
      '<p class="bal-help">挑一个具体、可观察的行为（比如：下班后一个人喝到醉；深夜刷短视频到三点；周末赌到天亮）。再定一个目标类型。选「控制使用」时，建议先完成 30 天的完整戒除，再尝试控制。</p>' +
      '<div class="field"><label class="field-label">我想减少的不安全行为</label><input class="input" type="text" data-in="bal" data-k="unsafeText" value="' + esc(plan.unsafeText) + '" placeholder="越具体越好，比如：睡前刷手机超过 1 小时"></div>' +
      '<div class="field"><label class="field-label">现在大概多久一次 / 多少量</label><input class="input" type="text" data-in="bal" data-k="freq" value="' + esc(plan.freq) + '" placeholder="比如：几乎每晚；每周 3 次，每次半瓶"></div>' +
      '<div class="field"><label class="field-label">我的目标类型</label><div class="chips">' +
      BAL_GOALS.map(function (g) { return '<button type="button" class="opt' + (plan.goalType === g.v ? ' selected' : '') + '" data-act="bal-goal" data-v="' + g.v + '">' + esc(g.t) + '</button>' }).join('') +
      '</div>' + (plan.goalType === 'control' ? '<div class="field-hint">你选了「控制使用」：书里建议先连续 30 天完全戒除，再尝试控制，成功的机会更高。可以把这 30 天当作一个实验。</div>' : '') + '</div>' +
      '<div class="field"><label class="field-label">我的目标（补全这句话）</label><input class="input" type="text" data-in="bal" data-k="target" value="' + esc(plan.target) + '" placeholder="我想把____减少到____"></div></div>'
    /* 第二步 */
    h += '<div class="bal-card"><div class="bal-step-no">第二步</div><h3>增加安全行为</h3>' +
      '<p class="bal-help">从下面挑出你愿意做的安全活动（至少 2 件）。它们不是任务，而是当你想伸手去够不安全行为时，可以先去拿的东西。</p>' +
      '<div class="chips">' + SAFE_IDEAS.concat(plan.safe.filter(function (a) { return SAFE_IDEAS.indexOf(a) < 0 })).map(function (a) {
        return '<button type="button" class="opt multi' + (plan.safe.indexOf(a) >= 0 ? ' selected' : '') + '" data-act="bal-safe" data-v="' + esc(a) + '">' + esc(a) + '</button>'
      }).join('') + '</div>' +
      '<div class="field" style="margin-top:12px"><label class="field-label">也可以写自己的</label><div class="slider-row"><input class="input" type="text" data-in="bal" data-k="safeCustom" value="' + esc(ui.bal.safeCustom || '') + '" placeholder="比如：每天晚饭后下楼走一圈"><button type="button" class="btn btn-soft btn-sm" data-act="bal-add-safe">加上</button></div></div>' +
      '<div class="field"><label class="field-label">现在每天大约花几个小时在「不安全行为」上？</label><div class="slider-row"><input type="range" min="0" max="12" step="1" value="' + plan.hoursNow + '" data-in="bal" data-k="hoursNow" data-range="1" aria-label="现在每天花在不安全行为上的小时数"><span class="slider-val" data-bal-val="hoursNow">' + plan.hoursNow + ' 小时</span></div></div>' +
      '<div class="field"><label class="field-label">希望每天花多少时间在「安全行为」上？</label><div class="slider-row"><input type="range" min="0" max="8" step="1" value="' + plan.hoursGoal + '" data-in="bal" data-k="hoursGoal" data-range="1" aria-label="希望每天花在安全行为上的小时数"><span class="slider-val" data-bal-val="hoursGoal">' + plan.hoursGoal + ' 小时</span></div></div>' +
      '<div class="bal-stats"><span>已选安全行为 <strong>' + plan.safe.length + '</strong> 项</span></div>' +
      '<div class="cf-actions" style="margin-top:14px"><button type="button" class="btn btn-primary" data-act="bal-save">' + (plan.savedAt ? '更新计划' : '保存计划') + '</button>' +
      (plan.savedAt ? '<span class="field-hint" style="margin-left:10px">计划已保存，随时可以修改。</span>' : '') + '</div></div>'
    /* 天平可视化 */
    h += '<div class="bal-visual"><div class="bal-track"><div class="bal-marker" style="left:' + st.pct + '%"></div></div>' +
      '<div class="bal-labels"><span>不安全行为</span><span>安全行为</span></div>' +
      '<div class="bal-stats"><span>本周不安全 <strong>' + st.unsafe7 + '</strong> 次</span><span>本周安全 <strong>' + st.safe7 + '</strong> 项</span><span>连续记录 <strong>' + st.streak + '</strong> 天</span></div></div>'
    /* 第三步 */
    h += '<div class="bal-card"><div class="bal-step-no">第三步</div><h3>今天的记录（' + todayStr() + '）</h3>' +
      '<p class="bal-help">每天花半分钟记一笔：今天做了几次不安全行为，做了哪些安全行为。同一天再记一次会覆盖当天记录。</p>' +
      '<div class="field"><label class="field-label">今天做了几次不安全行为？</label><div class="slider-row"><input type="range" min="0" max="10" step="1" value="' + ui.bal.logUnsafe + '" data-in="bal" data-k="logUnsafe" data-range="1" aria-label="今天不安全行为次数"><span class="slider-val" data-bal-val="logUnsafe">' + ui.bal.logUnsafe + ' 次</span></div></div>' +
      '<div class="field"><label class="field-label">今天做了哪些安全行为？</label>' +
      (plan.safe.length
        ? '<div class="chips">' + plan.safe.map(function (a) {
          return '<button type="button" class="opt multi' + (ui.bal.logSafe.indexOf(a) >= 0 ? ' selected' : '') + '" data-act="bal-log-safe" data-v="' + esc(a) + '">' + esc(a) + '</button>'
        }).join('') + '</div>'
        : '<div class="field-hint">先在上面第二步里选几项安全行为并保存计划，这里就能勾选了。</div>') + '</div>' +
      '<button type="button" class="btn btn-primary" data-act="bal-log">记录今天</button>'
    var sorted = logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : (a.date > b.date ? -1 : 0) })
    h += sorted.length
      ? '<div class="log-list">' + sorted.slice(0, 14).map(function (l) {
        return '<div class="log-item"><time>' + esc(l.date) + '</time><span class="lg-unsafe">不安全 ' + (Number(l.unsafe) || 0) + ' 次</span><span class="lg-safe">安全 ' + (l.safe && l.safe.length ? esc(l.safe.join('、')) : '0 项') + '</span></div>'
      }).join('') + '</div>'
      : '<div class="hb-empty">还没有记录。先保存计划，然后从今天开始记第一笔。</div>'
    h += '</div>'
    return h
  }

  function renderScenario (c, step) {
    if (!ui.sc) ui.sc = { pick: null }
    var st = state.scenarios || {}
    var pick = ui.sc.pick
    var exists = false
    step.scenarios.forEach(function (s) { if (s.id === pick) exists = true })
    if (!exists) {
      var nd = null
      step.scenarios.forEach(function (s) { if (!nd && !(st[s.id] && st[s.id].done)) nd = s })
      pick = ui.sc.pick = (nd || step.scenarios[0]).id
    }
    var sc = step.scenarios[0], scIdx = 0
    step.scenarios.forEach(function (s, i) { if (s.id === pick) { sc = s; scIdx = i } })
    var rec = st[sc.id] || {}
    var picker = '<div class="sc-picker">' + step.scenarios.map(function (s, i) {
      var done = !!(st[s.id] && st[s.id].done)
      var title = s.custom ? '其他情境（自己写一个）' : s.t
      return '<button type="button" class="sc-pick' + (s.id === pick ? ' on' : '') + (done ? ' done' : '') + '" data-act="sc-pick" data-id="' + s.id + '" title="' + esc(title) + '">' + (i + 1) + '. ' + esc(trunc(title, 14)) + '</button>'
    }).join('') + '</div>'
    var titleHTML = sc.custom
      ? '<div class="sc-title"><small>情境 ' + (scIdx + 1) + ' · 自己写一个</small><input class="input" type="text" data-in="sc-custom" value="' + esc(rec.customTitle || '') + '" placeholder="写下你正在担心或正在面对的一个情境"></div>'
      : '<div class="sc-title"><small>情境 ' + (scIdx + 1) + '</small>' + esc(sc.t) + '</div>'
    var h = '<div class="step-body">' + picker + '<div class="sc-card">' + titleHTML +
      '<div class="field"><label class="field-label"><span class="q-no">1.</span>如果不加思索地按老习惯来，我可能会怎么应对？（冲动想让我做什么）</label><textarea class="textarea" rows="2" data-in="sc" data-q="q1" placeholder="诚实地写，不会有人评判。">' + esc(rec.q1 || '') + '</textarea></div>' +
      '<div class="field"><label class="field-label"><span class="q-no">2.</span>更安全的应对是什么？（具体写：我会做什么、联系谁、说什么）</label><textarea class="textarea" rows="3" data-in="sc" data-q="q2" placeholder="比如：先给阿杰打电话，说「我现在很想喝，你能陪我说十分钟话吗」；然后去楼下走一圈。">' + esc(rec.q2 || '') + '</textarea></div>' +
      '<div class="field"><label class="field-label"><span class="q-no">3.</span>如果走安全的那条路，我的第一步具体是：</label><input class="input" type="text" data-in="sc" data-q="q3" value="' + esc(rec.q3 || '') + '" placeholder="一个五分钟内就能做的动作"></div>' +
      '<div class="cf-actions"><button type="button" class="btn btn-primary btn-sm" data-act="sc-save">' + (rec.done ? '更新这个情境' : '完成这个情境') + '</button>' +
      (rec.done ? '<span class="field-hint" style="margin-left:8px">已完成 ✓，可以随时回来修改。</span>' : '<span class="field-hint" style="margin-left:8px">至少填好第 2 题「更安全的应对」再保存。</span>') + '</div></div></div>'
    return h
  }

  function renderQuiz (c, step) {
    var q = state.quiz || {}
    var items = step.items.map(function (it, i) {
      var chosen = q[it.id]
      var has = typeof chosen === 'boolean'
      var right = has && chosen === it.a
      return '<div class="quiz-item"><div class="quiz-q"><span class="qq-no">' + (i + 1) + '.</span>' + esc(it.q) + '</div><div class="quiz-actions">' +
        '<button type="button" class="quiz-btn' + (has && chosen === true ? (it.a === true ? ' on right' : ' on wrong') : '') + '" data-act="quiz" data-s="' + step.id + '" data-i="' + it.id + '" data-v="1">对</button>' +
        '<button type="button" class="quiz-btn' + (has && chosen === false ? (it.a === false ? ' on right' : ' on wrong') : '') + '" data-act="quiz" data-s="' + step.id + '" data-i="' + it.id + '" data-v="0">错</button>' +
        '</div>' + (has ? '<div class="quiz-ex ' + (right ? 'right' : 'wrong') + '">' + (right ? '答对了。' : '答错了。') + esc(it.ex) + '</div>' : '') + '</div>'
    }).join('')
    var qs = quizStats(step)
    return '<div class="step-body">' + items + '</div><div class="field-hint" style="margin-top:10px">已答 ' + qs.ans + ' / ' + step.items.length + ' 题，答对 ' + qs.ok + ' 题。</div>'
  }

  function renderStep (cid, step, idx) {
    var c = findChapter(cid)
    var done = stepDone(c, step)
    var body = ''
    switch (step.type) {
      case 'form': body = renderForm(c, step); break
      case 'scale': body = renderScale(c, step); break
      case 'sorter': body = renderSorter(c, step); break
      case 'cards': body = renderCards(c, step); break
      case 'skills': body = renderSkills(c, step); break
      case 'matrix': body = renderMatrix(c, step); break
      case 'grounding': body = renderGrounding(step.id); break
      case 'balance': body = renderBalance(); break
      case 'scenario': body = renderScenario(c, step); break
      case 'quizset': body = renderQuiz(c, step); break
      default: body = '<div class="field-hint">（这一节暂无可交互内容）</div>'
    }
    return '<article class="step-card' + (done ? ' complete' : '') + '" data-step="' + step.id + '" data-type="' + step.type + '">' +
      '<div class="step-head"><span class="step-no">练习 ' + (idx + 1) + '</span><h3 class="step-title">' + esc(step.title) + '</h3><span class="step-flag' + (done ? ' show' : '') + '">✓ 已完成</span></div>' +
      (step.note ? '<p class="step-note">' + esc(step.note) + '</p>' : '') + body + '</article>'
  }

  /* ================================================================
     页面渲染
     ================================================================ */

  function ringSVG (frac) {
    var done = Math.round(frac * TOTAL)
    var r = 54
    var C = 2 * Math.PI * r
    frac = Math.max(0, Math.min(1, frac))
    var off = C * (1 - frac)
    return '<div class="ring"><svg viewBox="0 0 132 132" aria-hidden="true"><circle class="ring-bg" cx="66" cy="66" r="' + r + '"></circle><circle class="ring-fg" cx="66" cy="66" r="' + r + '" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '"></circle></svg><div class="ring-num"><div><strong>' + done + '</strong><span> / ' + TOTAL + ' 章</span></div></div></div>'
  }

  function chRow (c) {
    var done = chapterDone(c)
    var ds = 0
    c.steps.forEach(function (s) { if (stepDone(c, s)) ds++ })
    return '<a class="ch-row' + (done ? ' done' : '') + '" href="#/ch/' + c.id + '"><span class="ch-num">' + c.id + '</span><span class="ch-row-main"><strong>' + esc(c.short) + '</strong><span>' + esc(c.core) + '</span></span><span class="ch-row-meta">' + (done ? '<span class="tick">✓</span>' : ds + '/' + c.steps.length) + ' · ' + c.minutes + ' 分钟</span></a>'
  }
  function renderPartBlock (part) {
    var chs = CH.filter(function (c) { return c.part === part.id })
    return '<div class="part-block"><div class="part-title"><span class="pt-idx">0' + part.id + '</span><h3>' + esc(part.name) + '</h3><small>' + esc(part.title) + '</small></div><div class="ch-list">' + chs.map(chRow).join('') + '</div></div>'
  }

  function renderHome () {
    var done = completedCount()
    var cid = nextChapterId()
    var sc = state.safety
    var isToday = !!(sc && sc.date === todayStr())
    var dotCls = isToday ? (sc.level === 'crisis' ? ' crisis' : (sc.level === 'shaky' ? ' shaky' : '')) : ''
    var scText = isToday ? ('今天已签到：' + checkLabel(sc.level) + (sc.note ? ' ·「' + esc(sc.note) + '」' : '')) : '今天还没签到。花十秒问自己一句：我现在安全吗？'
    var startLabel = (state.last && state.last.cid === cid && !chapterDone(findChapter(cid))) ? ('继续上次 · 第 ' + cid + ' 章') : (done === 0 ? '从第 1 章开始' : '接着练 · 第 ' + cid + ' 章')
    var h = ''
    h += '<section class="home-hero"><div class="eyebrow">拾级 · 《走出创伤与成瘾》练习室</div><h1>先稳住，<br>再回头<em>看见</em>。</h1>' +
      '<p class="lead">创伤和成瘾常常一起出现，也可以一起走出去。这里把全书 35 章拆成一个个可以动手做的小练习：读一小段，做一个练习，答案只留在这台设备里。不必按顺序，不必全做，随时可以从任何一章开始。</p>' +
      '<div class="hero-row"><div class="hero-copy"><div class="hero-actions"><a class="btn btn-primary" href="#/ch/' + cid + '">' + esc(startLabel) + '</a><a class="btn btn-ghost" href="#/tool/ground">先做着陆 60 秒</a></div></div>' +
      '<div class="ring-wrap">' + ringSVG(done / TOTAL) + '<small>已完成 ' + done + ' / ' + TOTAL + ' 章</small></div></div></section>'
    h += '<div class="home-grid">' +
      '<div class="quick-card check-card"><h3>今天的你，安全吗？</h3><div class="check-line"><span class="check-dot' + dotCls + '"></span><span>' + scText + '</span></div><p>安全是所有练习的前提。安全签到只要十秒，不评判、不记分。</p><div class="qc-actions"><a class="btn btn-soft btn-sm" href="#/tool/check">' + (isToday ? '更新今天的签到' : '去做安全签到') + '</a><a class="btn btn-ghost btn-sm" href="#/tool/urge">冲动来了？</a></div></div>' +
      '<div class="quick-card"><h3>需要一点帮助</h3><p>如果此刻很难受，不必一个人扛：先做着陆，或者打开求助页看看可以打给谁、说什么。</p><div class="qc-actions"><button type="button" class="btn btn-warm btn-sm" data-act="open-crisis">我现在需要帮助</button><a class="btn btn-ghost btn-sm" href="#/help">求助页</a></div></div>' +
      '</div>'
    h += '<div class="crisis-strip"><div><strong>如果你有伤害自己或别人的念头：</strong>请立刻拨打 120 / 110，或去最近的急诊；不要独自待着。</div><div class="cs-links"><button type="button" class="btn btn-warm btn-sm" data-act="open-crisis">打开求助</button><a class="btn btn-ghost btn-sm" href="#/help">更多热线</a></div></div>'
    h += '<section class="home-section"><div class="sec-head"><h2>35 章，五段路</h2><span>完成 ' + done + ' / ' + TOTAL + ' 章</span></div>' + PARTS.map(renderPartBlock).join('') + '</section>'
    if (done === TOTAL) h += '<div class="home-end" data-home-end>' + endBlockHTML() + '</div>'
    h += '<div class="home-note">这是一份自助练习，不是治疗，也不能替代医生、咨询师或危机干预。如果你正在用药（尤其是酒精、镇静类药物的戒断），请先咨询医生。你写下的所有内容只保存在这个浏览器的本地存储里，不会上传到任何地方。 <a href="#/about" style="text-decoration:underline">了解更多</a></div>'
    return h
  }

  function cfInfoHTML (c) {
    var ds = 0
    c.steps.forEach(function (s) { if (stepDone(c, s)) ds++ })
    var all = ds === c.steps.length
    return '本章完成 <strong>' + ds + ' / ' + c.steps.length + '</strong> 个练习。' + (all ? '全部做完了，答案会出现在练习手册里。' : '答案会自动保存在这台设备上，随时可以回来接着写。')
  }

  function renderChapter (id) {
    var c = findChapter(id)
    if (!c) return renderHome()
    var part = partOf(c.part)
    var allDone = chapterDone(c)
    if (!state.last || state.last.cid !== c.id) { state.last = { cid: c.id, ts: Date.now() }; saveSoon() }
    var h = ''
    h += '<div class="crumb"><a href="#/">首页</a><span>/</span><span>' + esc(part.name) + '</span><span>/</span><span>' + esc(c.no) + '</span></div>'
    h += '<header class="ch-hero"><div class="kicker">' + esc(part.name) + ' · ' + esc(part.title) + '</div><h1>' + esc(c.no) + ' · ' + esc(c.title) + '</h1><p class="core">' + esc(c.core) + '</p>' +
      '<div class="ch-meta"><span class="pill">约 ' + c.minutes + ' 分钟</span><span class="pill ghost">' + c.steps.length + ' 个练习</span><span class="pill ' + (allDone ? 'ok' : 'warm') + '" data-cf-pill>' + (allDone ? '本章已完成' : '进行中') + '</span></div></header>'
    h += '<section class="read-card"><h2>读之前，先看这一页</h2>' + c.intro.map(function (p) { return '<p>' + esc(p) + '</p>' }).join('') +
      '<ul class="points">' + c.points.map(function (p) { return '<li>' + esc(p) + '</li>' }).join('') + '</ul></section>'
    h += '<div class="steps-wrap">' + c.steps.map(function (s, i) { return renderStep(c.id, s, i) }).join('') + '</div>'
    h += '<footer class="ch-footer"><div class="cf-info" data-cf-info>' + cfInfoHTML(c) + '</div><div class="cf-actions"><button type="button" class="btn btn-soft btn-sm" data-act="toggle-read">' + (state.read[c.id] ? '已标记读完 ✓' : '标记为已读完') + '</button><a class="btn btn-ghost btn-sm" href="#/handbook">在手册里查看</a></div></footer>'
    var prev = null, next = null
    for (var i = 0; i < CH.length; i++) {
      if (CH[i].id === c.id - 1) prev = CH[i]
      if (CH[i].id === c.id + 1) next = CH[i]
    }
    if (completedCount() === TOTAL) h += '<div class="ch-end" data-ch-end>' + endBlockHTML() + '</div>'
    h += '<nav class="pager">' + (prev ? '<a href="#/ch/' + prev.id + '">← 第 ' + prev.id + ' 章 · ' + esc(prev.short) + '</a>' : '<span></span>') + (next ? '<a href="#/ch/' + next.id + '">第 ' + next.id + ' 章 · ' + esc(next.short) + ' →</a>' : '<a href="#/handbook">去看练习手册 →</a>') + '</nav>'
    return h
  }

  /* ---------- 工具箱 ---------- */
  function renderUrge () {
    var u = ui.urge
    var h = '<h2>冲动驾驭：冲浪，而不是对抗</h2><p>冲动像一波浪：它会升起，到达顶点，然后自己落下去。你不需要压住它，只要不跟着它走，等它过去。下面用呼吸陪它走一段（约 3 分钟），开始前和结束后各打一次分。</p>'
    if (u.running) {
      h += '<div class="urge-stage"><div class="urge-wrap"><div class="urge-circle"><div><strong data-urge-num>4</strong><small data-urge-phase>吸气</small></div></div><div class="urge-prompt" data-urge-prompt>' + esc(URGE_PROMPTS[0]) + '</div><div class="field-hint" data-urge-left>剩余约 180 秒</div></div><div class="urge-actions"><button type="button" class="btn btn-ghost btn-sm" data-act="urge-stop">停在这里</button></div></div>'
    } else if (u.finished) {
      var av = (typeof u.after === 'number') ? u.after : u.before
      h += '<div class="urge-stage"><div class="urge-wrap"><div class="urge-prompt">时间到了（或者你提前停下了）。现在再给冲动打一次分：它还是刚才那么强吗？</div><div class="rate-block" style="margin-top:12px"><div class="rb-label">现在的冲动强度（0—10）</div><div class="rate-scale"><input type="range" min="0" max="10" step="1" value="' + av + '" data-in="urge" data-k="after" aria-label="现在的冲动强度"><output>' + av + '</output></div></div></div><div class="urge-actions"><button type="button" class="btn btn-primary btn-sm" data-act="urge-save">保存这次记录</button><button type="button" class="btn btn-ghost btn-sm" data-act="urge-restart">再来一轮</button></div></div>'
    } else {
      h += '<div class="urge-stage"><div class="urge-wrap"><div class="urge-prompt">开始之前，先给此刻的冲动强度打个分（0—10）。</div><div class="rate-block" style="margin-top:12px"><div class="rb-label">此刻的冲动强度</div><div class="rate-scale"><input type="range" min="0" max="10" step="1" value="' + u.before + '" data-in="urge" data-k="level" aria-label="此刻的冲动强度"><output>' + u.before + '</output></div></div></div><div class="urge-actions"><button type="button" class="btn btn-primary btn-sm" data-act="urge-start">开始 3 分钟冲动冲浪</button></div></div>'
    }
    h += '<p class="field-hint" style="margin-top:10px">呼吸节奏：吸气 4 秒 · 屏息 7 秒 · 呼气 8 秒。如果屏息让你不舒服，就改成自然的深呼吸。</p>'
    var logs = state.urgeLogs || []
    h += '<div class="g-group-title">最近的记录</div><div class="urge-logs">' + (logs.length
      ? logs.slice(0, 6).map(function (l) {
        return '<div class="log-item"><time>' + esc(l.date) + '</time><span>冲动 <strong>' + l.before + '</strong> → <strong>' + l.after + '</strong> 分' + (l.after < l.before ? '（降了 ' + (l.before - l.after) + ' 分）' : '') + '</span></div>'
      }).join('')
      : '<div class="hb-empty">还没有记录。每做完一次冲动冲浪，都能在这里保存一条。</div>') + '</div>'
    return h
  }

  function renderCheck () {
    var today = todayStr()
    var saved = (state.safety && state.safety.date === today) ? state.safety : null
    var pick = ui.check.pick || (saved ? saved.level : null)
    var noteVal = (ui.check.note !== null && ui.check.note !== undefined) ? ui.check.note : (saved ? (saved.note || '') : '')
    var h = '<h2>今日安全签到</h2><p>花十秒问自己一句：此刻，我安全吗？不用解释，选一个最接近的。签到记录只保存在这台设备上。</p>'
    if (saved) h += '<div class="g-result">今天已签到：<strong>' + checkLabel(saved.level) + '</strong>' + (saved.note ? ' ·「' + esc(saved.note) + '」' : '') + '</div>'
    h += '<div class="check-options" style="margin:12px 0">' + CHECK_OPTS.map(function (o) {
      var on = pick === o.v
      return '<button type="button" class="check-opt' + (o.v === 'crisis' ? ' crisis' : '') + '" data-act="check-pick" data-v="' + o.v + '"' + (on ? ' style="border-color:var(--primary);background:var(--primary-soft)"' : '') + '><span class="co-mark">' + (o.v === 'safe' ? '○' : (o.v === 'shaky' ? '◐' : '!')) + '</span><span><strong>' + esc(o.t) + '</strong><small>' + esc(o.d) + '</small></span></button>'
    }).join('') + '</div>'
    if (pick === 'crisis') h += crisisBoxHTML()
    h += '<div class="field" style="margin-top:12px"><label class="field-label">想补充一句吗？（可不填）</label><input class="input" type="text" data-in="check" data-k="note" value="' + esc(noteVal) + '" placeholder="比如：今天和谁通过电话；是什么让我有点不稳"></div>'
    h += '<div class="cf-actions"><button type="button" class="btn btn-primary" data-act="check-save">保存今日签到</button>' + (saved ? '<span class="field-hint" style="margin-left:8px">可以随时更新今天的签到。</span>' : '') + '</div>'
    var hist = state.checkHistory || []
    h += '<div class="g-group-title" style="margin-top:18px">最近 7 次签到</div>' + (hist.length
      ? '<div class="log-list">' + hist.slice(0, 7).map(function (x) { return '<div class="log-item"><time>' + esc(x.date) + '</time><span>' + checkLabel(x.level) + '</span></div>' }).join('') + '</div>'
      : '<div class="hb-empty">还没有签到记录。</div>')
    return h
  }

  function renderToolBody (tab) {
    if (tab === 'urge') return renderUrge()
    if (tab === 'balance') return '<h2>反转天平</h2><p>这本书的核心工具：一边减少不安全行为，一边增加安全行为，再用每天的记录看见天平慢慢倒向安全。这里和第 21 章的练习是同一份数据，在哪边填都一样。</p>' + renderBalance()
    if (tab === 'check') return renderCheck()
    return '<h2>着陆 60 秒</h2><p>当回忆、恐慌或冲动把你卷走时，着陆练习把注意力带回「此刻、这里」。全程睁着眼、开着灯，选 2—4 种方法跟我做一轮，前后各打一次分。</p>' + renderGrounding('tool')
  }

  function renderTool (tab) {
    var tabs = [['ground', '着陆 60 秒'], ['urge', '冲动驾驭'], ['balance', '反转天平'], ['check', '今日安全签到']]
    var h = '<div class="page-head"><div class="eyebrow">随时可用</div><h1>工具箱</h1><p>四个随时能用的工具。不需要按顺序，也不用先做完哪一章——难受的时候，先用就对了。</p></div>'
    h += '<div class="seg-tabs">' + tabs.map(function (t) {
      return '<button type="button" data-act="tool-tab" data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'
    }).join('') + '</div>'
    h += '<div class="tool-panel" id="tool-body">' + renderToolBody(tab) + '</div>'
    return h
  }
  function renderToolPanel () {
    var body = document.getElementById('tool-body')
    if (!body || !route || route.name !== 'tool') return
    body.innerHTML = renderToolBody(route.tab)
  }

  /* ---------- 练习手册 ---------- */
  function hbStats () {
    var answers = 0
    CH.forEach(function (c) {
      c.steps.forEach(function (s) {
        if (s.type === 'form') s.fields.forEach(function (f) { if (fieldFilled(f, fieldValue(c.id, f.id))) answers++ })
      })
    })
    var scDone = 0
    Object.keys(state.scenarios || {}).forEach(function (k) { if (state.scenarios[k] && state.scenarios[k].done) scDone++ })
    return { done: completedCount(), answers: answers, skills: state.skills.length, scenes: scDone }
  }

  function fieldDisplay (f, v) {
    if (!fieldFilled(f, v)) return null
    if (f.type === 'single') {
      var o = fieldOpts(f)
      for (var i = 0; i < o.length; i++) if (o[i].v === v) return esc(o[i].t)
      return esc(v)
    }
    if (f.type === 'multi') {
      var oo = fieldOpts(f)
      return esc(v.map(function (vv) {
        for (var i = 0; i < oo.length; i++) if (oo[i].v === vv) return oo[i].t
        return vv
      }).join('、'))
    }
    if (f.type === 'slider') return '<span class="cnt">' + v + '</span>' + esc(f.unit || '')
    return esc(v)
  }
  function hbItem (q, aHTML) {
    return '<div class="hb-item"><div class="hb-q">' + esc(q) + '</div><div class="hb-a">' + aHTML + '</div></div>'
  }
  function hbDetails (summary, lines) {
    if (!lines.length) return ''
    return '<details class="hb-details"><summary>' + esc(summary) + '</summary>' + lines.map(function (l) { return '<div class="hb-line">' + l + '</div>' }).join('') + '</details>'
  }

  function hbStepItems (c, step) {
    var out = []
    var i, it
    if (step.type === 'form') {
      step.fields.forEach(function (f) {
        var v = fieldValue(c.id, f.id)
        var d = fieldDisplay(f, v)
        if (d !== null) out.push(hbItem(f.label, d))
      })
    } else if (step.type === 'scale') {
      var m = state.scales[step.id] || {}
      var ans = scaleAnswered(step, m)
      if (ans > 0) {
        var lines = step.items.map(function (x, k) {
          var v = m[x.id]
          if (v === undefined || v === null) return '<span style="color:var(--muted)">' + (k + 1) + '. 未作答</span>'
          var t = ''
          for (var z = 0; z < step.options.length; z++) if (step.options[z].v === v) t = step.options[z].t
          return (k + 1) + '. ' + esc(x.t) + ' → <strong>' + esc(t) + '</strong>'
        })
        var a
        if (ans === step.items.length) {
          var r = scaleResult(step, m)
          a = '<span class="cnt">' + r.score + '</span> 分 · ' + esc(r.band.label) + '。' + esc(r.band.text)
        } else {
          a = '已答 ' + ans + ' / ' + step.items.length + ' 题，尚未完成。'
        }
        out.push(hbItem(step.title, a + hbDetails('看逐题作答（' + ans + ' 题）', lines)))
      }
    } else if (step.type === 'sorter') {
      var sm = state.sorters[step.id] || {}
      var sa = 0, sc = 0
      step.items.forEach(function (x) { if (sm[x.id]) { sa++; if (sm[x.id] === x.key) sc++ } })
      if (sa > 0) {
        var slines = step.items.map(function (x, k) {
          var mine = sm[x.id]
          if (!mine) return '<span style="color:var(--muted)">' + (k + 1) + '. 还没标注（参考「' + esc(bucketLabel(step, x.key)) + '」）</span>'
          var ok = mine === x.key
          return (k + 1) + '. ' + esc(x.t) + ' → 你标「' + esc(bucketLabel(step, mine)) + '」，参考「' + esc(bucketLabel(step, x.key)) + '」' + (ok ? ' ✓' : ' ✗') + ' —— ' + esc(x.why)
        })
        out.push(hbItem(step.title, '已标注 ' + sa + ' / ' + step.items.length + ' 条，答对 ' + sc + ' 条。' + hbDetails('看逐条对照（' + sa + ' 条）', slines)))
      }
    } else if (step.type === 'cards') {
      var knownList = [], laterList = []
      step.decks.forEach(function (d, di) {
        d.cards.forEach(function (card, ci) {
          var r = state.cards[di + ':' + ci]
          if (r === 'known') knownList.push(card.t + '（' + d.name + '）')
          else if (r === 'later') laterList.push(card.t + '（' + d.name + '）')
        })
      })
      if (knownList.length || laterList.length) {
        var cl = []
        if (knownList.length) cl.push('记住了：' + esc(knownList.join('、')))
        if (laterList.length) cl.push('再练：' + esc(laterList.join('、')))
        out.push(hbItem(step.title, '已弄懂 ' + knownList.length + ' 张，待再练 ' + laterList.length + ' 张。' + hbDetails('看词表', cl)))
      }
    } else if (step.type === 'skills') {
      if (state.skills.length) {
        var skl = state.skills.map(function (id) {
          for (var k = 0; k < SKILLS.length; k++) if (SKILLS[k].id === id) return '<strong>' + esc(SKILLS[k].name) + '</strong>（' + esc(SKILLS[k].cat) + '）：' + esc(SKILLS[k].text)
          return ''
        }).filter(Boolean)
        out.push(hbItem('收藏的安全技能（' + state.skills.length + ' 张）', '<span class="cnt">' + state.skills.length + '</span> 张，点在练习手册里随时回看。' + hbDetails('看技能内容', skl)))
      }
    } else if (step.type === 'matrix') {
      var mm = state.matrix[step.id] || {}
      var md = matrixDoneCount(step)
      if (md > 0) {
        var ml = step.rows.map(function (r, k) {
          var rs = mm[r.id] || {}
          if (!matrixRowDone(rs)) return '<span style="color:var(--muted)">' + (k + 1) + '. 还没处理</span>'
          var parts = []
          if (rs.br) parts.push('小时候接收过「' + esc(r.bad) + '」')
          if (rs.bk) parts.push('现在保留「' + esc(r.bad) + '」')
          if (rs.gr) parts.push('小时候接收过「' + esc(r.good) + '」')
          if (rs.gk) parts.push('现在保留「' + esc(r.good) + '」')
          return (k + 1) + '. ' + parts.join('；')
        })
        out.push(hbItem(step.title, '已处理 ' + md + ' / ' + step.rows.length + ' 行。' + hbDetails('看我保留了什么', ml)))
      }
    } else if (step.type === 'grounding') {
      var gr = state.grounding
      if (gr && gr.done) {
        var gm = (gr.methods || []).map(function (id) { var g = findGroundMethod(id); return g ? g.name : id })
        out.push(hbItem('最近一次 60 秒着陆', '练习前 <span class="cnt">' + gr.before + '</span> 分 → 练习后 <span class="cnt">' + gr.after + '</span> 分（' + groundDelta(gr) + '）。' + (gm.length ? '方法：' + esc(gm.join('、')) : '')))
      }
    } else if (step.type === 'balance') {
      var plan = state.balance.plan
      var logs = state.balance.logs || []
      if (plan.savedAt) {
        var gt = ''
        BAL_GOALS.forEach(function (g) { if (g.v === plan.goalType) gt = g.t })
        var lines2 = [
          '减少的不安全行为：' + esc(plan.unsafeText || '—') + (plan.freq ? '（现状：' + esc(plan.freq) + '）' : ''),
          '目标类型：' + esc(gt || '—') + '；目标：' + esc(plan.target || '—'),
          '增加的安全行为：' + esc(plan.safe.length ? plan.safe.join('、') : '—'),
          '时间：现在每天约 ' + plan.hoursNow + ' 小时在不安全行为上 → 希望每天 ' + plan.hoursGoal + ' 小时在安全行为上'
        ]
        if (logs.length) {
          lines2.push('共记录了 ' + logs.length + ' 天：' + esc(logs.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1 }).slice(0, 10).map(function (l) { return l.date + ' 不安全 ' + (Number(l.unsafe) || 0) + ' 次 / 安全 ' + ((l.safe && l.safe.length) || 0) + ' 项' }).join('；')))
        }
        out.push(hbItem('我的「反转天平」计划', lines2.map(esc).join('；') ? esc(lines2.join('\n')).replace(/\n/g, '<br>') : '—'))
      }
    } else if (step.type === 'scenario') {
      var st = state.scenarios || {}
      step.scenarios.forEach(function (s, k) {
        var r = st[s.id]
        if (r && r.done) {
          var title = s.custom ? (r.customTitle || '（自己写的情境）') : s.t
          var extra = []
          if (r.q1) extra.push('老习惯可能会：' + esc(r.q1))
          if (r.q3) extra.push('第一步：' + esc(r.q3))
          out.push(hbItem('情境 ' + (k + 1) + '：' + title, '更安全的应对：' + esc(r.q2 || '') + (extra.length ? hbDetails('看更多', extra) : '')))
        }
      })
    } else if (step.type === 'quizset') {
      var qs = quizStats(step)
      var qz = state.quiz || {}
      if (qs.ans > 0) {
        var ql = step.items.map(function (x, k) {
          var ch = qz[x.id]
          if (typeof ch !== 'boolean') return '<span style="color:var(--muted)">' + (k + 1) + '. 未作答</span>'
          var ok2 = ch === x.a
          return (k + 1) + '. ' + esc(x.q) + ' → 你选「' + (ch ? '对' : '错') + '」' + (ok2 ? ' ✓' : ' ✗ 正确答案「' + (x.a ? '对' : '错') + '」') + '。' + esc(x.ex)
        })
        out.push(hbItem(step.title, '已答 ' + qs.ans + ' / ' + step.items.length + ' 题，答对 ' + qs.ok + ' 题。' + hbDetails('看逐题解析', ql)))
      }
    }
    return out
  }

  function renderHandbook () {
    var st = hbStats()
    var h = '<div class="page-head"><div class="eyebrow">你的东西</div><h1>练习手册</h1><p>这里汇总了你在各章写下的回答和做过的练习。它只存在这台设备的浏览器里；可以打印、导出备份，或者随时清空。点击任意一章展开查看。</p></div>'
    h += '<div class="hb-actions"><button type="button" class="btn btn-primary btn-sm" data-act="print">打印 / 存为 PDF</button><button type="button" class="btn btn-soft btn-sm" data-act="export">导出备份（JSON）</button><label class="btn btn-ghost btn-sm" for="hb-file" style="cursor:pointer">导入备份</label><input id="hb-file" type="file" accept=".json,application/json" data-in="import" style="display:none"><button type="button" class="btn btn-danger btn-sm" data-act="clear-all">清空全部记录</button></div>'
    h += '<div class="hb-summary"><div class="hb-stat"><strong>' + st.done + ' / ' + TOTAL + '</strong><span>完成的章节</span></div><div class="hb-stat"><strong>' + st.answers + '</strong><span>写下的回答（条）</span></div><div class="hb-stat"><strong>' + st.skills + '</strong><span>收藏的安全技能</span></div><div class="hb-stat"><strong>' + st.scenes + '</strong><span>完成的应对演练</span></div></div>'
    var blocks = CH.map(function (c) {
      var items = []
      c.steps.forEach(function (s) { items = items.concat(hbStepItems(c, s)) })
      if (!items.length) return ''
      return '<details class="hb-chapter" data-hb="' + c.id + '"><summary><span class="hb-no">' + c.id + '</span><strong>' + esc(c.title) + '</strong><span class="hb-chev">▸</span></summary><div class="hb-body">' + items.join('') + '</div></details>'
    }).filter(Boolean)
    if (!blocks.length) {
      h += '<div class="hb-empty">还没有写下的内容。去任意一章做一个练习，答案会自动出现在这里。</div>'
    } else {
      h += blocks.join('')
    }
    return h
  }

  /* ---------- 求助页 / 关于页 ---------- */
  function renderHelp () {
    var h = '<div class="page-head"><div class="eyebrow">需要时再看</div><h1>求助与安全</h1><p>如果此刻很难受，先别读太多——挑一件现在能做的：打一个电话，或者读下面第一条。</p></div>'
    h += '<div class="help-card warn"><h2>如果你现在可能有危险</h2><ul class="note-list"><li>请立刻拨打 <strong>120</strong> 或 <strong>110</strong>，或请人陪你去最近的医院急诊。</li><li>不要独自待着：告诉身边任何一个人「我现在可能需要帮助」。</li><li>把能伤害自己或别人的东西先放到够不着的地方。</li><li>如果你在喝酒，或正在停用镇静类药物（如安定类），<strong>不要独自硬停</strong>——突然戒断可能危险，请让医生帮你。</li></ul><div class="cf-actions" style="margin-top:12px"><button type="button" class="btn btn-warm btn-sm" data-act="open-crisis">帮我想想现在能做什么</button><a class="btn btn-ghost btn-sm" href="#/tool/ground">先做着陆 60 秒</a></div></div>'
    h += '<div class="help-card"><h2>可以打的电话</h2><div class="hotline"><div><strong>北京心理危机研究与干预中心</strong><span>24 小时心理援助热线</span></div><span class="num">010-82951332</span></div><div class="hotline"><div><strong>希望 24 热线</strong><span>24 小时，面向全国</span></div><span class="num">400-161-9995</span></div><p style="margin-top:10px;font-size:12.5px;color:var(--muted)">号码来自公开出版资料，请自行核实当地最新号码；如果有立即的危险，请直接拨 120 / 110。也可以搜索「你所在城市 + 心理援助热线」。</p></div>'
    h += '<div class="help-card"><h2>戒断时尤其要小心</h2><p>酒精、镇静催眠药（如安定类）、阿片类药物的突然停用，可能引起危险的戒断反应（包括癫痫、谵妄等）。如果你长期大量使用，请先咨询医生或成瘾科，制定安全的减量方案；不要一个人硬扛。</p></div>'
    h += '<div class="help-card"><h2>怎么找一个合适的咨询师</h2><ul class="note-list"><li>看资质与受训：是否受过创伤相关训练？是否了解成瘾？能不能同时处理两者？</li><li>你可以直接问：「你做过去取向还是当下取向的创伤咨询？你受过这方面的训练吗？」</li><li>你不必一开始就细讲创伤；愿意尊重这个边界的人，更可能适合你。</li><li>留意「治疗同盟」：目标是否一致、方法是否认同、能不能感到被理解。前几次就可以拿来感受。</li><li>感觉不对劲，可以换人，也可以把不舒服直接说出来谈一谈——这不是你的错。</li></ul></div>'
    h += '<div class="help-card"><h2>如果你是来帮忙的家人或朋友</h2><ul class="note-list"><li>少说「你就是不想戒」「想开点」，多说「我在」「你想什么时候聊都行」。</li><li>别追问创伤细节，也别把「复发」当成道德失败——复发更像调光器，不是开关。</li><li>能帮的事要具体：陪他去一次门诊、接送、帮忙带一顿饭。</li><li>也照顾好你自己：找一个你能说话的人，给帮助设一个你能承受的边界。</li></ul></div>'
    h += '<div class="help-card"><h2>关于这里的边界</h2><p>这个练习室是一个自助练习工具，不是治疗，也不能替代医生、心理咨询师或危机干预。如果你正在经历严重的抑郁、成瘾、创伤反应，或用药问题，请联系专业人员。你写下的所有内容只存在这台设备的浏览器里。</p></div>'
    return h
  }

  function renderAbout () {
    var h = '<div class="page-head"><div class="eyebrow">关于</div><h1>关于这间练习室</h1><p>它从哪里来、怎么用、为什么这样设计。</p></div>'
    h += '<div class="help-card"><h2>从哪里来</h2><p>内容依据莉莎·M. 娜佳维茨（Lisa M. Najavits）《走出创伤与成瘾》（<em>Recovery from Trauma, Addiction, or Both</em>）的 35 章正文、章末练习与附录整理而成。每一章的小结、练习与提示都是原创重述，不是原文摘录；书中的量表也做了改写，仅作自查，不是正式诊断工具。</p></div>'
    h += '<div class="help-card"><h2>怎么用</h2><ul class="note-list"><li>全书分成五段路：看见、转念、稳住、行动、重建。可以从任何一章开始，也可以只挑现在想做的练习。</li><li>每个练习写一点或做一次，右上角就会亮起「已完成」；一章的全部练习都做完，这一章才算完成。</li><li>首页的「工具箱」里有四个随时能用的工具：着陆 60 秒、冲动驾驭、反转天平、今日安全签到。</li><li>「练习手册」会自动汇总你写过的一切，可以打印、导出备份或清空。</li></ul></div>'
    h += '<div class="help-card"><h2>为什么这样设计</h2><ul class="note-list"><li>先安全，再深入：所有练习都不要求你细讲创伤细节，你可以跳过任何一步。</li><li>把成瘾当作「曾经帮过你的办法」，而不是道德缺陷——所以少问「为什么戒不掉」，多做「今天能怎么安全一点」。</li><li>不评分、不排名、不催进度。这里的每一步都只为你自己服务。</li></ul></div>'
    h += '<div class="help-card"><h2>隐私</h2><p>所有内容只保存在这个浏览器本地（localStorage 键名 <code>trauma-addiction.state.v1</code>），不登录、不上传、不统计，也不发起任何网络请求。清除浏览器数据或换一台设备，记录就不会跟过去——重要的内容可以用「导出备份」存成文件。</p></div>'
    h += '<div class="help-card"><h2>免责声明</h2><p>这是一份自助辅助练习，不是心理治疗、医学诊断或危机干预，也不能替代专业帮助。如果你有伤害自己或别人的想法，请立即拨打 120 / 110 或前往急诊；戒断酒精或镇静类药物请在医生指导下进行。</p></div>'
    return h
  }

  /* ================================================================
     外壳：侧栏 / 顶栏 / 底部导航
     ================================================================ */
  function renderRail (active) {
    var activeCid = (route && route.name === 'ch') ? route.cid : null
    if (!ui.openParts) {
      ui.openParts = {}
      var guess = activeCid || (state.last && state.last.cid) || 1
      var gc = findChapter(guess)
      ui.openParts[gc ? gc.part : 1] = true
    }
    var n = completedCount()
    var pct = TOTAL ? Math.round(n / TOTAL * 100) : 0
    var h = '<aside class="rail" id="rail">'
    h += '<a class="brand" href="#/"><span class="brand-mark">拾</span><span class="brand-text"><strong>拾级</strong><small>走出创伤与成瘾 · 练习室</small></span></a>'
    h += '<div class="rail-progress"><div class="rp-top"><span>已完成</span><span><strong>' + n + '</strong> / ' + TOTAL + ' 章</span></div><div class="bar"><i style="width:' + pct + '%"></i></div></div>'
    h += '<nav class="rail-nav" aria-label="主导航">' +
      '<a href="#/" class="' + (active === 'home' ? 'active' : '') + '">' + IC.home + '首页</a>' +
      '<a href="#/tool" class="' + (active === 'tool' ? 'active' : '') + '">' + IC.tool + '工具箱</a>' +
      '<a href="#/handbook" class="' + (active === 'handbook' ? 'active' : '') + '">' + IC.book + '练习手册</a>' +
      '<a href="#/help" class="' + (active === 'help' ? 'active' : '') + '">' + IC.help + '求助</a>' +
      '</nav>'
    h += '<nav class="rail-parts" aria-label="章节目录">' + PARTS.map(function (p) {
      var chs = CH.filter(function (c) { return c.part === p.id })
      return '<details class="rail-part" data-part="' + p.id + '"' + (ui.openParts[p.id] ? ' open' : '') + '><summary><span class="ptno">0' + p.id + '</span><span class="ptname">' + esc(p.name) + ' · ' + esc(p.title) + '</span><span class="caret">▸</span></summary>' +
        chs.map(function (c) {
          var done = chapterDone(c)
          return '<a class="rail-ch' + (done ? ' done' : '') + (activeCid === c.id ? ' active' : '') + '" data-cid="' + c.id + '" href="#/ch/' + c.id + '"><span class="rc-no">' + pad2(c.id) + '</span><span class="rc-dot"></span><span>' + esc(c.short) + '</span></a>'
        }).join('') + '</details>'
    }).join('') + '</nav>'
    h += '<div class="rail-foot">辅助练习，不替代专业治疗。<br><a href="#/about" style="text-decoration:underline">关于本练习室</a> · 数据只存在本机</div>'
    h += '</aside>'
    return h
  }

  function renderMobileTop () {
    return '<header class="mobile-top"><a class="mt-brand" href="#/"><span class="brand-mark">拾</span><span>拾级 · 练习室</span></a><button type="button" class="mt-crisis" data-act="open-crisis">求助</button><button type="button" class="menu-btn" data-act="menu" aria-label="打开目录">' + IC.menu + '</button></header>'
  }
  function renderBottomNav (active) {
    return '<nav class="bottom-nav" aria-label="底部导航">' +
      '<a href="#/" class="' + (active === 'home' || active === 'ch' ? 'active' : '') + '">' + IC.home + '<span>首页</span></a>' +
      '<a href="#/tool" class="' + (active === 'tool' ? 'active' : '') + '">' + IC.tool + '<span>工具箱</span></a>' +
      '<a href="#/handbook" class="' + (active === 'handbook' ? 'active' : '') + '">' + IC.book + '<span>手册</span></a>' +
      '<a href="#/help" class="' + (active === 'help' ? 'active' : '') + '">' + IC.help + '<span>求助</span></a>' +
      '</nav>'
  }

  function openDrawer () {
    var r = document.querySelector('.rail'); if (r) r.classList.add('open')
    var b = document.getElementById('drawer-back'); if (b) b.classList.add('show')
  }
  function closeDrawer () {
    var r = document.querySelector('.rail'); if (r) r.classList.remove('open')
    var b = document.getElementById('drawer-back'); if (b) b.classList.remove('show')
  }

  /* ================================================================
     路由与渲染
     ================================================================ */
  function parseRoute () {
    var h = location.hash || '#/'
    if (h.charAt(0) !== '#') h = '#' + h
    var path = h.slice(1)
    var m
    if (path === '' || path === '/' || path === '/home') return { name: 'home' }
    m = /^\/ch\/(\d+)\/?$/.exec(path)
    if (m) return { name: 'ch', cid: Number(m[1]) }
    if (path === '/tool' || path === '/tool/') return { name: 'tool', tab: 'ground' }
    m = /^\/tool\/(ground|urge|balance|check)\/?$/.exec(path)
    if (m) return { name: 'tool', tab: m[1] }
    if (/^\/handbook\/?$/.test(path)) return { name: 'handbook' }
    if (/^\/help\/?$/.test(path)) return { name: 'help' }
    if (/^\/about\/?$/.test(path)) return { name: 'about' }
    return { name: 'home' }
  }
  function routeKey (r) {
    if (r.name === 'ch') return 'ch/' + r.cid
    if (r.name === 'tool') return 'tool/' + r.tab
    return r.name
  }

  function renderRoute () {
    stopAllTimers()
    closeDrawer()
    route = parseRoute()
    var key = routeKey(route)
    var keepScroll = (ui.lastRouteKey === key)
    if (route.name === 'ch') {
      var cur = findChapter(route.cid)
      if (cur) { ui.openParts = ui.openParts || {}; ui.openParts[cur.part] = true }
    }
    ui.lastRouteKey = key
    var pageHTML = '', active = 'home'
    if (route.name === 'home') { pageHTML = renderHome(); active = 'home' }
    else if (route.name === 'ch') { pageHTML = renderChapter(route.cid); active = 'ch' }
    else if (route.name === 'tool') { pageHTML = renderTool(route.tab); active = 'tool' }
    else if (route.name === 'handbook') { pageHTML = renderHandbook(); active = 'handbook' }
    else if (route.name === 'help') { pageHTML = renderHelp(); active = 'help' }
    else if (route.name === 'about') { pageHTML = renderAbout(); active = 'about' }
    var app = document.getElementById('app')
    if (!app) return
    app.innerHTML = '<div class="shell">' + renderRail(active) + '<div class="main">' + renderMobileTop() + '<div class="page" id="page">' + pageHTML + '</div></div></div>' + renderBottomNav(active)
    if (!keepScroll) window.scrollTo(0, 0)
  }

  function updateRailProgress () {
    var n = completedCount()
    $$('.rail-progress strong').forEach(function (el) { el.textContent = String(n) })
    $$('.rail-progress .bar i').forEach(function (el) { el.style.width = (TOTAL ? Math.round(n / TOTAL * 100) : 0) + '%' })
    $$('.rail-ch').forEach(function (a) {
      var id = Number(a.getAttribute('data-cid'))
      a.classList.toggle('done', !!state.completed[id])
    })
  }
  function updateChapterChrome (cid) {
    if (!route || route.name !== 'ch' || route.cid !== Number(cid)) return
    var c = findChapter(cid); if (!c) return
    var info = document.querySelector('[data-cf-info]'); if (info) info.innerHTML = cfInfoHTML(c)
    var pill = document.querySelector('[data-cf-pill]')
    if (pill) { var d = chapterDone(c); pill.className = 'pill ' + (d ? 'ok' : 'warm'); pill.textContent = d ? '本章已完成' : '进行中' }
    var rd = document.querySelector('[data-act="toggle-read"]'); if (rd) rd.textContent = state.read[c.id] ? '已标记读完 ✓' : '标记为已读完'
    var endEl = document.querySelector('[data-ch-end]')
    if (completedCount() === TOTAL) {
      if (!endEl) {
        var foot = document.querySelector('.ch-footer')
        if (foot) foot.insertAdjacentHTML('afterend', '<div class="ch-end" data-ch-end>' + endBlockHTML() + '</div>')
      }
    } else if (endEl && endEl.parentNode) endEl.parentNode.removeChild(endEl)
  }
  function rerenderStep (cid, sid) {
    var el = document.querySelector('[data-step="' + sid + '"]')
    if (!el) return
    var c = findChapter(cid); if (!c) return
    var idx = -1
    for (var i = 0; i < c.steps.length; i++) if (c.steps[i].id === sid) idx = i
    if (idx < 0) return
    el.outerHTML = renderStep(c.id, c.steps[idx], idx)
  }
  /* 点击类改动 → 重新渲染单个步骤（或工具箱面板），并同步进度 */
  function maybeEndModal () {
    if (completedCount() === TOTAL && !state.endSeen) {
      state.endSeen = Date.now()
      save()
      showEndModal()
    }
  }
  function toastNewly (newly, msg) {
    if (newly && newly.length) {
      toast('第 ' + newly[0] + ' 章全部练习已完成')
      maybeEndModal()
    } else if (msg) toast(msg)
  }
  function afterStepAction (cid, sid, msg) {
    var newly = syncCompleted(); save()
    rerenderStep(cid, sid)
    updateChapterChrome(cid)
    updateRailProgress()
    toastNewly(newly, msg)
  }
  function groundHostChanged (key, msg) {
    var newly = syncCompleted(); save()
    if (key === 'tool') renderToolPanel()
    else if (route && route.name === 'ch') { rerenderStep(route.cid, key); updateChapterChrome(route.cid) }
    updateRailProgress()
    toastNewly(newly, msg)
  }
  function balanceChanged (inTool, msg) {
    var newly = syncCompleted(); save()
    if (inTool) renderToolPanel()
    else if (route && route.name === 'ch') { rerenderStep(route.cid, 'c21-balance'); updateChapterChrome(route.cid) }
    updateRailProgress()
    toastNewly(newly, msg)
  }
  function afterInputChange (cid, sid) {
    var newly = syncCompleted()
    if (sid) {
      var card = document.querySelector('[data-step="' + sid + '"]')
      if (card) {
        var st = findStep(cid, sid)
        var d = stepDone(findChapter(cid), st)
        card.classList.toggle('complete', d)
        var fl = card.querySelector('.step-flag'); if (fl) fl.classList.toggle('show', d)
        if (st && st.type === 'form' && st.minFilled) {
          var fh = card.querySelector('[data-fill-hint]')
          if (fh) fh.textContent = formFootText(cid, st)
        }
      }
    }
    updateChapterChrome(cid)
    updateRailProgress()
    saveSoon()
    if (newly.length) {
      toast('第 ' + newly[0] + ' 章全部练习已完成')
      maybeEndModal()
    }
  }

  /* ================================================================
     着陆计时、冲动计时
     ================================================================ */
  function startGrounding (key, secs) {
    var g = groundState(key)
    if (g.running) return
    g.running = true; g.finished = false; g.saved = false; g.startedAt = Date.now(); g.after = null
    g.secs = secs || 60
    g.prompts = groundPrompts(g.methods)
    if (g.timer) { clearInterval(g.timer); g.timer = null }
    groundHostChanged(key)
    g.timer = setInterval(function () { tickGrounding(key, g.secs) }, 250)
  }
  function tickGrounding (key, secs) {
    var g = ui.grounds[key]
    if (!g || !g.running) return
    var elapsed = (Date.now() - g.startedAt) / 1000
    if (elapsed >= secs) { finishGrounding(key); return }
    var stage = document.querySelector('.g-stage[data-uk="' + key + '"]')
    if (!stage) return
    var c = stage.querySelector('.g-count'); if (c) c.textContent = String(Math.ceil(secs - elapsed))
    var p = stage.querySelector('.g-prompt')
    var txt = g.prompts[Math.floor(elapsed / 5) % g.prompts.length] || ''
    if (p && p.textContent !== txt) p.textContent = txt
  }
  function finishGrounding (key) {
    var g = ui.grounds[key]; if (!g) return
    if (g.timer) { clearInterval(g.timer); g.timer = null }
    g.running = false; g.finished = true
    if (typeof g.after !== 'number' || g.after === null) g.after = (typeof g.before === 'number') ? g.before : 5
    groundHostChanged(key)
  }

  function tickUrge () {
    var u = ui.urge
    if (!u || !u.running) return
    var elapsed = (Date.now() - u.startedAt) / 1000
    if (elapsed >= 180) {
      if (u.timer) { clearInterval(u.timer); u.timer = null }
      u.running = false; u.finished = true
      if (typeof u.after !== 'number') u.after = u.before
      renderToolPanel()
      return
    }
    var t = elapsed % 19
    var phase, left
    if (t < 4) { phase = '吸气'; left = 4 - t } else if (t < 11) { phase = '屏息'; left = 11 - t } else { phase = '呼气'; left = 19 - t }
    var num = document.querySelector('[data-urge-num]'); if (num) num.textContent = String(Math.max(1, Math.ceil(left)))
    var ph = document.querySelector('[data-urge-phase]'); if (ph) ph.textContent = phase
    var pr = document.querySelector('[data-urge-prompt]')
    var txt = URGE_PROMPTS[Math.min(URGE_PROMPTS.length - 1, Math.floor(elapsed / 12))]
    if (pr && pr.textContent !== txt) pr.textContent = txt
    var lf = document.querySelector('[data-urge-left]'); if (lf) lf.textContent = '剩余约 ' + Math.ceil(180 - elapsed) + ' 秒'
  }
  function startUrge () {
    var u = ui.urge
    u.running = true; u.finished = false; u.saved = false; u.startedAt = Date.now(); u.after = null
    if (u.timer) { clearInterval(u.timer); u.timer = null }
    renderToolPanel()
    u.timer = setInterval(tickUrge, 200)
  }
  function stopUrge () {
    var u = ui.urge
    if (u.timer) { clearInterval(u.timer); u.timer = null }
    if (u.running) {
      u.running = false; u.finished = true
      if (typeof u.after !== 'number' || u.after === null) u.after = u.before
    }
    renderToolPanel()
  }

  /* ================================================================
     导出 / 导入 / 清空
     ================================================================ */
  function exportBackup () {
    try {
      var data = { app: 'trauma-addiction', version: 1, exportedAt: new Date().toISOString(), state: state }
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
      var url = URL.createObjectURL(blob)
      var a = document.createElement('a')
      a.href = url
      a.download = 'trauma-addiction-backup-' + todayStr() + '.json'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(function () { URL.revokeObjectURL(url) }, 1500)
      toast('已导出备份文件')
    } catch (e) { toast('导出失败：这个浏览器不支持下载') }
  }
  function handleImportFile (input) {
    var f = input.files && input.files[0]
    if (!f) return
    var reader = new FileReader()
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result))
        var st = (obj && typeof obj === 'object' && obj.state) ? obj.state : obj
        if (!st || typeof st !== 'object' || st.version !== 1) throw new Error('bad')
        ui.pendingImport = st
        showModal('<h2>用这份备份覆盖现在的记录？</h2><p>导入后，现在的答案、收藏、计划与签到都会被文件里的内容替换，且不能撤销。建议先「导出备份」保存当前记录。</p><div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">取消</button><button type="button" class="btn btn-primary" data-act="import-confirm">覆盖导入</button></div>')
      } catch (err) { toast('这个文件看起来不是有效的备份') }
    }
    reader.onerror = function () { toast('读取文件失败') }
    reader.readAsText(f)
    input.value = ''
  }

  /* ================================================================
     事件：点击
     ================================================================ */
  function ctxCid () { return (route && route.name === 'ch') ? route.cid : null }

  function onClick (e) {
    if (!e.target || !e.target.closest) return
    var sm = e.target.closest('.rail-part > summary')
    if (sm && !e.target.closest('[data-act]')) {
      e.preventDefault()
      var det = sm.parentNode
      var pid = det.getAttribute('data-part')
      ui.openParts = ui.openParts || {}
      ui.openParts[pid] = !det.open
      det.open = ui.openParts[pid]
      return
    }
    var t = e.target.closest('[data-act]')
    if (!t) return
    var act = t.getAttribute('data-act')
    var stepEl = t.closest('[data-step]')
    var sid = stepEl ? stepEl.getAttribute('data-step') : null
    var cid = ctxCid()
    var inTool = !!t.closest('#tool-body')

    switch (act) {
      case 'modal-back':
        if (e.target === t) closeModal()
        return
      case 'modal-close':
        closeModal()
        return

      /* --- 全站 --- */
      case 'open-crisis':
        openCrisis(false)
        return
      case 'go-help':
        closeModal()
        return
      case 'crisis-pick': {
        var v = t.getAttribute('data-v')
        var extra = document.getElementById('crisis-extra')
        if (v === 'risk') { if (extra) extra.innerHTML = crisisBoxHTML() }
        else if (v === 'call') { if (extra) extra.innerHTML = callBoxHTML() }
        else if (v === 'ground') { closeModal(); go('#/tool/ground') }
        else if (v === 'tool') { closeModal(); go('#/tool/urge') }
        else if (v === 'help') { closeModal(); go('#/help') }
        return
      }
      case 'menu':
        openDrawer()
        return
      case 'tool-tab':
        go('#/tool/' + t.getAttribute('data-tab'))
        return

      /* --- 表单 --- */
      case 'field-single': {
        if (!cid) return
        var f1 = t.getAttribute('data-f'), v1 = t.getAttribute('data-v')
        var fm = ensureFields(cid); fm[f1] = v1
        afterStepAction(cid, sid)
        if (sid === 'c29-form' && ((f1 === 'risk' && v1 === 'yes') || (f1 === 'promise' && v1 === 'no'))) openCrisis(f1 === 'risk')
        return
      }
      case 'field-multi': {
        if (!cid) return
        var f2 = t.getAttribute('data-f'), v2 = t.getAttribute('data-v')
        var step = findStep(cid, sid), fdef = null
        if (step && step.fields) for (var i = 0; i < step.fields.length; i++) if (step.fields[i].id === f2) fdef = step.fields[i]
        var fm2 = ensureFields(cid)
        var arr = Array.isArray(fm2[f2]) ? fm2[f2].slice() : []
        var at = arr.indexOf(v2)
        if (at >= 0) arr.splice(at, 1)
        else {
          if (fdef && fdef.max && arr.length >= fdef.max) { toast('最多选 ' + fdef.max + ' 项，先取消一项再选'); return }
          arr.push(v2)
        }
        fm2[f2] = arr
        afterStepAction(cid, sid)
        return
      }
      case 'scale-pill': {
        if (!cid) return
        ensureObj(state.scales, t.getAttribute('data-s'))[t.getAttribute('data-i')] = Number(t.getAttribute('data-v'))
        afterStepAction(cid, sid)
        return
      }
      case 'seg': {
        if (!cid) return
        ensureObj(state.sorters, t.getAttribute('data-s'))[t.getAttribute('data-i')] = t.getAttribute('data-val')
        afterStepAction(cid, sid)
        return
      }
      case 'sort-reveal':
        if (!sid) return
        ui.sortReveal[sid] = !ui.sortReveal[sid]
        rerenderStep(cid, sid)
        return

      /* --- 翻翻卡 --- */
      case 'deck-tab':
        ui.flash.deck = Number(t.getAttribute('data-deck')); ui.flash.idx = 0; ui.flash.flipped = false
        rerenderStep(cid, sid)
        return
      case 'flash-flip':
        ui.flash.flipped = !ui.flash.flipped
        rerenderStep(cid, sid)
        return
      case 'flash-nav': {
        var stepC = findStep(cid, sid)
        var len = stepC.decks[ui.flash.deck].cards.length
        var d = Number(t.getAttribute('data-d'))
        ui.flash.idx = (ui.flash.idx + d + len) % len
        ui.flash.flipped = false
        rerenderStep(cid, sid)
        return
      }
      case 'flash-rate': {
        var r = t.getAttribute('data-r')
        var key = ui.flash.deck + ':' + ui.flash.idx
        state.cards[key] = r
        var stepF = findStep(cid, sid)
        var len2 = stepF.decks[ui.flash.deck].cards.length
        ui.flash.idx = (ui.flash.idx + 1) % len2
        ui.flash.flipped = false
        afterStepAction(cid, sid, r === 'known' ? '已标记：记住了' : '已标记：再练')
        return
      }

      /* --- 技能 --- */
      case 'skill-cat':
        ui.skill.cat = t.getAttribute('data-cat')
        rerenderStep(cid, sid)
        return
      case 'skill-draw': {
        var pool = filteredSkills()
        if (!pool.length) pool = SKILLS
        var pick = pool[Math.floor(Math.random() * pool.length)]
        ui.skill.drawn = pick ? pick.id : null
        rerenderStep(cid, sid)
        return
      }
      case 'skill-toggle': {
        var skId = t.getAttribute('data-id')
        var ix = state.skills.indexOf(skId)
        if (ix >= 0) state.skills.splice(ix, 1); else state.skills.push(skId)
        afterStepAction(cid, sid)
        return
      }

      /* --- 信息保留矩阵 --- */
      case 'mx': {
        if (!cid) return
        var mxm = ensureObj(state.matrix, sid)
        var row = ensureObj(mxm, t.getAttribute('data-r'))
        var col = t.getAttribute('data-c') === 'good' ? 'g' : 'b'
        var kk = col + (t.getAttribute('data-k') === 'recv' ? 'r' : 'k')
        row[kk] = !row[kk]
        afterStepAction(cid, sid)
        return
      }

      /* --- 着陆 --- */
      case 'ground-method': {
        var uk = t.getAttribute('data-uk')
        var g = groundState(uk)
        var mid = t.getAttribute('data-v')
        var gi = g.methods.indexOf(mid)
        if (gi >= 0) g.methods.splice(gi, 1)
        else {
          if (g.methods.length >= 4) { toast('最多选 4 种，先取消一种再选'); return }
          g.methods.push(mid)
        }
        groundHostChanged(uk)
        return
      }
      case 'ground-start': {
        var uk2 = t.getAttribute('data-uk')
        var g2 = groundState(uk2)
        if (g2.methods.length < 2) { toast('先选 2—4 种你愿意试的着陆方法'); return }
        startGrounding(uk2, 60)
        return
      }
      case 'ground-stop':
        finishGrounding(t.getAttribute('data-uk'))
        return
      case 'ground-save': {
        var uk3 = t.getAttribute('data-uk')
        var g3 = groundState(uk3)
        if (!g3.finished) return
        var after3 = (typeof g3.after === 'number') ? g3.after : g3.before
        state.grounding = { before: g3.before, after: after3, methods: g3.methods.slice(), ts: Date.now(), done: true }
        g3.saved = true; g3.finished = true
        groundHostChanged(uk3, '这次着陆练习已保存')
        return
      }
      case 'ground-reset': {
        var uk4 = t.getAttribute('data-uk')
        var g4 = groundState(uk4)
        g4.finished = false; g4.saved = false; g4.after = null
        groundHostChanged(uk4)
        return
      }

      /* --- 反转天平 --- */
      case 'bal-goal':
        state.balance.plan.goalType = t.getAttribute('data-v')
        balanceChanged(inTool)
        return
      case 'bal-safe': {
        var vv = t.getAttribute('data-v')
        var arrS = state.balance.plan.safe
        var j = arrS.indexOf(vv)
        if (j >= 0) arrS.splice(j, 1); else arrS.push(vv)
        balanceChanged(inTool)
        return
      }
      case 'bal-add-safe': {
        var txt = String(ui.bal.safeCustom || '').trim()
        if (!txt) { toast('先写下想加的安全行为'); return }
        var arrS2 = state.balance.plan.safe
        if (arrS2.indexOf(txt) >= 0) { toast('已经在列表里了'); return }
        arrS2.push(txt)
        ui.bal.safeCustom = ''
        balanceChanged(inTool, '已加上：' + txt)
        return
      }
      case 'bal-log-safe': {
        var vs = t.getAttribute('data-v')
        var j2 = ui.bal.logSafe.indexOf(vs)
        if (j2 >= 0) ui.bal.logSafe.splice(j2, 1); else ui.bal.logSafe.push(vs)
        balanceChanged(inTool)
        return
      }
      case 'bal-save': {
        var plan = state.balance.plan
        if (!String(plan.unsafeText || '').trim()) { toast('先写下你想减少的不安全行为'); return }
        if (!plan.goalType) { toast('选一个目标类型：戒除、减少伤害或控制使用'); return }
        if (!String(plan.target || '').trim()) { toast('补全你的目标句：我想把____减少到____'); return }
        if (plan.safe.length < 2) { toast('至少选 2 项安全行为'); return }
        plan.savedAt = Date.now()
        balanceChanged(inTool, '计划已保存。现在可以开始每天记录了')
        return
      }
      case 'bal-log': {
        var plan2 = state.balance.plan
        if (!plan2.savedAt) { toast('先保存上面的计划，再开始记录'); return }
        if (!ui.bal.logUnsafe && !ui.bal.logSafe.length) { toast('至少记录一项：不安全次数，或做到的安全行为'); return }
        var today = todayStr()
        var logs = state.balance.logs
        var rec = { date: today, unsafe: Number(ui.bal.logUnsafe) || 0, safe: ui.bal.logSafe.slice(), ts: Date.now() }
        var replaced = false
        for (var li = 0; li < logs.length; li++) if (logs[li].date === today) { logs[li] = rec; replaced = true; break }
        if (!replaced) logs.push(rec)
        ui.bal.logUnsafe = 0; ui.bal.logSafe = []
        balanceChanged(inTool, '已记录今天。明天再来记一笔')
        return
      }

      /* --- 情境演练 --- */
      case 'sc-pick':
        ui.sc.pick = t.getAttribute('data-id')
        rerenderStep(cid, sid)
        return
      case 'sc-save': {
        if (!ui.sc || !ui.sc.pick) return
        var recS = ensureObj(state.scenarios, ui.sc.pick)
        if (!String(recS.q2 || '').trim()) { toast('至少写下第 2 题「更安全的应对」，再保存'); return }
        recS.done = true; recS.ts = Date.now()
        afterStepAction(cid, sid, '这个情境已完成，可以在手册里回看')
        return
      }

      /* --- 小测 --- */
      case 'quiz': {
        if (!cid) return
        state.quiz[t.getAttribute('data-i')] = t.getAttribute('data-v') === '1'
        afterStepAction(cid, sid)
        return
      }

      /* --- 章节 --- */
      case 'toggle-read': {
        if (!cid) return
        if (state.read[cid]) delete state.read[cid]; else state.read[cid] = Date.now()
        save()
        renderRoute()
        toast(state.read[cid] ? '已标记为读完' : '已取消读完标记')
        return
      }

      /* --- 冲动驾驭 --- */
      case 'urge-start':
        startUrge()
        return
      case 'urge-stop':
        stopUrge()
        return
      case 'urge-restart':
        ui.urge = freshUrge()
        renderToolPanel()
        return
      case 'urge-save': {
        var u2 = ui.urge
        var afterU = (typeof u2.after === 'number') ? u2.after : u2.before
        state.urgeLogs.unshift({ date: todayStr(), before: u2.before, after: afterU, ts: Date.now() })
        if (state.urgeLogs.length > 30) state.urgeLogs.length = 30
        save()
        ui.urge = freshUrge()
        renderToolPanel()
        toast('已保存这次记录')
        return
      }

      /* --- 安全签到 --- */
      case 'check-pick': {
        var cv = t.getAttribute('data-v')
        ui.check.pick = cv
        renderToolPanel()
        if (cv === 'crisis') openCrisis(true)
        return
      }
      case 'check-save': {
        var savedToday = (state.safety && state.safety.date === todayStr()) ? state.safety : null
        var pickC = ui.check.pick || (savedToday ? savedToday.level : null)
        if (!pickC) { toast('先选一项：今天安全吗？'); return }
        var noteVal = (ui.check.note !== null && ui.check.note !== undefined) ? ui.check.note : (savedToday ? (savedToday.note || '') : '')
        state.safety = { date: todayStr(), level: pickC, note: noteVal, ts: Date.now() }
        state.checkHistory = (state.checkHistory || []).filter(function (x) { return x.date !== todayStr() })
        state.checkHistory.unshift({ date: todayStr(), level: pickC })
        if (state.checkHistory.length > 30) state.checkHistory.length = 30
        save()
        ui.check = { pick: null, note: null }
        renderToolPanel()
        toast('已保存今天的签到')
        return
      }

      /* --- 手册 --- */
      case 'print':
        window.print()
        return
      case 'export':
        exportBackup()
        return
      case 'clear-all':
        showModal('<h2>清空全部记录？</h2><p>这会删除你在所有章节写下的答案、收藏的技能、天平计划、情境演练和签到记录。此操作不能撤销。建议先导出备份。</p><div class="modal-actions"><button type="button" class="btn btn-ghost" data-act="modal-close">再想想</button><button type="button" class="btn btn-danger" data-act="clear-confirm">确认清空</button></div>')
        return
      case 'clear-confirm':
        state = freshState()
        ui = {
          openParts: ui.openParts, sortReveal: {}, grounds: {}, flash: null, skill: null, sc: null,
          bal: { logUnsafe: 0, logSafe: [], safeCustom: '' }, urge: freshUrge(), check: { pick: null, note: null },
          pendingImport: null, lastRouteKey: ui.lastRouteKey
        }
        save(); closeModal(); renderRoute(); toast('已清空全部记录')
        return
      case 'import-confirm':
        if (ui.pendingImport) {
          stopAllTimers()
          state = normalize(ui.pendingImport)
          ui.pendingImport = null
          ui.flash = null; ui.skills = null
          ui.grounds = {}; ui.sc = { pick: null }; ui.bal = { logUnsafe: 0, logSafe: [], safeCustom: '' }
          save(); closeModal(); renderRoute(); toast('已导入备份')
        }
        return
    }
  }

  /* ================================================================
     事件：输入 / 变化 / 键盘 / 路由
     ================================================================ */
  function onInput (e) {
    var t = e.target
    if (!t || !t.getAttribute) return
    var kind = t.getAttribute('data-in')
    if (!kind) return
    if (kind === 'field') {
      if (!route || route.name !== 'ch') return
      var cid = route.cid
      var stepEl = t.closest('[data-step]')
      var sid = stepEl ? stepEl.getAttribute('data-step') : null
      var fid = t.getAttribute('data-f')
      var fm = ensureFields(cid)
      if (t.getAttribute('data-slider') === '1') {
        var val = Number(t.value)
        fm[fid] = val
        var fdef = findStep(cid, sid).fields.filter(function (x) { return x.id === fid })[0]
        var out = t.parentNode.querySelector('.slider-val')
        if (out && fdef) out.textContent = val + ' ' + (fdef.unit || '')
      } else {
        if (t.value === '') delete fm[fid]; else fm[fid] = t.value
      }
      afterInputChange(cid, sid)
      return
    }
    if (kind === 'skill-q') {
      if (!ui.skill) ui.skill = { cat: '全部', q: '', drawn: null }
      ui.skill.q = t.value
      var grid = document.querySelector('[data-skills-grid]')
      if (grid) grid.innerHTML = skillsGridHTML()
      return
    }
    if (kind === 'ground') {
      var key = t.getAttribute('data-uk')
      var which = t.getAttribute('data-which')
      var g = groundState(key)
      g[which] = Number(t.value)
      var o = t.parentNode.querySelector('output'); if (o) o.textContent = t.value
      return
    }
    if (kind === 'bal') {
      var k = t.getAttribute('data-k')
      var plan = state.balance.plan
      if (k === 'logUnsafe') {
        ui.bal.logUnsafe = Number(t.value)
        var sv = t.parentNode.querySelector('.slider-val'); if (sv) sv.textContent = t.value + ' 次'
        return
      }
      if (k === 'hoursNow' || k === 'hoursGoal') {
        plan[k] = Number(t.value)
        var sv2 = t.parentNode.querySelector('.slider-val'); if (sv2) sv2.textContent = t.value + ' 小时'
        saveSoon()
        return
      }
      if (k === 'safeCustom') { ui.bal.safeCustom = t.value; return }
      plan[k] = t.value
      saveSoon()
      return
    }
    if (kind === 'urge') {
      var ku = t.getAttribute('data-k')
      if (ku === 'level') ui.urge.before = Number(t.value)
      else ui.urge.after = Number(t.value)
      var ou = t.parentNode.querySelector('output'); if (ou) ou.textContent = t.value
      return
    }
    if (kind === 'check') {
      ui.check.note = t.value
      return
    }
    if (kind === 'sc' || kind === 'sc-custom') {
      if (!ui.sc || !ui.sc.pick) return
      var recS = ensureObj(state.scenarios, ui.sc.pick)
      if (kind === 'sc') recS[t.getAttribute('data-q')] = t.value
      else recS.customTitle = t.value
      saveSoon()
      return
    }
  }

  function onChange (e) {
    var t = e.target
    if (t && t.getAttribute && t.getAttribute('data-in') === 'import') { handleImportFile(t); return }
    /* 兜底：某些浏览器 range 只触发 change */
    if (t && t.getAttribute && t.getAttribute('data-in') && t.type === 'range') onInput(e)
  }

  function onKeyDown (e) {
    if (e.key === 'Escape' || e.keyCode === 27) {
      var root = document.getElementById('modal-root')
      if (root && root.innerHTML) closeModal()
    }
  }

  function go (hash) {
    if (location.hash === hash) renderRoute()
    else location.hash = hash
  }

  /* ---------- 启动 ---------- */
  function boot () {
    var db = document.getElementById('drawer-back')
    if (db) db.addEventListener('click', closeDrawer)
    document.addEventListener('click', onClick)
    document.addEventListener('input', onInput)
    document.addEventListener('change', onChange)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('hashchange', renderRoute)
    window.addEventListener('pagehide', save)
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') save() })
    renderRoute()
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
