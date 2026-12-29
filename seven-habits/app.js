(function () {
  'use strict'

  var E = window.Engine
  var CHAPTERS = window.CHAPTERS
  var STORAGE_KEY = 'seven-habits.state.v1'
  var TOOL_OBJECTS = ['第二象限要事', '手头这一件事', '写一段话', '呼吸']
  var TOOL_DURATIONS = [5, 15, 30]
  var REVIEW_PROMPTS = [
    { key: 'up', kicker: '每日三问 · 第 1 问', title: '今天我在哪一刻选择了回应，而不是被情绪推着走？', placeholder: '写出那个瞬间：发生了什么，我本来想怎样，最后做了什么。' },
    { key: 'down', kicker: '第 2 问 · 看圈', title: '今天我的力气花在了关注圈还是影响圈？', placeholder: '例如：反复担心别人怎么看我（关注圈）；把材料改好一页（影响圈）。' },
    { key: 'next', kicker: '第 3 问 · 明天的一步', title: '明天我能放进「重要但不紧急」的一件事是什么？', placeholder: '写具体：几点、在哪、做什么、做多久。' }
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
      '<img class="wechat-join-qr" src="../assets/wechat-qr.png" alt="微信二维码" width="118" height="118">' +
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
      '<h1><span>七个</span><span>习惯</span></h1>' +
      '<p class="lead">按史蒂芬·柯维《高效能人士的七个习惯》编排：从依赖到独立，再从独立到互赖，最后在身体、智力、精神、社会情感里持续更新。11 节练习，把「品德、思维定式、影响圈、使命宣言、时间矩阵、感情账户、双赢、倾听、第三选择」拆成今天就能做的小步骤。</p>' +
      '</section>' +

      '<section class="card progress-card">' +
      '<div class="progress-top"><span>课程进度</span><strong>' + progress.done + ' / ' + progress.total + '</strong></div>' +
      '<div class="bar"><span style="width:' + progress.percent + '%"></span></div>' +
      '<button class="btn btn-primary" data-act="continue">' + continueLabel + '</button>' +
      '</section>' +

      '<button class="dark-card" data-act="open-tool">' +
      '<span class="dark-eyebrow">忙得停不下来，却越忙越乱？</span>' +
      '<span class="dark-title">先换眼镜，再排时间</span>' +
      '<span class="dark-meta">七个习惯工具 · 专注停留 / 每日三问 / 影响圈一步</span>' +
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
        ' data-object="' + esc(step.object || '呼吸') + '">' + esc(step.buttonText || '开始练习') + '</button>' +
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
      ? '<p>' + CHAPTERS.length + ' 节练习到这里就结束了。课程会一直留在本地，随时可以回来重看。</p><p>下一步：去「工具」做一次专注停留、每日三问或影响圈一步，也可以写一份自己的七个习惯练习计划。</p>'
      : '<p>你已经完成「' + esc(chapter.title) + '」。下一节是「' + esc(CHAPTERS[lesson.chapter + 1].title) + '」。</p><p>不用一次做完，按自己的节奏来。</p>'
    var actions = isLast
      ? [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '去写计划', act: 'lesson-plan', primary: true }]
      : [{ label: '回首页', act: 'lesson-home', ghost: true }, { label: '下一节', act: 'next-lesson', primary: true }]
    if (isLast) body += wechatJoinCard()
    openModal({ title: '这一节完成了', body: body, actions: actions })
  }

  /* ---------- 七个习惯工具 ---------- */

  function freshTool() {
    return {
      mode: '', stage: 'intro',
      object: '第二象限要事', minutes: 15, remaining: 0, note: '',
      reviewIndex: 0, review: { up: '', down: '', next: '' },
      thirdA: '', thirdB: '', thirdC: '', thirdD: ''
    }
  }

  function thirdText() {
    var a = (tool.thirdA || '').trim(), b = (tool.thirdB || '').trim(), c = (tool.thirdC || '').trim(), d = (tool.thirdD || '').trim()
    if (!a && !c) return ''
    return '影响圈一步\n卡住的事：' + (a || '〔还没写〕') + '\n我能影响的部分：' + (b || '〔还没写〕') + '\n下一步：' + (c || '〔还没写〕') + '\n提醒：关注圈先放一放，先做影响圈里能改变的那一点。'
  }

  function thirdViewHtml() {
    var text = thirdText()
    return '' +
      '<div class="tool-quote">' + (text ? esc(text).replace(/\n/g, '<br>') : '<span class="muted">' + esc('写下一件卡住你的事、你能影响的部分和一个具体动作，这里会生成一张行动卡。') + '</span>') + '</div>' +
      '<p class="tool-hint">' + esc('写完后加一句「我打算什么时候做它」——影响圈里的动作，有了时间才真的开始。') + '</p>'
  }

  function updateThirdLive() {
    var el = document.getElementById('third-live')
    if (el) el.innerHTML = thirdViewHtml()
  }

  function renderTool() {
    if (!tool) tool = freshTool()
    var body = ''
    if (tool.stage === 'intro') {
      body = '' +
        '<p class="kicker">' + esc('七个习惯工具 · 几分钟就够') + '</p>' +
        '<h1 class="tool-title">' + esc('选一样，开始') + '</h1>' +
        '<p class="lead">' + esc('三个小工具：把一段时间完整地留给重要但不紧急的事；夜里回看今天在哪里选择了回应；或者把一件卡住你的事，落成一个能动手的影响圈动作。') + '</p>' +
        '<button class="tool-card" data-act="tool-mode-focus">' +
        '<span class="tool-card-index">01</span>' +
        '<span class="tool-card-main"><strong>专注停留</strong><span>给一件「重要但不紧急」的事一段完整时间 5 / 15 / 30 分钟。</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<button class="tool-card" data-act="tool-mode-review">' +
        '<span class="tool-card-index">02</span>' +
        '<span class="tool-card-main"><strong>每日三问</strong><span>今天哪一刻我选择了回应？力气花在关注圈还是影响圈？明天放进第二象限的一件事？</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<button class="tool-card" data-act="tool-mode-third">' +
        '<span class="tool-card-index">03</span>' +
        '<span class="tool-card-main"><strong>影响圈一步</strong><span>把一件卡住的事拆开：我能影响的部分是什么？下一步具体做什么？</span></span>' +
        '<span class="tool-card-arrow">→</span>' +
        '</button>' +
        '<p class="muted small center">' + esc('七个习惯不是七套说法，是一件一件做出来的。') + '</p>'
    } else if (tool.stage === 'focus-setup') {
      body = '' +
        '<p class="kicker">' + esc('专注停留 · 第 1 步') + '</p>' +
        '<h1 class="tool-title">' + esc('把时间留给哪一件要事？') + '</h1>' +
        '<p class="field-label">' + esc('对象') + '</p>' +
        '<div class="chips">' + TOOL_OBJECTS.map(function (item) {
          return '<button class="chip ' + (tool.object === item ? 'active' : '') + '" data-act="tool-object" data-value="' + esc(item) + '">' + esc(item) + '</button>'
        }).join('') + '</div>' +
        '<p class="field-label">时长</p>' +
        '<div class="chips">' + TOOL_DURATIONS.map(function (item) {
          return '<button class="chip ' + (tool.minutes === item ? 'active' : '') + '" data-act="tool-minutes" data-value="' + item + '">' + item + ' 分钟</button>'
        }).join('') + '</div>' +
        '<button class="btn btn-primary" data-act="tool-focus-start">' + esc('开始专注') + '</button>' +
        '<p class="muted small center">' + esc('这一段时间只做这一件事；想起来的杂事，先记在纸上。') + '</p>'
    } else if (tool.stage === 'focus-run') {
      body = '' +
        '<p class="kicker">' + esc('专注停留 · ' + tool.object) + '</p>' +
        '<h1 class="tool-title center">' + esc('把这段时间给你的要事') + '</h1>' +
        '<div class="breathe-wrap"><div class="breathe-circle"><span id="tool-count">' + formatTime(tool.remaining) + '</span></div></div>' +
        '<p class="lead center">' + esc('把注意力放在「' + tool.object + '」上。被消息或念头拉走时，先记下来，再回来。') + '</p>' +
        '<button class="btn btn-ghost" data-act="tool-focus-end">' + esc('提前结束') + '</button>'
    } else if (tool.stage === 'focus-done') {
      body = '' +
        '<p class="kicker">' + esc('专注停留 · 结束') + '</p>' +
        '<h1 class="tool-title">' + esc('刚才这段时间，你投给了什么？') + '</h1>' +
        '<p class="lead">' + esc('随便写一句。写不出来，留空也可以。') + '</p>' +
        '<textarea class="textarea" rows="4" maxlength="400" placeholder="' + esc('例如：把下周汇报的框架先搭了出来；中途想回消息，先记在纸上，回到手头再写两页。') + '" data-field="tool-focus-note">' + esc(tool.note) + '</textarea>' +
        '<button class="btn btn-primary" data-act="tool-focus-save">' + esc('保存这次专注') + '</button>'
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
        '<p class="kicker">' + esc('每日三问 · 收束') + '</p>' +
        '<h1 class="tool-title">' + esc('今天的回应、精力去向与明天的一步') + '</h1>' +
        (filled.length
          ? '<ul class="bullets">' + filled.map(function (item) {
            return '<li><strong>' + esc(item.title) + '：</strong>' + esc(tool.review[item.key]) + '</li>'
          }).join('') + '</ul>'
          : '<p class="muted">这次没有写下内容。可以保存一条空记录，或者回去补一句。</p>') +
        '<button class="btn btn-primary" data-act="review-save">' + esc('保存这次回看') + '</button>' +
        '<button class="link-btn block" data-act="review-back">回去补一句</button>'
    } else if (tool.stage === 'third') {
      body = '' +
        '<p class="kicker">' + esc('影响圈一步 · 把力气放回能改变的地方') + '</p>' +
        '<h1 class="tool-title">' + esc('此刻你最该迈的那一步，在哪里？') + '</h1>' +
        '<p class="field-label">让我卡住的一件事</p>' +
        '<input class="input" maxlength="60" placeholder="例如：项目被别的组抢走了" value="' + esc(tool.thirdA) + '" data-field="third-a">' +
        '<p class="field-label">其中我能影响的部分</p>' +
        '<input class="input" maxlength="60" placeholder="例如：我的回应、我能写的复盘、我能说的话" value="' + esc(tool.thirdB) + '" data-field="third-b">' +
        '<p class="field-label">下一步具体做什么</p>' +
        '<input class="input" maxlength="60" placeholder="例如：今晚把成果写成两页复盘，发给负责人" value="' + esc(tool.thirdC) + '" data-field="third-c">' +
        '<div id="third-live">' + thirdViewHtml() + '</div>' +
        '<button class="btn btn-primary" data-act="third-save">' + esc('保存这一步') + '</button>' +
        '<p class="muted small center">' + esc('关注圈里的事可以先放一放；影响圈里哪怕很小的一步，都会让局面开始动起来。') + '</p>'
    } else {
      var mode = tool.mode
      var doneTitle = mode === 'review' ? '你回看了今天的三个圈' : (mode === 'third' ? '你把力气放回了能改变的地方' : '你把一段时间给了重要的事')
      var doneLead = mode === 'review' ? '看见就已经在选了；明天先从最小的那一步开始。' : (mode === 'third' ? '影响圈会随着每一步行动变大。今天迈的这一步，就是它的起点。' : '要事不能排在第二。先把它放进去，别的事才排得进来。')
      body = '' +
        '<div class="done-mark">✓</div>' +
        '<h1 class="tool-title center">' + esc(doneTitle) + '</h1>' +
        '<p class="lead center">' + esc(doneLead) + '</p>' +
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
    tool.mode = 'focus'
    tool.stage = 'done'
    render()
    window.scrollTo(0, 0)
  }

  function reviewText() {
    var names = { up: '选择的时刻', down: '把力气用在哪里', next: '明天的重要一步' }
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
    var log = E.addLog(state, { kind: 'review', title: '每日三问', note: note })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.mode = 'review'
    tool.stage = 'done'
    render()
    window.scrollTo(0, 0)
  }

  function saveThirdLog() {
    var a = tool.thirdA.trim(), b = tool.thirdB.trim(), c = tool.thirdC.trim(), d = tool.thirdD.trim()
    if (!a || !c) { toast('写下卡住的事和下一步动作，再保存'); return }
    var text = thirdText()
    var log = E.addLog(state, { kind: 'circle', title: '影响圈一步 · ' + c.slice(0, 12), note: text })
    if (!log) {
      toast('记录失败，请重试')
      return
    }
    save()
    tool.mode = 'third'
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

  var MANUAL_TITLES = ['专注停留', '每日三问', '影响圈一步', '读了一节', '其他']
  var KIND_LABELS = { focus: '专注', review: '每日三问', circle: '影响圈一步', note: '手记' }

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
      '<p class="lead">记录不是打卡。它只是让你看见：哪些时候你把力气放在了能改变的地方，哪些时候又交给了抱怨和等待。</p>' +
      '</section>' +

      '<section class="stats">' +
      '<div class="stat"><strong>' + stats.total + '</strong><span>全部记录</span></div>' +
      '<div class="stat"><strong>' + stats.week + '</strong><span>近 7 天</span></div>' +
      '<div class="stat"><strong>' + stats.focusMinutes + '</strong><span>专注分钟</span></div>' +
      '<div class="stat"><strong>' + stats.streak + '</strong><span>连续天数</span></div>' +
      '</section>' +

      '<section class="card">' +
      '<h2>手动记一笔</h2>' +
      '<p class="field-label">类型</p>' +
      '<div class="chips">' + MANUAL_TITLES.map(function (item) {
        return '<button class="chip ' + (logDraft.title === item ? 'active' : '') + '" data-act="log-title" data-value="' + esc(item) + '">' + esc(item) + '</button>'
      }).join('') + '</div>' +
      '<textarea class="textarea" rows="3" maxlength="400" placeholder="一次影响圈一步、一条每日三问，或今天做的一件要事……" data-field="log-note">' + esc(logDraft.note) + '</textarea>' +
      '<button class="btn btn-primary" data-act="log-save">保存记录</button>' +
      '</section>' +

      '<section class="section">' +
      '<div class="section-head"><h2>最近</h2><span>' + state.logs.length + ' 条</span></div>' +
      (logs ? '<div class="log-list">' + logs + '</div>' : '<div class="empty-soft">还没有记录。去「工具」做一次练习，就会自动留下记录。</div>') +
      '</section>' +

      '<section class="note-card">' +
      '<p>中断几天不代表前功尽弃。七个习惯是螺旋向上的路，随时可以从下一步接上。</p>' +
      '<button class="link-btn" data-act="open-tool">去工具练一次 →</button>' +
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
    { value: 'inout', label: '由内而外：先换眼光与动机' },
    { value: 'proactive', label: '习惯一 积极主动：选择与影响圈' },
    { value: 'begin', label: '习惯二 以终为始：使命与方向' },
    { value: 'first', label: '习惯三 要事第一：第二象限' },
    { value: 'winwin', label: '习惯四 双赢思维：成熟与富足' },
    { value: 'understand', label: '习惯五 知彼解己：先听懂' },
    { value: 'synergy', label: '习惯六 统合综效：第三选择' },
    { value: 'sharpen', label: '习惯七 不断更新：四个层面' },
    { value: 'unsure', label: '还没想好' }
  ]
  var ANCHOR_TIMES = [
    { value: 'morning', label: '晨起' }, { value: 'day', label: '白天' }, { value: 'evening', label: '睡前' }, { value: 'flexible', label: '不固定' }
  ]
  var DISCIPLINES = [
    '每天写下一件「我能控制」的事并动手', '每周留 1 小时给「重要但不紧急」', '开口前先复述对方的意思再回应', '遇到分歧先问「你最在意什么」', '给重要的人做一次存款：守诺、道歉或听完', '把一句「我不得不」改成「我选择」', '每天早睡半小时、走 20 分钟', '每周读一章书并写三句话'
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
      '<h2>我想先练哪一个习惯</h2>' +
      '<div class="chips">' + GOALS.map(function (goal) {
        return '<button class="chip ' + (plan.goal === goal.value ? 'active' : '') + '" data-act="plan-goal" data-value="' + goal.value + '">' + goal.label + '</button>'
      }).join('') + '</div>' +

      '<h2 class="mt">我想成为的样子</h2>' +
      '<input class="input" value="' + esc(plan.intention) + '" placeholder="例如：一个由内而外、说到做到的人" data-field="plan-intention">' +

      '<h2 class="mt">我带着什么问题</h2>' +
      '<input class="input" value="' + esc(plan.question) + '" placeholder="例如：为什么我总在忙完别人之后，才想起自己真正想做的事？" data-field="plan-question">' +
      '<p class="muted small">例如：为什么我总在忙完别人之后，才想起自己真正想做的事？</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>固定的时间与地点</h2>' +
      '<div class="chips">' + ANCHOR_TIMES.map(function (item) {
        return '<button class="chip ' + (plan.anchorTime === item.value ? 'active' : '') + '" data-act="plan-time" data-value="' + item.value + '">' + item.label + '</button>'
      }).join('') + '</div>' +
      '<input class="input mt" value="' + esc(plan.anchorPlace) + '" placeholder="例如：书桌前、床边、通勤路上" data-field="plan-place">' +
      '<h2 class="mt">我的提示线索</h2>' +
      '<input class="input" value="' + esc(plan.cue) + '" placeholder="例如：每次想说「我不得不」时，先停三秒改成「我选择」" data-field="plan-cue">' +
      '<h2 class="mt">我的最低限度行动</h2>' +
      '<input class="input" value="' + esc(plan.minAction) + '" placeholder="再忙也能做的最小一步（例：先停十秒，再决定怎么回应）" data-field="plan-minaction">' +
      '<p class="muted small">不必一次改七个习惯；先挑一个习惯里最小的那个动作。</p>' +
      '</section>' +

      '<section class="card">' +
      '<h2>这一周先练的三件小事</h2>' +
      '<p class="muted small">从书里的做法中选三件，最多三件。先挑最贴身、这周就用得上的。</p>' +
      '<div class="chips">' + DISCIPLINES.map(function (value) {
        return '<button class="chip ' + (plan.disciplines.indexOf(value) >= 0 ? 'active' : '') + '" data-act="plan-discipline" data-value="' + esc(value) + '">' + esc(value) + '</button>'
      }).join('') + '</div>' +
      '<h2 class="mt">提醒自己的一句话</h2>' +
      '<input class="input" value="' + esc(plan.motto) + '" placeholder="例如：由内而外，把要事放在第一。" data-field="plan-motto">' +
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
    link.download = 'seven-habits-backup-' + E.dateStr() + '.json'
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
      { title: '按原书重述，不摘录原文', body: '本套练习依据史蒂芬·柯维《高效能人士的七个习惯》原创重述，分成 11 节：由内而外与思维定式、成熟模式图与效能定义、习惯一（两节：选择与影响圈）、习惯二、习惯三、感情账户、习惯四、习惯五、习惯六、习惯七与再论由内而外。例句与练习均为改写，不摘录原文。' },
      { title: '先品德，后技巧', body: '品德是根，技巧是叶。由内而外不是一句口号：先检视自己的看法和动机，再改变做法，才不是「用技巧让别人就范」。' },
      { title: '效能 = 产出与产能的平衡', body: '金蛋与鹅要一起养。对物质、金钱如此，对人和关系更是如此：被透支的信任最贵，也最难补。' },
      { title: '七个习惯是一条路，不是七个标签', body: '前三个习惯修自己（依赖 → 独立），后三个习惯修关系（独立 → 互赖），第七个习惯为前六个「磨锯」。不必等一个习惯完美才开始下一个，但顺序有其道理。' },
      { title: '适用边界', body: '书中的分类、矩阵与比喻是帮助思考的工具，不是心理诊断，也不承诺照做就必然成功。涉及抑郁、焦虑、成瘾、家庭暴力等处境，请寻求医生或持证心理专业人员的帮助；书中的原则不能替代治疗，也不能要求受害的一方无休止地「积极主动」或「理解对方」。' }
    ]
    var references = [
      '【美】史蒂芬·柯维 著，高新勇、王亦兵、葛雪蕾 译：《高效能人士的七个习惯（20 周年纪念版）》，中国青年出版社，2010。',
      'Stephen R. Covey. The 7 Habits of Highly Effective People. 1989 / 2004.'
    ]

    app.innerHTML = '' +
      '<section class="page-head">' +
      '<p class="kicker">关于</p>' +
      '<h1>这套练习怎么用</h1>' +
      '<p class="lead">' + esc('把《高效能人士的七个习惯》里真正可练的部分拆成 11 节：先换眼镜，再修自己，最后在关系里和每天的生活里练出来。') + '</p>' +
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

    if (act === 'tool-mode-focus') { tool.mode = 'focus'; tool.stage = 'focus-setup'; render(); window.scrollTo(0, 0); return }
    if (act === 'tool-mode-review') { openReview(0); return }
    if (act === 'tool-mode-third') { tool.mode = 'third'; tool.stage = 'third'; render(); window.scrollTo(0, 0); return }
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
    if (act === 'third-chip') { tool[ds.key] = ds.value; render(); window.scrollTo(0, 0); return }
    if (act === 'third-save') { saveThirdLog(); return }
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
    } else if (field === 'third-a') {
      tool.thirdA = el.value
      updateThirdLive()
    } else if (field === 'third-b') {
      tool.thirdB = el.value
      updateThirdLive()
    } else if (field === 'third-c') {
      tool.thirdC = el.value
      updateThirdLive()
    } else if (field === 'third-d') {
      tool.thirdD = el.value
      updateThirdLive()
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
