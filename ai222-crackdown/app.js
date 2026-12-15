(function () {
  "use strict";

  // ---------- storage (localStorage may be unavailable) ----------
  const mem = {};
  function load(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return key in mem ? mem[key] : fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { mem[key] = val; }
  }
  let hard = new Set(load("ai222-hard", []));
  let planDone = new Set(load("ai222-plan", []));
  const saveHard = () => save("ai222-hard", [...hard]);
  const savePlan = () => save("ai222-plan", [...planDone]);

  // ---------- helpers ----------
  const $app = document.getElementById("app");
  const topicName = id => (DATA.topics.find(t => t.id === id) || {}).name || id;
  const topicShort = id => (DATA.topics.find(t => t.id === id) || {}).short || id;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const chip = t => `<span class="chip ${t}">${esc(topicShort(t))}</span>`;
  const VIEWS = { glossary: "glossary", formulas: "formulas", derivations: "derivations", concepts: "concepts" };
  const LABEL = { glossary: "Glossary", formulas: "Formulas", derivations: "Derivations", concepts: "Concepts" };

  function renderMath(el) {
    if (typeof renderMathInElement !== "function") return;
    renderMathInElement(el, {
      delimiters: [{ left: "$$", right: "$$", display: true }, { left: "$", right: "$", display: false }],
      throwOnError: false
    });
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------- state ----------
  const st = { view: "plan", topic: "all", hardOnly: false, q: "", order: [], idx: 0, flipped: false, step: 0, shuffled: false };

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, "");
    const [view, qs] = h.split("?");
    const p = new URLSearchParams(qs || "");
    st.view = (VIEWS[view] || view === "sheet" || view === "plan") ? view : "plan";
    st.topic = p.get("topic") || "all";
    st.hardOnly = p.get("hard") === "1";
    st.q = "";
    st.shuffled = false;
    rebuild();
  }
  function setHash() {
    const p = new URLSearchParams();
    if (st.topic !== "all") p.set("topic", st.topic);
    if (st.hardOnly) p.set("hard", "1");
    const qs = p.toString();
    history.replaceState(null, "", `#/${st.view}${qs ? "?" + qs : ""}`);
  }

  function items() {
    let list = DATA[st.view] || [];
    if (st.topic !== "all") list = list.filter(x => x.topic === st.topic);
    if (st.hardOnly) list = list.filter(x => hard.has(x.id));
    if (st.view === "glossary" && st.q) {
      const q = st.q.toLowerCase();
      list = list.filter(x => (x.term + " " + x.def).toLowerCase().includes(q));
    }
    return list;
  }
  function rebuild() {
    st.order = items().map(x => x.id);
    if (st.shuffled) shuffle(st.order);
    st.idx = 0; st.flipped = false; st.step = 0;
    render();
  }
  const current = () => (DATA[st.view] || []).find(x => x.id === st.order[st.idx]);

  // ---------- render ----------
  function render() {
    document.querySelectorAll("#tabs a").forEach(a => a.classList.toggle("active", a.dataset.view === st.view));
    if (st.view === "plan") return renderPlan();
    if (st.view === "sheet") return renderSheet();
    renderCards();
  }

  function toolbar() {
    const opts = [`<option value="all">All topics</option>`].concat(
      DATA.topics.map(t => `<option value="${t.id}" ${st.topic === t.id ? "selected" : ""}>${esc(t.name)}</option>`));
    const cur = current();
    const isHard = cur && hard.has(cur.id);
    return `<div class="toolbar">
      <select id="f-topic" aria-label="Topic">${opts.join("")}</select>
      ${st.view === "glossary" ? `<input type="search" id="f-q" placeholder="Search terms and definitions" value="${esc(st.q)}">` : ""}
      <button class="btn" id="b-shuffle">${st.shuffled ? "Unshuffle" : "Shuffle"}</button>
      <label class="check"><input type="checkbox" id="f-hard" ${st.hardOnly ? "checked" : ""}> Hard only</label>
      <button class="btn ${isHard ? "hard-on" : ""}" id="b-hard" ${cur ? "" : "disabled"}>${isHard ? "★ Hard" : "☆ Mark Hard"} (H)</button>
      <span class="progress" id="progress">${st.order.length ? st.idx + 1 : 0} / ${st.order.length}</span>
    </div>`;
  }

  function cardHTML(c) {
    const hardC = hard.has(c.id) ? `<span class="chip hardc">Hard</span>` : "";
    const cmp = c.compare ? `<span class="chip cmp">Compare</span>` : "";
    const meta = `<div class="meta">${chip(c.topic)}${cmp}${hardC}</div>`;
    const hint = `<div class="hint">Click or press Space to ${st.flipped ? "hide" : "reveal"}.</div>`;
    if (st.view === "glossary") {
      return `${meta}<div class="front">${c.term}</div>
        ${st.flipped ? `<div class="back"><div>${c.def}</div><div class="use muted">Topic: ${esc(topicName(c.topic))}</div></div>` : hint}`;
    }
    if (st.view === "formulas") {
      return `${meta}<div class="front">${esc(c.name)}</div>
        ${st.flipped ? `<div class="back"><div>${c.eq}</div>
          <ul class="symbols">${c.symbols.map(s => `<li>${s}</li>`).join("")}</ul>
          <div class="use"><b>When:</b> ${esc(c.use)}</div></div>` : hint}`;
    }
    if (st.view === "concepts") {
      return `${meta}<div class="front">${c.q}</div>
        ${st.flipped ? `<div class="back">${c.a}</div>` : hint}`;
    }
    // derivations
    const shown = c.steps.slice(0, st.step).map((s, i) => `<div class="step">
        <div>${s.m}</div>
        <div class="why">${esc(s.why)}${s.derived ? `<span class="badge" title="The notes label this step derived">derived</span>` : ""}</div>
      </div>`).join("");
    const left = c.steps.length - st.step;
    const tail = left > 0
      ? `<div class="predict"><b>Predict the next step</b> (step ${st.step + 1} of ${c.steps.length}). Then press Space or click.</div>`
      : `<div class="done">✓ Derivation complete. Press → for the next one.</div>`;
    return `<div class="deriv">${meta}<div class="front">${esc(c.title)}</div>
      <div class="label">Goal</div><div class="goal">${c.goal}</div>
      <div class="label">Start</div><div>${c.start}</div>
      <div class="label">Steps</div>${shown}${tail}</div>`;
  }

  function renderCards() {
    const c = current();
    let body;
    if (!c) {
      body = `<div class="card empty">No cards match. ${st.hardOnly ? "You have not marked any Hard cards here yet. Untick <b>Hard only</b>." : "Change the topic or search."}</div>`;
    } else {
      body = `<div class="card ${hard.has(c.id) ? "is-hard" : ""}" id="card" tabindex="0">${cardHTML(c)}</div>
      <div class="nav noprint">
        <button class="btn" id="b-prev">← Prev</button>
        <button class="btn primary" id="b-flip">${st.view === "derivations" ? (c.steps.length > st.step ? "Next step" : "Reset steps") : (st.flipped ? "Hide" : "Reveal")}</button>
        <button class="btn" id="b-next">Next →</button>
      </div>`;
    }
    $app.innerHTML = `<h1 class="sr" style="font-size:1.25rem;margin:.2rem 0 .8rem">${LABEL[st.view]}</h1>${toolbar()}${body}`;
    renderMath($app);
    bindCardUI();
  }

  function bindCardUI() {
    const on = (id, ev, fn) => { const el = document.getElementById(id); if (el) el.addEventListener(ev, fn); };
    on("f-topic", "change", e => { st.topic = e.target.value; setHash(); rebuild(); });
    on("f-hard", "change", e => { st.hardOnly = e.target.checked; setHash(); rebuild(); });
    on("f-q", "input", e => {
      st.q = e.target.value; const pos = e.target.selectionStart; rebuild();
      const q = document.getElementById("f-q"); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
    });
    on("b-shuffle", "click", () => { st.shuffled = !st.shuffled; rebuild(); });
    on("b-hard", "click", toggleHard);
    on("b-prev", "click", () => move(-1));
    on("b-next", "click", () => move(1));
    on("b-flip", "click", flip);
    on("card", "click", e => { if (!e.target.closest("a")) flip(); });
  }

  function flip() {
    const c = current(); if (!c) return;
    if (st.view === "derivations") st.step = st.step < c.steps.length ? st.step + 1 : 0;
    else st.flipped = !st.flipped;
    renderCards();
  }
  function move(d) {
    if (!st.order.length) return;
    st.idx = (st.idx + d + st.order.length) % st.order.length;
    st.flipped = false; st.step = 0;
    renderCards();
  }
  function toggleHard() {
    const c = current(); if (!c) return;
    hard.has(c.id) ? hard.delete(c.id) : hard.add(c.id);
    saveHard();
    if (st.hardOnly && !hard.has(c.id)) {
      st.order = items().map(x => x.id);
      st.idx = Math.min(st.idx, Math.max(0, st.order.length - 1));
      st.flipped = false; st.step = 0;
    }
    renderCards();
  }

  // ---------- plan ----------
  const PLAN = (function () {
    const blocks = [{ id: "p-gloss", time: "0:00 to 0:15", title: "Glossary skim, all topics",
      desc: "Flip each term once. Mark anything you could not define as Hard.",
      links: [["Glossary (all)", "#/glossary"]] }];
    const starts = ["0:15", "0:45", "1:15", "1:45", "2:15"];
    DATA.topics.forEach((t, i) => blocks.push({
      id: "p-" + t.id, time: `${starts[i]} to ${starts[i + 1]}`, title: t.name,
      desc: "About 30 minutes: formulas (8 min), derivations (12 min), concepts (10 min).",
      links: [["Formulas", `#/formulas?topic=${t.id}`], ["Derivations", `#/derivations?topic=${t.id}`],
              ["Concepts", `#/concepts?topic=${t.id}`], ["Glossary", `#/glossary?topic=${t.id}`]] }));
    blocks.push({ id: "p-hard", time: "2:15 to 2:45", title: "Mixed review of everything marked Hard",
      desc: "Shuffle each view with Hard only on. Unmark cards once you get them right twice.",
      links: [["Hard formulas", "#/formulas?hard=1"], ["Hard derivations", "#/derivations?hard=1"],
              ["Hard concepts", "#/concepts?hard=1"], ["Hard glossary", "#/glossary?hard=1"]] });
    blocks.push({ id: "p-sheet", time: "2:45 to 3:00", title: "Formula sheet, read once",
      desc: "Read top to bottom without stopping. Print it if you can bring notes.",
      links: [["Formula Sheet", "#/sheet"]] });
    return blocks;
  })();

  function renderPlan() {
    const counts = ["glossary", "formulas", "derivations", "concepts"].map(v =>
      `<div class="stat"><b>${DATA[v].length}</b>${LABEL[v]} · ${DATA[v].filter(x => hard.has(x.id)).length} Hard</div>`).join("");
    $app.innerHTML = `<h1 style="font-size:1.35rem;margin:.2rem 0">3-hour plan</h1>
      <p class="muted" style="margin:.2rem 0 0">Active recall, not coverage. Tick each block as you finish it. Progress is saved on this device.</p>
      <div class="stats">${counts}</div>
      ${PLAN.map(b => `<div class="plan-block ${planDone.has(b.id) ? "done-block" : ""}">
        <input type="checkbox" data-plan="${b.id}" ${planDone.has(b.id) ? "checked" : ""} aria-label="Done: ${esc(b.title)}">
        <div><span class="plan-time">${b.time}</span> · <b>${esc(b.title)}</b><div class="muted" style="font-size:.9rem">${esc(b.desc)}</div></div>
        <div class="plan-links">${b.links.map(([l, h]) => `<a href="${h}">${esc(l)}</a>`).join("")}</div>
      </div>`).join("")}
      <p style="margin-top:1.2rem"><button class="btn" id="b-reset">Reset checkboxes</button>
      <button class="btn" id="b-clear-hard">Clear all Hard marks</button></p>`;
    $app.querySelectorAll("[data-plan]").forEach(cb => cb.addEventListener("change", e => {
      const id = e.target.dataset.plan;
      e.target.checked ? planDone.add(id) : planDone.delete(id);
      savePlan(); renderPlan();
    }));
    document.getElementById("b-reset").addEventListener("click", () => { planDone.clear(); savePlan(); renderPlan(); });
    document.getElementById("b-clear-hard").addEventListener("click", () => { hard.clear(); saveHard(); renderPlan(); });
  }

  // ---------- formula sheet ----------
  function renderSheet() {
    $app.innerHTML = `<div class="sheet"><h1 style="font-size:1.3rem;margin:.2rem 0">AI 222 formula sheet</h1>
      <p class="muted noprint" style="margin:.2rem 0">Every formula card on one page. <button class="btn" onclick="window.print()">Print</button></p>
      ${DATA.topics.map(t => `<h2>${esc(t.name)}</h2>` + DATA.formulas.filter(f => f.topic === t.id).map(f =>
        `<div class="f"><div class="n">${esc(f.name)}</div>${f.eq}<div class="u">${esc(f.use)}</div></div>`).join("")).join("")}
    </div>`;
    renderMath($app);
  }

  // ---------- keyboard ----------
  document.addEventListener("keydown", e => {
    if (!VIEWS[st.view]) return;
    const tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea" || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " " || e.code === "Space") { e.preventDefault(); flip(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); move(-1); }
    else if (e.key === "h" || e.key === "H") { toggleHard(); }
  });

  window.addEventListener("hashchange", parseHash);
  parseHash();
})();
