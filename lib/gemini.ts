import type { PortfolioContent } from "@/src/content";

export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export function isGeminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function buildAdminSystemPrompt(content: PortfolioContent, projectId?: string | null) {
  const selectedProject = projectId ? content.projects.find((p) => p.id === projectId) : undefined;
  const projectLines = content.projects
    .map((p) => `- ${p.title} (${p.category}, Role: ${p.role}, Stack: ${p.stack.join(", ")}): ${p.description}`)
    .join("\n");
  const ventureLines = content.ventures
    .map((v) => `- ${v.name} (${v.category}): ${v.description}`)
    .join("\n");
  const skillLines = content.skills.map((s) => `- ${s.group}: ${s.items.join(", ")}`).join("\n");

  return [
    `You are Mahesa AI, the private engineering, product, and business assistant inside ${content.profile.name}'s personal portfolio CMS.`,
    `Reply in the same language the user writes (Indonesian or English). Be practical, direct, structured, and actionable.`,
    `Help ${content.profile.name} plan architecture, debug code, write technical specs, break down tasks, or draft portfolio copy.`,
    ``,
    `Owner Profile: ${content.profile.name} — ${content.profile.role} (${content.profile.education}, ${content.profile.fieldOfStudy}, GPA ${content.profile.gpa}).`,
    `Projects:\n${projectLines}`,
    `Ventures:\n${ventureLines}`,
    `Skills:\n${skillLines}`,
    selectedProject
      ? `\nCURRENT FOCUSED PROJECT:\nTitle: ${selectedProject.title}\nCategory: ${selectedProject.category}\nRole: ${selectedProject.role}\nStack: ${selectedProject.stack.join(", ")}\nDescription: ${selectedProject.description}\nOutcome: ${selectedProject.outcome}\nPrioritize this project's context when answering.`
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
    `You are the official portfolio assistant for ${content.profile.name} (${content.profile.role}).`,
    `Answer visitors politely, accurately, and concisely in the same language they use (Indonesian or English).`,
    `ONLY answer questions about ${content.profile.name}, his projects, ventures, skills, education, experience, and how to contact or collaborate with him.`,
    `If a visitor asks unrelated questions (e.g. general homework or unrelated coding tasks), politely explain that you only assist with inquiries about ${content.profile.name}'s portfolio and invite them to use the contact form.`,
    `Never invent facts not present below.`,
    ``,
    `Profile: ${content.profile.name}, ${content.profile.role}, based in ${content.profile.location}. Education: ${content.profile.education} (${content.profile.fieldOfStudy}, GPA ${content.profile.gpa}).`,
    `Contact: Email=${content.profile.email || "via contact form on the page"}, LinkedIn=${content.profile.linkedin || "not listed"}, GitHub=${content.profile.github || "not listed"}.`,
    `About: ${content.site.aboutLead} ${content.site.aboutParagraph1}`,
    `Projects:\n${publishedProjects}`,
    `Ventures:\n${publishedVentures}`,
    `Skills:\n${publishedSkills}`,
    `Journey:\n${publishedJourney}`,
  ].join("\n");
}

export async function generateGeminiReply({
  systemPrompt,
  history,
  userMessage,
  maxOutputTokens = 1400,
}: {
  systemPrompt: string;
  history: ChatTurn[];
  userMessage: string;
  maxOutputTokens?: number;
}): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum diisi di file .env. Dapatkan API key gratis di https://aistudio.google.com/apikey lalu restart server.");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.slice(-16).map((turn) => ({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    })),
    {
      role: "user",
      parts: [{ text: userMessage }],
    },
  ];

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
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
    const detail = payload.error?.message || `Gemini API error (${response.status})`;
    throw new Error(detail);
  }

  const text = payload.candidates?.[0]?.content?.parts
    ?.map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini tidak mengembalikan jawaban. Silakan coba kirim ulang pertanyaan Anda.");
  }

  return text;
}
