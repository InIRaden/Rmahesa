import type { PortfolioContent } from "@/src/content";

export type AtsCvData = {
  fullName: string;
  headline: string;
  location: string;
  email: string;
  phone?: string;
  linkedin?: string;
  github?: string;
  portfolioUrl?: string;
  summary: string;
  experience: Array<{
    role: string;
    organization: string;
    period: string;
    location?: string;
    bullets: string[];
  }>;
  projects: Array<{
    name: string;
    role: string;
    period?: string;
    stack: string[];
    bullets: string[];
  }>;
  education: Array<{
    institution: string;
    degree: string;
    period: string;
    gpa?: string;
    highlights?: string[];
  }>;
  skills: Array<{
    category: string;
    items: string[];
  }>;
  certifications?: Array<{
    title: string;
    issuer: string;
    date: string;
  }>;
  languages?: string[];
};

export type DownloadableFileData = {
  filename: string;
  format: "doc" | "csv" | "pdf" | "txt" | "md";
  title: string;
  content: string;
};

export function buildDefaultAtsCv(content: PortfolioContent): AtsCvData {
  const { profile, site, projects, ventures, skills, journey, certificates } = content;

  const publishedProjects = projects.filter((p) => p.published !== false);
  const publishedVentures = ventures.filter((v) => v.published !== false);
  const publishedSkills = skills.filter((s) => s.published !== false);
  const publishedJourney = journey.filter((j) => j.published !== false);
  const publishedCerts = (certificates ?? []).filter((c) => c.published !== false);

  const educationItems = publishedJourney
    .filter((j) => j.type.toLowerCase().includes("edu"))
    .map((j) => ({
      institution: j.organization,
      degree: j.title,
      period: j.date,
      gpa: profile.gpa || undefined,
      highlights: j.description ? [j.description] : [],
    }));

  if (educationItems.length === 0 && profile.education) {
    educationItems.push({
      institution: profile.education,
      degree: profile.fieldOfStudy || "Software Engineering",
      period: "Present",
      gpa: profile.gpa || undefined,
      highlights: [],
    });
  }

  const experienceItems = [
    ...publishedJourney
      .filter((j) => !j.type.toLowerCase().includes("edu"))
      .map((j) => ({
        role: j.title,
        organization: j.organization,
        period: j.date,
        location: profile.location,
        bullets: [j.description].filter(Boolean),
      })),
    ...publishedVentures.map((v) => ({
      role: `Founder / Product & Business Builder — ${v.category}`,
      organization: v.name,
      period: "Ongoing",
      location: profile.location,
      bullets: [
        v.description,
        v.focus.length > 0 ? `Core focus areas: ${v.focus.join(", ")}.` : "",
      ].filter(Boolean),
    })),
  ];

  return {
    fullName: profile.name,
    headline: profile.role,
    location: profile.location,
    email: profile.email,
    phone: profile.whatsapp || undefined,
    linkedin: profile.linkedin || undefined,
    github: profile.github || undefined,
    summary: [site.aboutLead, site.aboutParagraph1].filter(Boolean).join(" "),
    experience: experienceItems,
    projects: publishedProjects.map((p) => ({
      name: p.title,
      role: `${p.role} (${p.category})`,
      stack: p.stack,
      bullets: [p.description, p.outcome ? `Outcome: ${p.outcome}` : ""].filter(Boolean),
    })),
    education: educationItems,
    skills: publishedSkills.map((s) => ({
      category: s.group,
      items: s.items,
    })),
    certifications: publishedCerts.map((c) => ({
      title: c.title,
      issuer: c.issuer,
      date: c.date,
    })),
    languages: ["Indonesian (Native)", "English (Professional Working Proficiency)"],
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function renderAtsCvHtml(cv: AtsCvData, forWord = false): string {
  const contactParts = [
    cv.location,
    cv.phone,
    cv.email,
    cv.linkedin?.replace(/^https?:\/\/(www\.)?/, ""),
    cv.github?.replace(/^https?:\/\/(www\.)?/, ""),
    cv.portfolioUrl?.replace(/^https?:\/\/(www\.)?/, ""),
  ].filter(Boolean);

  const section = (title: string, body: string) =>
    body.trim()
      ? `<section class="sec"><h2>${escapeHtml(title)}</h2>${body}</section>`
      : "";

  const expHtml = cv.experience
    .map(
      (item) => `
      <div class="entry">
        <div class="row"><strong>${escapeHtml(item.role)}</strong><span>${escapeHtml(item.period)}</span></div>
        <div class="sub">${escapeHtml(item.organization)}${item.location ? ` · ${escapeHtml(item.location)}` : ""}</div>
        ${
          item.bullets.length > 0
            ? `<ul>${item.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
            : ""
        }
      </div>`,
    )
    .join("");

  const projHtml = cv.projects
    .map(
      (item) => `
      <div class="entry">
        <div class="row"><strong>${escapeHtml(item.name)} — ${escapeHtml(item.role)}</strong><span>${escapeHtml(item.period ?? "")}</span></div>
        ${item.stack.length > 0 ? `<div class="sub">Tech Stack: ${escapeHtml(item.stack.join(", "))}</div>` : ""}
        ${
          item.bullets.length > 0
            ? `<ul>${item.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>`
            : ""
        }
      </div>`,
    )
    .join("");

  const eduHtml = cv.education
    .map(
      (item) => `
      <div class="entry">
        <div class="row"><strong>${escapeHtml(item.institution)}</strong><span>${escapeHtml(item.period)}</span></div>
        <div class="sub">${escapeHtml(item.degree)}${item.gpa ? ` · GPA: ${escapeHtml(item.gpa)}` : ""}</div>
        ${
          item.highlights && item.highlights.length > 0
            ? `<ul>${item.highlights.map((h) => `<li>${escapeHtml(h)}</li>`).join("")}</ul>`
            : ""
        }
      </div>`,
    )
    .join("");

  const skillsHtml = cv.skills
    .map(
      (s) =>
        `<p class="skill-line"><strong>${escapeHtml(s.category)}:</strong> ${escapeHtml(s.items.join(", "))}</p>`,
    )
    .join("");

  const certsHtml = (cv.certifications ?? [])
    .map(
      (c) =>
        `<div class="row cert-row"><span><strong>${escapeHtml(c.title)}</strong> — ${escapeHtml(c.issuer)}</span><span>${escapeHtml(c.date)}</span></div>`,
    )
    .join("");

  const langHtml =
    cv.languages && cv.languages.length > 0
      ? `<p class="skill-line">${escapeHtml(cv.languages.join(" · "))}</p>`
      : "";

  const xmlAttrs = forWord
    ? `xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"`
    : "";

  return `<!DOCTYPE html>
<html lang="en" ${xmlAttrs}>
<head>
<meta charset="utf-8" />
<title>CV ATS — ${escapeHtml(cv.fullName)}</title>
<style>
  @page { size: A4; margin: 14mm 16mm; }
  body {
    font-family: Calibri, Arial, Helvetica, sans-serif;
    color: #111111;
    background: #ffffff;
    font-size: 10.5pt;
    line-height: 1.42;
    margin: 0;
    padding: ${forWord ? "0" : "18px 24px"};
  }
  .cv-head { border-bottom: 1.5pt solid #111111; padding-bottom: 8pt; margin-bottom: 10pt; }
  h1 { font-size: 20pt; margin: 0 0 2pt; letter-spacing: 0.02em; text-transform: uppercase; }
  .headline { font-size: 11pt; font-weight: 600; color: #333333; margin: 0 0 5pt; }
  .contact { font-size: 9.5pt; color: #222222; margin: 0; }
  .sec { margin-top: 10pt; }
  h2 {
    font-size: 11pt;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    border-bottom: 0.75pt solid #444444;
    padding-bottom: 2pt;
    margin: 0 0 6pt;
    color: #111111;
  }
  .summary { margin: 0; text-align: left; }
  .entry { margin-bottom: 7pt; page-break-inside: avoid; }
  .row { display: flex; justify-content: space-between; align-items: baseline; gap: 12pt; }
  .row span { font-size: 9.5pt; color: #333333; white-space: nowrap; }
  .sub { font-size: 9.8pt; color: #333333; font-style: italic; margin-top: 1pt; }
  ul { margin: 3pt 0 0; padding-left: 16pt; }
  li { margin-bottom: 2pt; }
  .skill-line { margin: 0 0 3pt; }
  .cert-row { margin-bottom: 3pt; }
</style>
</head>
<body>
  <header class="cv-head">
    <h1>${escapeHtml(cv.fullName)}</h1>
    <p class="headline">${escapeHtml(cv.headline)}</p>
    <p class="contact">${escapeHtml(contactParts.join("  |  "))}</p>
  </header>
  ${section("Professional Summary", `<p class="summary">${escapeHtml(cv.summary)}</p>`)}
  ${section("Work & Leadership Experience", expHtml)}
  ${section("Selected Projects", projHtml)}
  ${section("Education", eduHtml)}
  ${section("Technical & Core Skills", skillsHtml)}
  ${section("Certifications", certsHtml)}
  ${section("Languages", langHtml)}
</body>
</html>`;
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadAtsCvWord(cv: AtsCvData) {
  const html = renderAtsCvHtml(cv, true);
  const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
  const slug = cv.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cv";
  triggerBlobDownload(blob, `CV-ATS-${slug}.doc`);
}

export function openAtsCvPrintPdf(cv: AtsCvData) {
  const html = renderAtsCvHtml(cv, false);
  const win = window.open("", "_blank", "width=900,height=1050");
  if (!win) {
    // Fallback if popup blocked: download HTML ready to print
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    triggerBlobDownload(blob, `CV-ATS-${cv.fullName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 350);
}

export function downloadGeneratedFile(file: DownloadableFileData) {
  const baseName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "mahesa-export";
  if (file.format === "doc") {
    const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8" /><title>${escapeHtml(file.title)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.5;color:#111;white-space:pre-wrap;}</style></head><body><h1>${escapeHtml(file.title)}</h1><div>${escapeHtml(file.content).replace(/\n/g, "<br/>")}</div></body></html>`;
    const name = baseName.endsWith(".doc") ? baseName : `${baseName}.doc`;
    triggerBlobDownload(new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" }), name);
    return;
  }
  if (file.format === "csv") {
    const name = baseName.endsWith(".csv") ? baseName : `${baseName}.csv`;
    triggerBlobDownload(new Blob(["\ufeff", file.content], { type: "text/csv;charset=utf-8" }), name);
    return;
  }
  if (file.format === "pdf") {
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${escapeHtml(file.title)}</title><style>@page{size:A4;margin:16mm;}body{font-family:Calibri,Arial,sans-serif;font-size:10.5pt;line-height:1.5;color:#111;}h1{font-size:18pt;border-bottom:1pt solid #222;padding-bottom:6pt;}pre{font-family:inherit;white-space:pre-wrap;margin:0;}</style></head><body><h1>${escapeHtml(file.title)}</h1><pre>${escapeHtml(file.content)}</pre></body></html>`;
    const win = window.open("", "_blank", "width=860,height=1000");
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      window.setTimeout(() => win.print(), 300);
      return;
    }
  }
  const ext = file.format === "md" ? ".md" : ".txt";
  const name = baseName.endsWith(ext) ? baseName : `${baseName}${ext}`;
  triggerBlobDownload(new Blob([file.content], { type: "text/plain;charset=utf-8" }), name);
}
