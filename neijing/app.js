(function () {
  'use strict'

  var E = window.Engine
  var CHAPTERS = window.CHAPTERS
  var STORAGE_KEY = 'neijing.state.v1'
  var TOOL_OBJECTS = ['呼吸', '小腹（丹田）', '鼻尖的气息', '脚底触地']
  var TOOL_DURATIONS = [3, 5, 10]
  var SEASONS = [
    { value: 'spring', label: '春 · 发陈', title: '春三月 · 发陈', sleep: '夜卧早起', move: '广步于庭，被发缓形', mood: '以使志生：生而勿杀，予而勿夺，赏而勿罚', organ: '肝', harm: '逆之则伤肝，夏为寒变，奉长者少', way: '养生之道' },
    { value: 'summer', label: '夏 · 蕃秀', title: '夏三月 · 蕃秀', sleep: '夜卧早起', move: '无厌于日，使气得泄，若所爱在外', mood: '使志无怒，使华英成秀', organ: '心', harm: '逆之则伤心，秋为痎疟，奉收者少，冬至重病', way: '养长之道' },
    { value: 'autumn', label: '秋 · 容平', title: '秋三月 · 容平', sleep: '早卧早起，与鸡俱兴', move: '天气以急，地气以明', mood: '使志安宁，以缓秋刑；收敛神气，使秋气平，无外其志，使肺气清', organ: '肺', harm: '逆之则伤肺，冬为飧泄，奉藏者少', way: '养收之道' },
    { value: 'winter', label: '冬 · 闭藏', title: '冬三月 · 闭藏', sleep: '早卧晚起，必待日光', move: '去寒就温，无泄皮肤，使气亟夺', mood: '使志若伏若匿，若有私意，若已有得', organ: '肾', harm: '逆之则伤肾，春为痿厥，奉生者少', way: '养藏之道' }
  ]
  var REVIEW_PROMPTS = [
    { key: 'up', kicker: '日省三问 · 第 1 问', title: '今天哪件事做得合乎养生之道？', placeholder: '哪怕很小：按时吃了三餐、十一点前睡、出门走了二十分钟、没有动怒……' },
    { key: 'down', kicker: '第 2 问 · 失', title: '今天哪件事背离了养生之道？', placeholder: '写事实：熬到几点、哪顿凑合了、坐了多久没起身、为什么事生了气？' },
    { key: 'next', kicker: '第 3 问 · 调', title: '明天顺时调养，先调哪一处？', placeholder: '只写一件明天真的能做到的，例如：今晚十一点前放下手机。' }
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

  function totalMinutes() {
    return CHAPTERS.reduce(function (sum, chapter) {
      return sum + (Number(chapter.minutes) || 0)
    }, 0)
  }

  function renderHome() {
    var progress = E.getProgress(state)
    var continueLabel = progress.courseDone
      ? '再看一遍最后一节'
      : (progress.done === 0 ? '开始第 1 节' : '继续第 ' + (progress.nextIndex + 1) + ' 节')
    var chapterHtml = ''
    var lastPart = ''
    CHAPTERS.forEach(function (chapter, index) {
      if (chapter.part && chapter.part !== lastPart) {
        lastPart = chapter.part
        chapterHtml += '<p class="part-head">' + esc(chapter.part) + '</p>'
      }
      var done = E.isChapterDone(state, index)
      var unlocked = E.isChapterUnlocked(state, index)
      var status = done ? '已完成' : (unlocked ? '可学习' : '完成上一节后解锁')
      chapterHtml += '' +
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
    })

    app.innerHTML = '' +
      '<section class="hero">' +
      '<p class="kicker">' + CHAPTERS.length + ' 节 · 约 ' + totalMinutes() + ' 分钟 · 纯本地</p>' +
      '<h1><span>黄帝</span><span>内经</span></h1>' +
      '<p class="lead">按《黄帝内经·素问》开篇两篇编排：〈上古天真论〉讲人如何「形与神俱」，〈四气调神大论〉讲人如何顺应春夏秋冬。原文、白话解读与可勾选、可书写、可计时的小练习。</p>' +
      '</section>' +

      '<section class="card progress-card">' +
      '<div class="progress-top"><span>课程进度</span><strong>' + progress.done + ' / ' + progress.total + '</strong></div>' +
      '<div class="bar"><span style="width:' + progress.percent + '%"></span></div>' +
      '<button class="btn btn-primary" data-act="continue">' + continueLabel + '</button>' +
      '</section>' +

      '<button class="dark-card" data-act="open-tool">' +
      '<span class="dark-eyebrow">躁了、熬夜了，还是逆了时令？</span>' +
      '<span class="dark-title">停一会儿，调一口气，再顺时而行</span>' +
      '<span class="dark-meta">内经工具 · 静坐调息 / 日省三问 / 四时调神</span>' +
      '<span class="dark-cta">打开工具 →</span>' +
      '</button>' +

      '<section class="section">' +
      '<div class="section-head"><h2>课程</h2><span>按顺序解锁 · 共 ' + CHAPTERS.length + ' 节</span></div>' +
      '<div class="chapter-list">' + chapterHtml + '</div>' +
      '</section>' +

      '<section class="note-card">' +
      '<p>所有练习和记录只保存在这台设备的浏览器里，不上传、不联网。</p>' +
      '<button class="link-btn" data-act="about">了解这套练习 →</button>' +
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
        '<textarea class="textarea" rows="5" maxlength="600" placeholder="' + esc(step.placeholder || '') + '"' +
        ' data-field="reflection" data-key="' + esc(step.key) + '">' + esc(state.reflections[step.key] || '') + '</textarea>' +
        '<p class="muted small">不用写给任何人看，写给自己就好。</p>' +
        '</div>'
    }

    if (step.type === 'checklist') {
      var chosen = state.checklist[step.key] || []
      var chips = step.options.map(function (option) {
        var active = chosen.indexOf(option) >= 0
        return '<button class="chip ' + (active ? 'active' : '') + '" data-act="toggle-check"' +
          ' data-key="' + esc(step.key) + '" data-value="' + esc(option) + '"' +
          ' data-max="' + (step.max || 0) + '" data-max-msg="' + esc(step.maxHint || '先选到这里就够了') + '">' + esc(option) + '</button>'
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
        '<div class="speak-sentence">' + esc(step.object || '呼吸') + '</div>' +
        '<button class="btn btn-warm" data-act="lesson-focus" data-seconds="' + (step.seconds || 60) + '"' +
        ' data-object="' + esc(step.object || '呼吸') + '">' + esc(step.buttonText || '开始静坐') + '</button>' +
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
      ? '<p>' + CHAPTERS.length + ' 节练习到这里就结束了。课程会一直留在本地，随时可以回来重看。</p><p>下一步：去「调息」做一次静坐、日省三问或四时调神，或者写一份自己的顺时养生计划。</p>'
      : '<p>你已经完成「' + esc(chapter.title) + '」。下一节是「' + esc(CHAPTERS[lesson.chapter + 1].title) + '」。</p><p>不用一次做完，按自己的节奏来。</p>'
    var actions = isLast
      ? [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '去写计划', act: 'lesson-plan', primary: true }]
      : [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '下一节', act: 'next-lesson', primary: true }]
    if (isLast) body += wechatJoinCard()
    openModal({ title: '这一节完成了', body: body, actions: actions })
  }

  /* ---------- 内经工具 ---------- */

  function currentSeason() {
    var month = new Date().getMonth() + 1
    if (month >= 3 && month <= 5) return 'spring'
    if (month >= 6 && month <= 8) return 'summer'
    if (month >= 9 && month <= 11) return 'autumn'
    return 'winter'
  }

  function freshTool() {
    return {
      mode: '',
      stage: 'intro',
      object: '呼吸',
      minutes: 5,
      remaining: 0,
      note: '',
      reviewIndex: 0,
      review: { up: '', down: '', next: '' },
      season: currentSeason(),
      seasonNote: ''
    }
  }

  function seasonInfo(value) {
    for (var i = 0; i < SEASONS.length; i += 1) {
      if (SEASONS[i].value === value) return SEASONS[i]
    }
    return SEASONS[0]
  }

  function seasonViewHtml() {
    var info = seasonInfo(tool.season)
    return '' +
      '<div class="season-box">' +
      '<p class="season-name">' + esc(info.title) + ' · ' + esc(info.way) + '</p>' +
      '<dl class="season-rows">' +
      '<div><dt>起居</dt><dd>' + esc(info.sleep) + '</dd></div>' +
      '<div><dt>行动</dt><dd>' + esc(info.move) + '</dd></div>' +
      '<div><dt>情志</dt><dd>' + esc(info.mood) + '</dd></div>' +
      '<div><dt>所应</dt><dd>' + esc(info.organ) + ' · ' + esc(info.harm) + '</dd></div>' +
      '</dl>' +
      '</div>'
  }

  function updateSeasonLive() {
    var el = document.getElementById('season-live')
    if (el) el.innerHTML = seasonViewHtml()
  }

  function renderTool() {
    if (!tool) tool = freshTool()
    var body = ''
    if (tool.stage === 'intro') {
      body = '' +
        '<p class="kicker">内经工具 · 几分钟就够</p>' +
        '<h1 class="tool-title">选一样，开始</h1>' +
        '<p class="lead">三个小练习：静坐片刻守住精神；夜里回看一天的起居；或者按当下这个季节，选一条今天就能做的调养。</p>' +
        '<button class="tool-card" data-act="tool-mode-focus">' +
        '<span class="tool-card-index">01</span>' +
        '<span class="tool-card-main"><strong>静坐调息</strong><span>把注意力放在呼吸或小腹上，坐 3 / 5 / 10 分钟。念头来了就回来。</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<button class="tool-card" data-act="tool-mode-review">' +
        '<span class="tool-card-index">02</span>' +
        '<span class="tool-card-main"><strong>日省三问</strong><span>今天哪里合了养生之道？哪里背离了？明天先调哪一处？</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<button class="tool-card" data-act="tool-mode-season">' +
        '<span class="tool-card-index">03</span>' +
        '<span class="tool-card-main"><strong>四时调神</strong><span>选当下这个季节，看它的起居、行动与情志要点，记下今天要调的一件小事。</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<p class="muted small center">如果身体不适，请先看医生；这些小工具只陪你调日常。</p>'
    } else if (tool.stage === 'focus-setup') {
      body = '' +
        '<p class="kicker">静坐 · 第 1 步</p>' +
        '<h1 class="tool-title">把注意力放在哪里？</h1>' +
        '<p class="field-label">对象</p>' +
        '<div class="chips">' + TOOL_OBJECTS.map(function (item) {
          return '<button class="chip ' + (tool.object === item ? 'active' : '') + '" data-act="tool-object" data-value="' + esc(item) + '">' + esc(item) + '</button>'
        }).join('') + '</div>' +
        '<p class="field-label">时长</p>' +
        '<div class="chips">' + TOOL_DURATIONS.map(function (item) {
          return '<button class="chip ' + (tool.minutes === item ? 'active' : '') + '" data-act="tool-minutes" data-value="' + item + '">' + item + ' 分钟</button>'
        }).join('') + '</div>' +
        '<button class="btn btn-primary" data-act="tool-focus-start">开始静坐</button>' +
        '<p class="muted small center">走神了就回来。回来本身，就是「精神内守」。</p>'
    } else if (tool.stage === 'focus-run') {
      body = '' +
        '<p class="kicker">静坐 · ' + esc(tool.object) + '</p>' +
        '<h1 class="tool-title center">精神内守，病安从来</h1>' +
        '<div class="breathe-wrap"><div class="breathe-circle"><span id="tool-count">' + formatTime(tool.remaining) + '</span></div></div>' +
        '<p class="lead center">把注意力轻轻放在「' + esc(tool.object) + '」上。呼吸自然，不必控制。走神了就回来，不必自责。</p>' +
        '<button class="btn btn-ghost" data-act="tool-focus-end">提前结束</button>'
    } else if (tool.stage === 'focus-done') {
      body = '' +
        '<p class="kicker">静坐 · 结束</p>' +
        '<h1 class="tool-title">刚才，注意力去了哪里？</h1>' +
        '<p class="lead">随便写一句。写不出来，留空也可以。</p>' +
        '<textarea class="textarea" rows="4" maxlength="400" placeholder="例如：前几分钟总在想工作；想起「恬淡虚无」四个字；后来呼吸慢下来，肩膀松了一点。" data-field="tool-focus-note">' + esc(tool.note) + '</textarea>' +
        '<button class="btn btn-primary" data-act="tool-focus-save">保存这次静坐</button>'
    } else if (tool.stage === 'review-1' || tool.stage === 'review-2' || tool.stage === 'review-3') {
      var index = tool.reviewIndex
      var prompt = REVIEW_PROMPTS[index]
      body = '' +
        '<p class="kicker">' + esc(prompt.kicker) + '</p>' +
        '<h1 class="tool-title">' + esc(prompt.title) + '</h1>' +
        '<textarea class="textarea" rows="5" maxlength="400" placeholder="' + esc(prompt.placeholder) + '"' +
        ' data-field="review-' + prompt.key + '">' + esc(tool.review[prompt.key] || '') + '</textarea>' +
        '<button class="btn btn-primary" data-act="review-next">' + (index === REVIEW_PROMPTS.length - 1 ? '看看今天的三问' : '下一步') + '</button>' +
        '<button class="link-btn block" data-act="review-skip">这一条先跳过</button>' +
        '<p class="muted small center">不用写漂亮，写下真实发生的小事就好。</p>'
    } else if (tool.stage === 'review-done') {
      var filled = REVIEW_PROMPTS.filter(function (item) { return (tool.review[item.key] || '').trim() })
      body = '' +
        '<p class="kicker">日省三问 · 收束</p>' +
        '<h1 class="tool-title">今天的三问与明天的一调</h1>' +
        (filled.length
          ? '<ul class="bullets">' + filled.map(function (item) {
            return '<li><strong>' + esc(item.title) + '：</strong>' + esc(tool.review[item.key]) + '</li>'
          }).join('') + '</ul>'
          : '<p class="muted">这次没有写下内容。可以保存一条空记录，或者回去补一句。</p>') +
        '<button class="btn btn-primary" data-act="review-save">保存这次日省</button>' +
        '<button class="link-btn block" data-act="review-back">回去补一句</button>'
    } else if (tool.stage === 'season') {
      body = '' +
        '<p class="kicker">四时调神 · 按季选择</p>' +
        '<h1 class="tool-title">这个季节，你该怎么调？</h1>' +
        '<div class="chips">' + SEASONS.map(function (item) {
          return '<button class="chip ' + (tool.season === item.value ? 'active' : '') + '" data-act="season-pick" data-value="' + item.value + '">' + esc(item.label) + '</button>'
        }).join('') + '</div>' +
        '<div id="season-live">' + seasonViewHtml() + '</div>' +
        '<p class="field-label">这个季节，我要调的一件小事</p>' +
        '<textarea class="textarea" rows="3" maxlength="300" placeholder="例：今晚开始十一点前上床；早上等太阳出来再出门走走。" data-field="season-note">' + esc(tool.seasonNote) + '</textarea>' +
        '<button class="btn btn-primary" data-act="season-save">保存这次记录</button>' +
        '<p class="muted small center">不评分。看清这一季的「应」，选一件今天就能做的。</p>'
    } else {
      var isReview = tool.mode === 'review'
      var isSeason = tool.mode === 'season'
      var doneTitle = isReview ? '你回看了今天的起居' : (isSeason ? '你看清了这个季节的「应」' : '你给了精神一段安静的时间')
      var doneLead = isReview
        ? '日省不是打分。看清哪里合了道、哪里逆了它，明天的那一调就已经有了方向。'
        : (isSeason ? '顺时不是苦修，是在这个季节里选一件合宜的小事，然后去做。' : '几分钟也算数。能把注意力一次次带回来，本身就是「精神内守」。')
      body = '' +
        '<div class="done-mark">✓</div>' +
        '<h1 class="tool-title center">' + doneTitle + '</h1>' +
        '<p class="lead center">' + doneLead + '</p>' +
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
    var names = { up: '合乎养生的一件事', down: '背离养生的一件事', next: '明天要调的一处' }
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
    var log = E.addLog(state, { kind: 'review', title: '日省三问', note: note })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.stage = 'done'
    render()
    window.scrollTo(0, 0)
  }

  function saveSeasonLog() {
    var info = seasonInfo(tool.season)
    var note = tool.seasonNote.trim()
    if (!note) {
      toast('写一句这个季节要调的小事，再保存')
      return
    }
    var log = E.addLog(state, {
      kind: 'season',
      title: '四时调神 · ' + info.label,
      note: '起居：' + info.sleep + '；情志：' + info.mood + '。我要调的：' + note
    })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.mode = 'season'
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
        '<p class="center muted">把注意力放在「' + esc(object) + '」上。走神了就轻轻回来。</p>',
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

  var MANUAL_TITLES = ['静坐调息', '日省三问', '四时调神', '读了一节', '其他']
  var KIND_LABELS = { focus: '静坐', review: '日省三问', season: '四时调神', note: '手记' }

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
      '<h1>看见自己做过什么</h1>' +
      '<p class="lead">记录不是打卡，也不是考试。它只是让你看见：哪些日子顺了四时、守住了精神，哪些地方又逆了它。</p>' +
      '</section>' +

      '<section class="stats">' +
      '<div class="stat"><strong>' + stats.total + '</strong><span>全部记录</span></div>' +
      '<div class="stat"><strong>' + stats.week + '</strong><span>近 7 天</span></div>' +
      '<div class="stat"><strong>' + stats.focusMinutes + '</strong><span>静坐分钟</span></div>' +
      '<div class="stat"><strong>' + stats.streak + '</strong><span>连续天数</span></div>' +
      '</section>' +

      '<section class="card">' +
      '<h2>手动记一笔</h2>' +
      '<p class="field-label">类型</p>' +
      '<div class="chips">' + MANUAL_TITLES.map(function (item) {
        return '<button class="chip ' + (logDraft.title === item ? 'active' : '') + '" data-act="log-title" data-value="' + esc(item) + '">' + esc(item) + '</button>'
      }).join('') + '</div>' +
      '<textarea class="textarea" rows="3" maxlength="400" placeholder="今天的一个顺时小动作、一次日省，或一段静坐……" data-field="log-note">' + esc(logDraft.note) + '</textarea>' +
      '<button class="btn btn-primary" data-act="log-save">保存记录</button>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>最近</h2><span>' + state.logs.length + ' 条</span></div>' +
      (logs ? '<div class="log-list">' + logs + '</div>' : '<div class="empty-soft">还没有记录。去「调息」做一次练习，就会自动留下记录。</div>') +
      '</section>' +

      '<section class="note-card">' +
      '<p>断几天不代表前功尽弃。养生也不是打卡，连续天数只是一个参考。</p>' +
      '<button class="link-btn" data-act="open-tool">去调息练一次 →</button>' +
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
    { value: 'harmony', label: '形与神俱：饮食起居有常，不妄作劳' },
    { value: 'season', label: '四气调神：随春夏秋冬调整起居' },
    { value: 'mind', label: '恬淡虚无：精神内守，志闲少欲' },
    { value: 'prevent', label: '治未病：还没病时就开始调养' },
    { value: 'unsure', label: '还没想好' }
  ]
  var ANCHOR_TIMES = [
    { value: 'morning', label: '晨起' },
    { value: 'day', label: '日间' },
    { value: 'evening', label: '入夜' },
    { value: 'flexible', label: '不固定' }
  ]
  var DISCIPLINES = [
    '早卧早起',
    '夜卧早起',
    '早卧晚起',
    '广步于庭',
    '食饮有节',
    '不妄作劳',
    '静坐十分钟',
    '日省三问'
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
      '<h1>把两篇的功夫放进一天里</h1>' +
      '<p class="lead">不需要写得漂亮。越具体，越容易在累的时候想起来。</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>我想先练哪一块</h2>' +
      '<div class="chips">' + GOALS.map(function (goal) {
        return '<button class="chip ' + (plan.goal === goal.value ? 'active' : '') + '" data-act="plan-goal" data-value="' + goal.value + '">' + goal.label + '</button>'
      }).join('') + '</div>' +

      '<h2 class="mt">我想养成的样子</h2>' +
      '<input class="input" value="' + esc(plan.intention) + '" placeholder="例如：起居有常、遇事不慌、精神内守的人" data-field="plan-intention">' +

      '<h2 class="mt">我带着什么问题</h2>' +
      '<input class="input" value="' + esc(plan.question) + '" placeholder="一个你暂时没有答案的问题" data-field="plan-question">' +
      '<p class="muted small">问题可以很普通，比如：为什么一忙我就熬夜？</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>固定的时间与地点</h2>' +
      '<div class="chips">' + ANCHOR_TIMES.map(function (item) {
        return '<button class="chip ' + (plan.anchorTime === item.value ? 'active' : '') + '" data-act="plan-time" data-value="' + item.value + '">' + item.label + '</button>'
      }).join('') + '</div>' +
      '<input class="input mt" value="' + esc(plan.anchorPlace) + '" placeholder="例如：卧室、书桌前、小区里、通勤的路上" data-field="plan-place">' +
      '<h2 class="mt">我的提示线索</h2>' +
      '<input class="input" value="' + esc(plan.cue) + '" placeholder="当……时，我就……（例：当吃完晚饭时，我就下楼走十五分钟）" data-field="plan-cue">' +
      '<h2 class="mt">我的最低限度行动</h2>' +
      '<input class="input" value="' + esc(plan.minAction) + '" placeholder="再累也不找借口的那一小步（例：走到窗边深呼吸三次也算）" data-field="plan-minaction">' +
      '<p class="muted small">不必很久，几分钟就够；关键是每天在固定的时间和线索后面停下来。</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>这一周先练的三件小事</h2>' +
      '<p class="muted small">从两篇的功夫里选三件，最多三件。选太多，等于没选。</p>' +
      '<div class="chips">' + DISCIPLINES.map(function (value) {
        return '<button class="chip ' + (plan.disciplines.indexOf(value) >= 0 ? 'active' : '') + '" data-act="plan-discipline" data-value="' + esc(value) + '">' + esc(value) + '</button>'
      }).join('') + '</div>' +
      '<h2 class="mt">提醒自己的一句话</h2>' +
      '<input class="input" value="' + esc(plan.motto) + '" placeholder="例如：法于阴阳，和于术数。" data-field="plan-motto">' +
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

      '<p class="muted small center">目标：' + esc(goalLabel(plan.goal)) + ' · 已完成 ' + state.completed.length + ' / ' + CHAPTERS.length + ' 节</p>'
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
    link.download = 'neijing-backup-' + E.dateStr() + '.json'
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
      { title: '按原书两篇重述', body: '这套练习按《黄帝内经·素问》开篇两篇编排成 ' + CHAPTERS.length + ' 节：上篇《上古天真论篇第一》讲「其知道者，法于阴阳，和于术数，食饮有节，起居有常，不妄作劳」，以及女七男八的生命节律与真人、至人、圣人、贤人四种境界；下篇《四气调神大论篇第二》讲春夏秋冬四季的起居、情志与所伤，以及「春夏养阳，秋冬养阴」与「不治已病治未病」。原文为通行本，白话解读与练习为本页原创重述。' },
      { title: '两篇是一个整体', body: '《上古天真论》回答「人本来该怎么活」，《四气调神大论》回答「一年四季该怎么调」。前者是总纲，后者是日历：先读上篇立住方向，再用下篇逐季落地。' },
      { title: '治未病，不是治已病', body: '篇末说：「圣人不治已病，治未病；不治已乱，治未乱。」这套练习里大部分动作都很小——早睡一点、少刷一会儿屏幕、生气前停三秒——意义就在于病还没来、乱还没成的时候，先做。' },
      { title: '跟着自己的体质与医嘱', body: '本页是阅读与日常调养练习，不提供诊断、处方或治疗建议。有基础疾病、正在用药、孕期或身体不适时，请以医生和正规中医师的辨证指导为准；文中的季节起居只是经典养生原则的一般性介绍，不能替代正规诊疗。' },
      { title: '只存在你的浏览器里', body: '不登录、不联网、不上传。练习进度、日省、静坐与计划都写在这台设备的 localStorage，清理浏览器数据会一并删除，建议在「计划」页导出备份。' }
    ]
    var references = [
      '《黄帝内经·素问》上古天真论篇第一、四气调神大论篇第二（通行本原文）。',
      '【唐】王冰 注，【宋】林亿 等校正：《重广补注黄帝内经素问》。'
    ]

    app.innerHTML = '' +
      '<section class="page-head">' +
      '<p class="kicker">关于</p>' +
      '<h1>这套练习怎么用</h1>' +
      '<p class="lead">把《素问》开篇两篇，变成日常做得动的顺时小练习。</p>' +
      '</section>' +
      '<section class="card principles">' + principles.map(function (item, index) {
        return '<div class="principle"><span>' + (index + 1) + '</span><div><h2>' + esc(item.title) + '</h2><p>' + esc(item.body) + '</p></div></div>'
      }).join('') + '</section>' +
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
      var max = Number(ds.max) || 0
      if (max > 0 && chosen.indexOf(ds.value) < 0 && chosen.length >= max) {
        toast(ds.maxMsg || '已到上限')
        return
      }
      toggleIn(chosen, ds.value)
      E.setChecklist(state, ds.key, chosen)
      save()
      render()
      return
    }
    if (act === 'lesson-focus') {
      openFocusModal(Number(ds.seconds) || 60, ds.object || '呼吸')
      return
    }
    if (act === 'next-lesson') { closeModal(); openChapter(lesson.chapter + 1); return }
    if (act === 'lesson-home') { closeModal(); go('home'); return }
    if (act === 'lesson-plan') { closeModal(); go('plan'); return }

    if (act === 'tool-mode-focus') { tool.stage = 'focus-setup'; render(); window.scrollTo(0, 0); return }
    if (act === 'tool-mode-review') { openReview(0); return }
    if (act === 'tool-mode-season') { tool.mode = 'season'; tool.stage = 'season'; render(); window.scrollTo(0, 0); return }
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
    if (act === 'season-pick') { tool.season = ds.value; render(); return }
    if (act === 'season-save') { saveSeasonLog(); return }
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
    } else if (field === 'plan-cue') {
      state.plan.cue = el.value
      updatePlanPreview()
    } else if (field === 'plan-minaction') {
      state.plan.minAction = el.value
      updatePlanPreview()
    } else if (field === 'plan-motto') {
      state.plan.motto = el.value
      updatePlanPreview()
    } else if (field === 'log-note') {
      logDraft.note = el.value
    } else if (field === 'tool-focus-note') {
      tool.note = el.value
    } else if (field === 'season-note') {
      tool.seasonNote = el.value
    } else if (field && field.indexOf('review-') === 0 && tool && tool.review) {
      var reviewKey = field.slice('review-'.length)
      if (Object.prototype.hasOwnProperty.call(tool.review, reviewKey)) {
        tool.review[reviewKey] = el.value
      }
    }
  })

  document.addEventListener('change', function (event) {
    var el = event.target.closest('[data-field]')
    if (el) {
      var field = el.getAttribute('data-field')
      if (field === 'reflection' || field === 'plan-intention' || field === 'plan-question' ||
        field === 'plan-place' || field === 'plan-cue' || field === 'plan-minaction' || field === 'plan-motto') {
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
