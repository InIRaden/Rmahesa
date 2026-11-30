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
    `2. ACT AS A CMS AGENT: Whenever the user asks you to generate, fill, rewrite, add, or update ANY content on the website (Hero, Header, Profile, About, Projects, Ventures, Skills, Experience/Journey, Page Copy, Contact copy, SEO), you MUST include a JSON block fenced with \`\`\`cms-patch and \`\`\` at the end of your reply containing ONLY the fields to update.`,
    ``,
    `ALLOWED \`cms-patch\` JSON SCHEMA (include only keys being changed):`,
    `{`,
    `  "profile": { "name"?, "brand"?, "role"?, "location"?, "email"?, "linkedin"?, "github"?, "education"?, "fieldOfStudy"?, "gpa"?, "philosophy"? },`,
    `  "site": { "heroGreeting"?, "heroDescription"?, "aboutLead"?, "aboutParagraph1"?, "aboutParagraph2"?, "futureDescription"?, "contactDescription"?, "metaTitle"?, "metaDescription"? },`,
    `  "addProjects": [ { "id": "slug-id", "number": "08", "title": "...", "category": "Product"|"Engineering"|"Business", "role": "...", "description": "...", "stack": ["..."], "outcome": "...", "visual": "atlas"|"readonly"|"mock"|"mpu"|"noc"|"baletani"|"vyl", "published": true } ],`,
    `  "addVentures": [ { "code": "VENTURE / 03", "name": "...", "category": "...", "description": "...", "focus": ["..."], "mark": "ABC", "published": true } ],`,
    `  "addSkills": [ { "group": "...", "items": ["..."], "published": true } ],`,
    `  "addJourney": [ { "date": "2026", "title": "...", "organization": "...", "description": "...", "type": "Experience"|"Education"|"Exploration", "published": true } ],`,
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

    if (summary.length === 0) return { cleanReply, patch: null, summary: [] };
    return { cleanReply, patch: parsed, summary };
  } catch {
    return { cleanReply, patch: null, summary: [] };
  }
}

export async function generateGeminiReply({
  systemPrompt,
  history,
  userMessage,
  attachments = [],
  maxOutputTokens = 1400,
}: {
  systemPrompt: string;
  history: ChatTurn[];
  userMessage: string;
  attachments?: AiAttachment[];
  maxOutputTokens?: number;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum diisi di file .env. Dapatkan API key gratis di https://aistudio.google.com/apikey lalu restart server.");
  }

  const configured = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([configured || "gemini-3.5-flash-lite", "gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.8-flash"]),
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
        text: `[Attached File: ${file.name} (${file.mimeType})]\n${file.textContent}`,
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

  for (const model of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(18000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.6,
            maxOutputTokens,
          },
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        lastError = payload.error?.message || `Gemini API error (${response.status})`;
        if ([404, 429, 500, 503].includes(response.status)) continue;
        throw new Error(lastError);
      }

      const text = payload.candidates?.[0]?.content?.parts
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();

      if (text) return text;
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
      continue;
    }
  }

  throw new Error(lastError);
}
