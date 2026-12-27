/* UI controller for AI Resume Analyzer */
(function () {
  const SAMPLE_RESUME = `VAMSI KRISHNA
vamsi.krishna@email.com | +1 (555) 234-5678 | linkedin.com/in/vamsi-dev | github.com/vamsi-dev

SUMMARY
Full-Stack Software Engineer with 4+ years of experience building scalable web applications using React, Node.js, TypeScript, and PostgreSQL. Passionate about clean architecture and developer velocity.

EXPERIENCE
Software Engineer — Acme Cloud Technologies (2023 – Present)
- Engineered a real-time analytics dashboard in React and TypeScript serving 18,000+ monthly active users.
- Optimized PostgreSQL queries and added Redis caching, reducing p95 API latency by 42%.
- Responsible for maintaining CI/CD pipelines with Docker and GitHub Actions across 6 microservices.
- Worked on migrating legacy REST endpoints to GraphQL to improve mobile load speed.

Junior Software Developer — Nova Digital Systems (2021 – 2023)
- Built automated test suites in Jest, increasing code coverage from 48% to 84%.
- Helped with customer onboarding workflows and resolved production bugs within SLA.
- Collaborated with designers to ship responsive UI components used across 3 client portals.

PROJECTS
AI Resume Screener | Python, FastAPI, NLP, React
- Developed an NLP resume parsing service that processed 500+ PDF resumes with 91% accuracy.

EDUCATION
B.Tech in Computer Science — National Institute of Technology (2021)

SKILLS
JavaScript, TypeScript, Python, React, Node.js, Express, PostgreSQL, MongoDB, Redis, Docker, Git, AWS, REST API, GraphQL, Agile`;

  const SAMPLE_JD = `Senior Full-Stack Engineer
We are looking for a Senior Full-Stack Engineer to join our platform team.
Requirements:
- 3+ years of experience with React, TypeScript, and Node.js
- Strong experience with PostgreSQL, Redis, and REST API or GraphQL
- Hands-on experience with AWS, Docker, Kubernetes, and CI/CD pipelines
- Familiarity with Terraform, microservices, system design, and unit testing
- Excellent communication and Agile/Scrum collaboration skills`;

  const $ = (id) => document.getElementById(id);
  const els = {
    resumeText: $("resumeText"),
    resumeSkills: $("resumeSkills"),
    jdText: $("jdText"),
    resumeWordCount: $("resumeWordCount"),
    jdWordCount: $("jdWordCount"),
    fileNameLabel: $("fileNameLabel"),
    dropZone: $("dropZone"),
    fileInput: $("fileInput"),
    analyzeBtn: $("analyzeBtn"),
    analyzeSpinner: $("analyzeSpinner"),
    analyzeBtnText: $("analyzeBtnText"),
    statusMessage: $("statusMessage"),
    resultsSection: $("resultsSection"),
    analysisEngineBadge: $("analysisEngineBadge"),
    overallScore: $("overallScore"),
    overallGrade: $("overallGrade"),
    overallVerdict: $("overallVerdict"),
    gaugeProgress: $("gaugeProgress"),
    categoryBars: $("categoryBars"),
    quickStats: $("quickStats"),
    sectionChecklist: $("sectionChecklist"),
    matchPercentBadge: $("matchPercentBadge"),
    keywordMatchContainer: $("keywordMatchContainer"),
    suggestionsList: $("suggestionsList"),
    weakVerbsContainer: $("weakVerbsContainer"),
    rewritesContainer: $("rewritesContainer"),
    llmInsightsCard: $("llmInsightsCard"),
    llmInsightsContent: $("llmInsightsContent"),
    themeToggle: $("themeToggle"),
    themeIcon: $("themeIcon"),
    aiSettingsBtn: $("aiSettingsBtn"),
    aiModeLabel: $("aiModeLabel"),
    settingsModal: $("settingsModal"),
    closeModalBtn: $("closeModalBtn"),
    geminiKeyInput: $("geminiKeyInput"),
    saveKeyBtn: $("saveKeyBtn"),
    removeKeyBtn: $("removeKeyBtn"),
    downloadReportBtn: $("downloadReportBtn"),
    printReportBtn: $("printReportBtn")
  };

  let lastResult = null;
  let activeFilter = "all";

  function countWords(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  function updateWordCounts() {
    els.resumeWordCount.textContent = `${countWords(els.resumeText.value)} words`;
    els.jdWordCount.textContent = `${countWords(els.jdText.value)} words`;
  }

  function getStoredKey() {
    return localStorage.getItem("ai_resume_gemini_key") || "";
  }

  function updateAiModeUI() {
    const hasKey = Boolean(getStoredKey());
    els.aiModeLabel.textContent = hasKey ? "Gemini + Local" : "Built-in";
  }

  function colorForScore(score) {
    if (score >= 80) return "var(--success)";
    if (score >= 60) return "var(--warning)";
    return "var(--danger)";
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderSuggestions() {
    if (!lastResult) return;
    const filtered = lastResult.suggestions.filter(
      (s) => activeFilter === "all" || s.priority === activeFilter
    );
    if (filtered.length === 0) {
      els.suggestionsList.innerHTML = `<p class="muted">No suggestions in this priority level.</p>`;
      return;
    }
    els.suggestionsList.innerHTML = filtered
      .map(
        (s) => `
      <div class="suggestion-item prio-${s.priority}">
        <div class="suggestion-head">
          <strong>${escapeHtml(s.title)}</strong>
          <span class="pill pill-${s.priority}">${s.priority.toUpperCase()}</span>
        </div>
        <p>${escapeHtml(s.detail)}</p>
      </div>`
      )
      .join("");
  }

  function renderReport(result) {
    lastResult = result;
    els.resultsSection.hidden = false;
    els.analysisEngineBadge.textContent = `Powered by ${result.engine}`;

    // Gauge animation
    const circumference = 2 * Math.PI * 52;
    const offset = circumference * (1 - result.overallScore / 100);
    els.gaugeProgress.style.stroke = colorForScore(result.overallScore);
    requestAnimationFrame(() => {
      els.gaugeProgress.style.strokeDashoffset = String(offset);
    });

    els.overallScore.textContent = result.overallScore;
    els.overallGrade.textContent = `Grade ${result.grade}`;
    els.overallVerdict.textContent = result.verdict;

    // Category bars
    els.categoryBars.innerHTML = result.categories
      .map(
        (c) => `
      <div>
        <div class="bar-item-head">
          <span>${escapeHtml(c.name)}</span>
          <strong>${c.score}%</strong>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width:${c.score}%; background:${colorForScore(c.score)}"></div>
        </div>
      </div>`
      )
      .join("");

    // Stats
    const st = result.stats;
    els.quickStats.innerHTML = [
      { v: st.wordCount, l: "Words" },
      { v: st.bulletCount, l: "Bullet Points" },
      { v: st.metricsCount, l: "Metrics Found" },
      { v: st.strongVerbs, l: "Strong Verbs" },
      { v: st.lineCount, l: "Non-empty Lines" },
      { v: `${st.readTimeSec}s`, l: "Est. Read Time" }
    ]
      .map(
        (item) => `
      <div class="stat-box">
        <span class="stat-val">${item.v}</span>
        <span class="stat-lbl">${item.l}</span>
      </div>`
      )
      .join("");

    // Checklist
    els.sectionChecklist.innerHTML = result.sections
      .map(
        (s) => `
      <li>
        <span>${escapeHtml(s.name)}</span>
        <span class="${s.present ? "check-ok" : "check-miss"}">${s.present ? "✓ Found" : "✕ Missing"}</span>
      </li>`
      )
      .join("");

    // Keywords
    els.matchPercentBadge.textContent = result.hasJD
      ? `${result.keywordScore}% Match`
      : "Top Skills Detected";

    let kwHtml = "";
    if (result.matchedKeywords.length) {
      kwHtml += `<div class="chip-group-title">${result.hasJD ? "Matched Keywords" : "Detected Keywords"} (${result.matchedKeywords.length})</div>`;
      kwHtml += `<div class="chips">${result.matchedKeywords.map((k) => `<span class="chip chip-found">${escapeHtml(k)}</span>`).join("")}</div>`;
    }
    if (result.hasJD && result.missingKeywords.length) {
      kwHtml += `<div class="chip-group-title">Missing from Resume (${result.missingKeywords.length})</div>`;
      kwHtml += `<div class="chips">${result.missingKeywords.map((k) => `<span class="chip chip-missing">${escapeHtml(k)}</span>`).join("")}</div>`;
    }
    els.keywordMatchContainer.innerHTML = kwHtml || `<p class="muted">No specific keywords detected.</p>`;

    // Suggestions
    renderSuggestions();

    // Weak verbs
    if (result.weakPhrasesFound.length === 0) {
      els.weakVerbsContainer.innerHTML = `<p class="muted">Great job! No weak clichés or passive phrases detected.</p>`;
    } else {
      els.weakVerbsContainer.innerHTML = result.weakPhrasesFound
        .map(
          (w) => `
        <div class="verb-row">
          <strong>"${escapeHtml(w.phrase)}"</strong> <span class="muted">(${w.count}×)</span><br/>
          <span class="muted">Try instead:</span> ${escapeHtml(w.suggestion)}
        </div>`
        )
        .join("");
    }

    // Rewrites
    if (result.rewrites.length === 0) {
      els.rewritesContainer.innerHTML = `<p class="muted">Your bullet points already look strong and quantified.</p>`;
    } else {
      els.rewritesContainer.innerHTML = result.rewrites
        .map(
          (r) => `
        <div class="rewrite-item">
          <div class="rewrite-before">${escapeHtml(r.before)}</div>
          <div class="rewrite-after">→ ${escapeHtml(r.after)}</div>
        </div>`
        )
        .join("");
    }

    els.resultsSection.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function extractTextFromSimplePdf(buffer) {
    // Lightweight fallback text extraction for uncompressed PDF text streams
    const raw = new TextDecoder("latin1").decode(buffer);
    const matches = raw.match(/\(([^()]{3,})\)\s*Tj/g) || [];
    if (matches.length > 0) {
      return matches.map((m) => m.replace(/^\(|\)\s*Tj$/g, "")).join(" ");
    }
    const readable = raw.match(/[A-Za-z0-9@.,:;+\-/() \n]{20,}/g) || [];
    return readable.join("\n").slice(0, 12000);
  }

  function handleFile(file) {
    if (!file) return;
    els.fileNameLabel.textContent = file.name;
    const isPdf = file.name.toLowerCase().endsWith(".pdf");
    const reader = new FileReader();
    reader.onload = () => {
      if (isPdf) {
        const text = extractTextFromSimplePdf(reader.result);
        els.resumeText.value = text.trim();
        els.statusMessage.textContent =
          text.trim().length > 40
            ? `Loaded text from ${file.name}. Review formatting if needed.`
            : "This PDF appears scanned/compressed. Please paste the resume text directly.";
      } else {
        els.resumeText.value = reader.result;
        els.statusMessage.textContent = `Loaded ${file.name}.`;
      }
      updateWordCounts();
    };
    if (isPdf) reader.readAsArrayBuffer(file);
    else reader.readAsText(file);
  }

  function buildMarkdownReport(r) {
    const lines = [
      `# AI Resume Analysis Report`,
      `- **Overall Score:** ${r.overallScore}/100 (Grade ${r.grade})`,
      `- **Verdict:** ${r.verdict}`,
      `- **Word Count:** ${r.stats.wordCount} | **Bullets:** ${r.stats.bulletCount} | **Metrics:** ${r.stats.metricsCount}`,
      ``,
      `## Category Breakdown`,
      ...r.categories.map((c) => `- ${c.name}: **${c.score}%**`),
      ``,
      `## Actionable Suggestions`,
      ...r.suggestions.map((s) => `- **[${s.priority.toUpperCase()}] ${s.title}** — ${s.detail}`),
      ``,
      `## Missing Keywords`,
      r.hasJD && r.missingKeywords.length ? r.missingKeywords.join(", ") : "None detected"
    ];
    return lines.join("\n");
  }

  // Events
  els.resumeText.addEventListener("input", updateWordCounts);
  els.jdText.addEventListener("input", updateWordCounts);

  $("loadSampleResume").addEventListener("click", () => {
    els.resumeText.value = SAMPLE_RESUME;
    els.resumeSkills.value = "JavaScript, TypeScript, Python, React, Node.js, Express, PostgreSQL, MongoDB, Redis, Docker, Git, AWS, REST API, GraphQL, Agile";
    els.fileNameLabel.textContent = "sample-resume.txt";
    updateWordCounts();
  });
  $("clearResume").addEventListener("click", () => {
    els.resumeText.value = "";
    els.resumeSkills.value = "";
    els.fileNameLabel.textContent = "";
    updateWordCounts();
  });
  $("loadSampleJD").addEventListener("click", () => {
    els.jdText.value = SAMPLE_JD;
    updateWordCounts();
  });
  $("clearJD").addEventListener("click", () => {
    els.jdText.value = "";
    updateWordCounts();
  });

  // Drop zone
  els.dropZone.addEventListener("click", () => els.fileInput.click());
  els.dropZone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") els.fileInput.click();
  });
  els.fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
  els.dropZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    els.dropZone.classList.add("dragover");
  });
  els.dropZone.addEventListener("dragleave", () => els.dropZone.classList.remove("dragover"));
  els.dropZone.addEventListener("drop", (e) => {
    e.preventDefault();
    els.dropZone.classList.remove("dragover");
    handleFile(e.dataTransfer.files[0]);
  });

  // Analyze
  els.analyzeBtn.addEventListener("click", async () => {
    const rawResume = els.resumeText.value.trim();
    const extraSkills = els.resumeSkills.value.trim();
    const resume = extraSkills && !/\bskills\b/i.test(rawResume)
      ? `${rawResume}\n\nSKILLS\n${extraSkills}`
      : extraSkills
        ? `${rawResume}\n${extraSkills}`
        : rawResume;
    const jd = els.jdText.value.trim();
    if (resume.length < 30) {
      els.statusMessage.textContent = "Please paste or upload your resume first (at least 30 characters).";
      return;
    }

    els.analyzeBtn.disabled = true;
    els.analyzeSpinner.hidden = false;
    els.analyzeBtnText.textContent = "Analyzing...";
    els.statusMessage.textContent = "";
    els.llmInsightsCard.hidden = true;

    const result = window.ResumeAnalyzer.analyzeResume(resume, jd);
    const apiKey = getStoredKey();

    if (apiKey) {
      try {
        els.statusMessage.textContent = "Running live Gemini deep review...";
        const llmText = await window.ResumeAnalyzer.runGeminiReview(apiKey, resume, jd);
        result.engine = "Built-in NLP + Gemini 2.0 Flash";
        els.llmInsightsContent.textContent = llmText;
        els.llmInsightsCard.hidden = false;
        els.statusMessage.textContent = "Analysis complete.";
      } catch (err) {
        els.statusMessage.textContent = `Local analysis succeeded. Live AI skipped: ${err.message}`;
      }
    } else {
      els.statusMessage.textContent = "Analysis complete.";
    }

    renderReport(result);
    els.analyzeBtn.disabled = false;
    els.analyzeSpinner.hidden = true;
    els.analyzeBtnText.textContent = "✦ Analyze Resume";
  });

  // Filter tabs
  document.querySelectorAll(".filter-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".filter-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      activeFilter = tab.dataset.filter;
      renderSuggestions();
    });
  });

  // Theme toggle
  const savedTheme = localStorage.getItem("ai_resume_theme") || "light";
  document.documentElement.dataset.theme = savedTheme;
  els.themeIcon.textContent = savedTheme === "dark" ? "☀" : "☾";

  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("ai_resume_theme", next);
    els.themeIcon.textContent = next === "dark" ? "☀" : "☾";
  });

  // Settings modal
  els.aiSettingsBtn.addEventListener("click", () => {
    els.geminiKeyInput.value = getStoredKey();
    els.settingsModal.hidden = false;
  });
  els.closeModalBtn.addEventListener("click", () => (els.settingsModal.hidden = true));
  els.settingsModal.addEventListener("click", (e) => {
    if (e.target === els.settingsModal) els.settingsModal.hidden = true;
  });
  els.saveKeyBtn.addEventListener("click", () => {
    const key = els.geminiKeyInput.value.trim();
    if (key) localStorage.setItem("ai_resume_gemini_key", key);
    else localStorage.removeItem("ai_resume_gemini_key");
    updateAiModeUI();
    els.settingsModal.hidden = true;
  });
  els.removeKeyBtn.addEventListener("click", () => {
    localStorage.removeItem("ai_resume_gemini_key");
    els.geminiKeyInput.value = "";
    updateAiModeUI();
    els.settingsModal.hidden = true;
  });

  // Export & Print
  els.downloadReportBtn.addEventListener("click", () => {
    if (!lastResult) return;
    const blob = new Blob([buildMarkdownReport(lastResult)], { type: "text/markdown" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "resume-analysis-report.md";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  els.printReportBtn.addEventListener("click", () => window.print());

  updateAiModeUI();
  updateWordCounts();
})();
