"use strict";
/*
  PlanPilot — deterministic-first planning agent.
  Core flow runs entirely client-side with rule-based logic.
  Optional LLM adapter: OFF by default. If a user ever supplies their own
  endpoint + key in code, generatePlanWithLLM() could replace generatePlan(),
  but no key, endpoint, or network call is required (or used) by default.
*/

const BUILD_KEYWORDS = ["launch", "build", "create", "portfolio", "website", "site", "app", "landing", "ship", "develop", "code", "project"];
const STUDY_KEYWORDS = ["exam", "study", "learn", "revise", "test prep", "quiz", "course", "basics", "understand"];

function parseBrief(text) {
  const raw = String(text || "").trim();
  const lower = raw.toLowerCase();

  const daysMatch = lower.match(/(\d+)\s*days?\b/);
  const days = daysMatch ? Math.max(1, Math.min(30, parseInt(daysMatch[1], 10))) : 3;

  let hoursPerDay = 2;
  const hpdMatch =
    lower.match(/(\d+(?:\.\d+)?)\s*hours?\s*(?:a|per|\/)\s*day/) ||
    lower.match(/(\d+(?:\.\d+)?)\s*hours?\s*daily/);
  if (hpdMatch) hoursPerDay = Math.max(0.5, Math.min(12, parseFloat(hpdMatch[1])));

  // Topic: strip the time phrases, then clean up leading filler.
  let topic = lower
    .replace(/(\d+)\s*days?\b/g, " ")
    .replace(/(\d+(?:\.\d+)?)\s*hours?\s*(?:a|per|\/)?\s*day/g, " ")
    .replace(/(\d+(?:\.\d+)?)\s*hours?\b/g, " ")
    .replace(/\b(in|within|over|for)\b/g, " ")
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[\s.,;:]+$/, "");
  topic = topic.replace(/^(prepare|preparing|launch|build|building|create|learn|learning|study|studying)\s+(for\s+)?(a\s+|an\s+|the\s+)?/, "").trim();
  if (!topic) topic = "your goal";
  topic = topic.charAt(0).toUpperCase() + topic.slice(1);

  const isBuild = BUILD_KEYWORDS.some((k) => lower.includes(k)) && !lower.includes("exam");
  const kind = isBuild ? "build" : (STUDY_KEYWORDS.some((k) => lower.includes(k)) || !isBuild ? "study" : "study");

  return { raw, topic, days, hoursPerDay, totalMinutes: Math.round(days * hoursPerDay * 60), kind };
}

// Split one day's minutes into 1-3 steps.
function splitDay(minutes) {
  if (minutes <= 75) return [minutes];
  if (minutes <= 150) return [Math.round(minutes * 0.55), minutes - Math.round(minutes * 0.55)];
  const a = Math.round(minutes * 0.4), b = Math.round(minutes * 0.35);
  return [a, b, minutes - a - b];
}

const STUDY_CYCLE = [
  ["learn", "Learn the core concepts", "You can explain the key ideas in your own words."],
  ["practice", "Work through practice problems", "You completed a set of problems and noted what went wrong."],
  ["learn", "Go deeper on the hardest parts", "The topics you flagged as hard feel noticeably clearer."],
  ["practice", "Timed practice session", "You finished a timed set and recorded your score."],
  ["review", "Review notes and mistakes", "Every mistake from earlier sessions has a written correction."],
];
const BUILD_CYCLE = [
  ["build", "Set up and build the first working version", "A rough version exists and opens / runs locally."],
  ["build", "Build the main features", "The core features work end to end, even if unpolished."],
  ["test", "Test the main flows", "You tested the main flows and listed the bugs you found."],
  ["build", "Fix issues and polish", "The known bugs are fixed and the result looks presentable."],
  ["test", "Final check before shipping", "A final pass found no blocking issues."],
];

function generatePlan(parsed) {
  const steps = [];
  let id = 1;
  const cycle = parsed.kind === "build" ? BUILD_CYCLE : STUDY_CYCLE;
  for (let day = 1; day <= parsed.days; day++) {
    const chunks = splitDay(Math.round(parsed.hoursPerDay * 60));
    chunks.forEach((minutes, i) => {
      let type, title, checkpoint;
      const isLastDay = day === parsed.days;
      const isLastStep = isLastDay && i === chunks.length - 1;
      if (isLastStep && parsed.kind === "build") {
        [type, title, checkpoint] = ["ship", "Ship it: publish and share the result", "The result is live / shared and the link works."];
      } else if (isLastStep && parsed.kind === "study") {
        [type, title, checkpoint] = ["review", "Final review and self-test", "You completed a full self-test and know your weak spots."];
      } else {
        const base = cycle[(day - 1 + i) % cycle.length];
        type = base[0];
        title = base[1] + ": " + parsed.topic.toLowerCase();
        checkpoint = base[2];
      }
      steps.push({ id: id++, day, type, title, duration: minutes, checkpoint, done: false });
    });
  }
  return steps;
}

// Optional LLM adapter — intentionally unused by default.
const LLM_ADAPTER = { enabled: false, endpoint: null, note: "Off by default. No API key is required for the full app." };

/* ---------------- UI (browser only) ---------------- */
if (typeof document !== "undefined") {
  let parsed = null;
  let steps = [];
  let approved = false;

  const $ = (id) => document.getElementById(id);
  const logEl = $("activityLog");

  function logEvent(message) {
    const li = document.createElement("li");
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    li.innerHTML = "";
    const t = document.createElement("time"); t.textContent = time;
    li.appendChild(t);
    li.appendChild(document.createTextNode(message));
    logEl.prepend(li);
  }

  function fmt(min) { return min >= 60 ? (Math.round((min / 60) * 10) / 10) + "h" : min + "m"; }

  function renderPlan() {
    $("planMeta").innerHTML = "";
    const total = steps.reduce((s, x) => s + x.duration, 0);
    [["Topic", parsed.topic], ["Kind", parsed.kind], ["Days", parsed.days], ["Planned total", fmt(total)], ["Steps", steps.length]]
      .forEach(([k, v]) => {
        const span = document.createElement("span");
        span.className = "pill"; span.textContent = k + ": " + v;
        $("planMeta").appendChild(span);
      });

    const daysWrap = $("planDays"); daysWrap.innerHTML = "";
    const daySel = $("customDay"); daySel.innerHTML = "";
    for (let d = 1; d <= parsed.days; d++) {
      const opt = document.createElement("option"); opt.value = d; opt.textContent = "Day " + d; daySel.appendChild(opt);
      const daySteps = steps.filter((s) => s.day === d);
      const div = document.createElement("div"); div.className = "day";
      const dayTotal = daySteps.reduce((s, x) => s + x.duration, 0);
      div.innerHTML = "<h3>Day " + d + "</h3><div class='day-total'>" + fmt(dayTotal) + " planned · " + daySteps.length + " step(s)</div>";
      daySteps.forEach((s) => {
        const row = document.createElement("div"); row.className = "step";
        row.innerHTML = "<span class='badge " + s.type + "'>" + s.type + "</span>" +
          "<div class='step-main'><div class='step-title'></div><div class='checkpoint'>Checkpoint: </div></div>" +
          "<span class='duration'></span>";
        row.querySelector(".step-title").textContent = s.title;
        row.querySelector(".checkpoint").textContent = "Checkpoint: " + s.checkpoint;
        row.querySelector(".duration").textContent = fmt(s.duration);
        const rm = document.createElement("button"); rm.textContent = "Remove"; rm.className = "remove";
        rm.addEventListener("click", () => {
          steps = steps.filter((x) => x.id !== s.id);
          logEvent("Step removed: \"" + s.title + "\" (Day " + s.day + ").");
          renderPlan();
        });
        row.appendChild(rm);
        div.appendChild(row);
      });
      daysWrap.appendChild(div);
    }
    $("approveBtn").disabled = steps.length === 0;
  }

  function renderExecute() {
    const list = $("executeList"); list.innerHTML = "";
    steps.forEach((s) => {
      const row = document.createElement("div"); row.className = "exec-step" + (s.done ? " done" : "");
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = s.done;
      cb.addEventListener("change", () => {
        s.done = cb.checked;
        if (s.done) logEvent("Step completed: \"" + s.title + "\" (Day " + s.day + ").");
        renderExecute();
      });
      const main = document.createElement("div"); main.className = "step-main";
      main.innerHTML = "<div class='step-title'></div><div class='checkpoint'></div>";
      main.querySelector(".step-title").textContent = "Day " + s.day + " · " + s.type.toUpperCase() + " · " + s.title;
      main.querySelector(".checkpoint").textContent = fmt(s.duration) + " · Checkpoint: " + s.checkpoint;
      row.appendChild(cb); row.appendChild(main);
      list.appendChild(row);
    });
    const doneCount = steps.filter((s) => s.done).length;
    const pct = steps.length ? Math.round((doneCount / steps.length) * 100) : 0;
    $("progressFill").style.width = pct + "%";
    $("progressText").textContent = pct + "% complete (" + doneCount + " / " + steps.length + " steps)";
    const complete = steps.length > 0 && doneCount === steps.length;
    $("completeBanner").classList.toggle("hidden", !complete);
    if (complete && approved) logEvent("Plan completed: all " + steps.length + " steps checked off.");
  }

  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => { $("briefInput").value = btn.getAttribute("data-preset"); });
  });

  $("generateBtn").addEventListener("click", () => {
    const text = $("briefInput").value.trim();
    if (!text) { $("parseSummary").textContent = "Please enter a brief first."; return; }
    parsed = parseBrief(text);
    steps = generatePlan(parsed);
    approved = false;
    $("parseSummary").textContent = "Parsed: topic \"" + parsed.topic + "\", " + parsed.days + " day(s), " +
      parsed.hoursPerDay + " hour(s)/day, " + parsed.kind + "-type brief, " + fmt(parsed.totalMinutes) + " total.";
    logEvent("Brief received: \"" + text + "\"");
    logEvent("Plan generated: " + steps.length + " steps over " + parsed.days + " day(s), " + fmt(parsed.totalMinutes) + " total.");
    $("planSection").classList.remove("hidden");
    $("executeSection").classList.add("hidden");
    renderPlan();
  });

  $("addStepBtn").addEventListener("click", () => {
    const title = $("customTitle").value.trim();
    if (!title || !parsed) return;
    const step = {
      id: steps.length ? Math.max.apply(null, steps.map((s) => s.id)) + 1 : 1,
      day: parseInt($("customDay").value, 10),
      type: $("customType").value,
      title: title,
      duration: Math.max(15, parseInt($("customDuration").value, 10) || 60),
      checkpoint: "You finished this custom step.",
      done: false,
    };
    steps.push(step); steps.sort((a, b) => a.day - b.day);
    $("customTitle").value = "";
    logEvent("Custom step added: \"" + title + "\" (Day " + step.day + ", " + step.type + ").");
    renderPlan();
  });

  $("approveBtn").addEventListener("click", () => {
    if (!steps.length) return;
    approved = true;
    logEvent("Plan approved with " + steps.length + " steps. Execution started.");
    $("executeSection").classList.remove("hidden");
    renderExecute();
    $("executeSection").scrollIntoView({ behavior: "smooth" });
  });

  logEvent("PlanPilot ready. Waiting for a brief.");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = { parseBrief, generatePlan, splitDay, LLM_ADAPTER };
}
