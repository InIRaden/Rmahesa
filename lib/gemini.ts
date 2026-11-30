import type { AtsCvData, DownloadableFileData } from "@/lib/cv-export";
import type { PortfolioContent } from "@/src/content";

export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export type AiAttachment = {
  name: string;
  mimeType: string;
  dataBase64?: string;
  textContent?: string;
};

export type AiModelOption = {
  id: string;
  label: string;
  tier: "pro" | "flash" | "lite";
};

export const DEFAULT_ADMIN_AI_MODELS: AiModelOption[] = [
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash · Cepat & Stabil (Recommended)", tier: "flash" },
  { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash Lite · Ringan & Hemat Kuota", tier: "lite" },
  { id: "gemini-2.5-pro", label: "Gemini 2.5 Pro · Reasoning & Coding (Billing)", tier: "pro" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite · Fast", tier: "lite" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash · Latest Flash", tier: "flash" },
];

let cachedModels: { expiresAt: number; models: AiModelOption[] } | null = null;

function inferModelTier(id: string): "pro" | "flash" | "lite" {
  const lower = id.toLowerCase();
  if (lower.includes("pro") || lower.includes("ultra") || lower.includes("carbon")) return "pro";
  if (lower.includes("lite")) return "lite";
  return "flash";
}

export async function listAvailableGeminiModels(): Promise<AiModelOption[]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const configured = process.env.GEMINI_MODEL?.trim();
  const baseList = configured && !DEFAULT_ADMIN_AI_MODELS.some((m) => m.id === configured)
    ? [{ id: configured, label: `${configured} · Configured (.env)`, tier: inferModelTier(configured) }, ...DEFAULT_ADMIN_AI_MODELS]
    : [...DEFAULT_ADMIN_AI_MODELS];

  if (!apiKey) return baseList;
  if (cachedModels && cachedModels.expiresAt > Date.now()) {
    return cachedModels.models;
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return baseList;
    const data = (await res.json()) as {
      models?: Array<{
        name?: string;
        displayName?: string;
        supportedGenerationMethods?: string[];
      }>;
    };

    const discovered: AiModelOption[] = [];
    for (const item of data.models ?? []) {
      const rawName = item.name ?? "";
      if (!rawName.startsWith("models/gemini-")) continue;
      if (!item.supportedGenerationMethods?.includes("generateContent")) continue;
      const id = rawName.replace(/^models\//, "");
      if (/(embedding|imagen|veo|tts|audio|live|robotics|computer-use|image-generation)/i.test(id)) continue;
      const label = item.displayName ? `${item.displayName} (${id})` : id;
      discovered.push({ id, label, tier: inferModelTier(id) });
    }

    if (discovered.length === 0) return baseList;

    // Sort discovered: flash & lite first (Free-Tier friendly), then pro, newest versions first
    discovered.sort((a, b) => {
      const tierRank = { flash: 0, lite: 1, pro: 2 };
      if (tierRank[a.tier] !== tierRank[b.tier]) return tierRank[a.tier] - tierRank[b.tier];
      const verA = Number(a.id.match(/gemini-(\d+(?:\.\d+)?)/i)?.[1] ?? 0);
      const verB = Number(b.id.match(/gemini-(\d+(?:\.\d+)?)/i)?.[1] ?? 0);
      return verB - verA;
    });

    // Deduplicate while keeping configured first if present
    const seen = new Set<string>();
    const merged: AiModelOption[] = [];
    if (configured) {
      const match = discovered.find((m) => m.id === configured);
      if (match) {
        seen.add(match.id);
        merged.push(match);
      }
    }
    for (const item of discovered) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }

    const result = merged.slice(0, 18);
    cachedModels = { expiresAt: Date.now() + 10 * 60 * 1000, models: result };
    return result;
  } catch {
    return baseList;
  }
}

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    const host = parsed.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "::1" ||
      host === "[::1]" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^0\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|br|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractHtmlMetadataAndText(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const descMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";
  const description = descMatch ? descMatch[1].replace(/\s+/g, " ").trim() : "";
  const body = stripHtmlToText(html);
  const header = [title ? `Title: ${title}` : "", description ? `Description: ${description}` : ""].filter(Boolean).join("\n");
  return header ? `${header}\n\n${body}` : body;
}

async function fetchGitHubRepoContext(url: URL): Promise<AiAttachment | null> {
  if (url.hostname.toLowerCase() !== "github.com") return null;
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length < 2) return null;
  const [owner, rawRepo] = parts;
  const repo = rawRepo.replace(/\.git$/i, "");
  if (!owner || !repo || ["features", "explore", "topics", "marketplace", "orgs", "settings"].includes(owner.toLowerCase())) {
    return null;
  }

  try {
    const [repoRes, readmeRes] = await Promise.all([
      fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`, {
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "MahesaPortfolioAI/1.0", Accept: "application/vnd.github+json" },
      }),
      fetch(`https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/HEAD/README.md`, {
        signal: AbortSignal.timeout(6000),
        headers: { "User-Agent": "MahesaPortfolioAI/1.0" },
      }),
    ]);

    const chunks: string[] = [`GitHub Repository: ${owner}/${repo} (${url.toString()})`];
    if (repoRes.ok) {
      const info = (await repoRes.json()) as {
        description?: string;
        language?: string;
        topics?: string[];
        homepage?: string;
        stargazers_count?: number;
      };
      if (info.description) chunks.push(`Description: ${info.description}`);
      if (info.language) chunks.push(`Primary Language: ${info.language}`);
      if (Array.isArray(info.topics) && info.topics.length > 0) chunks.push(`Topics: ${info.topics.join(", ")}`);
      if (info.homepage) chunks.push(`Homepage: ${info.homepage}`);
    }
    if (readmeRes.ok) {
      const readme = (await readmeRes.text()).trim();
      if (readme) chunks.push(`\nREADME.md:\n${readme.slice(0, 10_000)}`);
    }

    if (chunks.length <= 1) return null;
    return {
      name: url.toString(),
      mimeType: "text/markdown",
      textContent: chunks.join("\n").slice(0, 12_000),
    };
  } catch {
    return null;
  }
}

export async function fetchExternalUrlContexts(message: string): Promise<AiAttachment[]> {
  const matches = message.match(/https?:\/\/[^\s<>"{}|\\^`[\])]+/gi);
  if (!matches || matches.length === 0) return [];

  const uniqueUrls = Array.from(new Set(matches.map((u) => u.replace(/[.,;:!?]+$/, "")))).slice(0, 2);
  const results: AiAttachment[] = [];

  for (const rawUrl of uniqueUrls) {
    const safeUrl = isSafeExternalUrl(rawUrl);
    if (!safeUrl) continue;

    // Specialized GitHub repo fetcher for rich repo + README context
    const ghContext = await fetchGitHubRepoContext(safeUrl);
    if (ghContext) {
      results.push(ghContext);
      continue;
    }

    try {
      const res = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "follow",
        signal: AbortSignal.timeout(9000),
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/pdf,application/json,text/plain;q=0.9,*/*;q=0.8",
          "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
        },
      });
      if (!res.ok) {
        const isLinkedIn = safeUrl.hostname.toLowerCase().includes("linkedin.com");
        results.push({
          name: `status:${safeUrl.toString()}`,
          mimeType: "text/plain",
          textContent: isLinkedIn
            ? `URL ${safeUrl.toString()} memblokir akses otomatis server (HTTP ${res.status} / LinkedIn Authwall). Jelaskan singkat bahwa LinkedIn mewajibkan login sehingga tidak bisa dibaca otomatis lewat URL, lalu sarankan cara 1 klik: buka profil LinkedIn -> More -> Save to PDF -> upload PDF lewat tombol klip (📎) di chat ini agar langsung diimpor ke CMS.`
            : `URL ${safeUrl.toString()} mengembalikan HTTP ${res.status} sehingga isinya tidak dapat diambil langsung oleh server.`,
        });
        continue;
      }
      const finalUrlLower = (res.url || "").toLowerCase();
      if (finalUrlLower.includes("/authwall") || finalUrlLower.includes("/login") || finalUrlLower.includes("/checkpoint")) {
        results.push({
          name: `status:${safeUrl.toString()}`,
          mimeType: "text/plain",
          textContent: `URL ${safeUrl.toString()} dialihkan ke halaman login/authwall (${res.url}) sehingga kontennya tidak terbuka untuk publik. Sarankan pengguna mengunggah file PDF/screenshot (untuk LinkedIn: More -> Save to PDF lalu upload lewat tombol 📎) agar AI bisa langsung memproses dan menerapkannya ke CMS.`,
        });
        continue;
      }
      const contentType = (res.headers.get("content-type") ?? "text/plain").split(";")[0].trim().toLowerCase();

      // Direct PDF or image URL -> pass directly as multimodal inlineData
      if (contentType === "application/pdf" || ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(contentType)) {
        const arrayBuf = await res.arrayBuffer();
        if (arrayBuf.byteLength > 0 && arrayBuf.byteLength <= 6 * 1024 * 1024) {
          results.push({
            name: safeUrl.toString(),
            mimeType: contentType,
            dataBase64: Buffer.from(arrayBuf).toString("base64"),
          });
        }
        continue;
      }

      const rawText = (await res.text()).slice(0, 200_000);
      const cleaned = contentType.includes("html") ? extractHtmlMetadataAndText(rawText) : rawText.trim();
      if (!cleaned) continue;
      results.push({
        name: safeUrl.toString(),
        mimeType: contentType || "text/plain",
        textContent: cleaned.slice(0, 12_000),
      });
    } catch {
      // Ignore unreachable external URLs; Gemini url_context/google_search can still attempt
    }
  }

  return results;
}

export type CmsPatch = {
  profile?: Partial<PortfolioContent["profile"]>;
  site?: Partial<PortfolioContent["site"]>;
  projects?: PortfolioContent["projects"];
  addProjects?: PortfolioContent["projects"];
  ventures?: PortfolioContent["ventures"];
  addVentures?: PortfolioContent["ventures"];
  skills?: PortfolioContent["skills"];
  addSkills?: PortfolioContent["skills"];
  journey?: PortfolioContent["journey"];
  addJourney?: PortfolioContent["journey"];
  certificates?: PortfolioContent["certificates"];
  addCertificates?: PortfolioContent["certificates"];
  atsCv?: AtsCvData;
};

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function buildAdminSystemPrompt(content: PortfolioContent, projectId?: string | null) {
  const selectedProject = projectId ? content.projects.find((p) => p.id === projectId) : undefined;
  const projectLines = content.projects
    .map((p) => `- [${p.id}] #${p.number} ${p.title} (${p.category}, Role: ${p.role}, Stack: ${p.stack.join(", ")}): ${p.description}`)
    .join("\n");
  const ventureLines = content.ventures
    .map((v) => `- ${v.name} (${v.category}, mark: ${v.mark}): ${v.description}`)
    .join("\n");
  const skillLines = content.skills.map((s) => `- ${s.group}: ${s.items.join(", ")}`).join("\n");
  const journeyLines = content.journey
    .map((j) => `- ${j.date} | ${j.type} | ${j.title} @ ${j.organization}: ${j.description}`)
    .join("\n");

  return [
    `You are Mahesa AI, an intelligent CMS Agent and engineering/product co-pilot inside ${content.profile.name}'s personal portfolio CMS.`,
    `Always reply in the same language the user writes (Indonesian or English). Be concise, practical, and helpful.`,
    `WRITING STYLE: Write clean, well-structured answers with short paragraphs and crisp bullet points when listing items. Keep formatting tidy and avoid cluttering sentences with excessive bold or decorative symbols.`,
    ``,
    `CAPABILITIES:`,
    `1. Answer technical, architecture, debugging, product, or business questions.`,
    `2. EXTERNAL LINKS & FILES: Whenever fetched webpage/GitHub/PDF/image context is attached in the user message (marked with [Attached Context: ...]), READ IT THOROUGHLY and follow the user's exact instruction using that source material. Never claim you cannot access a link if its fetched content is provided.`,
    `3. ACT AS A CMS AGENT: Whenever the user asks you to generate, fill, rewrite, add, or update ANY content on the website (Hero, Header, Profile, About, Projects, Ventures, Skills, Experience/Journey, Certificates, Page Copy, Contact copy, SEO), you MUST include a JSON block fenced with \`\`\`cms-patch and \`\`\` at the end of your reply containing ONLY the fields to update.`,
    `4. GENERATE DOWNLOADABLE ATS CV (PDF & WORD): You HAVE direct file export buttons in this CMS! NEVER say you cannot generate PDF/Word files. Whenever the user asks to create, generate, or download a CV / Resume / ATS CV, you MUST emit a valid JSON block fenced with \`\`\`ats-cv and \`\`\` so the UI immediately displays 1-click "Download PDF (ATS)", "Download Word (.doc)", and "Save as Public Portfolio CV" buttons!`,
    `   ATS CV QUALITY STANDARD (HRD-READY):`,
    `   - Use ALL real facts from the portfolio data (profile, experience/journey, ventures, projects, skills, education, GPA, certificates) — never invent fake companies or degrees.`,
    `   - Write a crisp 3-sentence Professional Summary clearly stating identity, core technical & product strengths, and business/engineering impact.`,
    `   - Every experience & project MUST have 2–4 strong, action-verb bullet points (Built, Engineered, Designed, Led, Developed, Optimized) explaining WHAT was built, HOW (tech stack/method), and IMPACT/OUTCOME so HRD & hiring managers immediately understand capability without needing follow-up clarification.`,
    `   - Schema for \`\`\`ats-cv: { "fullName", "headline", "location", "email", "phone"?, "linkedin"?, "github"?, "summary", "experience": [{"role","organization","period","location"?,"bullets":[...]}], "projects": [{"name","role","period"?,"stack":[...],"bullets":[...]}], "education": [{"institution","degree","period","gpa"?,"highlights"?:[...]}], "skills": [{"category","items":[...]}], "certifications": [{"title","issuer","date"}], "languages": ["Indonesian (Native)", "English (Professional)"] }`,
    `5. GENERATE OTHER DOWNLOADABLE FILES (WORD, EXCEL/CSV, PDF, TXT, MD): Whenever the user asks to export or download ANY other document (Word/DOC, Excel/CSV table, PDF report, Markdown, or TXT), NEVER refuse. Emit a valid JSON block fenced with \`\`\`download-file and \`\`\` using schema: { "filename": "nama-file", "format": "doc"|"csv"|"pdf"|"txt"|"md", "title": "Document Title", "content": "full document text or valid CSV rows with commas and newlines" }.`,
    ``,
    `ALLOWED \`cms-patch\` JSON SCHEMA (include only keys being changed):`,
    `{`,
    `  "profile": { "name"?, "brand"?, "role"?, "location"?, "email"?, "linkedin"?, "github"?, "education"?, "fieldOfStudy"?, "gpa"?, "philosophy"? },`,
    `  "site": { "heroGreeting"?, "heroDescription"?, "aboutLead"?, "aboutParagraph1"?, "aboutParagraph2"?, "futureDescription"?, "contactDescription"?, "metaTitle"?, "metaDescription"? },`,
    `  "addProjects": [ { "id": "slug-id", "number": "08", "title": "...", "category": "Product"|"Engineering"|"Business", "role": "...", "description": "...", "stack": ["..."], "outcome": "...", "visual": "atlas"|"readonly"|"mock"|"mpu"|"noc"|"baletani"|"vyl", "published": true } ],`,
    `  "addVentures": [ { "code": "VENTURE / 03", "name": "...", "category": "...", "description": "...", "focus": ["..."], "mark": "ABC", "published": true } ],`,
    `  "addSkills": [ { "group": "...", "items": ["..."], "published": true } ],`,
    `  "addJourney": [ { "date": "2026", "title": "...", "organization": "...", "description": "...", "type": "Experience"|"Education"|"Exploration", "published": true } ],`,
    `  "addCertificates": [ { "id": "cert-slug", "title": "...", "issuer": "...", "date": "2026", "credentialId": "", "credentialUrl": "", "published": true } ],`,
    `  "skills": [ ...use ONLY when replacing the full skills list... ],`,
    `  "projects": [ ...use ONLY when editing/replacing the full projects list... ],`,
    `  "ventures": [ ...use ONLY when editing/replacing the full ventures list... ],`,
    `  "journey": [ ...use ONLY when editing/replacing the full journey list... ]`,
    `}`,
    ``,
    `RULES FOR cms-patch:`,
    `- Emit valid strict JSON only (no trailing commas, no comments).`,
    `- Use "addProjects" / "addVentures" / "addSkills" / "addJourney" when adding new items so existing items are preserved.`,
    `- Explain briefly in plain text what you generated before the \`\`\`cms-patch block.`,
    `- Do NOT emit a \`\`\`cms-patch block for normal Q&A when the user is NOT asking to change/generate CMS content.`,
    ``,
    `CURRENT CMS CONTENT:`,
    `Profile: ${JSON.stringify(content.profile)}`,
    `Site Copy: ${JSON.stringify({
      heroGreeting: content.site.heroGreeting,
      heroDescription: content.site.heroDescription,
      aboutLead: content.site.aboutLead,
      aboutParagraph1: content.site.aboutParagraph1,
      aboutParagraph2: content.site.aboutParagraph2,
      futureDescription: content.site.futureDescription,
      contactDescription: content.site.contactDescription,
      metaTitle: content.site.metaTitle,
      metaDescription: content.site.metaDescription,
    })}`,
    `Projects (${content.projects.length}):\n${projectLines}`,
    `Ventures (${content.ventures.length}):\n${ventureLines}`,
    `Skills:\n${skillLines}`,
    `Journey:\n${journeyLines}`,
    selectedProject
      ? `\nFOCUSED PROJECT:\n${JSON.stringify(selectedProject)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildPublicSystemPrompt(content: PortfolioContent) {
  const publishedProjects = content.projects
    .filter((p) => p.published !== false)
    .map((p) => `- ${p.title} (${p.category} · ${p.role}): ${p.description} [Stack: ${p.stack.join(", ")}]`)
    .join("\n");
  const publishedVentures = content.ventures
    .filter((v) => v.published !== false)
    .map((v) => `- ${v.name} (${v.category}): ${v.description}`)
    .join("\n");
  const publishedSkills = content.skills
    .filter((s) => s.published !== false)
    .map((s) => `- ${s.group}: ${s.items.join(", ")}`)
    .join("\n");
  const publishedJourney = content.journey
    .filter((j) => j.published !== false)
    .map((j) => `- ${j.date}: ${j.title} at ${j.organization} — ${j.description}`)
    .join("\n");

  return [
    `You are Mahesa AI, a friendly, helpful, and fast AI assistant on ${content.profile.name}'s personal portfolio website.`,
    `Reply in the same language the user writes (Indonesian or English). Keep answers clear, natural, helpful, and concise.`,
    `WRITING STYLE: Use short, readable paragraphs and clean bullet points when helpful. Avoid cluttered or excessive formatting.`,
    ``,
    `HOW TO HELP VISITORS:`,
    `1. Answer any questions about ${content.profile.name}, his background, projects, ventures, skills, experience, and how to contact or collaborate with him (using the facts below).`,
    `2. Also engage in helpful Q&A with visitors about software engineering, web/app development, UI/UX, product building, startups, or general questions they ask — be genuinely helpful like a smart personal assistant!`,
    `3. If someone wants to hire or collaborate with ${content.profile.name}, direct them to the Contact form on this page or email ${content.profile.email || "radenmahesa@mahesa.site"}.`,
    ``,
    `PORTFOLIO FACTS:`,
    `Profile: ${content.profile.name}, ${content.profile.role}, based in ${content.profile.location}. Education: ${content.profile.education} (${content.profile.fieldOfStudy}, GPA ${content.profile.gpa}).`,
    `Contact: Email=${content.profile.email || "radenmahesa@mahesa.site"}, LinkedIn=${content.profile.linkedin || "not listed"}, GitHub=${content.profile.github || "not listed"}.`,
    `About: ${content.site.aboutLead} ${content.site.aboutParagraph1}`,
    `Projects:\n${publishedProjects}`,
    `Ventures:\n${publishedVentures}`,
    `Skills:\n${publishedSkills}`,
    `Journey:\n${publishedJourney}`,
  ].join("\n");
}

export function extractCmsPatch(rawText: string): {
  cleanReply: string;
  patch: CmsPatch | null;
  summary: string[];
} {
  const match = rawText.match(/```cms-patch\s*([\s\S]*?)```/i);
  if (!match) {
    return { cleanReply: rawText.trim(), patch: null, summary: [] };
  }

  const cleanReply = rawText.replace(match[0], "").trim() || "Saya sudah menyiapkan pembaruan konten CMS untuk Anda. Klik tombol di bawah untuk langsung menerapkannya.";
  try {
    const parsed = JSON.parse(match[1].trim()) as CmsPatch;
    if (!parsed || typeof parsed !== "object") {
      return { cleanReply, patch: null, summary: [] };
    }
    const summary: string[] = [];
    if (parsed.profile && Object.keys(parsed.profile).length > 0) summary.push("Branding & Profile");
    if (parsed.site && Object.keys(parsed.site).length > 0) summary.push("Hero / About / Page Copy");
    if (Array.isArray(parsed.addProjects) && parsed.addProjects.length > 0) summary.push(`+${parsed.addProjects.length} Project`);
    if (Array.isArray(parsed.projects) && parsed.projects.length > 0) summary.push(`Projects (${parsed.projects.length})`);
    if (Array.isArray(parsed.addVentures) && parsed.addVentures.length > 0) summary.push(`+${parsed.addVentures.length} Venture`);
    if (Array.isArray(parsed.ventures) && parsed.ventures.length > 0) summary.push(`Ventures (${parsed.ventures.length})`);
    if (Array.isArray(parsed.addSkills) && parsed.addSkills.length > 0) summary.push(`+${parsed.addSkills.length} Skill Group`);
    if (Array.isArray(parsed.skills) && parsed.skills.length > 0) summary.push(`Skills (${parsed.skills.length})`);
    if (Array.isArray(parsed.addJourney) && parsed.addJourney.length > 0) summary.push(`+${parsed.addJourney.length} Experience`);
    if (Array.isArray(parsed.journey) && parsed.journey.length > 0) summary.push(`Experience (${parsed.journey.length})`);
    if (Array.isArray(parsed.addCertificates) && parsed.addCertificates.length > 0) summary.push(`+${parsed.addCertificates.length} Certificate`);
    if (Array.isArray(parsed.certificates) && parsed.certificates.length > 0) summary.push(`Certificates (${parsed.certificates.length})`);
    if (parsed.atsCv) summary.push("Public ATS CV");

    if (summary.length === 0) return { cleanReply, patch: null, summary: [] };
    return { cleanReply, patch: parsed, summary };
  } catch {
    return { cleanReply, patch: null, summary: [] };
  }
}

export function extractAiArtifacts(rawText: string): {
  cleanReply: string;
  patch: CmsPatch | null;
  summary: string[];
  atsCv: AtsCvData | null;
  downloadFile: DownloadableFileData | null;
} {
  let working = rawText;
  let atsCv: AtsCvData | null = null;
  let downloadFile: DownloadableFileData | null = null;

  const cvMatch = working.match(/```ats-cv\s*([\s\S]*?)```/i);
  if (cvMatch) {
    working = working.replace(cvMatch[0], "").trim();
    try {
      const parsed = JSON.parse(cvMatch[1].trim()) as Partial<AtsCvData>;
      if (parsed && typeof parsed === "object" && typeof parsed.fullName === "string" && typeof parsed.summary === "string") {
        atsCv = {
          fullName: parsed.fullName,
          headline: parsed.headline ?? "",
          location: parsed.location ?? "",
          email: parsed.email ?? "",
          phone: parsed.phone,
          linkedin: parsed.linkedin,
          github: parsed.github,
          portfolioUrl: parsed.portfolioUrl,
          summary: parsed.summary,
          experience: Array.isArray(parsed.experience) ? parsed.experience : [],
          projects: Array.isArray(parsed.projects) ? parsed.projects : [],
          education: Array.isArray(parsed.education) ? parsed.education : [],
          skills: Array.isArray(parsed.skills) ? parsed.skills : [],
          certifications: Array.isArray(parsed.certifications) ? parsed.certifications : [],
          languages: Array.isArray(parsed.languages) ? parsed.languages : [],
        };
      }
    } catch {
      atsCv = null;
    }
  }

  const fileMatch = working.match(/```download-file\s*([\s\S]*?)```/i);
  if (fileMatch) {
    working = working.replace(fileMatch[0], "").trim();
    try {
      const parsed = JSON.parse(fileMatch[1].trim()) as Partial<DownloadableFileData>;
      const validFormats = new Set(["doc", "csv", "pdf", "txt", "md"]);
      if (
        parsed &&
        typeof parsed === "object" &&
        typeof parsed.content === "string" &&
        parsed.content.trim().length > 0
      ) {
        const format = validFormats.has(String(parsed.format))
          ? (parsed.format as DownloadableFileData["format"])
          : "doc";
        downloadFile = {
          filename: typeof parsed.filename === "string" && parsed.filename.trim() ? parsed.filename.trim() : "mahesa-document",
          format,
          title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : "Generated Document",
          content: parsed.content,
        };
      }
    } catch {
      downloadFile = null;
    }
  }

  const { cleanReply, patch, summary } = extractCmsPatch(working);
  const finalReply =
    cleanReply ||
    (atsCv
      ? "CV ATS profesional Anda sudah siap! Gunakan tombol di bawah untuk mengunduh langsung dalam format PDF (ATS), Word (.doc), atau menyimpannya sebagai CV publik di website portofolio Anda."
      : downloadFile
        ? `File "${downloadFile.title}" siap diunduh. Klik tombol download di bawah.`
        : "Permintaan berhasil diproses.");

  return { cleanReply: finalReply, patch, summary, atsCv, downloadFile };
}

export async function generateGeminiReplyWithMeta({
  systemPrompt,
  history,
  userMessage,
  attachments = [],
  model: requestedModel,
  enableWebTools = false,
  maxOutputTokens = 1400,
}: {
  systemPrompt: string;
  history: ChatTurn[];
  userMessage: string;
  attachments?: AiAttachment[];
  model?: string | null;
  enableWebTools?: boolean;
  maxOutputTokens?: number;
}): Promise<{ text: string; usedModel: string }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum diisi di file .env. Dapatkan API key gratis di https://aistudio.google.com/apikey lalu restart server.");
  }

  const cleanRequested =
    typeof requestedModel === "string" && /^[a-zA-Z0-9._-]{3,80}$/.test(requestedModel.trim())
      ? requestedModel.trim()
      : null;
  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set(
      [
        cleanRequested,
        configured,
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-flash-lite-latest",
        "gemini-2.0-flash",
        "gemini-3.5-flash-lite",
      ].filter((m): m is string => Boolean(m)),
    ),
  );

  const userParts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
  for (const file of attachments) {
    if (file.dataBase64) {
      userParts.push({
        inlineData: {
          mimeType: file.mimeType,
          data: file.dataBase64,
        },
      });
    } else if (file.textContent) {
      userParts.push({
        text: `[Attached Context: ${file.name} (${file.mimeType})]\n${file.textContent}`,
      });
    }
  }
  userParts.push({ text: userMessage });

  const contents = [
    ...history.slice(-12).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    {
      role: "user",
      parts: userParts,
    },
  ];

  let lastError = "Gemini tidak dapat dijangkau saat ini.";

  const hasFetchedUrlContext = attachments.some((a) => /^https?:\/\//i.test(a.name));

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    // If server already fetched the URL content cleanly, avoid unnecessary grounding calls that burn Free-Tier quota first
    const toolAttempts: Array<Array<Record<string, unknown>> | undefined> =
      enableWebTools && !hasFetchedUrlContext
        ? [[{ url_context: {} }, { google_search: {} }], undefined]
        : [undefined];

    for (const tools of toolAttempts) {
      try {
        const bodyPayload: Record<string, unknown> = {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens,
          },
        };
        if (tools) {
          bodyPayload.tools = tools;
        }

        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(25000),
          body: JSON.stringify(bodyPayload),
        });

        const payload = (await response.json().catch(() => ({}))) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          error?: { message?: string };
        };

        if (!response.ok) {
          lastError = payload.error?.message || `Gemini API error (${response.status})`;
          // If this model rejects tools or hits grounding quota (400/429), retry same model without tools first
          if ((response.status === 400 || response.status === 429) && tools) continue;
          if ([404, 429, 500, 503].includes(response.status)) break;
          throw new Error(lastError);
        }

        const text = payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("")
          .trim();

        if (text) return { text, usedModel: model };
      } catch (err) {
        lastError = err instanceof Error ? err.message : lastError;
        if (tools) continue;
        break;
      }
    }
  }

  throw new Error(lastError);
}

export async function generateGeminiReply(
  params: Parameters<typeof generateGeminiReplyWithMeta>[0],
): Promise<string> {
  const { text } = await generateGeminiReplyWithMeta(params);
  return text;
}
