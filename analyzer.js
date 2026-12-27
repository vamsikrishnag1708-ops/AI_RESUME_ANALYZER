/**
 * Client-side AI / NLP Resume Analysis Engine
 * Works 100% offline with zero API keys required.
 * Also provides an optional live Gemini API deep review helper.
 */
(function (global) {
  const STOPWORDS = new Set([
    "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "if", "in",
    "into", "is", "it", "no", "not", "of", "on", "or", "such", "that", "the",
    "their", "then", "there", "these", "they", "this", "to", "was", "will",
    "with", "from", "have", "has", "had", "our", "your", "you", "we", "can",
    "able", "about", "all", "also", "any", "been", "both", "do", "does", "each",
    "etc", "get", "good", "great", "including", "like", "make", "may", "more",
    "must", "new", "one", "other", "over", "per", "role", "should", "some",
    "strong", "team", "than", "them", "through", "time", "under", "up", "use",
    "using", "very", "well", "what", "when", "where", "which", "who", "work",
    "working", "years", "year", "experience", "experienced", "required",
    "preferred", "plus", "looking", "candidate", "ideal", "skills", "skill",
    "knowledge", "ability", "responsibilities", "requirements", "qualifications"
  ]);

  const STRONG_VERBS = new Set([
    "accelerated", "achieved", "architected", "automated", "built", "championed",
    "collaborated", "consolidated", "created", "decreased", "delivered", "deployed",
    "designed", "developed", "directed", "drove", "eliminated", "enabled",
    "engineered", "established", "exceeded", "expanded", "generated", "grew",
    "implemented", "improved", "increased", "initiated", "innovated", "integrated",
    "launched", "led", "maximized", "mentored", "migrated", "minimized",
    "modernized", "negotiated", "optimized", "orchestrated", "overhauled",
    "pioneered", "reduced", "refactored", "resolved", "revamped", "scaled",
    "simplified", "spearheaded", "streamlined", "strengthened", "transformed"
  ]);

  const WEAK_PHRASES = [
    { phrase: "responsible for", suggestion: "Led, Managed, or Owned" },
    { phrase: "worked on", suggestion: "Built, Engineered, or Delivered" },
    { phrase: "helped with", suggestion: "Collaborated on, Supported, or Accelerated" },
    { phrase: "helped to", suggestion: "Enabled, Streamlined, or Contributed to" },
    { phrase: "assisted in", suggestion: "Partnered on, Executed, or Co-developed" },
    { phrase: "duties included", suggestion: "Start directly with a strong action verb" },
    { phrase: "hard worker", suggestion: "Demonstrate work ethic through measurable outcomes" },
    { phrase: "team player", suggestion: "Highlight cross-functional collaboration with results" },
    { phrase: "detail-oriented", suggestion: "Show accuracy metrics (e.g., 99.9% uptime / zero defects)" },
    { phrase: "self-starter", suggestion: "Give an example of an initiative you launched" },
    { phrase: "go-getter", suggestion: "Remove cliché; focus on concrete achievements" },
    { phrase: "synergy", suggestion: "Replace with plain, specific language" },
    { phrase: "think outside the box", suggestion: "Describe the specific creative solution" },
    { phrase: "tried to", suggestion: "State what you actually completed or improved" },
    { phrase: "tasked with", suggestion: "Replace with the action you took and its outcome" }
  ];

  const COMMON_TECH_SKILLS = [
    "javascript", "typescript", "python", "java", "c++", "c#", "go", "rust",
    "sql", "nosql", "postgresql", "mysql", "mongodb", "redis", "react", "angular",
    "vue", "node.js", "nodejs", "express", "next.js", "nextjs", "django", "flask",
    "spring", "html", "css", "tailwind", "graphql", "rest api", "docker",
    "kubernetes", "aws", "azure", "gcp", "terraform", "ci/cd", "git", "github",
    "linux", "agile", "scrum", "machine learning", "deep learning", "nlp",
    "tensorflow", "pytorch", "pandas", "numpy", "spark", "tableau", "power bi",
    "excel", "figma", "jira", "unit testing", "microservices", "system design"
  ];

  function tokenize(text) {
    return (text.toLowerCase().match(/[a-z0-9][a-z0-9+#./-]*/g) || []);
  }

  function extractKeywords(text, limit = 24) {
    const lower = text.toLowerCase();
    const counts = new Map();

    // Prioritize known technical/domain skills found in text
    for (const skill of COMMON_TECH_SKILLS) {
      const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
      if (re.test(lower)) {
        counts.set(skill, (counts.get(skill) || 0) + 10);
      }
    }

    const tokens = tokenize(text);
    for (const tok of tokens) {
      if (tok.length < 3 || STOPWORDS.has(tok) || /^\d+$/.test(tok)) continue;
      counts.set(tok, (counts.get(tok) || 0) + 1);
    }

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([word]) => word);
  }

  function detectSections(text) {
    const lower = text.toLowerCase();
    return [
      {
        name: "Email Address",
        present: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/.test(text),
        tip: "Add a professional email address at the top."
      },
      {
        name: "Phone Number",
        present: /(\+?\d{1,3}[\s.-]?)?(\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4})/.test(text),
        tip: "Include a reachable phone number."
      },
      {
        name: "LinkedIn / GitHub / Portfolio",
        present: /(linkedin\.com|github\.com|gitlab\.com|portfolio|behance\.net)/i.test(text),
        tip: "Link your LinkedIn, GitHub, or portfolio."
      },
      {
        name: "Summary / Objective",
        present: /\b(summary|objective|profile|about me)\b/i.test(lower),
        tip: "Add a crisp 2–3 line professional summary tailored to your target role."
      },
      {
        name: "Work Experience",
        present: /\b(experience|employment|work history|career|internship)\b/i.test(lower),
        tip: "Include a clearly labeled Experience section with dates and roles."
      },
      {
        name: "Education",
        present: /\b(education|university|college|bachelor|master|b\.tech|b\.sc|m\.sc|phd|degree)\b/i.test(lower),
        tip: "List your degree, institution, and graduation year."
      },
      {
        name: "Skills",
        present: /\b(skills|technologies|tech stack|tools|proficiencies)\b/i.test(lower),
        tip: "Add a dedicated Skills section for easy ATS parsing."
      },
      {
        name: "Projects / Certifications",
        present: /\b(projects|certifications|certificates|awards|publications)\b/i.test(lower),
        tip: "Highlight key projects or relevant certifications to stand out."
      }
    ];
  }

  function extractBullets(text) {
    return text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^([•\-*▪◦]|\d+[.)])\s+/.test(l))
      .map((l) => l.replace(/^([•\-*▪◦]|\d+[.)])\s+/, "").trim());
  }

  function analyzeResume(resumeText, jdText = "") {
    const cleanResume = resumeText.trim();
    const words = cleanResume.split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const lines = cleanResume.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const bullets = extractBullets(cleanResume);
    const lower = cleanResume.toLowerCase();

    // Sections
    const sections = detectSections(cleanResume);
    const sectionsFound = sections.filter((s) => s.present).length;
    const atsScore = Math.round((sectionsFound / sections.length) * 100);

    // Quantified metrics detection
    const metricMatches =
      cleanResume.match(/(\b\d+(?:\.\d+)?%|\$\d[\d,.]*[KMBkmb]?|\b\d+[xX]\b|\b\d{1,3}(?:,\d{3})+\+?|\b\d+\+\s*(?:users|clients|customers|projects|engineers|requests|ms|hrs|hours|days|months|years|tickets|sales|revenue))/g) || [];
    const metricsCount = metricMatches.length;
    const impactScore = Math.min(
      100,
      Math.round(
        (Math.min(metricsCount, 8) / 8) * 70 +
        (bullets.length >= 6 ? 30 : (bullets.length / 6) * 30)
      )
    );

    // Action verbs & weak phrases
    const strongVerbsFound = [];
    for (const verb of STRONG_VERBS) {
      if (new RegExp(`\\b${verb}\\b`, "i").test(cleanResume)) {
        strongVerbsFound.push(verb);
      }
    }

    const weakPhrasesFound = [];
    for (const item of WEAK_PHRASES) {
      const re = new RegExp(`\\b${item.phrase}\\b`, "gi");
      const matches = cleanResume.match(re);
      if (matches) {
        weakPhrasesFound.push({
          phrase: item.phrase,
          count: matches.length,
          suggestion: item.suggestion
        });
      }
    }

    const verbScore = Math.max(
      20,
      Math.min(
        100,
        Math.round(
          (Math.min(strongVerbsFound.length, 10) / 10) * 100 -
          weakPhrasesFound.length * 8
        )
      )
    );

    // Keyword match
    let matchedKeywords = [];
    let missingKeywords = [];
    let keywordScore = 0;
    let hasJD = jdText.trim().length > 20;

    if (hasJD) {
      const jdKeywords = extractKeywords(jdText, 24);
      for (const kw of jdKeywords) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
        if (re.test(lower)) {
          matchedKeywords.push(kw);
        } else {
          missingKeywords.push(kw);
        }
      }
      keywordScore = jdKeywords.length
        ? Math.round((matchedKeywords.length / jdKeywords.length) * 100)
        : 0;
    } else {
      matchedKeywords = extractKeywords(cleanResume, 18);
      keywordScore = Math.min(100, Math.round((matchedKeywords.length / 14) * 100));
    }

    // Formatting & readability
    let formattingScore = 100;
    if (wordCount < 180) formattingScore -= 30;
    else if (wordCount < 300) formattingScore -= 12;
    else if (wordCount > 1100) formattingScore -= 20;
    else if (wordCount > 850) formattingScore -= 8;

    if (bullets.length < 4) formattingScore -= 18;
    const avgLineLen = lines.length ? cleanResume.length / lines.length : 0;
    if (avgLineLen > 140) formattingScore -= 12;
    formattingScore = Math.max(25, Math.min(100, formattingScore));

    // Overall weighted score
    const overallScore = Math.round(
      atsScore * 0.25 +
      impactScore * 0.25 +
      keywordScore * (hasJD ? 0.25 : 0.15) +
      verbScore * 0.15 +
      formattingScore * (hasJD ? 0.10 : 0.20)
    );

    let grade = "D";
    let verdict = "Needs major revision before applying.";
    if (overallScore >= 90) { grade = "A+"; verdict = "Exceptional! Ready for top-tier applications."; }
    else if (overallScore >= 82) { grade = "A"; verdict = "Strong resume with minor polish opportunities."; }
    else if (overallScore >= 74) { grade = "B+"; verdict = "Solid foundation. Add metrics & missing keywords."; }
    else if (overallScore >= 65) { grade = "B"; verdict = "Good start. Focus on high-priority suggestions below."; }
    else if (overallScore >= 52) { grade = "C"; verdict = "Average. Strengthen impact bullets and ATS sections."; }

    // Suggestions
    const suggestions = [];
    const missingSections = sections.filter((s) => !s.present);
    for (const s of missingSections) {
      const high = ["Email Address", "Work Experience", "Education", "Skills"].includes(s.name);
      suggestions.push({
        priority: high ? "high" : "medium",
        title: `Missing section: ${s.name}`,
        detail: s.tip
      });
    }

    if (metricsCount < 4) {
      suggestions.push({
        priority: "high",
        title: "Add more quantified achievements",
        detail: `Only ${metricsCount} measurable metric(s) detected. Aim for 5+ numbers (e.g., "Reduced API latency by 38%", "Managed $120K budget", "Grew users by 4,500+").`
      });
    }

    if (hasJD && missingKeywords.length > 0) {
      suggestions.push({
        priority: "high",
        title: `Incorporate ${missingKeywords.length} missing job description keyword(s)`,
        detail: `Consider naturally adding: ${missingKeywords.slice(0, 8).join(", ")}.`
      });
    }

    if (weakPhrasesFound.length > 0) {
      suggestions.push({
        priority: "medium",
        title: "Replace weak verbs & clichés",
        detail: `Detected ${weakPhrasesFound.length} weak phrase(s) such as "${weakPhrasesFound[0].phrase}". Start bullets with decisive action verbs like Built, Led, Optimized, or Delivered.`
      });
    }

    if (wordCount < 250) {
      suggestions.push({
        priority: "medium",
        title: "Resume appears too short",
        detail: `At ${wordCount} words, your resume may lack detail. Most strong 1-page resumes sit between 400 and 750 words.`
      });
    } else if (wordCount > 900) {
      suggestions.push({
        priority: "low",
        title: "Trim for conciseness",
        detail: `At ${wordCount} words, consider tightening bullet points so recruiters can scan key impact in 6 seconds.`
      });
    }

    if (bullets.length < 5) {
      suggestions.push({
        priority: "medium",
        title: "Use more bullet points",
        detail: "Break dense paragraphs into crisp bullet points starting with action verbs for better readability."
      });
    }

    if (strongVerbsFound.length >= 6 && metricsCount >= 5 && weakPhrasesFound.length === 0) {
      suggestions.push({
        priority: "low",
        title: "Strong achievement-oriented writing",
        detail: "Your resume already combines strong action verbs with concrete numbers—keep tailoring the top summary for each role."
      });
    }

    // Bullet rewrites
    const rewrites = [];
    for (const bullet of bullets) {
      if (rewrites.length >= 3) break;
      const bLower = bullet.toLowerCase();
      const matchedWeak = WEAK_PHRASES.find((w) => bLower.includes(w.phrase));
      const hasNumber = /\d/.test(bullet);
      if (matchedWeak) {
        const cleaned = bullet.replace(new RegExp(matchedWeak.phrase, "i"), "").trim();
        const leadVerb = matchedWeak.suggestion.split(",")[0].trim();
        rewrites.push({
          before: bullet,
          after: `${leadVerb} ${cleaned}${hasNumber ? "" : ", achieving a measurable [X%] improvement"}`
        });
      } else if (!hasNumber && bullet.length > 25 && bullet.length < 140) {
        rewrites.push({
          before: bullet,
          after: `${bullet.replace(/\.$/, "")}, resulting in [X% faster delivery / $Y saved / Z+ users impacted].`
        });
      }
    }

    return {
      engine: "Built-in NLP Analyzer",
      overallScore,
      grade,
      verdict,
      hasJD,
      categories: [
        { name: "ATS Compatibility", score: atsScore },
        { name: "Impact & Metrics", score: impactScore },
        { name: hasJD ? "JD Keyword Match" : "Skill Coverage", score: keywordScore },
        { name: "Action Verbs", score: verbScore },
        { name: "Formatting & Length", score: formattingScore }
      ],
      stats: {
        wordCount,
        lineCount: lines.length,
        bulletCount: bullets.length,
        metricsCount,
        strongVerbs: strongVerbsFound.length,
        readTimeSec: Math.max(15, Math.round((wordCount / 220) * 60))
      },
      sections,
      matchedKeywords,
      missingKeywords,
      keywordScore,
      suggestions,
      weakPhrasesFound,
      rewrites
    };
  }

  async function runGeminiReview(apiKey, resumeText, jdText) {
    const prompt = [
      "You are an expert technical recruiter and ATS resume reviewer.",
      "Provide a concise, high-signal review of the resume below with:",
      "1. Top 3 Strengths",
      "2. Top 3 Critical Improvements",
      "3. One rewritten summary statement tailored to the target role",
      "4. Hiring Manager Verdict (2 sentences)",
      jdText.trim() ? `\nTARGET JOB DESCRIPTION:\n${jdText.trim().slice(0, 3000)}` : "",
      `\nRESUME:\n${resumeText.trim().slice(0, 6000)}`
    ].join("\n");

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, maxOutputTokens: 700 }
      })
    });

    if (!res.ok) {
      throw new Error(`Gemini API error (${res.status}). Check your API key.`);
    }

    const data = await res.json();
    return (
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      "No feedback returned from Gemini API."
    );
  }

  global.ResumeAnalyzer = { analyzeResume, runGeminiReview };
})(window);
