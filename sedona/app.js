(function () {
  'use strict'

  var E = window.Engine
  var CHAPTERS = window.CHAPTERS
  var STORAGE_KEY = 'sedona.state.v1'
  var TOOL_OBJECTS = ['当下的一种感受', '一件我觉得不得不做的事', '一种想要改变的欲望', '一句「我能放下吗」']
  var TOOL_DURATIONS = [3, 5, 10]
  var REVIEW_PROMPTS = [
    { key: 'evening', kicker: '第 1 步 · 感受', title: '今天最强烈的一种感受', placeholder: '只写感受本身，例如紧、烦、空、期待，先不分析原因。' },
    { key: 'afternoon', kicker: '第 2 步 · 不得不', title: '今天一件我觉得不得不做的事', placeholder: '写那件事，以及当下对它的抵触或紧绷。' },
    { key: 'morning', kicker: '第 3 步 · 欲望', title: '今天察觉到的一种基本欲望', placeholder: '想要被认同、控制、安全妥当，或分离——写一个具体瞬间。' }
  ]

  var app = document.getElementById('app')
  var modalRoot = document.getElementById('modal-root')
  var toastEl = document.getElementById('toast')
  var bottomNav = document.getElementById('bottom-nav')

  var state = load()
  var route = { name: 'home' }
  var lastRoute = ''
  var lesson = { chapter: 0, step: 0 }
  var tool = null
  var timer = null
  var modalTimer = null
  var modalConfirm = null
  var pendingLesson = null
  var logDraft = { title: '', note: '' }
  var toastTimer = null

  function load() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return E.createState()
      var result = E.validateImport(raw)
      return result.ok ? result.state : E.createState()
    } catch (error) {
      return E.createState()
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
      return true
    } catch (error) {
      toast('存储空间不足，暂时无法保存')
      return false
    }
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    })
  }

  function toast(message) {
    toastEl.textContent = message
    toastEl.classList.add('show')
    clearTimeout(toastTimer)
    toastTimer = setTimeout(function () {
      toastEl.classList.remove('show')
    }, 2200)
  }

  function currentRoute() {
    var name = (location.hash || '').replace(/^#\/?/, '').split('/')[0]
    return ['home', 'lesson', 'tool', 'log', 'plan', 'about'].indexOf(name) >= 0 ? name : 'home'
  }

  function go(name) {
    if (name === 'tool') tool = freshTool()
    if (currentRoute() === name) {
      render()
      window.scrollTo(0, 0)
    } else {
      location.hash = '#/' + name
    }
  }

  function onRouteChange() {
    stopTimer()
    var name = currentRoute()
    if (name === 'tool' && lastRoute !== 'tool') tool = freshTool()
    if (name === 'lesson' && lastRoute !== 'lesson') {
      if (pendingLesson) {
        lesson = pendingLesson
        pendingLesson = null
      } else {
        lesson.chapter = E.firstIncomplete(state)
        lesson.step = 0
      }
    }
    lastRoute = name
    route = { name: name }
    render()
    window.scrollTo(0, 0)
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

  function mountWechatHome () {
    if (app.querySelector('.wechat-join')) return
    if (!E.getProgress(state).courseDone) return
    var anchor = app.querySelector('.progress-card')
    if (!anchor) return
    anchor.insertAdjacentHTML('afterend', wechatJoinCard())
  }

  function render() {
    if (route.name === 'lesson') renderLesson()
    else if (route.name === 'tool') renderTool()
    else if (route.name === 'log') renderLog()
    else if (route.name === 'plan') renderPlan()
    else if (route.name === 'about') renderAbout()
    else renderHome()
    updateNav(route.name)
    if (route.name === 'home') mountWechatHome()
  }

  function updateNav(name) {
    var active = name === 'lesson' ? 'home' : name
    Array.prototype.forEach.call(bottomNav.querySelectorAll('[data-nav]'), function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-nav') === active)
    })
  }

  /* ---------- 首页 ---------- */

  function renderHome() {
    var progress = E.getProgress(state)
    var continueLabel = progress.courseDone
      ? '再看一遍最后一节'
      : (progress.done === 0 ? '开始第 1 节' : '继续第 ' + (progress.nextIndex + 1) + ' 节')
    var chapterHtml = CHAPTERS.map(function (chapter, index) {
      var done = E.isChapterDone(state, index)
      var unlocked = E.isChapterUnlocked(state, index)
      var status = done ? '已完成' : (unlocked ? '可学习' : '完成上一节后解锁')
      return '' +
        '<button class="chapter ' + (done ? 'done ' : '') + (unlocked ? '' : 'locked') + '"' +
        ' data-act="open-chapter" data-index="' + index + '"' + (unlocked ? '' : ' disabled') + '>' +
        '<span class="chapter-index">' + (done ? '✓' : String(index + 1).padStart(2, '0')) + '</span>' +
        '<span class="chapter-main">' +
        '<span class="chapter-kicker">' + esc(chapter.kicker) + ' · ' + chapter.minutes + ' 分钟</span>' +
        '<span class="chapter-title">' + esc(chapter.title) + '</span>' +
        '<span class="chapter-status">' + status + '</span>' +
        '</span>' +
        '<span class="chapter-arrow">' + (unlocked ? '→' : '·') + '</span>' +
        '</button>'
    }).join('')

    app.innerHTML = '' +
      '<section class="hero">' +
      '<p class="kicker">8 节 · 约 50 分钟 · 纯本地</p>' +
      '<h1><span>释放</span><span>练习</span></h1>' +
      '<p class="lead">按《圣多纳释放法》原书章节，把基本释放、情绪地图、抵触与四种欲望，落成每天几分钟做得到的小练习。</p>' +
      '</section>' +

      '<section class="card progress-card">' +
      '<div class="progress-top"><span>课程进度</span><strong>' + progress.done + ' / ' + progress.total + '</strong></div>' +
      '<div class="bar"><span style="width:' + progress.percent + '%"></span></div>' +
      '<button class="btn btn-primary" data-act="continue">' + continueLabel + '</button>' +
      '</section>' +

      '<button class="dark-card" data-act="open-tool">' +
      '<span class="dark-eyebrow">今天想练哪一样？</span>' +
      '<span class="dark-title">对准感受做释放，或回看今天</span>' +
      '<span class="dark-meta">定心工具 · 基本释放问题 → 感受回顾 → 留下一笔记录</span>' +
      '<span class="dark-cta">打开工具 →</span>' +
      '</button>' +

      '<section class="section">' +
      '<div class="section-head"><h2>课程</h2><span>按顺序解锁</span></div>' +
      '<div class="chapter-list">' + chapterHtml + '</div>' +
      '</section>' +

      '<section class="note-card">' +
      '<p>这是一套阅读陪伴式练习，不提供医疗、心理或宗教服务。数据只保存在这台设备的浏览器里。</p>' +
      '<button class="link-btn" data-act="about">了解这套练习的边界 →</button>' +
      '</section>'
  }

  /* ---------- 课程 ---------- */

  function openChapter(index) {
    if (!E.isChapterUnlocked(state, index)) {
      toast('先完成上一节')
      return
    }
    lesson.chapter = index
    lesson.step = 0
    pendingLesson = currentRoute() === 'lesson' ? null : { chapter: index, step: 0 }
    go('lesson')
  }

  function renderLesson() {
    var chapter = CHAPTERS[lesson.chapter]
    if (!chapter) {
      app.innerHTML = '<section class="card empty"><p>没有找到这一节。</p><button class="btn btn-primary" data-act="home">回首页</button></section>'
      return
    }
    if (!E.isChapterUnlocked(state, lesson.chapter)) {
      app.innerHTML = '<section class="card empty"><h2>这一节还没有解锁</h2><p>按顺序完成上一节，再回来。</p><button class="btn btn-primary" data-act="home">回首页</button></section>'
      return
    }

    var step = chapter.steps[lesson.step] || chapter.steps[0]
    var isLast = lesson.step === chapter.steps.length - 1
    var dots = chapter.steps.map(function (item, index) {
      return '<span class="dot ' + (index === lesson.step ? 'on' : (index < lesson.step ? 'past' : '')) + '"></span>'
    }).join('')

    app.innerHTML = '' +
      '<section class="lesson">' +
      '<div class="lesson-top">' +
      '<button class="link-btn" data-act="home">← 返回</button>' +
      '<span class="lesson-count">' + (lesson.step + 1) + ' / ' + chapter.steps.length + '</span>' +
      '</div>' +
      '<div class="dots">' + dots + '</div>' +
      '<p class="kicker">' + esc(chapter.kicker) + '</p>' +
      '<h1 class="lesson-h1">' + esc(chapter.title) + '</h1>' +
      '<div class="card lesson-card">' + renderStep(step) + '</div>' +
      '<div class="lesson-footer">' +
      '<button class="btn btn-ghost" data-act="lesson-prev"' + (lesson.step === 0 ? ' disabled' : '') + '>上一步</button>' +
      '<button class="btn btn-primary" data-act="lesson-next">' + (isLast ? '完成本节' : '下一步') + '</button>' +
      '</div>' +
      '</section>'
  }

  function renderStep(step) {
    if (step.type === 'cover') {
      return '' +
        '<div class="cover">' +
        '<h2>' + esc(step.title) + '</h2>' +
        step.body.map(function (p) { return '<p>' + esc(p) + '</p>' }).join('') +
        (step.note ? '<p class="note">' + esc(step.note) + '</p>' : '') +
        '</div>'
    }

    if (step.type === 'read') {
      return '' +
        '<div class="read">' +
        '<h2>' + esc(step.title) + '</h2>' +
        step.body.map(function (p) { return '<p>' + esc(p) + '</p>' }).join('') +
        (step.bullets && step.bullets.length
          ? '<ul class="bullets">' + step.bullets.map(function (item) { return '<li>' + esc(item) + '</li>' }).join('') + '</ul>'
          : '') +
        (step.note ? '<p class="note">' + esc(step.note) + '</p>' : '') +
        '</div>'
    }

    if (step.type === 'choice') {
      var selected = state.answers[step.key]
      var options = step.options.map(function (option) {
        var active = selected === option.value
        return '' +
          '<button class="option ' + (active ? 'selected ' + option.tone : '') + '"' +
          ' data-act="select-option" data-key="' + esc(step.key) + '" data-value="' + esc(option.value) + '">' +
          '<span class="option-text">' + esc(option.text) + '</span>' +
          (active ? '<span class="feedback ' + option.tone + '">' + esc(option.feedback) + '</span>' : '') +
          '</button>'
      }).join('')
      return '' +
        '<div class="choice">' +
        '<h2>' + esc(step.question) + '</h2>' +
        (step.hint ? '<p class="muted small">' + esc(step.hint) + '</p>' : '') +
        '<div class="options">' + options + '</div>' +
        '</div>'
    }

    if (step.type === 'reflect') {
      return '' +
        '<div class="reflect">' +
        '<h2>' + esc(step.prompt) + '</h2>' +
        '<textarea class="textarea" rows="5" maxlength="500" placeholder="' + esc(step.placeholder || '') + '"' +
        ' data-field="reflection" data-key="' + esc(step.key) + '">' + esc(state.reflections[step.key] || '') + '</textarea>' +
        '<p class="muted small">不用写给任何人看，写给自己就好。</p>' +
        '</div>'
    }

    if (step.type === 'checklist') {
      var chosen = state.checklist[step.key] || []
      var chips = step.options.map(function (option) {
        var active = chosen.indexOf(option) >= 0
        return '<button class="chip ' + (active ? 'active' : '') + '" data-act="toggle-check"' +
          ' data-key="' + esc(step.key) + '" data-value="' + esc(option) + '">' + esc(option) + '</button>'
      }).join('')
      return '' +
        '<div class="checklist">' +
        '<h2>' + esc(step.prompt) + '</h2>' +
        (step.hint ? '<p class="muted small">' + esc(step.hint) + '</p>' : '') +
        '<div class="chips">' + chips + '</div>' +
        '</div>'
    }

    if (step.type === 'focus') {
      return '' +
        '<div class="practice">' +
        '<h2>' + esc(step.title) + '</h2>' +
        (step.body ? '<p>' + esc(step.body) + '</p>' : '') +
        '<div class="speak-sentence">' + esc(step.object || '当下的一种感受') + '</div>' +
        '<button class="btn btn-warm" data-act="lesson-focus" data-seconds="' + (step.seconds || 60) + '"' +
        ' data-object="' + esc(step.object || '当下的一种感受') + '">' + esc(step.buttonText || '开始释放') + '</button>' +
        (step.note ? '<p class="muted small">' + esc(step.note) + '</p>' : '') +
        '</div>'
    }

    if (step.type === 'summary') {
      return '' +
        '<div class="summary">' +
        '<span class="summary-mark">本节小结</span>' +
        '<h2>' + esc(step.title) + '</h2>' +
        '<ul class="bullets">' + step.bullets.map(function (item) { return '<li>' + esc(item) + '</li>' }).join('') + '</ul>' +
        '</div>'
    }

    return '<p>未知内容类型。</p>'
  }

  function nextLessonStep() {
    var chapter = CHAPTERS[lesson.chapter]
    if (lesson.step < chapter.steps.length - 1) {
      lesson.step += 1
      render()
      window.scrollTo(0, 0)
      return
    }

    var result = E.completeChapter(state, lesson.chapter)
    save()
    if (!result.ok) {
      toast(result.error || '暂时无法完成')
      return
    }
    var isLast = lesson.chapter === CHAPTERS.length - 1
    var body = isLast
      ? '<p>8 节练习到这里就结束了。课程会一直留在本地，随时可以回来重看。</p><p>下一步：去「定心」练一次，或者写一份自己的练习计划。</p>'
      : '<p>你已经完成「' + esc(chapter.title) + '」。下一节是「' + esc(CHAPTERS[lesson.chapter + 1].title) + '」。</p><p>不用一次做完，按自己的节奏来。</p>'
    var actions = isLast
      ? [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '去写计划', act: 'lesson-plan', primary: true }]
      : [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '下一节', act: 'next-lesson', primary: true }]
    if (isLast) body += wechatJoinCard()
    openModal({ title: '这一节完成了', body: body, actions: actions })
  }

  /* ---------- 定心工具 ---------- */

  function freshTool() {
    return {
      mode: '',
      stage: 'intro',
      object: '当下的一种感受',
      minutes: 5,
      remaining: 0,
      note: '',
      reviewIndex: 0,
      review: { evening: '', afternoon: '', morning: '' }
    }
  }

  function renderTool() {
    if (!tool) tool = freshTool()
    var body = ''
    if (tool.stage === 'intro') {
      body = '' +
        '<p class="kicker">定心 · 大约 5 分钟</p>' +
        '<h1 class="tool-title">选一样，开始</h1>' +
        '<p class="lead">书里的基础动作：对准一个对象，用基本释放问题走几轮；或回看今天的感受与「不得不」。</p>' +
        '<button class="tool-card" data-act="tool-mode-focus">' +
        '<span class="tool-card-index">01</span>' +
        '<span class="tool-card-main"><strong>释放</strong><span>一种感受、一件不得不做的事，或一句「我能放下吗」。</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<button class="tool-card" data-act="tool-mode-review">' +
        '<span class="tool-card-index">02</span>' +
        '<span class="tool-card-main"><strong>感受回顾</strong><span>回看今天的感受、「不得不」与基本欲望。</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<p class="muted small center">如果此刻情绪很重，可以只做一分钟，或者改天再来。</p>'
    } else if (tool.stage === 'focus-setup') {
      body = '' +
        '<p class="kicker">释放 · 第 1 步</p>' +
        '<h1 class="tool-title">这一轮对准什么？</h1>' +
        '<p class="field-label">对象</p>' +
        '<div class="chips">' + TOOL_OBJECTS.map(function (item) {
          return '<button class="chip ' + (tool.object === item ? 'active' : '') + '" data-act="tool-object" data-value="' + esc(item) + '">' + esc(item) + '</button>'
        }).join('') + '</div>' +
        '<p class="field-label">时长</p>' +
        '<div class="chips">' + TOOL_DURATIONS.map(function (item) {
          return '<button class="chip ' + (tool.minutes === item ? 'active' : '') + '" data-act="tool-minutes" data-value="' + item + '">' + item + ' 分钟</button>'
        }).join('') + '</div>' +
        '<button class="btn btn-primary" data-act="tool-focus-start">开始释放</button>' +
        '<p class="muted small center">问：我能放下吗？我愿意吗？什么时候？走神了就回来问。</p>'
    } else if (tool.stage === 'focus-run') {
      body = '' +
        '<p class="kicker">释放 · ' + esc(tool.object) + '</p>' +
        '<h1 class="tool-title center">只问这几句</h1>' +
        '<div class="breathe-wrap"><div class="breathe-circle"><span id="tool-count">' + formatTime(tool.remaining) + '</span></div></div>' +
        '<p class="lead center">对准「' + esc(tool.object) + '」，问：我能放下吗？我愿意吗？什么时候？发现走神，就轻轻回来，不必自责。</p>' +
        '<button class="btn btn-ghost" data-act="tool-focus-end">提前结束</button>'
    } else if (tool.stage === 'focus-done') {
      body = '' +
        '<p class="kicker">释放 · 结束</p>' +
        '<h1 class="tool-title">刚才，心里有没有松一点？</h1>' +
        '<p class="lead">随便写一句。写不出来，留空也可以。</p>' +
        '<textarea class="textarea" rows="4" maxlength="400" placeholder="例如：还是紧；愿意放下了一点；一直在想该不该改。" data-field="tool-focus-note">' + esc(tool.note) + '</textarea>' +
        '<button class="btn btn-primary" data-act="tool-focus-save">保存这次练习</button>'
    } else if (tool.stage === 'review-1' || tool.stage === 'review-2' || tool.stage === 'review-3') {
      var index = tool.reviewIndex
      var prompt = REVIEW_PROMPTS[index]
      body = '' +
        '<p class="kicker">' + esc(prompt.kicker) + '</p>' +
        '<h1 class="tool-title">' + esc(prompt.title) + '</h1>' +
        '<textarea class="textarea" rows="5" maxlength="400" placeholder="' + esc(prompt.placeholder) + '"' +
        ' data-field="review-' + prompt.key + '">' + esc(tool.review[prompt.key] || '') + '</textarea>' +
        '<button class="btn btn-primary" data-act="review-next">' + (index === REVIEW_PROMPTS.length - 1 ? '看看今天的轨迹' : '下一步') + '</button>' +
        '<button class="link-btn block" data-act="review-skip">这一条先跳过</button>' +
        '<p class="muted small center">只描述感受与事实，先不评价自己。</p>'
    } else if (tool.stage === 'review-done') {
      var filled = REVIEW_PROMPTS.filter(function (item) { return (tool.review[item.key] || '').trim() })
      body = '' +
        '<p class="kicker">感受回顾 · 收束</p>' +
        '<h1 class="tool-title">今天的三处入口</h1>' +
        (filled.length
          ? '<ul class="bullets">' + filled.map(function (item) {
            return '<li><strong>' + esc(item.kicker.replace('第 ' + (REVIEW_PROMPTS.indexOf(item) + 1) + ' 步 · ', '')) + '：</strong>' + esc(tool.review[item.key]) + '</li>'
          }).join('') + '</ul>'
          : '<p class="muted">这次没有写下内容。可以保存一条空记录，或者回去补一句。</p>') +
        '<button class="btn btn-primary" data-act="review-save">保存这次复盘</button>' +
        '<button class="link-btn block" data-act="review-back">回去补一句</button>'
    } else {
      var isReview = tool.mode === 'review'
      body = '' +
        '<div class="done-mark">✓</div>' +
        '<h1 class="tool-title center">' + (isReview ? '今天的感受被看见了一次' : '你给了释放一次练习') + '</h1>' +
        '<p class="lead center">' + (isReview
          ? '回顾不是检讨。能对准感受，就已经在练习。'
          : '一分钟也算数。明天再问一轮，比今天做很久更可靠。') + '</p>' +
        '<div class="done-actions">' +
        '<button class="btn btn-primary" data-act="tool-done-home">回首页</button>' +
        '<button class="btn btn-ghost" data-act="tool-done-log">看看记录</button>' +
        '</div>' +
        '<button class="link-btn block" data-act="tool-again">再练一次</button>'
    }

    app.innerHTML = '<section class="tool-page">' + body + '</section>'
  }

  function formatTime(seconds) {
    var value = Math.max(0, seconds)
    var minutes = Math.floor(value / 60)
    var rest = value % 60
    return (minutes < 10 ? '0' + minutes : String(minutes)) + ':' + (rest < 10 ? '0' + rest : String(rest))
  }

  function startCountdown(elementId, seconds, onDone) {
    stopTimer()
    tool.remaining = seconds
    updateCountdown(elementId, tool.remaining)
    timer = setInterval(function () {
      tool.remaining -= 1
      if (tool.remaining <= 0) {
        stopTimer()
        tool.remaining = 0
        onDone()
        return
      }
      updateCountdown(elementId, tool.remaining)
    }, 1000)
  }

  function updateCountdown(elementId, seconds) {
    var el = document.getElementById(elementId)
    if (el) el.textContent = formatTime(seconds)
  }

  function stopTimer() {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  function startFocusRun() {
    tool.stage = 'focus-run'
    tool.mode = 'focus'
    tool.remaining = tool.minutes * 60
    render()
    window.scrollTo(0, 0)
    startCountdown('tool-count', tool.minutes * 60, function () {
      tool.stage = 'focus-done'
      render()
      toast('时间到。慢慢回来。')
    })
  }

  function openReview(index) {
    tool.mode = 'review'
    tool.reviewIndex = index
    tool.stage = 'review-' + (index + 1)
    render()
    window.scrollTo(0, 0)
  }

  function saveFocusLog() {
    var log = E.addLog(state, {
      kind: 'focus',
      title: tool.object,
      minutes: tool.minutes,
      note: tool.note
    })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.stage = 'done'
    render()
    window.scrollTo(0, 0)
  }

  function reviewText() {
    var names = { evening: '感受', afternoon: '不得不', morning: '欲望' }
    return REVIEW_PROMPTS.filter(function (item) {
      return (tool.review[item.key] || '').trim()
    }).map(function (item) {
      return names[item.key] + '：' + tool.review[item.key].trim()
    }).join('\n')
  }

  function saveReviewLog() {
    var note = reviewText()
    if (!note) {
      toast('至少写一条，再保存')
      return
    }
    var log = E.addLog(state, { kind: 'review', title: '感受回顾', note: note })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.stage = 'done'
    render()
    window.scrollTo(0, 0)
  }

  function openFocusModal(seconds, object) {
    var remaining = seconds
    var total = seconds
    openModal({
      title: object + ' · ' + formatTime(total),
      body: '<div class="breathe-wrap modal-breathe"><div class="breathe-circle"><span id="modal-focus-count">' + formatTime(total) + '</span></div></div>' +
        '<p class="center muted">对准「' + esc(object) + '」，问能不能放下。走神了就轻轻回来。</p>',
      actions: [{ label: '结束', act: 'modal-close' }]
    })
    modalTimer = setInterval(function () {
      remaining -= 1
      var el = document.getElementById('modal-focus-count')
      if (remaining <= 0) {
        clearInterval(modalTimer)
        modalTimer = null
        closeModal()
        toast('时间到。回来就好。')
        return
      }
      if (el) el.textContent = formatTime(remaining)
    }, 1000)
  }

  /* ---------- 记录 ---------- */

  var MANUAL_TITLES = ['释放练习', '感受回顾', '读了一节', '其他']
  var KIND_LABELS = { focus: '释放', review: '回顾', note: '手记' }

  function renderLog() {
    var stats = E.logStats(state)
    var logs = state.logs.map(function (log) {
      return '' +
        '<article class="log-item">' +
        '<div class="log-top">' +
        '<strong>' + esc(log.title) + '</strong>' +
        '<span class="log-time">' + timeText(log.createdAt) + '</span>' +
        '</div>' +
        '<p class="log-meta">' + esc(KIND_LABELS[log.kind] || '手记') +
        (log.minutes ? ' · ' + log.minutes + ' 分钟' : '') + '</p>' +
        (log.note ? '<p class="log-note">' + esc(log.note) + '</p>' : '') +
        '<button class="link-btn danger" data-act="log-delete" data-id="' + esc(log.id) + '">删除</button>' +
        '</article>'
    }).join('')

    app.innerHTML = '' +
      '<section class="page-head">' +
      '<p class="kicker">记录</p>' +
      '<h1>看见自己来过</h1>' +
      '<p class="lead">记录不是打卡，也不是考试。它只是让你看见：哪些时刻你对准了感受，哪些时刻又抓紧了。</p>' +
      '</section>' +

      '<section class="stats">' +
      '<div class="stat"><strong>' + stats.total + '</strong><span>全部记录</span></div>' +
      '<div class="stat"><strong>' + stats.week + '</strong><span>近 7 天</span></div>' +
      '<div class="stat"><strong>' + stats.focusMinutes + '</strong><span>释放分钟</span></div>' +
      '<div class="stat"><strong>' + stats.streak + '</strong><span>连续天数</span></div>' +
      '</section>' +

      '<section class="card">' +
      '<h2>手动记一笔</h2>' +
      '<p class="field-label">类型</p>' +
      '<div class="chips">' + MANUAL_TITLES.map(function (item) {
        return '<button class="chip ' + (logDraft.title === item ? 'active' : '') + '" data-act="log-title" data-value="' + esc(item) + '">' + esc(item) + '</button>'
      }).join('') + '</div>' +
      '<textarea class="textarea" rows="3" maxlength="400" placeholder="想说一句什么？也可以留空。" data-field="log-note">' + esc(logDraft.note) + '</textarea>' +
      '<button class="btn btn-primary" data-act="log-save">保存记录</button>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>最近</h2><span>' + state.logs.length + ' 条</span></div>' +
      (logs ? '<div class="log-list">' + logs + '</div>' : '<div class="empty-soft">还没有记录。去「定心」做一次练习，就会自动留下记录。</div>') +
      '</section>' +

      '<section class="note-card">' +
      '<p>断几天不代表前功尽弃。连续天数只是一个参考，不是分数。</p>' +
      '<button class="link-btn" data-act="open-tool">去定心练一次 →</button>' +
      '</section>'
  }

  function timeText(timestamp) {
    var d = new Date(timestamp)
    var pad = function (n) { return n < 10 ? '0' + n : String(n) }
    return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  }

  function saveManualLog() {
    if (!logDraft.title) {
      toast('先选一个类型')
      return
    }
    var log = E.addLog(state, { kind: 'note', title: logDraft.title, note: logDraft.note })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    logDraft = { title: '', note: '' }
    render()
    toast('已记录')
  }

  /* ---------- 计划 ---------- */

  var GOALS = [
    { value: 'focus', label: '先练释放' },
    { value: 'review', label: '先练感受回顾' },
    { value: 'both', label: '两样都练' },
    { value: 'unsure', label: '还没想好' }
  ]
  var ANCHOR_TIMES = [
    { value: 'morning', label: '早晨' },
    { value: 'noon', label: '午间' },
    { value: 'evening', label: '睡前' },
    { value: 'flexible', label: '不固定' }
  ]
  var DISCIPLINES = [
    '对准当下感受',
    '问「我能放下吗」',
    '问「我愿意吗」',
    '问「什么时候」',
    '欢迎抵触',
    '放下想要改变的欲望',
    '辨认四种基本欲望'
  ]

  function goalLabel(value) {
    for (var i = 0; i < GOALS.length; i += 1) {
      if (GOALS[i].value === value) return GOALS[i].label
    }
    return '还没选择'
  }

  function renderPlan() {
    var plan = state.plan

    app.innerHTML = '' +
      '<section class="page-head">' +
      '<p class="kicker">我的计划</p>' +
      '<h1>把练习放进一天里</h1>' +
      '<p class="lead">不需要写得漂亮。越具体，越容易在累的时候想起来。</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>我想先练</h2>' +
      '<div class="chips">' + GOALS.map(function (goal) {
        return '<button class="chip ' + (plan.goal === goal.value ? 'active' : '') + '" data-act="plan-goal" data-value="' + goal.value + '">' + goal.label + '</button>'
      }).join('') + '</div>' +

      '<h2 class="mt">我的意图</h2>' +
      '<input class="input" value="' + esc(plan.intention) + '" placeholder="我想轻松一点 / 想少被情绪拖着走" data-field="plan-intention">' +

      '<h2 class="mt">我带着什么问题</h2>' +
      '<input class="input" value="' + esc(plan.question) + '" placeholder="例如：我到底在抓什么不放？" data-field="plan-question">' +
      '<p class="muted small">问题可以很普通，比如：我现在最想改变什么？</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>固定的时间与地点</h2>' +
      '<div class="chips">' + ANCHOR_TIMES.map(function (item) {
        return '<button class="chip ' + (plan.anchorTime === item.value ? 'active' : '') + '" data-act="plan-time" data-value="' + item.value + '">' + item.label + '</button>'
      }).join('') + '</div>' +
      '<input class="input mt" value="' + esc(plan.anchorPlace) + '" placeholder="例如：床头、阳台、通勤的地铁上" data-field="plan-place">' +
      '<p class="muted small">作者建议：不必很长；关键是在需要时想起问那几句。</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>这一周先练的三个动作</h2>' +
      '<p class="muted small">来自书里的基本释放动作，最多选三条。选太多，等于没选。</p>' +
      '<div class="chips">' + DISCIPLINES.map(function (value) {
        return '<button class="chip ' + (plan.disciplines.indexOf(value) >= 0 ? 'active' : '') + '" data-act="plan-discipline" data-value="' + esc(value) + '">' + esc(value) + '</button>'
      }).join('') + '</div>' +
      '<h2 class="mt">提醒自己的一句话</h2>' +
      '<input class="input" value="' + esc(plan.motto) + '" placeholder="例如：先欢迎，再问愿不愿意放下。" data-field="plan-motto">' +
      '<button class="btn btn-primary" data-act="plan-save">保存计划</button>' +
      '</section>' +

      '<section class="card dark-preview">' +
      '<div class="preview-head"><span>计划卡</span><button class="link-btn light" data-act="plan-copy">复制</button></div>' +
      '<pre id="plan-preview">' + esc(E.planText(state)) + '</pre>' +
      '</section>' +

      '<section class="card">' +
      '<h2>数据与隐私</h2>' +
      '<p class="muted small">所有内容只保存在这台设备的浏览器里。导出文件包含你的个人记录，请自行保管。</p>' +
      '<div class="data-actions">' +
      '<button class="btn btn-ghost" data-act="export">导出备份</button>' +
      '<button class="btn btn-ghost" data-act="import">导入备份</button>' +
      '</div>' +
      '<input id="import-file" type="file" accept="application/json,.json" hidden>' +
      '<button class="link-btn danger block" data-act="clear">清空所有数据</button>' +
      '</section>' +

      '<p class="muted small center">目标：' + esc(goalLabel(plan.goal)) + ' · 已完成 ' + state.completed.length + ' / 8 节</p>'
  }

  function updatePlanPreview() {
    var el = document.getElementById('plan-preview')
    if (el) el.textContent = E.planText(state)
  }

  function toggleIn(list, value) {
    var index = list.indexOf(value)
    if (index >= 0) list.splice(index, 1)
    else list.push(value)
  }

  function copyText(text, successMessage) {
    function fallback() {
      var area = document.createElement('textarea')
      area.value = text
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      var ok = false
      try { ok = document.execCommand('copy') } catch (error) { ok = false }
      document.body.removeChild(area)
      toast(ok ? successMessage : '复制失败，请手动选择文本')
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () {
        toast(successMessage)
      }, fallback)
    } else {
      fallback()
    }
  }

  function exportBackup() {
    var blob = new Blob([E.exportState(state)], { type: 'application/json' })
    var url = URL.createObjectURL(blob)
    var link = document.createElement('a')
    link.href = url
    link.download = 'sedona-backup-' + E.dateStr() + '.json'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    setTimeout(function () { URL.revokeObjectURL(url) }, 1000)
    toast('备份已下载')
  }

  function handleImport(file) {
    if (!file) return
    var reader = new FileReader()
    reader.onload = function () {
      var result = E.validateImport(String(reader.result))
      if (!result.ok) {
        toast(result.error || '备份无效')
        return
      }
      confirmModal({
        title: '导入备份？',
        body: '<p>这会覆盖当前设备上的练习、计划和记录。</p>',
        confirmText: '覆盖导入',
        danger: true,
        onConfirm: function () {
          state = result.state
          save()
          go('home')
          toast('已导入')
        }
      })
    }
    reader.readAsText(file)
  }

  /* ---------- 关于 ---------- */

  function renderAbout() {
    var principles = [
      { title: '按原书章节重述', body: '这套练习按《圣多纳释放法》原书第一至九章中可独立成节的八个单元编排：基本释放、情绪路线图、抵触、想要改变的欲望、潜在欲望五步、四种基本欲望、目标流程、喜欢/讨厌流程。第十至十二章因本译本正文缺失，不纳入课程。中文为本页原创重述，不长段摘录原文。' },
      { title: '练习先于相信', body: '你不需要先接受书里的任何形而上学说法，才能试这些动作。先对准一种感受，问自己能不能放下、愿不愿意、什么时候，看看它对你有没有帮助。' },
      { title: '不追求特殊体验', body: '松一点、清楚一点，本身就是收获。如果练习让你越来越追求痛快或神奇感觉，反而要停下来，回到书里说的欢迎与允许。' },
      { title: '释放不是压抑或发泄', body: '书里把释放放在压抑与表达之间。练习要求的是努力对准与放下，不是对自己打分，也不是对别人表演情绪。' },
      { title: '回到生活才算数', body: '作者反复把方法放回工作、关系与日常决定里。能把一件「不得不」变轻松一点，比追求完美的释放体验更说明方向对了。' },
      { title: '专业帮助是负责', body: '如果你有精神疾病史、正在服药，或近期经历重大丧失，开始这类自助练习前，先和医生或心理咨询师聊一聊。阅读陪伴练习不能替代诊断和治疗。' }
    ]
    var notList = [
      '不提供医疗、心理或精神科诊断与治疗，也不是宗教服务。',
      '不承诺发财、疗愈疾病或任何神奇结果。',
      '不要求你加入任何组织，也不收集你的任何数据。',
      '不把书中主张当作已被科学证实的结论。',
      '不鼓励你在情绪危机中独自硬撑。',
      '不补写本译本缺失的第十至十二章专章正文。'
    ]
    var helpList = [
      '持续情绪低落、焦虑或失眠超过两周，明显影响生活。',
      '出现幻觉、妄想，或分不清想象与现实。',
      '有伤害自己或他人的念头。',
      '练习后越来越孤立、作息紊乱，或强烈依恋某种体验。'
    ]
    var references = [
      '海尔·德沃斯金（Hale Dwoskin）著，kelly_seven 译：《圣多纳释放法》（The Sedona Method）。本页练习依据该中文译本第一至九章可核对正文重述。',
      '方法渊源书中归于莱斯特·莱文森（Lester Levenson）与圣多纳释放法传统；本页不替代原书，也不收录二手摘要。'
    ]

    app.innerHTML = '' +
      '<section class="page-head">' +
      '<p class="kicker">关于</p>' +
      '<h1>这套练习的边界</h1>' +
      '<p class="lead">这是阅读陪伴式练习，不是宗教服务、心理治疗或医疗建议。</p>' +
      '</section>' +
      '<section class="card principles">' + principles.map(function (item, index) {
        return '<div class="principle"><span>' + (index + 1) + '</span><div><h2>' + esc(item.title) + '</h2><p>' + esc(item.body) + '</p></div></div>'
      }).join('') + '</section>' +
      '<section class="card">' +
      '<h2>它不做什么</h2>' +
      '<ul class="bullets">' + notList.map(function (item) { return '<li>' + esc(item) + '</li>' }).join('') + '</ul>' +
      '</section>' +
      '<section class="card">' +
      '<h2>什么时候该找专业帮助</h2>' +
      '<ul class="bullets">' + helpList.map(function (item) { return '<li>' + esc(item) + '</li>' }).join('') + '</ul>' +
      '<p class="note">可以联系当地心理援助热线、精神卫生机构或信任的医生。如有立即危险，请拨打当地紧急电话。求助不是失败。</p>' +
      '</section>' +
      '<section class="card">' +
      '<h2>数据</h2>' +
      '<p>本页面不联网、不登录、不上传。练习、计划和记录只写入当前浏览器的 localStorage，清理浏览器数据会一并删除，建议定期导出备份。</p>' +
      '</section>' +
      '<section class="card references">' +
      '<h2>参考来源</h2>' +
      '<ol>' + references.map(function (item) { return '<li>' + esc(item) + '</li>' }).join('') + '</ol>' +
      '</section>' +
      '<button class="btn btn-primary" data-act="home">回首页</button>'
  }

  /* ---------- 弹窗 ---------- */

  function openModal(options) {
    var actions = options.actions || []
    var actionsHtml = actions.map(function (action) {
      var cls = action.primary ? 'btn btn-primary' : (action.danger ? 'btn btn-danger' : 'btn btn-ghost')
      return '<button class="' + cls + '" data-act="' + action.act + '">' + esc(action.label) + '</button>'
    }).join('')
    modalRoot.innerHTML = '' +
      '<div class="modal-mask" data-act="modal-mask">' +
      '<div class="modal" role="dialog" aria-modal="true">' +
      '<h2>' + esc(options.title || '') + '</h2>' +
      '<div class="modal-body">' + (options.body || '') + '</div>' +
      (actionsHtml ? '<div class="modal-actions">' + actionsHtml + '</div>' : '') +
      '</div>' +
      '</div>'
    document.body.classList.add('modal-open')
  }

  function closeModal() {
    modalRoot.innerHTML = ''
    document.body.classList.remove('modal-open')
    modalConfirm = null
    if (modalTimer) {
      clearInterval(modalTimer)
      modalTimer = null
    }
  }

  function confirmModal(options) {
    modalConfirm = options.onConfirm || null
    openModal({
      title: options.title,
      body: options.body,
      actions: [
        { label: options.cancelText || '取消', act: 'modal-close' },
        { label: options.confirmText || '确定', act: 'modal-confirm', danger: !!options.danger }
      ]
    })
  }

  /* ---------- 事件 ---------- */

  document.addEventListener('click', function (event) {
    var nav = event.target.closest('[data-nav]')
    if (nav) {
      go(nav.getAttribute('data-nav'))
      return
    }

    var el = event.target.closest('[data-act]')
    if (!el) return
    var act = el.getAttribute('data-act')
    var ds = el.dataset

    if (act === 'modal-mask') {
      if (event.target === el) closeModal()
      return
    }
    if (act === 'modal-close') {
      closeModal()
      return
    }
    if (act === 'modal-confirm') {
      var callback = modalConfirm
      closeModal()
      if (callback) callback()
      return
    }

    if (act === 'home') { closeModal(); go('home'); return }
    if (act === 'about') { go('about'); return }
    if (act === 'open-tool') { go('tool'); return }
    if (act === 'continue') { openChapter(E.firstIncomplete(state)); return }
    if (act === 'open-chapter') { openChapter(Number(ds.index)); return }

    if (act === 'lesson-prev') {
      if (lesson.step > 0) {
        lesson.step -= 1
        render()
        window.scrollTo(0, 0)
      }
      return
    }
    if (act === 'lesson-next') { nextLessonStep(); return }
    if (act === 'select-option') {
      E.setAnswer(state, ds.key, ds.value)
      save()
      render()
      return
    }
    if (act === 'toggle-check') {
      var chosen = (state.checklist[ds.key] || []).slice()
      if (ds.key === 'c5-desires' && chosen.indexOf(ds.value) < 0 && chosen.length >= 3) {
        toast('这一周先选三种就够了')
        return
      }
      toggleIn(chosen, ds.value)
      E.setChecklist(state, ds.key, chosen)
      save()
      render()
      return
    }
    if (act === 'lesson-focus') {
      openFocusModal(Number(ds.seconds) || 60, ds.object || '当下的一种感受')
      return
    }
    if (act === 'next-lesson') { closeModal(); openChapter(lesson.chapter + 1); return }
    if (act === 'lesson-home') { closeModal(); go('home'); return }
    if (act === 'lesson-plan') { closeModal(); go('plan'); return }

    if (act === 'tool-mode-focus') { tool.stage = 'focus-setup'; render(); window.scrollTo(0, 0); return }
    if (act === 'tool-mode-review') { openReview(0); return }
    if (act === 'tool-object') { tool.object = ds.value; render(); return }
    if (act === 'tool-minutes') { tool.minutes = Number(ds.value) || 1; render(); return }
    if (act === 'tool-focus-start') { startFocusRun(); return }
    if (act === 'tool-focus-end') {
      stopTimer()
      tool.stage = 'focus-done'
      render()
      window.scrollTo(0, 0)
      return
    }
    if (act === 'tool-focus-save') { saveFocusLog(); return }
    if (act === 'review-next') {
      if (tool.reviewIndex < REVIEW_PROMPTS.length - 1) {
        openReview(tool.reviewIndex + 1)
      } else {
        tool.stage = 'review-done'
        render()
        window.scrollTo(0, 0)
      }
      return
    }
    if (act === 'review-skip') {
      if (tool.reviewIndex < REVIEW_PROMPTS.length - 1) {
        openReview(tool.reviewIndex + 1)
      } else {
        tool.stage = 'review-done'
        render()
        window.scrollTo(0, 0)
      }
      return
    }
    if (act === 'review-back') { openReview(0); return }
    if (act === 'review-save') { saveReviewLog(); return }
    if (act === 'tool-done-home') { go('home'); return }
    if (act === 'tool-done-log') { go('log'); return }
    if (act === 'tool-again') { tool = freshTool(); render(); window.scrollTo(0, 0); return }

    if (act === 'log-title') { logDraft.title = ds.value; render(); return }
    if (act === 'log-save') { saveManualLog(); return }
    if (act === 'log-delete') {
      confirmModal({
        title: '删除这条记录？',
        body: '<p>删除后无法恢复。</p>',
        confirmText: '删除',
        danger: true,
        onConfirm: function () {
          E.deleteLog(state, ds.id)
          save()
          render()
          toast('已删除')
        }
      })
      return
    }

    if (act === 'plan-goal') { state.plan.goal = ds.value; save(); render(); return }
    if (act === 'plan-time') { state.plan.anchorTime = ds.value; save(); render(); return }
    if (act === 'plan-discipline') {
      if (state.plan.disciplines.indexOf(ds.value) < 0 && state.plan.disciplines.length >= 3) {
        toast('最多选三条')
        return
      }
      toggleIn(state.plan.disciplines, ds.value)
      save()
      render()
      return
    }
    if (act === 'plan-save') { save(); toast('计划已保存'); return }
    if (act === 'plan-copy') { copyText(E.planText(state), '计划卡已复制'); return }
    if (act === 'export') { exportBackup(); return }
    if (act === 'import') {
      var input = document.getElementById('import-file')
      if (input) input.click()
      return
    }
    if (act === 'clear') {
      confirmModal({
        title: '清空所有数据？',
        body: '<p>练习进度、计划和记录都会被删除，无法恢复。建议先导出备份。</p>',
        confirmText: '全部清空',
        danger: true,
        onConfirm: function () {
          state = E.createState()
          save()
          go('home')
          toast('已清空')
        }
      })
      return
    }
  })

  document.addEventListener('input', function (event) {
    var el = event.target.closest('[data-field]')
    if (!el) return
    var field = el.getAttribute('data-field')

    if (field === 'reflection') {
      state.reflections[el.getAttribute('data-key')] = el.value
    } else if (field === 'plan-intention') {
      state.plan.intention = el.value
      updatePlanPreview()
    } else if (field === 'plan-question') {
      state.plan.question = el.value
      updatePlanPreview()
    } else if (field === 'plan-place') {
      state.plan.anchorPlace = el.value
      updatePlanPreview()
    } else if (field === 'plan-motto') {
      state.plan.motto = el.value
      updatePlanPreview()
    } else if (field === 'log-note') {
      logDraft.note = el.value
    } else if (field === 'tool-focus-note') {
      tool.note = el.value
    } else if (field === 'review-evening') {
      tool.review.evening = el.value
    } else if (field === 'review-afternoon') {
      tool.review.afternoon = el.value
    } else if (field === 'review-morning') {
      tool.review.morning = el.value
    }
  })

  document.addEventListener('change', function (event) {
    var el = event.target.closest('[data-field]')
    if (el) {
      var field = el.getAttribute('data-field')
      if (field === 'reflection' || field === 'plan-intention' || field === 'plan-question' ||
        field === 'plan-place' || field === 'plan-motto') {
        save()
      }
      return
    }
    if (event.target.id === 'import-file') {
      var file = event.target.files && event.target.files[0]
      event.target.value = ''
      handleImport(file)
    }
  })

  window.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') closeModal()
  })

  window.addEventListener('hashchange', onRouteChange)

  route = { name: currentRoute() }
  lastRoute = route.name
  if (route.name === 'tool') tool = freshTool()
  if (route.name === 'lesson') lesson.chapter = E.firstIncomplete(state)
  render()
})()
