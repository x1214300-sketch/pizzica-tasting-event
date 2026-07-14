(function () {
  "use strict";

  var app = document.getElementById("app");
  var logic = window.TastingLogic;
  var endpoint = String(window.SAKE_API_ENDPOINT || "").trim();
  var state = {
    event: null,
    session: null,
    identity: null,
    screen: "sessions",
    selectedAnimalId: null,
    unavailable: [],
    sakeIndex: 0,
    form: emptyForm(),
    feedback: null,
    dashboardSakeId: null,
    dashboardResults: [],
    busy: false,
    error: "",
    dashboardTimer: null
  };

  function emptyForm() {
    return {
      aroma: [], mouthfeel: [], taste: [],
      other: { aroma: "", mouthfeel: "", taste: "" },
      otherOpen: { aroma: false, mouthfeel: false, taste: false }
    };
  }

  function makeId(prefix) {
    if (window.crypto && window.crypto.randomUUID) return prefix + "-" + window.crypto.randomUUID();
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function identityKey(sessionId) {
    return "sakeIdentity:" + state.event.meta.eventId + ":" + sessionId;
  }

  function ownResultsKey(sessionId) {
    return "sakeOwnResults:" + state.event.meta.eventId + ":" + sessionId;
  }

  function getOwnResults() {
    try { return JSON.parse(localStorage.getItem(ownResultsKey(state.session.id)) || "{}"); }
    catch (error) { return {}; }
  }

  function saveOwnResult(sakeId, record) {
    var results = getOwnResults();
    results[sakeId] = record;
    localStorage.setItem(ownResultsKey(state.session.id), JSON.stringify(results));
  }

  function completedRecords() {
    var own = getOwnResults();
    return sessionSakes().map(function (sake) { return own[sake.id]; }).filter(Boolean);
  }

  function allSakesCompleted() {
    return Boolean(state.session) && completedRecords().length === sessionSakes().length;
  }

  function findAnimal(id) {
    return state.event.animals.find(function (animal) { return animal.id === id; });
  }

  function sessionSakes() {
    if (!state.session) return [];
    return state.session.sakeIds.map(function (id) {
      return state.event.sakes.find(function (sake) { return sake.id === id; });
    }).filter(Boolean);
  }

  function currentSake() { return sessionSakes()[state.sakeIndex]; }

  function setScreen(screen) {
    if (state.dashboardTimer) {
      clearInterval(state.dashboardTimer);
      state.dashboardTimer = null;
    }
    state.screen = screen;
    state.error = "";
    window.scrollTo(0, 0);
    render();
  }

  function localDb() {
    try {
      return JSON.parse(localStorage.getItem("sakeDemoDb:" + state.event.meta.eventId) || "{\"participants\":{},\"tastings\":[]}");
    } catch (error) {
      return { participants: {}, tastings: [] };
    }
  }

  function saveLocalDb(db) {
    localStorage.setItem("sakeDemoDb:" + state.event.meta.eventId, JSON.stringify(db));
  }

  function localRequest(action, payload) {
    var db = localDb();
    var sessionId = payload.sessionId;
    db.participants[sessionId] = db.participants[sessionId] || {};
    if (action === "getAvailability") {
      return Promise.resolve({
        status: "ok",
        availableAnimalIds: state.event.animals.map(function (animal) { return animal.id; })
          .filter(function (id) { return !db.participants[sessionId][id]; })
      });
    }
    if (action === "claimNickname") {
      var existing = db.participants[sessionId][payload.animalId];
      if (existing && existing.participantToken !== payload.participantToken) {
        return Promise.resolve({ status: "error", code: "ANIMAL_TAKEN", message: "這隻動物剛剛被選走了，請再選一隻。" });
      }
      db.participants[sessionId][payload.animalId] = {
        participantToken: payload.participantToken,
        claimedAt: new Date().toISOString()
      };
      saveLocalDb(db);
      return Promise.resolve({ status: "ok", animalId: payload.animalId });
    }
    if (action === "submitTasting") {
      var duplicate = db.tastings.find(function (row) { return row.submissionId === payload.submissionId; });
      if (!duplicate) {
        db.tastings.push(payload);
        saveLocalDb(db);
      }
      return Promise.resolve({ status: "ok", submissionId: payload.submissionId });
    }
    if (action === "getResults") {
      var results = db.tastings.filter(function (row) {
        return row.sessionId === payload.sessionId && row.sakeId === payload.sakeId;
      }).map(publicResult);
      return Promise.resolve({ status: "ok", results: results });
    }
    return Promise.resolve({ status: "error", message: "Unknown action" });
  }

  function publicResult(row) {
    return {
      submissionId: row.submissionId,
      sessionId: row.sessionId,
      sakeId: row.sakeId,
      animalId: row.animalId,
      answers: row.answers,
      feedback: row.feedback,
      createdAt: row.createdAt
    };
  }

  async function apiRequest(action, payload, method) {
    if (!endpoint) return localRequest(action, payload);
    var response;
    if ((method || "GET") === "GET") {
      var params = new URLSearchParams(Object.assign({
        action: action,
        eventId: state.event.meta.eventId
      }, payload));
      response = await fetch(endpoint + "?" + params.toString(), { redirect: "follow", cache: "no-store" });
    } else {
      response = await fetch(endpoint, {
        method: "POST",
        redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(Object.assign({
          action: action,
          eventId: state.event.meta.eventId
        }, payload))
      });
    }
    if (!response.ok) throw new Error("連線失敗，請稍後再試。");
    return response.json();
  }

  function shell(content, options) {
    options = options || {};
    var identity = state.identity ? findAnimal(state.identity.animalId) : null;
    return '<main class="app-shell">' +
      '<header class="topbar">' +
        (options.back ? '<button class="back-button" data-action="back">← ' + escapeHtml(options.backLabel || "返回") + '</button>' : '<div class="brand">動物風味品飲筆記</div>') +
        (identity ? '<div class="identity-tools"><div class="identity-chip"><span class="emoji">' + escapeHtml(identity.emoji) + '</span><span>' + escapeHtml(identity.name) + '</span></div>' + (!endpoint ? '<button class="test-reset" data-action="reset-demo">重新測試</button>' : '') + '</div>' : '') +
      '</header>' + content + '</main>';
  }

  function resetDemo() {
    if (endpoint) return;
    var confirmed = window.confirm("確定要清除這台瀏覽器的動物與品飲紀錄，重新開始測試嗎？");
    if (!confirmed) return;
    state.event.sessions.forEach(function (session) {
      localStorage.removeItem(identityKey(session.id));
      localStorage.removeItem(ownResultsKey(session.id));
    });
    localStorage.removeItem("sakeDemoDb:" + state.event.meta.eventId);
    state.session = null;
    state.identity = null;
    state.feedback = null;
    state.selectedAnimalId = null;
    state.unavailable = [];
    state.sakeIndex = 0;
    state.form = emptyForm();
    setScreen("sessions");
  }

  function renderLoading(message) {
    app.innerHTML = shell('<div class="loading"><div><div class="spinner"></div><p>' + escapeHtml(message || "讀取中…") + '</p></div></div>');
  }

  function renderSessions() {
    var buttons = state.event.sessions.map(function (session) {
      return '<button class="session-button" data-action="choose-session" data-session="' + escapeHtml(session.id) + '">' +
        '<span><span class="session-name">' + escapeHtml(session.name) + '</span><span class="session-meta">' + escapeHtml(session.time) + '</span></span>' +
        '<span class="arrow" aria-hidden="true">→</span></button>';
    }).join("");
    var demo = endpoint ? "" : '<div class="mode-banner"><span>目前是單機試用模式：流程與結果都可操作，但跨手機同步需要部署 Google Apps Script 後填入網址。</span><button class="mode-reset" data-action="reset-demo">清除紀錄，重新選動物</button></div>';
    app.innerHTML = shell('<section class="hero"><div class="hero-mark"></div><h1>找到你的<br>風味動物</h1><p class="lead">' + escapeHtml(state.event.meta.intro) + '</p></section>' + demo + '<section class="session-list" aria-label="選擇活動場次">' + buttons + '</section><p class="fine-print">不需要登入，也不收集姓名、年齡或飲酒經驗。請選擇你正在參加的場次。</p>');
  }

  async function chooseSession(sessionId) {
    state.session = state.event.sessions.find(function (session) { return session.id === sessionId; });
    if (!state.session) return;
    try { state.identity = JSON.parse(localStorage.getItem(identityKey(sessionId)) || "null"); }
    catch (error) { state.identity = null; }
    if (state.identity) {
      var own = getOwnResults();
      var sakes = sessionSakes();
      var firstIncomplete = sakes.findIndex(function (sake) { return !own[sake.id]; });
      state.sakeIndex = firstIncomplete === -1 ? 0 : firstIncomplete;
      state.form = emptyForm();
      setScreen("tasting");
    } else {
      await loadAvailability();
    }
  }

  async function loadAvailability() {
    state.busy = true;
    renderLoading("正在召集動物們…");
    try {
      var response = await apiRequest("getAvailability", { sessionId: state.session.id }, "GET");
      if (response.status !== "ok") throw new Error(response.message || "無法取得動物名單。");
      var available = response.availableAnimalIds || [];
      state.unavailable = state.event.animals.map(function (animal) { return animal.id; })
        .filter(function (id) { return available.indexOf(id) === -1; });
      state.selectedAnimalId = null;
      state.busy = false;
      setScreen("animals");
    } catch (error) {
      state.busy = false;
      state.error = error.message;
      setScreen("animals");
    }
  }

  function renderAnimals() {
    var animalButtons = state.event.animals.map(function (animal) {
      var unavailable = state.unavailable.indexOf(animal.id) !== -1;
      var selected = state.selectedAnimalId === animal.id;
      return '<button class="animal-button' + (unavailable ? ' unavailable' : '') + (selected ? ' selected' : '') + '" data-action="select-animal" data-animal="' + escapeHtml(animal.id) + '" aria-pressed="' + selected + '">' +
        '<span class="animal-emoji">' + escapeHtml(animal.emoji) + '</span><span class="animal-name">' + escapeHtml(animal.name) + '</span></button>';
    }).join("");
    var error = state.error ? '<div class="error-message" role="alert">' + escapeHtml(state.error) + '</div>' : '';
    app.innerHTML = shell('<section class="step-header"><h1>選一隻<br>代表你的動物</h1><p class="lead">同一場每隻動物只能被一位客人選走。選定後，牠會陪你喝完整場。</p></section>' + error + '<div class="animal-grid">' + animalButtons + '</div><button class="primary-button" data-action="claim-animal"' + (!state.selectedAnimalId || state.busy ? ' disabled' : '') + '>就決定是牠了</button>', { back: true, backLabel: "換場次" });
  }

  async function claimAnimal() {
    if (!state.selectedAnimalId || state.busy) return;
    state.busy = true;
    state.error = "";
    renderAnimals();
    var participantToken = makeId("guest");
    try {
      var response = await apiRequest("claimNickname", {
        sessionId: state.session.id,
        animalId: state.selectedAnimalId,
        participantToken: participantToken
      }, "POST");
      if (response.status !== "ok") {
        if (response.code === "ANIMAL_TAKEN") await loadAvailability();
        throw new Error(response.message || "這隻動物剛剛被選走了。");
      }
      state.identity = { participantToken: participantToken, animalId: state.selectedAnimalId };
      localStorage.setItem(identityKey(state.session.id), JSON.stringify(state.identity));
      state.sakeIndex = 0;
      state.form = emptyForm();
      state.busy = false;
      setScreen("tasting");
    } catch (error) {
      state.busy = false;
      state.error = error.message;
      renderAnimals();
    }
  }

  function renderOptionSection(group, title, icon, options) {
    var chips = options.concat(["其他"]).map(function (option) {
      var selected = state.form[group].indexOf(option) !== -1;
      return '<button type="button" class="option-chip' + (selected ? ' selected' : '') + '" data-action="toggle-option" data-group="' + group + '" data-option="' + escapeHtml(option) + '" aria-pressed="' + selected + '">' + escapeHtml(option) + '</button>';
    }).join("");
    var other = state.form.otherOpen[group] ? '<input class="other-input" data-other-group="' + group + '" maxlength="40" value="' + escapeHtml(state.form.other[group]) + '" placeholder="寫下選項以外的感受（最多 40 字）" aria-label="' + escapeHtml(title) + '其他感受" />' : '';
    return '<section class="form-section"><h3 class="section-title"><span class="section-icon" aria-hidden="true">' + icon + '</span>' + escapeHtml(title) + '</h3><p class="helper">可以複選，選出你真的感受到的風味。</p><div class="option-grid">' + chips + '</div>' + other + '</section>';
  }

  function renderTasting() {
    var sake = currentSake();
    var sakes = sessionSakes();
    var own = getOwnResults();
    if (own[sake.id]) {
      state.feedback = own[sake.id];
      renderResult();
      return;
    }
    var error = state.error ? '<div class="error-message" role="alert">' + escapeHtml(state.error) + '</div>' : '';
    var content = '<section class="step-header"><div class="progress-row"><div class="progress-track"><div class="progress-fill" style="width:' + (((state.sakeIndex + 1) / sakes.length) * 100) + '%"></div></div><span class="progress-label">' + (state.sakeIndex + 1) + ' / ' + sakes.length + '</span></div></section>' +
      '<section class="sake-hero"><div class="bottle-frame" data-sake-id="' + escapeHtml(sake.id) + '"><img src="' + escapeHtml(sake.image) + '" alt="' + escapeHtml(sake.name) + ' 酒瓶" /></div><div class="sake-copy"><h1 class="sake-name">' + escapeHtml(sake.name) + '</h1><p class="sake-subtitle">' + escapeHtml(sake.subtitle) + '</p><p class="sake-facts">' + escapeHtml(sake.region) + '・' + escapeHtml(sake.brewery) + '<br>' + escapeHtml(sake.abv) + '・' + escapeHtml(sake.volume) + '</p><p class="sake-intro">' + escapeHtml(sake.intro) + '</p></div></section>' +
      '<form id="tasting-form">' +
      renderOptionSection("aroma", "香氣", "♨", state.event.options.aroma) +
      renderOptionSection("mouthfeel", "口感", "≋", state.event.options.mouthfeel) +
      renderOptionSection("taste", "味道", "◉", state.event.options.taste) +
      error + '<div class="submit-area"><button class="primary-button" type="submit"' + (state.busy ? ' disabled' : '') + '>' + (state.busy ? '正在保存…' : '看看我的風味人格') + '</button></div></form>';
    app.innerHTML = shell(content, { back: true, backLabel: "換一款" });
  }

  function toggleOption(group, option) {
    var list = state.form[group];
    var index = list.indexOf(option);
    if (index === -1) list.push(option); else list.splice(index, 1);
    if (option === "其他") {
      state.form.otherOpen[group] = index === -1;
      if (index !== -1) state.form.other[group] = "";
    }
    renderTasting();
    if (option === "其他" && index === -1) {
      var input = document.querySelector('[data-other-group="' + group + '"]');
      if (input) input.focus();
    }
  }

  async function submitTasting() {
    ["aroma", "mouthfeel", "taste"].forEach(function (group) {
      state.form.other[group] = logic.sanitizeOther(state.form.other[group], 40);
    });
    var validation = logic.validateAnswers(state.form);
    if (!validation.valid) {
      var labels = { aroma: "香氣", mouthfeel: "口感", taste: "味道" };
      state.error = "請至少選擇一個「" + validation.missing.map(function (key) { return labels[key]; }).join("、") + "」選項。";
      renderTasting();
      return;
    }
    state.busy = true;
    state.error = "";
    renderTasting();
    var sake = currentSake();
    var animal = findAnimal(state.identity.animalId);
    var submissionId = makeId("taste");
    var answers = {
      aroma: state.form.aroma.slice(), mouthfeel: state.form.mouthfeel.slice(), taste: state.form.taste.slice(),
      other: Object.assign({}, state.form.other)
    };
    var feedback = logic.createFeedback(answers, animal, submissionId);
    var payload = {
      submissionId: submissionId,
      sessionId: state.session.id,
      sakeId: sake.id,
      participantToken: state.identity.participantToken,
      animalId: animal.id,
      answers: answers,
      feedback: feedback,
      createdAt: new Date().toISOString()
    };
    try {
      var response = await apiRequest("submitTasting", payload, "POST");
      if (response.status !== "ok") throw new Error(response.message || "暫時無法保存答案。");
      var ownRecord = publicResult(payload);
      saveOwnResult(sake.id, ownRecord);
      state.feedback = ownRecord;
      state.busy = false;
      setScreen("result");
    } catch (error) {
      state.busy = false;
      state.error = error.message + " 你的選擇仍保留在這台手機，請再試一次。";
      renderTasting();
    }
  }

  function answerText(record, group) {
    var values = (record.answers[group] || []).filter(function (item) { return item !== "其他"; });
    var other = record.answers.other && record.answers.other[group];
    if (other) values.push("其他：" + other);
    return values.join("、") || "—";
  }

  function renderResult() {
    var record = state.feedback;
    var feedback = record.feedback;
    var sakes = sessionSakes();
    var isLast = state.sakeIndex >= sakes.length - 1;
    var complete = allSakesCompleted();
    var rows = '<div class="answer-summary"><div class="answer-row"><span class="answer-label">香氣</span><span>' + escapeHtml(answerText(record, "aroma")) + '</span></div><div class="answer-row"><span class="answer-label">口感</span><span>' + escapeHtml(answerText(record, "mouthfeel")) + '</span></div><div class="answer-row"><span class="answer-label">味道</span><span>' + escapeHtml(answerText(record, "taste")) + '</span></div></div>';
    var content = '<section class="result-hero"><h1>看看我的<br>風味人格</h1><p class="lead">' + escapeHtml(state.event.meta.intro) + '</p><div class="result-animal" role="img" aria-label="' + escapeHtml(feedback.animalName) + '">' + escapeHtml(feedback.emoji) + '</div></section>' +
      '<section class="result-card"><h2 class="result-title">' + escapeHtml(feedback.titleZh) + '</h2><p class="result-title-ja" lang="ja">' + escapeHtml(feedback.titleJa) + '</p><p class="result-body">' + escapeHtml(feedback.bodyZh) + '</p><p class="result-body-ja" lang="ja">' + escapeHtml(feedback.bodyJa) + '</p>' + rows + '</section>' +
      '<div class="button-stack">' +
      (complete ? '<button class="primary-button" data-action="show-summary">查看我的全場總結人格</button><button class="secondary-button" data-action="open-dashboard">看看這款大家怎麼喝</button><button class="secondary-button" data-action="choose-sake">回顧每款結果</button>' : '<button class="primary-button" data-action="open-dashboard">看看大家怎麼喝</button>' + (isLast ? '<button class="secondary-button" data-action="choose-sake">補完尚未填寫的酒款</button>' : '<button class="secondary-button" data-action="next-sake">繼續下一款</button>')) + '</div>';
    app.innerHTML = shell(content, { back: true, backLabel: "回到筆記" });
  }

  function renderSummary() {
    if (!allSakesCompleted()) {
      setScreen("sake-chooser");
      return;
    }
    var sakes = sessionSakes();
    var records = completedRecords();
    var animal = findAnimal(state.identity.animalId);
    var summary = logic.createSummaryFeedback(records, animal, "summary:" + state.event.meta.eventId + ":" + state.session.id + ":" + state.identity.participantToken);
    var dimensionLabels = {
      fruit: "果香甜美", citrus: "柑橘清新", floral: "花香柔和", tea: "茶韻細緻",
      umami: "米旨濃郁", sparkling: "氣泡活潑", aged: "熟成深邃"
    };
    var maxScore = Math.max.apply(null, logic.DIMENSIONS.map(function (key) { return summary.scores[key]; }).concat([1]));
    var radar = logic.DIMENSIONS.map(function (key) {
      return '<div class="summary-score"><span>' + escapeHtml(dimensionLabels[key]) + '</span><span class="summary-track"><span class="summary-fill" style="width:' + ((summary.scores[key] / maxScore) * 100) + '%"></span></span><strong>' + summary.scores[key] + '</strong></div>';
    }).join("");
    var recap = sakes.map(function (sake, index) {
      var feedback = records[index].feedback;
      return '<article class="wine-recap"><span class="wine-number">' + (index + 1) + '</span><div><h3>' + escapeHtml(sake.shortName) + '</h3><p>' + escapeHtml(feedback.titleZh) + '</p><p lang="ja">' + escapeHtml(feedback.titleJa) + '</p></div></article>';
    }).join("");
    var content = '<section class="result-hero summary-hero"><h1>今日最終<br>風味人格</h1><p class="lead">綜合你完成的 ' + records.length + ' 款酒，這是今天最完整的風味足跡。</p><div class="result-animal" role="img" aria-label="' + escapeHtml(summary.animalName) + '">' + escapeHtml(summary.emoji) + '</div></section>' +
      '<section class="result-card summary-card"><h2 class="result-title">' + escapeHtml(summary.titleZh) + '</h2><p class="result-title-ja" lang="ja">' + escapeHtml(summary.titleJa) + '</p><p class="result-body">' + escapeHtml(summary.bodyZh) + '</p><p class="result-body-ja" lang="ja">' + escapeHtml(summary.bodyJa) + '</p></section>' +
      '<section class="summary-section"><h2>我的風味分布</h2><p class="helper">分數越高，代表你在不同酒款中越常注意到這種感受。</p><div class="summary-radar">' + radar + '</div></section>' +
      '<section class="summary-section"><h2>每款酒的我</h2><div class="wine-recaps">' + recap + '</div></section>' +
      '<div class="button-stack"><button class="primary-button" data-action="choose-sake">回顧每款結果</button><button class="secondary-button" data-action="summary-dashboard">查看大家的品飲結果</button></div>';
    app.innerHTML = shell(content, { back: true, backLabel: "回到單款結果" });
  }

  async function loadDashboard(sakeId, silent) {
    state.dashboardSakeId = sakeId || state.dashboardSakeId || currentSake().id;
    if (!silent) renderLoading("正在整理大家的風味…");
    try {
      var response = await apiRequest("getResults", { sessionId: state.session.id, sakeId: state.dashboardSakeId }, "GET");
      if (response.status !== "ok") throw new Error(response.message || "無法讀取儀表板。");
      state.dashboardResults = response.results || [];
      state.screen = "dashboard";
      renderDashboard();
      if (!state.dashboardTimer) {
        state.dashboardTimer = setInterval(function () { loadDashboard(state.dashboardSakeId, true); }, 5000);
      }
    } catch (error) {
      state.error = error.message;
      state.dashboardResults = [];
      state.screen = "dashboard";
      renderDashboard();
    }
  }

  function optionCounts(results) {
    var counts = {};
    results.forEach(function (record) {
      ["aroma", "mouthfeel", "taste"].forEach(function (group) {
        (record.answers[group] || []).filter(function (option) { return option !== "其他"; }).forEach(function (option) {
          counts[option] = (counts[option] || 0) + 1;
        });
      });
    });
    return counts;
  }

  function renderDashboard() {
    var sakes = sessionSakes();
    var sake = sakes.find(function (item) { return item.id === state.dashboardSakeId; }) || sakes[0];
    var tabs = sakes.map(function (item, index) {
      return '<button class="sake-tab' + (item.id === sake.id ? ' active' : '') + '" data-action="dashboard-sake" data-sake="' + escapeHtml(item.id) + '">' + (index + 1) + '. ' + escapeHtml(item.shortName) + '</button>';
    }).join("");
    var counts = optionCounts(state.dashboardResults);
    var max = Math.max.apply(null, Object.keys(counts).map(function (key) { return counts[key]; }).concat([1]));
    var statRows = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 12).map(function (option) {
      return '<div class="stat-row"><span class="stat-name">' + escapeHtml(option) + '</span><span class="stat-track"><span class="stat-fill" style="width:' + ((counts[option] / max) * 100) + '%"></span></span><span class="stat-count">' + counts[option] + ' 人</span></div>';
    }).join("");
    var participantRows = state.dashboardResults.map(function (record) {
      var feedback = record.feedback;
      return '<article class="participant-row"><div class="participant-avatar">' + escapeHtml(feedback.emoji) + '</div><div><h3 class="participant-title">' + escapeHtml(feedback.titleZh) + '</h3><p class="participant-ja" lang="ja">' + escapeHtml(feedback.titleJa) + '</p><p class="participant-options">香氣：' + escapeHtml(answerText(record, "aroma")) + '<br>口感：' + escapeHtml(answerText(record, "mouthfeel")) + '<br>味道：' + escapeHtml(answerText(record, "taste")) + '</p></div></article>';
    }).join("");
    var empty = '<div class="empty-state"><div class="empty-animal">🫧</div><p>這款酒還沒有其他動物留下答案。<br>你會是第一個嗎？</p></div>';
    var error = state.error ? '<div class="error-message" role="alert">' + escapeHtml(state.error) + '</div>' : '';
    var complete = allSakesCompleted();
    var content = '<section class="dashboard-head"><h1>大家喝見的<br>同一杯酒</h1><p class="lead">' + escapeHtml(state.event.meta.intro) + '</p></section><nav class="sake-tabs" aria-label="切換酒款">' + tabs + '</nav><h2 class="sake-name">' + escapeHtml(sake.name) + '</h2>' + error +
      (state.dashboardResults.length ? '<section class="stats"><h3>選項出現頻率</h3>' + statRows + '</section><section class="animal-results"><h3>其他動物的風味人格</h3>' + participantRows + '</section>' : empty) +
      '<div class="button-stack">' + (complete ? '<button class="primary-button" data-action="show-summary">查看我的全場總結人格</button>' : '') + '<button class="secondary-button" data-action="back-to-result">回到我的單款結果</button>' + (complete ? '' : '<button class="secondary-button" data-action="next-sake">繼續品飲</button>') + '</div>';
    app.innerHTML = shell(content, { back: true, backLabel: "回到結果" });
  }

  function renderSakeChooser() {
    var own = getOwnResults();
    var complete = allSakesCompleted();
    var buttons = sessionSakes().map(function (sake, index) {
      var done = Boolean(own[sake.id]);
      return '<button class="session-button" data-action="choose-sake-index" data-index="' + index + '"><span><span class="session-name">' + (index + 1) + '. ' + escapeHtml(sake.shortName) + '</span><span class="session-meta">' + (done ? '已完成・可再次查看' : '尚未填寫') + '</span></span><span class="arrow">' + (done ? '✓' : '→') + '</span></button>';
    }).join("");
    app.innerHTML = shell('<section class="step-header"><h1>選擇酒款</h1><p class="lead">你可以依照現場品飲進度填寫，已完成的結果會保留。</p></section>' + (complete ? '<button class="primary-button summary-entry" data-action="show-summary">查看我的全場總結人格</button>' : '') + '<section class="session-list">' + buttons + '</section><button class="secondary-button" data-action="switch-session">切換活動場次</button>', { back: true, backLabel: "回到品飲" });
  }

  function render() {
    if (!state.event) return renderLoading("正在準備活動資料…");
    if (state.screen === "sessions") return renderSessions();
    if (state.screen === "animals") return renderAnimals();
    if (state.screen === "tasting") return renderTasting();
    if (state.screen === "result") return renderResult();
    if (state.screen === "dashboard") return renderDashboard();
    if (state.screen === "sake-chooser") return renderSakeChooser();
    if (state.screen === "summary") return renderSummary();
  }

  app.addEventListener("click", function (event) {
    var button = event.target.closest("[data-action]");
    if (!button) return;
    var action = button.dataset.action;
    if (action === "choose-session") chooseSession(button.dataset.session);
    else if (action === "select-animal") { state.selectedAnimalId = button.dataset.animal; renderAnimals(); }
    else if (action === "claim-animal") claimAnimal();
    else if (action === "toggle-option") toggleOption(button.dataset.group, button.dataset.option);
    else if (action === "open-dashboard") loadDashboard(currentSake().id);
    else if (action === "dashboard-sake") loadDashboard(button.dataset.sake);
    else if (action === "back-to-result") setScreen("result");
    else if (action === "show-summary") setScreen("summary");
    else if (action === "summary-dashboard") loadDashboard(currentSake().id);
    else if (action === "next-sake") {
      if (state.dashboardTimer) { clearInterval(state.dashboardTimer); state.dashboardTimer = null; }
      state.sakeIndex = Math.min(state.sakeIndex + 1, sessionSakes().length - 1);
      state.form = emptyForm(); state.feedback = null; setScreen("tasting");
    }
    else if (action === "choose-sake") setScreen("sake-chooser");
    else if (action === "switch-session") { state.session = null; state.identity = null; state.feedback = null; setScreen("sessions"); }
    else if (action === "reset-demo") resetDemo();
    else if (action === "choose-sake-index") { state.sakeIndex = Number(button.dataset.index); state.form = emptyForm(); state.feedback = null; setScreen("tasting"); }
    else if (action === "back") {
      if (state.screen === "animals") { state.session = null; state.identity = null; setScreen("sessions"); }
      else if (state.screen === "dashboard") setScreen("result");
      else if (state.screen === "result") setScreen("tasting");
      else if (state.screen === "sake-chooser") setScreen("tasting");
      else if (state.screen === "summary") setScreen("result");
      else if (state.screen === "tasting") setScreen("sake-chooser");
    }
  });

  app.addEventListener("input", function (event) {
    var group = event.target.dataset.otherGroup;
    if (group) state.form.other[group] = logic.sanitizeOther(event.target.value, 40);
  });

  app.addEventListener("submit", function (event) {
    if (event.target.id === "tasting-form") { event.preventDefault(); submitTasting(); }
  });

  async function init() {
    renderLoading("正在準備活動資料…");
    try {
      var response = await fetch("./events/" + encodeURIComponent(window.SAKE_DEFAULT_EVENT_ID) + ".json", { cache: "no-store" });
      if (!response.ok) throw new Error("找不到活動資料。");
      state.event = await response.json();
      renderSessions();
    } catch (error) {
      app.innerHTML = shell('<div class="empty-state"><div class="empty-animal">🦦</div><h2>活動資料暫時讀不到</h2><p>' + escapeHtml(error.message) + '</p><button class="primary-button" onclick="location.reload()">重新整理</button></div>');
    }
  }

  init();
})();
