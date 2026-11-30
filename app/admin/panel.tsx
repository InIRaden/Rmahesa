"use client";

import { useId, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { CmsPatch } from "@/lib/gemini";
import type { CertificateItem, PortfolioContent } from "@/src/content";
import AiAssistant from "./ai-assistant";
import DocumentVault from "./document-vault";

type Project = PortfolioContent["projects"][number];
type Venture = PortfolioContent["ventures"][number];
type SkillGroup = PortfolioContent["skills"][number];
type JourneyItem = PortfolioContent["journey"][number];
type MediaItem = PortfolioContent["media"][number];
type Tab =
  | "overview"
  | "ai"
  | "profile"
  | "projects"
  | "ventures"
  | "skills"
  | "journey"
  | "certificates"
  | "documents"
  | "media"
  | "site";

const tabs: Array<{ id: Tab; label: string; icon: string }> = [
  { id: "overview", label: "Overview", icon: "▦" },
  { id: "ai", label: "AI Assistant", icon: "✦" },
  { id: "profile", label: "Branding & Profile", icon: "◉" },
  { id: "projects", label: "Projects", icon: "▤" },
  { id: "ventures", label: "Ventures", icon: "◇" },
  { id: "skills", label: "Skills", icon: "⌘" },
  { id: "journey", label: "Experience", icon: "↗" },
  { id: "certificates", label: "Certificates", icon: "★" },
  { id: "documents", label: "Documents", icon: "▣" },
  { id: "site", label: "Page copy", icon: "☷" },
  { id: "media", label: "Media library", icon: "▧" },
];

const visualThemes = [
  { value: "atlas", label: "Cobalt Blue" },
  { value: "readonly", label: "Deep Teal" },
  { value: "mock", label: "Royal Purple" },
  { value: "mpu", label: "Slate Navy" },
  { value: "noc", label: "Ocean Blue" },
  { value: "baletani", label: "Forest Green" },
  { value: "vyl", label: "Warm Plum" },
];

function Field({
  label,
  value,
  onChange,
  hint,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  hint?: string;
  type?: "text" | "email" | "url" | "password" | "number";
  placeholder?: string;
}) {
  return (
    <label className="cms-field">
      <span>{label}</span>
      <input type={type} value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function TextArea({
  label,
  value,
  onChange,
  rows = 4,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  hint?: string;
}) {
  return (
    <label className="cms-field">
      <span>{label}</span>
      <textarea rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
      {hint && <small>{hint}</small>}
    </label>
  );
}

function StatusToggle({ value, onChange }: { value: boolean; onChange: (value: boolean) => void }) {
  return (
    <label className="cms-switch">
      <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} />
      <span className="cms-switch-track" />
      <span>{value ? "Visible on site" : "Hidden (draft)"}</span>
    </label>
  );
}

function SectionHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="cms-section-heading">
      <div>
        <div className="cms-eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  );
}

function ImagePicker({
  label,
  hint,
  value,
  fallback,
  media,
  onChange,
  onMediaAdded,
  darkPreview = false,
}: {
  label: string;
  hint?: string;
  value: string;
  fallback?: string;
  media: MediaItem[];
  onChange: (url: string) => void;
  onMediaAdded: (item: MediaItem) => void;
  darkPreview?: boolean;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const previewSrc = value || fallback || "";

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploadError("");
    if (!["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"].includes(file.type)) {
      setUploadError("Format harus PNG, JPG, WEBP, AVIF, atau GIF.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Ukuran foto maksimal 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || label;
      const body = new FormData();
      body.append("file", file);
      body.append("name", `${label} — ${cleanName}`);
      body.append("alt", `${label} image`);
      const response = await fetch("/api/admin/media", { method: "POST", body });
      const uploaded = (await response.json()) as { id?: string; name?: string; alt?: string; url?: string; error?: string };
      if (!response.ok || !uploaded.id || !uploaded.url) {
        throw new Error(uploaded.error || "Gagal mengunggah gambar ke database.");
      }
      onMediaAdded({
        id: uploaded.id,
        name: uploaded.name ?? cleanName,
        url: uploaded.url,
        alt: uploaded.alt ?? label,
      });
      onChange(uploaded.url);
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "Gagal mengunggah gambar.");
    } finally {
      setUploading(false);
      const el = document.getElementById(inputId) as HTMLInputElement | null;
      if (el) el.value = "";
    }
  }

  return (
    <div className="cms-image-picker">
      <div className="cms-image-picker-head">
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </div>
      <div className="cms-image-picker-body">
        <div className={`cms-image-preview ${darkPreview ? "is-dark" : ""}`}>
          {previewSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={previewSrc} alt={label} />
          ) : (
            <span>No photo</span>
          )}
        </div>
        <div className="cms-image-controls">
          <div className="cms-image-buttons">
            <label className="cms-outline-button cms-upload-btn" htmlFor={inputId}>
              {uploading ? "Uploading…" : "Upload photo"}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
              style={{ display: "none" }}
              disabled={uploading}
              onChange={(event) => handleFileChange(event.target.files?.[0])}
            />
            {value && (
              <button
                type="button"
                className="cms-danger-button"
                onClick={() => onChange(fallback ? "" : "")}
              >
                {fallback ? "Reset default" : "Remove"}
              </button>
            )}
          </div>

          {media.length > 0 && (
            <select
              className="cms-inline-select"
              value={media.some((item) => item.url === value) ? value : ""}
              onChange={(event) => {
                if (event.target.value) onChange(event.target.value);
              }}
              aria-label={`Choose ${label} from media library`}
            >
              <option value="">Or pick from Media library…</option>
              {media.map((asset) => (
                <option key={asset.id} value={asset.url}>
                  {asset.name}
                </option>
              ))}
            </select>
          )}

          <input
            type="text"
            className="cms-inline-url"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={fallback ? `Default: ${fallback}` : "Or paste image URL (https://... or /api/media/...)"}
            aria-label={`${label} URL`}
          />
          {uploadError && <p className="cms-error">{uploadError}</p>}
        </div>
      </div>
    </div>
  );
}

export default function AdminPanel({ initialContent, adminEmail }: { initialContent: PortfolioContent; adminEmail: string }) {
  const [draft, setDraft] = useState<PortfolioContent>(initialContent);
  const [dirty, setDirty] = useState(false);
  const [tab, setTab] = useState<Tab>("overview");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState(initialContent.projects[0]?.id ?? "");
  const [selectedVenture, setSelectedVenture] = useState(0);
  const [selectedSkill, setSelectedSkill] = useState(0);
  const [selectedJourney, setSelectedJourney] = useState(0);
  const [selectedCertificateId, setSelectedCertificateId] = useState(initialContent.certificates?.[0]?.id ?? "");

  const certificatesList = draft.certificates ?? [];
  const selectedCertificate = useMemo(
    () => certificatesList.find((cert) => cert.id === selectedCertificateId) ?? certificatesList[0],
    [certificatesList, selectedCertificateId],
  );

  const selectedProject = useMemo(
    () => draft.projects.find((project) => project.id === selectedProjectId) ?? draft.projects[0],
    [draft.projects, selectedProjectId],
  );

  function updateDraft(updater: (current: PortfolioContent) => PortfolioContent) {
    setDraft(updater);
    setDirty(true);
  }

  function addMediaAsset(item: MediaItem) {
    updateDraft((current) => ({
      ...current,
      media: current.media.some((existing) => existing.id === item.id) ? current.media : [item, ...current.media],
    }));
  }

  function updateProject(id: string, patch: Partial<Project>) {
    updateDraft((current) => ({ ...current, projects: current.projects.map((item) => (item.id === id ? { ...item, ...patch } : item)) }));
  }
  function updateVenture(index: number, patch: Partial<Venture>) {
    updateDraft((current) => ({ ...current, ventures: current.ventures.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)) }));
  }
  function updateSkill(index: number, patch: Partial<SkillGroup>) {
    updateDraft((current) => ({ ...current, skills: current.skills.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)) }));
  }
  function updateJourney(index: number, patch: Partial<JourneyItem>) {
    updateDraft((current) => ({ ...current, journey: current.journey.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)) }));
  }
  function updateCertificate(id: string, patch: Partial<CertificateItem>) {
    updateDraft((current) => ({
      ...current,
      certificates: (current.certificates ?? []).map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  }
  function addCertificate() {
    const id = `cert-${Date.now()}`;
    updateDraft((current) => ({
      ...current,
      certificates: [
        ...(current.certificates ?? []),
        {
          id,
          title: "Sertifikat Baru",
          issuer: "Nama Lembaga / Penyelenggara",
          date: String(new Date().getFullYear()),
          credentialId: "",
          credentialUrl: "",
          fileUrl: "",
          fileType: "image",
          published: true,
        },
      ],
    }));
    setSelectedCertificateId(id);
  }
  function removeCertificate(id: string) {
    updateDraft((current) => {
      const remaining = (current.certificates ?? []).filter((item) => item.id !== id);
      if (selectedCertificateId === id) {
        setSelectedCertificateId(remaining[0]?.id ?? "");
      }
      return { ...current, certificates: remaining };
    });
  }

  async function applyAiPatch(patch: CmsPatch): Promise<boolean> {
    const nextDraft: PortfolioContent = {
      ...draft,
      profile: patch.profile ? { ...draft.profile, ...patch.profile } : draft.profile,
      site: patch.site ? { ...draft.site, ...patch.site } : draft.site,
      projects: patch.projects
        ? patch.projects
        : patch.addProjects
          ? [...draft.projects, ...patch.addProjects]
          : draft.projects,
      ventures: patch.ventures
        ? patch.ventures
        : patch.addVentures
          ? [...draft.ventures, ...patch.addVentures]
          : draft.ventures,
      skills: patch.skills
        ? patch.skills
        : patch.addSkills
          ? [...draft.skills, ...patch.addSkills]
          : draft.skills,
      journey: patch.journey
        ? patch.journey
        : patch.addJourney
          ? [...draft.journey, ...patch.addJourney]
          : draft.journey,
      certificates: patch.certificates
        ? patch.certificates
        : patch.addCertificates
          ? [...(draft.certificates ?? []), ...patch.addCertificates]
          : (draft.certificates ?? []),
      atsCv: patch.atsCv ?? draft.atsCv,
    };

    setDraft(nextDraft);
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nextDraft),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Gagal menyimpan hasil generate AI ke draft.");
      setDirty(false);
      setNotice("Data hasil generate AI sudah diterapkan ke CMS & disimpan sebagai draft! Cek tab terkait atau klik Publish changes untuk menayangkan.");
      return true;
    } catch (caught) {
      setDirty(true);
      setError(caught instanceof Error ? caught.message : "Gagal menyimpan draft.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveDraft() {
    setSaving(true);
    setNotice("");
    setError("");
    try {
      const response = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = (await response.json()) as { error?: string; savedAt?: string };
      if (!response.ok) throw new Error(result.error || "Draft could not be saved.");
      setDirty(false);
      setNotice(`Draft saved at ${new Date(result.savedAt ?? Date.now()).toLocaleTimeString()}. Click "Publish changes" to make it live.`);
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save draft.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function openPreview() {
    const previewWindow = window.open("about:blank", "_blank");
    const saved = await saveDraft();
    if (saved) {
      if (previewWindow) previewWindow.location.assign("/preview");
      else window.location.assign("/preview");
    } else {
      previewWindow?.close();
    }
  }

  async function publish() {
    setPublishing(true);
    setError("");
    setNotice("");
    try {
      const saveResponse = await fetch("/api/admin/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const saveResult = (await saveResponse.json()) as { error?: string };
      if (!saveResponse.ok) throw new Error(saveResult.error || "Unable to save before publishing.");
      const response = await fetch("/api/admin/publish", { method: "POST" });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "Publish failed.");
      setDirty(false);
      setNotice("Published! All changes are now live on your public website.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to publish.");
    } finally {
      setPublishing(false);
    }
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.assign("/admin/login");
  }

  async function removeMedia(item: MediaItem) {
    updateDraft((current) => ({ ...current, media: current.media.filter((asset) => asset.id !== item.id) }));
    if (item.url.startsWith("/api/media/")) {
      const assetId = item.url.slice("/api/media/".length);
      if (assetId) {
        await fetch(`/api/admin/media?id=${encodeURIComponent(assetId)}`, { method: "DELETE" }).catch(() => undefined);
      }
    }
  }

  async function copyMediaUrl(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setNotice(`Copied image URL: ${url}`);
    } catch {
      setNotice(`Image URL: ${url}`);
    }
  }

  function addProject() {
    const id = `project-${Date.now()}`;
    const item: Project = {
      id,
      number: String(draft.projects.length + 1).padStart(2, "0"),
      title: "New project",
      category: "Product",
      role: "My contribution",
      description: "Describe this project and the problem it addresses.",
      stack: ["Next.js", "TypeScript"],
      outcome: "Describe the result or direction.",
      visual: "atlas",
      published: true,
    };
    updateDraft((current) => ({ ...current, projects: [...current.projects, item] }));
    setSelectedProjectId(id);
  }

  function addVenture() {
    const item: Venture = {
      code: `VENTURE / ${String(draft.ventures.length + 1).padStart(2, "0")}`,
      name: "New venture",
      category: "Business category",
      description: "Describe this business initiative.",
      focus: ["Business development"],
      mark: "NEW",
      published: true,
    };
    updateDraft((current) => ({ ...current, ventures: [...current.ventures, item] }));
    setSelectedVenture(draft.ventures.length);
  }

  function addSkill() {
    updateDraft((current) => ({
      ...current,
      skills: [...current.skills, { group: "New skill group", items: ["New skill"], published: true }],
    }));
    setSelectedSkill(draft.skills.length);
  }

  function addJourney() {
    updateDraft((current) => ({
      ...current,
      journey: [
        ...current.journey,
        {
          date: "2026",
          title: "New experience",
          organization: "Organization",
          description: "Describe your role and achievements.",
          type: "Experience",
          published: true,
        },
      ],
    }));
    setSelectedJourney(draft.journey.length);
  }

  const sidebarLogo = draft.profile.logoUrl || "/images/logo-rm.jpg";

  return (
    <main className="cms-shell">
      <aside className="cms-sidebar">
        <div className="cms-sidebar-header">
          <a href="/" className="cms-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="cms-brand-logo" src={sidebarLogo} alt="Brand Logo" width={36} height={36} />
            <span className="cms-brand-copy">
              <strong>{draft.profile.name}</strong>
              <small>Portfolio CMS</small>
            </span>
          </a>
          <button className="cms-logout cms-mobile-logout" onClick={logout} title="Sign out" aria-label="Sign out">
            Sign out
          </button>
        </div>
        <div className="cms-workspace-label">WORKSPACE</div>
        <nav className="cms-side-nav" aria-label="CMS navigation">
          {tabs.map((item) => (
            <button
              key={item.id}
              className={tab === item.id ? "active" : ""}
              onClick={() => {
                setTab(item.id);
                setNotice("");
                setError("");
              }}
            >
              <span>{item.icon}</span>
              {item.label}
              {item.id === "projects" && <i>{draft.projects.length}</i>}
              {item.id === "journey" && <i>{draft.journey.length}</i>}
              {item.id === "certificates" && certificatesList.length > 0 && <i>{certificatesList.length}</i>}
            </button>
          ))}
        </nav>
        <div className="cms-sidebar-bottom">
          <div className="cms-avatar">{adminEmail.slice(0, 1).toUpperCase()}</div>
          <div className="cms-account">
            <strong>{adminEmail}</strong>
            <small>Administrator</small>
          </div>
          <button className="cms-logout" onClick={logout} title="Sign out" aria-label="Sign out">
            ↗
          </button>
        </div>
      </aside>

      <section className="cms-main">
        <header className="cms-topbar">
          <div>
            <span className="cms-breadcrumb">MAHESA CMS</span>
            <span className="cms-breadcrumb-divider">/</span>
            <strong>{tabs.find((item) => item.id === tab)?.label}</strong>
            {dirty && <span className="cms-unsaved-badge">Unsaved changes</span>}
          </div>
          <div className="cms-top-actions">
            <a className="cms-quiet-button" href="/" target="_blank" rel="noreferrer">
              View website ↗
            </a>
            <button className="cms-quiet-button" onClick={openPreview} disabled={saving || publishing}>
              Preview draft ↗
            </button>
            <button className="cms-primary-button cms-publish-button" onClick={publish} disabled={publishing}>
              {publishing ? "Publishing…" : "Publish changes ↗"}
            </button>
          </div>
        </header>

        <div className="cms-content">
          {(notice || error) && (
            <div className={`cms-toast ${error ? "is-error" : "is-success"}`} role="status">
              {error || notice}
              <button
                onClick={() => {
                  setError("");
                  setNotice("");
                }}
                aria-label="Dismiss message"
              >
                ×
              </button>
            </div>
          )}

          {tab === "overview" && (
            <>
              <SectionHeader
                eyebrow="YOUR DIGITAL HEADQUARTERS"
                title="Good to see you."
                description="Edit your logo, photos, projects, ventures, and experience directly — then click Publish changes to update your live landing page."
              />
              <div className="cms-stat-grid">
                <article>
                  <span>PROJECTS</span>
                  <strong>{draft.projects.length.toString().padStart(2, "0")}</strong>
                  <small>{draft.projects.filter((item) => item.published !== false).length} visible on website</small>
                </article>
                <article>
                  <span>BUSINESS VENTURES</span>
                  <strong>{draft.ventures.length.toString().padStart(2, "0")}</strong>
                  <small>{draft.ventures.filter((item) => item.published !== false).length} visible on website</small>
                </article>
                <article>
                  <span>CAPABILITIES</span>
                  <strong>{draft.skills.length.toString().padStart(2, "0")}</strong>
                  <small>Skill categories</small>
                </article>
                <article>
                  <span>EXPERIENCE ITEMS</span>
                  <strong>{draft.journey.length.toString().padStart(2, "0")}</strong>
                  <small>Timeline entries</small>
                </article>
              </div>
              <div className="cms-overview-grid">
                <section className="cms-card">
                  <div className="cms-card-heading">
                    <div>
                      <span className="cms-eyebrow">SIMPLE WORKFLOW</span>
                      <h2>Edit, upload &amp; publish</h2>
                    </div>
                    <span className="cms-live-dot">● LIVE SITE</span>
                  </div>
                  <p>
                    You can upload photos directly inside Branding &amp; Profile, Projects, Ventures, or Experience. Clicking{" "}
                    <strong>Publish changes</strong> automatically saves your draft and updates the public website.
                  </p>
                  <div className="cms-workflow">
                    <span className="is-current">
                      01 <b>Edit &amp; upload photos</b>
                    </span>
                    <i>→</i>
                    <span>
                      02 <b>Preview draft</b>
                    </span>
                    <i>→</i>
                    <span>
                      03 <b>Publish changes</b>
                    </span>
                  </div>
                  <div className="cms-card-actions">
                    <button className="cms-outline-button" onClick={() => setTab("profile")}>
                      Change logo &amp; photos
                    </button>
                    <button className="cms-outline-button" onClick={openPreview} disabled={saving || publishing}>
                      Preview draft ↗
                    </button>
                  </div>
                </section>

                <section className="cms-card cms-identity-card">
                  <span className="cms-eyebrow">CURRENT IDENTITY</span>
                  <h2>{draft.profile.name}</h2>
                  <p>{draft.profile.role}</p>
                  <div className="cms-identity-tags">
                    <span>TECHNOLOGY</span>
                    <span>BUSINESS</span>
                    <span>INNOVATION</span>
                  </div>
                  <button className="cms-text-button" onClick={() => setTab("profile")}>
                    Edit logo, photos &amp; profile ↗
                  </button>
                </section>
              </div>

              <section className="cms-card cms-quick-card">
                <div className="cms-card-heading">
                  <div>
                    <span className="cms-eyebrow">QUICK ACCESS</span>
                    <h2>What do you want to update?</h2>
                  </div>
                </div>
                <div className="cms-quick-links">
                  <button onClick={() => setTab("ai")}>
                    ✦ Ask AI Assistant <span>↗</span>
                  </button>
                  <button onClick={() => setTab("profile")}>
                    ◉ Logo &amp; portraits <span>↗</span>
                  </button>
                  <button onClick={() => setTab("projects")}>
                    ＋ Projects &amp; covers <span>↗</span>
                  </button>
                  <button onClick={() => setTab("journey")}>
                    ＋ Experience &amp; photos <span>↗</span>
                  </button>
                  <button onClick={() => setTab("certificates")}>
                    ★ Upload certificates <span>↗</span>
                  </button>
                  <button onClick={() => setTab("documents")}>
                    ▣ Private documents vault <span>↗</span>
                  </button>
                </div>
              </section>
            </>
          )}

          {tab === "ai" && (
            <>
              <SectionHeader
                eyebrow="CMS AGENT & PROJECT CO-PILOT"
                title="Mahesa AI Agent"
                description="Minta AI membuat atau memperbarui konten CMS (Hero, About, Projects, Skills, Experience, SEO) lalu terapkan dalam 1 klik, atau diskusikan proyek Anda."
              />
              <AiAssistant projects={draft.projects} onApplyPatch={applyAiPatch} />
            </>
          )}

          {tab === "profile" && (
            <>
              <SectionHeader
                eyebrow="BRANDING & PERSONAL IDENTITY"
                title="Logo, photos & profile"
                description="Change your brand logo, Hero portrait, About photo, and personal details shown across the landing page."
              />

              <div className="cms-card cms-form-card" style={{ marginBottom: 18 }}>
                <div className="cms-eyebrow">BRANDING &amp; PORTRAITS</div>
                <h2 style={{ marginBottom: 6 }}>Logo &amp; main photos</h2>
                <p style={{ marginTop: 0 }}>
                  Upload directly from your device (stored in PostgreSQL) — no need to paste URLs manually.
                </p>
                <div className="cms-picker-grid">
                  <ImagePicker
                    label="Brand logo"
                    hint="Shown in header, About badge, footer & CMS"
                    value={draft.profile.logoUrl ?? ""}
                    fallback="/images/logo-rm.jpg"
                    media={draft.media}
                    darkPreview
                    onMediaAdded={addMediaAsset}
                    onChange={(url) => updateDraft((current) => ({ ...current, profile: { ...current.profile, logoUrl: url } }))}
                  />
                  <ImagePicker
                    label="Hero portrait"
                    hint="Main portrait photo on the right side of Hero"
                    value={draft.profile.heroImageUrl ?? ""}
                    fallback="/images/hero-portrait.jpg"
                    media={draft.media}
                    onMediaAdded={addMediaAsset}
                    onChange={(url) => updateDraft((current) => ({ ...current, profile: { ...current.profile, heroImageUrl: url } }))}
                  />
                  <ImagePicker
                    label="About Me photo"
                    hint="Photo shown on the left side of About Me"
                    value={draft.profile.aboutImageUrl ?? ""}
                    fallback="/images/about-portrait.jpg"
                    media={draft.media}
                    onMediaAdded={addMediaAsset}
                    onChange={(url) => updateDraft((current) => ({ ...current, profile: { ...current.profile, aboutImageUrl: url } }))}
                  />
                </div>
              </div>

              <div className="cms-card cms-form-card">
                <div className="cms-eyebrow">PERSONAL DETAILS</div>
                <div className="cms-form-grid">
                  <Field
                    label="Full name"
                    value={draft.profile.name}
                    hint="First word in dark ink, remaining words in blue accent"
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, name: value } }))}
                  />
                  <Field
                    label="Professional title"
                    value={draft.profile.role}
                    hint="Shown under your name in header, Hero & About"
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, role: value } }))}
                  />
                  <Field
                    label="Location"
                    value={draft.profile.location}
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, location: value } }))}
                  />
                  <Field
                    label="Contact email"
                    type="email"
                    value={draft.profile.email}
                    hint="Used by the contact form and social icon links"
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, email: value } }))}
                  />
                  <Field
                    label="WhatsApp / Phone"
                    value={draft.profile.whatsapp ?? ""}
                    placeholder="+62 812-3456-7890"
                    hint="Shown in Contact section with direct WhatsApp link"
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, whatsapp: value } }))}
                  />
                  <Field
                    label="LinkedIn URL"
                    value={draft.profile.linkedin}
                    placeholder="https://linkedin.com/in/..."
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, linkedin: value } }))}
                  />
                  <Field
                    label="GitHub URL"
                    value={draft.profile.github}
                    placeholder="https://github.com/..."
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, github: value } }))}
                  />
                  <Field
                    label="Education"
                    value={draft.profile.education}
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, education: value } }))}
                  />
                  <Field
                    label="Field of study"
                    value={draft.profile.fieldOfStudy}
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, fieldOfStudy: value } }))}
                  />
                  <Field
                    label="GPA"
                    value={draft.profile.gpa}
                    hint="Shown on the About floating badge"
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, gpa: value } }))}
                  />
                  <Field
                    label="Brand wordmark"
                    value={draft.profile.brand}
                    onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, brand: value } }))}
                  />
                  <div className="cms-field cms-field-full">
                    <Field
                      label="Personal philosophy"
                      value={draft.profile.philosophy}
                      hint="Shown as a quote card in the Journey section"
                      onChange={(value) => updateDraft((current) => ({ ...current, profile: { ...current.profile, philosophy: value } }))}
                    />
                  </div>
                </div>
                <div className="cms-form-footer">
                  <span>Save draft or click Publish changes in the top bar to go live.</span>
                  <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                    {saving ? "Saving…" : "Save profile draft"}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "projects" && (
            <>
              <SectionHeader
                eyebrow="FEATURED PORTFOLIO"
                title="Project management"
                description="Select a project on the left, upload its cover photo directly, and edit its details."
                action={
                  <button className="cms-primary-button" onClick={addProject}>
                    ＋ Add project
                  </button>
                }
              />
              <div className="cms-editor-layout">
                <div className="cms-item-list">
                  {draft.projects.map((project) => (
                    <button
                      key={project.id}
                      className={`cms-item-button ${selectedProject?.id === project.id ? "active" : ""}`}
                      onClick={() => setSelectedProjectId(project.id)}
                    >
                      <span className="cms-item-mark">{project.number}</span>
                      <span className="cms-item-copy">
                        <strong>{project.title}</strong>
                        <small>
                          {project.category} · {project.imageUrl ? "Has photo" : "Color cover"}
                        </small>
                      </span>
                      <i className={project.published === false ? "draft" : "published"}>
                        {project.published === false ? "Draft" : "Live"}
                      </i>
                    </button>
                  ))}
                </div>

                {selectedProject && (
                  <div className="cms-card cms-editor-card">
                    <div className="cms-card-heading">
                      <div>
                        <span className="cms-eyebrow">PROJECT DETAILS</span>
                        <h2>{selectedProject.title}</h2>
                      </div>
                      <StatusToggle
                        value={selectedProject.published !== false}
                        onChange={(value) => updateProject(selectedProject.id, { published: value })}
                      />
                    </div>

                    <div style={{ marginTop: 18 }}>
                      <ImagePicker
                        label="Project cover photo"
                        hint="Shown on the portfolio card and inside the project detail modal"
                        value={selectedProject.imageUrl ?? ""}
                        media={draft.media}
                        onMediaAdded={addMediaAsset}
                        onChange={(url) => updateProject(selectedProject.id, { imageUrl: url })}
                      />
                    </div>

                    <div className="cms-form-grid">
                      <Field
                        label="Project name"
                        value={selectedProject.title}
                        onChange={(value) => updateProject(selectedProject.id, { title: value })}
                      />
                      <Field
                        label="Project number"
                        value={selectedProject.number}
                        onChange={(value) => updateProject(selectedProject.id, { number: value })}
                      />
                      <label className="cms-field">
                        <span>Category</span>
                        <select
                          value={selectedProject.category}
                          onChange={(event) => updateProject(selectedProject.id, { category: event.target.value as Project["category"] })}
                        >
                          <option>Product</option>
                          <option>Engineering</option>
                          <option>Business</option>
                        </select>
                      </label>
                      <label className="cms-field">
                        <span>Fallback card color (if no photo)</span>
                        <select
                          value={selectedProject.visual}
                          onChange={(event) => updateProject(selectedProject.id, { visual: event.target.value })}
                        >
                          {visualThemes.map((t) => (
                            <option key={t.value} value={t.value}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="cms-field-full">
                        <Field
                          label="My role"
                          value={selectedProject.role}
                          onChange={(value) => updateProject(selectedProject.id, { role: value })}
                        />
                      </div>
                      <TextArea
                        label="Description"
                        value={selectedProject.description}
                        onChange={(value) => updateProject(selectedProject.id, { description: value })}
                        rows={4}
                      />
                      <TextArea
                        label="Technology stack (one per line)"
                        value={selectedProject.stack.join("\n")}
                        onChange={(value) =>
                          updateProject(selectedProject.id, {
                            stack: value
                              .split("\n")
                              .map((item) => item.trim())
                              .filter(Boolean),
                          })
                        }
                        rows={4}
                      />
                      <div className="cms-field-full">
                        <TextArea
                          label="Outcome / project direction"
                          value={selectedProject.outcome}
                          onChange={(value) => updateProject(selectedProject.id, { outcome: value })}
                          rows={3}
                        />
                      </div>
                    </div>

                    <div className="cms-form-footer">
                      <button
                        className="cms-danger-button"
                        onClick={() => {
                          if (window.confirm(`Delete ${selectedProject.title}?`)) {
                            const rest = draft.projects.filter((item) => item.id !== selectedProject.id);
                            updateDraft((current) => ({ ...current, projects: rest }));
                            setSelectedProjectId(rest[0]?.id ?? "");
                          }
                        }}
                      >
                        Delete project
                      </button>
                      <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                        {saving ? "Saving…" : "Save project draft"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "ventures" && (
            <>
              <SectionHeader
                eyebrow="ENTREPRENEURSHIP"
                title="Business & Ventures"
                description="Manage the businesses you build or lead, including optional logo or photo."
                action={
                  <button className="cms-primary-button" onClick={addVenture}>
                    ＋ Add venture
                  </button>
                }
              />
              <div className="cms-editor-layout">
                <div className="cms-item-list">
                  {draft.ventures.map((venture, index) => (
                    <button
                      key={`${venture.code}-${index}`}
                      className={`cms-item-button ${selectedVenture === index ? "active" : ""}`}
                      onClick={() => setSelectedVenture(index)}
                    >
                      <span className="cms-item-mark">{venture.mark}</span>
                      <span className="cms-item-copy">
                        <strong>{venture.name}</strong>
                        <small>{venture.category}</small>
                      </span>
                      <i className={venture.published === false ? "draft" : "published"}>
                        {venture.published === false ? "Draft" : "Live"}
                      </i>
                    </button>
                  ))}
                </div>

                {draft.ventures[selectedVenture] && (
                  <div className="cms-card cms-editor-card">
                    <div className="cms-card-heading">
                      <div>
                        <span className="cms-eyebrow">VENTURE DETAILS</span>
                        <h2>{draft.ventures[selectedVenture].name}</h2>
                      </div>
                      <StatusToggle
                        value={draft.ventures[selectedVenture].published !== false}
                        onChange={(value) => updateVenture(selectedVenture, { published: value })}
                      />
                    </div>

                    <div style={{ marginTop: 18 }}>
                      <ImagePicker
                        label="Venture logo or photo (optional)"
                        hint="Replaces the monogram badge on the venture card"
                        value={draft.ventures[selectedVenture].imageUrl ?? ""}
                        media={draft.media}
                        onMediaAdded={addMediaAsset}
                        onChange={(url) => updateVenture(selectedVenture, { imageUrl: url })}
                      />
                    </div>

                    <div className="cms-form-grid">
                      <Field
                        label="Business name"
                        value={draft.ventures[selectedVenture].name}
                        onChange={(value) => updateVenture(selectedVenture, { name: value })}
                      />
                      <Field
                        label="Industry / category"
                        value={draft.ventures[selectedVenture].category}
                        onChange={(value) => updateVenture(selectedVenture, { category: value })}
                      />
                      <Field
                        label="Monogram mark (fallback)"
                        value={draft.ventures[selectedVenture].mark}
                        onChange={(value) => updateVenture(selectedVenture, { mark: value })}
                      />
                      <Field
                        label="Venture code"
                        value={draft.ventures[selectedVenture].code}
                        onChange={(value) => updateVenture(selectedVenture, { code: value })}
                      />
                      <TextArea
                        label="Description"
                        value={draft.ventures[selectedVenture].description}
                        onChange={(value) => updateVenture(selectedVenture, { description: value })}
                      />
                      <TextArea
                        label="Business focus (one per line)"
                        value={draft.ventures[selectedVenture].focus.join("\n")}
                        onChange={(value) =>
                          updateVenture(selectedVenture, {
                            focus: value
                              .split("\n")
                              .map((item) => item.trim())
                              .filter(Boolean),
                          })
                        }
                      />
                    </div>

                    <div className="cms-form-footer">
                      <button
                        className="cms-danger-button"
                        onClick={() => {
                          if (window.confirm(`Delete ${draft.ventures[selectedVenture].name}?`)) {
                            updateDraft((current) => ({
                              ...current,
                              ventures: current.ventures.filter((_, index) => index !== selectedVenture),
                            }));
                            setSelectedVenture(0);
                          }
                        }}
                      >
                        Delete venture
                      </button>
                      <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                        {saving ? "Saving…" : "Save venture draft"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "skills" && (
            <>
              <SectionHeader
                eyebrow="MY CAPABILITIES"
                title="Skills & expertise"
                description="Each group appears as a card in the Skills section right below the Hero."
                action={
                  <button className="cms-primary-button" onClick={addSkill}>
                    ＋ Add group
                  </button>
                }
              />
              <div className="cms-editor-layout">
                <div className="cms-item-list">
                  {draft.skills.map((item, index) => (
                    <button
                      key={`${item.group}-${index}`}
                      className={`cms-item-button ${selectedSkill === index ? "active" : ""}`}
                      onClick={() => setSelectedSkill(index)}
                    >
                      <span className="cms-item-mark">{String(index + 1).padStart(2, "0")}</span>
                      <span className="cms-item-copy">
                        <strong>{item.group}</strong>
                        <small>{item.items.length} skills</small>
                      </span>
                      <i className={item.published === false ? "draft" : "published"}>
                        {item.published === false ? "Draft" : "Live"}
                      </i>
                    </button>
                  ))}
                </div>

                {draft.skills[selectedSkill] && (
                  <div className="cms-card cms-editor-card">
                    <div className="cms-card-heading">
                      <div>
                        <span className="cms-eyebrow">SKILL GROUP</span>
                        <h2>{draft.skills[selectedSkill].group}</h2>
                      </div>
                      <StatusToggle
                        value={draft.skills[selectedSkill].published !== false}
                        onChange={(value) => updateSkill(selectedSkill, { published: value })}
                      />
                    </div>
                    <div style={{ marginTop: 18, display: "grid", gap: 16 }}>
                      <Field
                        label="Group name"
                        value={draft.skills[selectedSkill].group}
                        onChange={(value) => updateSkill(selectedSkill, { group: value })}
                      />
                      <TextArea
                        label="Skills (one per line)"
                        value={draft.skills[selectedSkill].items.join("\n")}
                        onChange={(value) =>
                          updateSkill(selectedSkill, {
                            items: value
                              .split("\n")
                              .map((item) => item.trim())
                              .filter(Boolean),
                          })
                        }
                        rows={8}
                      />
                    </div>
                    <div className="cms-form-footer">
                      <button
                        className="cms-danger-button"
                        onClick={() => {
                          if (window.confirm(`Delete ${draft.skills[selectedSkill].group}?`)) {
                            updateDraft((current) => ({
                              ...current,
                              skills: current.skills.filter((_, index) => index !== selectedSkill),
                            }));
                            setSelectedSkill(0);
                          }
                        }}
                      >
                        Delete group
                      </button>
                      <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                        {saving ? "Saving…" : "Save skill draft"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "journey" && (
            <>
              <SectionHeader
                eyebrow="EXPERIENCE & EDUCATION"
                title="Experience timeline"
                description="Add work experience, internships, or education — optionally attach a company logo or activity photo."
                action={
                  <button className="cms-primary-button" onClick={addJourney}>
                    ＋ Add entry
                  </button>
                }
              />
              <div className="cms-editor-layout">
                <div className="cms-item-list">
                  {draft.journey.map((item, index) => (
                    <button
                      key={`${item.title}-${index}`}
                      className={`cms-item-button ${selectedJourney === index ? "active" : ""}`}
                      onClick={() => setSelectedJourney(index)}
                    >
                      <span className="cms-item-mark">{String(index + 1).padStart(2, "0")}</span>
                      <span className="cms-item-copy">
                        <strong>{item.title}</strong>
                        <small>
                          {item.date} · {item.type}
                        </small>
                      </span>
                      <i className={item.published === false ? "draft" : "published"}>
                        {item.published === false ? "Draft" : "Live"}
                      </i>
                    </button>
                  ))}
                </div>

                {draft.journey[selectedJourney] && (
                  <div className="cms-card cms-editor-card">
                    <div className="cms-card-heading">
                      <div>
                        <span className="cms-eyebrow">TIMELINE ENTRY</span>
                        <h2>{draft.journey[selectedJourney].title}</h2>
                      </div>
                      <StatusToggle
                        value={draft.journey[selectedJourney].published !== false}
                        onChange={(value) => updateJourney(selectedJourney, { published: value })}
                      />
                    </div>

                    <div style={{ marginTop: 18 }}>
                      <ImagePicker
                        label="Experience photo or organization logo (optional)"
                        hint="Shown neatly beside this experience entry on the landing page"
                        value={draft.journey[selectedJourney].imageUrl ?? ""}
                        media={draft.media}
                        onMediaAdded={addMediaAsset}
                        onChange={(url) => updateJourney(selectedJourney, { imageUrl: url })}
                      />
                    </div>

                    <div className="cms-form-grid">
                      <Field
                        label="Period"
                        value={draft.journey[selectedJourney].date}
                        placeholder="e.g. 2026 or 2023 — Present"
                        onChange={(value) => updateJourney(selectedJourney, { date: value })}
                      />
                      <Field
                        label="Type"
                        value={draft.journey[selectedJourney].type}
                        placeholder="Experience, Education, or Exploration"
                        onChange={(value) => updateJourney(selectedJourney, { type: value })}
                      />
                      <Field
                        label="Title / role"
                        value={draft.journey[selectedJourney].title}
                        onChange={(value) => updateJourney(selectedJourney, { title: value })}
                      />
                      <Field
                        label="Organization"
                        value={draft.journey[selectedJourney].organization}
                        onChange={(value) => updateJourney(selectedJourney, { organization: value })}
                      />
                      <div className="cms-field-full">
                        <TextArea
                          label="Description"
                          value={draft.journey[selectedJourney].description}
                          onChange={(value) => updateJourney(selectedJourney, { description: value })}
                          rows={4}
                        />
                      </div>
                    </div>

                    <div className="cms-form-footer">
                      <button
                        className="cms-danger-button"
                        onClick={() => {
                          if (window.confirm(`Delete ${draft.journey[selectedJourney].title}?`)) {
                            updateDraft((current) => ({
                              ...current,
                              journey: current.journey.filter((_, index) => index !== selectedJourney),
                            }));
                            setSelectedJourney(0);
                          }
                        }}
                      >
                        Delete entry
                      </button>
                      <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                        {saving ? "Saving…" : "Save timeline draft"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {tab === "site" && (
            <>
              <SectionHeader
                eyebrow="LANDING PAGE COPY"
                title="Page copy & SEO"
                description="Organized in the exact top-to-bottom order of your landing page."
              />
              <div className="cms-card cms-form-card">
                <div className="cms-eyebrow">1. HERO SECTION</div>
                <div className="cms-form-grid">
                  <Field
                    label="Hero greeting"
                    value={draft.site.heroGreeting}
                    hint="Small uppercase label above your name (e.g. Hello, I'm)"
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, heroGreeting: value } }))}
                  />
                  <div className="cms-field-full">
                    <TextArea
                      label="Hero description"
                      value={draft.site.heroDescription}
                      onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, heroDescription: value } }))}
                      rows={3}
                    />
                  </div>
                </div>

                <hr className="cms-divider" />
                <div className="cms-eyebrow">2. ABOUT ME SECTION</div>
                <div style={{ display: "grid", gap: 16, marginTop: 16 }}>
                  <TextArea
                    label="About lead (bold intro paragraph)"
                    value={draft.site.aboutLead}
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, aboutLead: value } }))}
                    rows={3}
                  />
                  <TextArea
                    label="About paragraph 1"
                    value={draft.site.aboutParagraph1}
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, aboutParagraph1: value } }))}
                    rows={3}
                  />
                  <TextArea
                    label="About paragraph 2"
                    value={draft.site.aboutParagraph2}
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, aboutParagraph2: value } }))}
                    rows={3}
                  />
                </div>

                <hr className="cms-divider" />
                <div className="cms-eyebrow">3. JOURNEY &amp; CONTACT BANNER</div>
                <div style={{ display: "grid", gap: 16, marginTop: 16 }}>
                  <TextArea
                    label="Journey section intro"
                    value={draft.site.futureDescription}
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, futureDescription: value } }))}
                    rows={3}
                  />
                  <TextArea
                    label="Contact banner description"
                    value={draft.site.contactDescription}
                    onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, contactDescription: value } }))}
                    rows={3}
                  />
                </div>

                <hr className="cms-divider" />
                <div className="cms-eyebrow">4. SEO &amp; BROWSER TAB</div>
                <div className="cms-form-grid">
                  <div className="cms-field-full">
                    <Field
                      label="Browser tab & SEO title"
                      value={draft.site.metaTitle}
                      onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, metaTitle: value } }))}
                    />
                  </div>
                  <div className="cms-field-full">
                    <TextArea
                      label="SEO meta description"
                      value={draft.site.metaDescription}
                      onChange={(value) => updateDraft((current) => ({ ...current, site: { ...current.site, metaDescription: value } }))}
                      rows={3}
                    />
                  </div>
                </div>

                <div className="cms-form-footer">
                  <span>All edits stay in draft until published.</span>
                  <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                    {saving ? "Saving…" : "Save page copy"}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "media" && (
            <>
              <SectionHeader
                eyebrow="ASSET LIBRARY"
                title="Media library"
                description="All images uploaded in Profile, Projects, Ventures, or Experience are stored in PostgreSQL and listed here for reuse."
              />
              <div className="cms-card cms-form-card">
                <div className="cms-card-heading">
                  <div>
                    <span className="cms-eyebrow">UPLOAD NEW ASSET</span>
                    <h2>Upload image to database or add URL</h2>
                  </div>
                </div>
                <MediaAdder onAdd={addMediaAsset} />
                <div className="cms-media-grid">
                  {draft.media.map((item) => (
                    <article key={item.id} className="cms-media-card">
                      <div className="cms-media-image">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.url} alt={item.alt} />
                      </div>
                      <strong>{item.name}</strong>
                      <small>{item.url}</small>
                      <div className="cms-card-actions">
                        <button className="cms-outline-button" type="button" onClick={() => copyMediaUrl(item.url)}>
                          Copy URL
                        </button>
                        <button className="cms-danger-button" type="button" onClick={() => removeMedia(item)}>
                          Remove
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
                {draft.media.length === 0 && (
                  <div className="cms-empty-state">
                    No uploaded images yet. Upload a photo above or directly inside Profile, Projects, Ventures, or Experience.
                  </div>
                )}
                <div className="cms-form-footer">
                  <span>Uploaded images are stored directly in your PostgreSQL database.</span>
                  <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                    {saving ? "Saving…" : "Save media draft"}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === "certificates" && (
            <>
              <SectionHeader
                eyebrow="CREDENTIALS & CERTIFICATIONS"
                title="Sertifikat"
                description="Upload file sertifikat (gambar PNG/JPG/WEBP atau PDF) dan kelola kredensial yang ingin ditampilkan di portofolio publik."
                action={
                  <button className="cms-primary-button" type="button" onClick={addCertificate}>
                    ＋ Tambah sertifikat
                  </button>
                }
              />

              {certificatesList.length === 0 ? (
                <div className="cms-card">
                  <div className="cms-empty-state">
                    Belum ada sertifikat. Klik <strong>＋ Tambah sertifikat</strong> di kanan atas untuk mengunggah sertifikat pertama Anda (gambar atau PDF).
                  </div>
                </div>
              ) : (
                <div className="cms-editor-layout">
                  <div className="cms-item-list">
                    {certificatesList.map((cert) => (
                      <button
                        key={cert.id}
                        type="button"
                        className={`cms-item-button ${selectedCertificate?.id === cert.id ? "active" : ""}`}
                        onClick={() => setSelectedCertificateId(cert.id)}
                      >
                        <div>
                          <strong>{cert.title || "Untitled certificate"}</strong>
                          <small>
                            {cert.issuer} · {cert.date}
                          </small>
                        </div>
                        <span className={`cms-pill ${cert.published !== false ? "live" : ""}`}>
                          {cert.published !== false ? "Live" : "Draft"}
                        </span>
                      </button>
                    ))}
                  </div>

                  {selectedCertificate && (
                    <div className="cms-card cms-editor-card">
                      <div className="cms-card-heading">
                        <div>
                          <div className="cms-eyebrow">EDIT SERTIFIKAT</div>
                          <h2>{selectedCertificate.title || "Sertifikat"}</h2>
                        </div>
                        <StatusToggle
                          value={selectedCertificate.published !== false}
                          onChange={(value) => updateCertificate(selectedCertificate.id, { published: value })}
                        />
                      </div>

                      <div className="cms-form-grid">
                        <Field
                          label="Judul sertifikat"
                          value={selectedCertificate.title}
                          placeholder="Contoh: AWS Certified Cloud Practitioner"
                          onChange={(value) => updateCertificate(selectedCertificate.id, { title: value })}
                        />
                        <Field
                          label="Penerbit / Lembaga"
                          value={selectedCertificate.issuer}
                          placeholder="Contoh: Dicoding, Coursera, BNSP, Google"
                          onChange={(value) => updateCertificate(selectedCertificate.id, { issuer: value })}
                        />
                        <Field
                          label="Tanggal / Tahun terbit"
                          value={selectedCertificate.date}
                          placeholder="Contoh: Nov 2025 atau 2026"
                          onChange={(value) => updateCertificate(selectedCertificate.id, { date: value })}
                        />
                        <Field
                          label="ID Kredensial (opsional)"
                          value={selectedCertificate.credentialId ?? ""}
                          placeholder="Contoh: CERT-2026-8812"
                          onChange={(value) => updateCertificate(selectedCertificate.id, { credentialId: value })}
                        />
                        <div className="cms-field-full">
                          <Field
                            label="Link verifikasi kredensial (opsional)"
                            type="url"
                            value={selectedCertificate.credentialUrl ?? ""}
                            placeholder="https://..."
                            onChange={(value) => updateCertificate(selectedCertificate.id, { credentialUrl: value })}
                          />
                        </div>
                        <div className="cms-field-full">
                          <CertificateFilePicker
                            fileUrl={selectedCertificate.fileUrl ?? ""}
                            fileType={selectedCertificate.fileType ?? "image"}
                            title={selectedCertificate.title}
                            onChange={(fileUrl, fileType) => updateCertificate(selectedCertificate.id, { fileUrl, fileType })}
                          />
                        </div>
                      </div>

                      <div className="cms-form-footer">
                        <button
                          type="button"
                          className="cms-danger-button"
                          onClick={() => removeCertificate(selectedCertificate.id)}
                        >
                          Hapus sertifikat
                        </button>
                        <button className="cms-primary-button" onClick={saveDraft} disabled={saving}>
                          {saving ? "Menyimpan…" : "Simpan draft sertifikat"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "documents" && (
            <>
              <SectionHeader
                eyebrow="PRIVATE DOCUMENT VAULT"
                title="Dokumen Pribadi, Kerja & Kuliah"
                description="Simpan dan kelola dokumen penting seperti Ijazah, KTP, KK, kontrak kerja, KRS/KHS, tugas kuliah, serta arsip lainnya secara aman di brankas privat admin."
              />
              <DocumentVault />
            </>
          )}
        </div>
      </section>
    </main>
  );
}

function MediaAdder({ onAdd }: { onAdd: (item: MediaItem) => void }) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [uploading, setUploading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!name.trim() || !alt.trim()) {
      setError("Asset name and alt text are required.");
      return;
    }
    setUploading(true);
    try {
      if (file) {
        if (!["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif"].includes(file.type))
          throw new Error("Choose a PNG, JPG, WEBP, AVIF, or GIF image.");
        if (file.size > 5 * 1024 * 1024) throw new Error("Image size must be 5 MB or less.");
        const body = new FormData();
        body.append("file", file);
        body.append("name", name.trim());
        body.append("alt", alt.trim());
        const uploadResponse = await fetch("/api/admin/media", { method: "POST", body });
        const uploaded = (await uploadResponse.json()) as { id?: string; name?: string; alt?: string; url?: string; error?: string };
        if (!uploadResponse.ok || !uploaded.id || !uploaded.url) {
          throw new Error(uploaded.error || "Unable to upload image to database.");
        }
        onAdd({ id: uploaded.id, name: uploaded.name ?? name.trim(), url: uploaded.url, alt: uploaded.alt ?? alt.trim() });
      } else {
        const trimmedUrl = url.trim();
        if (/^\/(?:api\/media|images)\/[a-zA-Z0-9._-]{1,120}$/.test(trimmedUrl)) {
          onAdd({ id: `media-${Date.now()}`, name: name.trim(), url: trimmedUrl, alt: alt.trim() });
        } else {
          const parsed = new URL(trimmedUrl);
          if (parsed.protocol !== "https:" && parsed.protocol !== "http:")
            throw new Error("Use a valid HTTP, HTTPS, or /api/media/ image URL.");
          onAdd({ id: `media-${Date.now()}`, name: name.trim(), url: parsed.toString(), alt: alt.trim() });
        }
      }
      setName("");
      setUrl("");
      setAlt("");
      setFile(null);
      const fileInput = document.getElementById("cms-media-file") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to add image.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <form className="cms-media-adder" onSubmit={submit}>
      <Field label="Asset name" value={name} onChange={setName} placeholder="Project cover" />
      <Field label="External image URL (optional)" value={url} onChange={setUrl} placeholder="https://..." />
      <Field label="Alt text" value={alt} onChange={setAlt} placeholder="Describe the image" />
      <label className="cms-field cms-upload-field">
        <span>Upload image to database (max 5 MB)</span>
        <input
          id="cms-media-file"
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif,image/gif"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>
      <button className="cms-outline-button" type="submit" disabled={uploading || !name.trim() || !alt.trim() || (!file && !url.trim())}>
        {uploading ? "Uploading…" : file ? "Upload to database ＋" : "Add URL to library ＋"}
      </button>
      {error && <p className="cms-error">{error}</p>}
    </form>
  );
}

function CertificateFilePicker({
  fileUrl,
  fileType,
  title,
  onChange,
}: {
  fileUrl: string;
  fileType: "image" | "pdf";
  title: string;
  onChange: (url: string, type: "image" | "pdf") => void;
}) {
  const inputId = useId();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");

  async function handleFileChange(file: File | undefined) {
    if (!file) return;
    setUploadError("");
    const allowed = ["image/png", "image/jpeg", "image/webp", "image/avif", "image/gif", "application/pdf"];
    if (!allowed.includes(file.type)) {
      setUploadError("Format sertifikat harus PNG, JPG, WEBP, AVIF, GIF, atau PDF.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("Ukuran file sertifikat maksimal 10 MB.");
      return;
    }
    setUploading(true);
    try {
      const cleanName = file.name.replace(/\.[^.]+$/, "").slice(0, 80) || title || "Sertifikat";
      const body = new FormData();
      body.append("file", file);
      body.append("name", `Certificate — ${cleanName}`);
      body.append("alt", `${title || cleanName} certificate`);
      const res = await fetch("/api/admin/media", { method: "POST", body });
      const uploaded = (await res.json()) as { id?: string; url?: string; error?: string };
      if (!res.ok || !uploaded.url) {
        throw new Error(uploaded.error || "Gagal mengunggah sertifikat.");
      }
      onChange(uploaded.url, file.type === "application/pdf" ? "pdf" : "image");
    } catch (caught) {
      setUploadError(caught instanceof Error ? caught.message : "Gagal mengunggah sertifikat.");
    } finally {
      setUploading(false);
      const el = document.getElementById(inputId) as HTMLInputElement | null;
      if (el) el.value = "";
    }
  }

  return (
    <div className="cms-image-picker">
      <div className="cms-image-picker-head">
        <span>File sertifikat (Gambar atau PDF)</span>
        <small>Upload langsung dari perangkat Anda (maks 10 MB, tersimpan di PostgreSQL)</small>
      </div>
      <div className="cms-image-picker-body">
        <div className="cms-image-preview">
          {fileUrl ? (
            fileType === "pdf" ? (
              <span className="cms-cert-pdf-badge">PDF</span>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={fileUrl} alt={title || "Certificate"} />
            )
          ) : (
            <span>No file</span>
          )}
        </div>
        <div className="cms-image-controls">
          <div className="cms-image-buttons">
            <label className="cms-outline-button cms-upload-btn" htmlFor={inputId}>
              {uploading ? "Mengunggah…" : "Upload sertifikat (IMG / PDF)"}
            </label>
            <input
              id={inputId}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/avif,image/gif,application/pdf"
              style={{ display: "none" }}
              disabled={uploading}
              onChange={(e) => handleFileChange(e.target.files?.[0])}
            />
            {fileUrl && (
              <>
                <a href={fileUrl} target="_blank" rel="noreferrer" className="cms-outline-button cms-upload-btn">
                  Lihat file ↗
                </a>
                <button type="button" className="cms-danger-button" onClick={() => onChange("", "image")}>
                  Hapus file
                </button>
              </>
            )}
          </div>
          <input
            type="text"
            className="cms-inline-url"
            value={fileUrl}
            onChange={(e) => onChange(e.target.value, e.target.value.toLowerCase().endsWith(".pdf") ? "pdf" : fileType)}
            placeholder="Atau tempel URL file sertifikat (/api/media/... atau https://...)"
            aria-label="Certificate file URL"
          />
          {uploadError && <p className="cms-error">{uploadError}</p>}
        </div>
      </div>
    </div>
  );
}
