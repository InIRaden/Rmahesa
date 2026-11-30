"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent, MouseEvent } from "react";
import type { PortfolioContent, ProjectCategory } from "@/src/content";
import PublicAiWidget from "./public-ai-widget";

type Project = PortfolioContent["projects"][number];

const navItems = [
  ["Home", "home", "/"],
  ["Skills", "capabilities", "/skills"],
  ["About", "about", "/about"],
  ["Portfolio", "works", "/portfolio"],
  ["Ventures", "ventures", "/ventures"],
  ["Journey", "journey", "/journey"],
  ["Contact", "contact", "/contact"],
] as const;

type SectionId = (typeof navItems)[number][1];

const sectionToPath: Record<SectionId, string> = {
  home: "/",
  capabilities: "/skills",
  about: "/about",
  works: "/portfolio",
  ventures: "/ventures",
  journey: "/journey",
  contact: "/contact",
};

const pathToSection: Record<string, SectionId> = {
  "/": "home",
  "/home": "home",
  "/skills": "capabilities",
  "/capabilities": "capabilities",
  "/about": "about",
  "/portfolio": "works",
  "/works": "works",
  "/ventures": "ventures",
  "/journey": "journey",
  "/contact": "contact",
};

function resolveSectionFromHash(hash: string): SectionId | null {
  const cleaned = hash.replace(/^#\/?/, "").trim().toLowerCase();
  if (!cleaned) return null;
  return pathToSection[`/${cleaned}`] ?? null;
}

function buildWhatsAppHref(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
}

function formatSocialDisplay(url: string, fallback: string): string {
  if (!url.trim()) return fallback;
  try {
    const parsed = new URL(url);
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.hostname.replace(/^www\./, "")}${cleanPath}`;
  } catch {
    return url.trim();
  }
}

function ArrowRight({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ExternalArrowIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M7 17 17 7m0 0H9m8 0v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DownloadIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 4v11m0 0-4-4m4 4 4-4M5 19h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MailIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" strokeWidth="1.7" />
      <path d="m4 7 8 6 8-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function WhatsAppIcon({ size = 17 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" aria-hidden="true">
      <path
        d="M20 11.5a8 8 0 0 1-11.8 7.04L4 20l1.52-3.98A8 8 0 1 1 20 11.5Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.4 9.2c.2-.45.42-.46.63-.47h.54c.18 0 .44.07.67.55.23.48.77 1.65.84 1.77.07.12.11.27.02.43-.09.16-.14.27-.27.41-.14.15-.29.33-.41.44-.14.13-.28.27-.12.53.16.26.72 1.18 1.54 1.91 1.06.94 1.95 1.24 2.22 1.38.27.14.43.12.59-.07.16-.18.68-.79.86-1.06.18-.27.36-.23.61-.14.25.09 1.58.75 1.85.88.27.14.45.2.52.32.07.12.07.68-.16 1.34-.23.66-1.36 1.27-1.9 1.34-.48.07-1.1.1-1.78-.12-.41-.13-.95-.31-1.63-.61-2.86-1.24-4.73-4.13-4.87-4.32-.14-.19-1.16-1.54-1.16-2.94 0-1.4.73-2.09.99-2.37Z"
        fill="currentColor"
      />
    </svg>
  );
}

function CopyIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="m5 12.5 4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="3.8" stroke="currentColor" strokeWidth="1.7" />
      <path d="M12 2.5v2m0 15v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2.5 12h2m15 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <path d="M20.2 15.1A8.5 8.5 0 0 1 8.9 3.8 8.6 8.6 0 1 0 20.2 15.1Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return open ? (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="19" height="19" fill="none" aria-hidden="true">
      <path d="M4 7.5h16M4 12h16M4 16.5h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function LinkedInIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <path d="M6.5 9.5v8M6.5 6.5v.01M10.5 17.5v-4.6c0-1.9 1.2-3.4 3.1-3.4s2.9 1.3 2.9 3.4v4.6M10.5 9.5v8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
      <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SkillIcon({ index }: { index: number }) {
  const icons = [
    <svg key="0" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="m8 8-4 4 4 4m8-8 4 4-4 4m-2-10-4 12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
    <svg key="1" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.8" /><path d="M3.5 9.5h17M9 14h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>,
    <svg key="2" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><ellipse cx="12" cy="6.5" rx="7.5" ry="3" stroke="currentColor" strokeWidth="1.8" /><path d="M4.5 6.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5M4.5 11.5v5c0 1.66 3.36 3 7.5 3s7.5-1.34 7.5-3v-5" stroke="currentColor" strokeWidth="1.8" /></svg>,
    <svg key="3" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M4 17 9.5 11.5 13 15l7-8M16 7h4v4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>,
    <svg key="4" viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true"><path d="M12 3v3m0 12v3M3 12h3m12 0h3m-3.6-5.4-2.1 2.1m-6.6 6.6-2.1 2.1m0-10.8 2.1 2.1m6.6 6.6 2.1 2.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /><circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" /></svg>,
  ];
  return icons[index % icons.length];
}

const filters: ProjectCategory[] = ["All", "Product", "Engineering", "Business"];

export default function PortfolioClient({ content, preview = false }: { content: PortfolioContent; preview?: boolean }) {
  const { journey, profile, projects, skills, ventures, site } = content;
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>("home");
  const [isScrolled, setIsScrolled] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [expandedSkills, setExpandedSkills] = useState<Record<string, boolean>>({});
  const [copiedContact, setCopiedContact] = useState<"whatsapp" | "email" | null>(null);
  const [activeFilter, setActiveFilter] = useState<ProjectCategory>("All");
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [formNotice, setFormNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [sendingContact, setSendingContact] = useState(false);
  const [currentYear, setCurrentYear] = useState("2026");

  const headerRef = useRef<HTMLDivElement | null>(null);
  const manualScrollLockUntilRef = useRef(0);
  const activeSectionRef = useRef<SectionId>("home");

  useEffect(() => {
    activeSectionRef.current = activeSection;
  }, [activeSection]);

  useEffect(() => {
    const savedTheme = window.localStorage.getItem("mahesa-theme-v2");
    if (savedTheme === "dark" || savedTheme === "light") setTheme(savedTheme);
    setCurrentYear(String(new Date().getFullYear()));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("mahesa-theme-v2", theme);
  }, [theme]);

  const scrollToSectionElement = useCallback((sectionId: SectionId, behavior: ScrollBehavior = "smooth") => {
    if (sectionId === "home") {
      window.scrollTo({ top: 0, behavior });
      return;
    }
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior, block: "start" });
    }
  }, []);

  const syncCleanUrl = useCallback(
    (sectionId: SectionId, mode: "push" | "replace") => {
      if (preview) return;
      const targetPath = sectionToPath[sectionId];
      if (window.location.pathname === targetPath && !window.location.hash) return;
      if (mode === "push") {
        window.history.pushState({ section: sectionId }, "", targetPath);
      } else {
        window.history.replaceState({ section: sectionId }, "", targetPath);
      }
    },
    [preview],
  );

  const navigateToSection = useCallback(
    (sectionId: SectionId, event?: MouseEvent<HTMLAnchorElement>) => {
      if (event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
          return;
        }
        event.preventDefault();
      }
      setMenuOpen(false);
      setActiveSection(sectionId);
      manualScrollLockUntilRef.current = Date.now() + 750;
      scrollToSectionElement(sectionId, "smooth");
      syncCleanUrl(sectionId, "push");
    },
    [scrollToSectionElement, syncCleanUrl],
  );

  // Resolve initial clean path or legacy hash URL on mount & handle browser Back/Forward
  useEffect(() => {
    const hashSection = resolveSectionFromHash(window.location.hash);
    const pathSection = preview ? null : (pathToSection[window.location.pathname.toLowerCase()] ?? null);
    const initialSection = hashSection ?? pathSection;

    if (initialSection) {
      setActiveSection(initialSection);
      if (initialSection !== "home") {
        manualScrollLockUntilRef.current = Date.now() + 700;
        window.requestAnimationFrame(() => {
          scrollToSectionElement(initialSection, "auto");
        });
      }
      if (!preview && (hashSection || window.location.hash)) {
        syncCleanUrl(initialSection, "replace");
      }
    }

    const onPopState = () => {
      if (preview) return;
      const nextSection = pathToSection[window.location.pathname.toLowerCase()] ?? "home";
      setActiveSection(nextSection);
      manualScrollLockUntilRef.current = Date.now() + 750;
      scrollToSectionElement(nextSection, "smooth");
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [preview, scrollToSectionElement, syncCleanUrl]);

  // Scroll-spy, sticky header elevation, and reading progress bar
  useEffect(() => {
    let rafId = 0;

    const updateScrollState = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      setIsScrolled(scrollY > 16);

      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setScrollProgress(Math.min(100, Math.max(0, (scrollY / maxScroll) * 100)));

      if (Date.now() < manualScrollLockUntilRef.current) return;

      let detected: SectionId = "home";
      if (scrollY < 80) {
        detected = "home";
      } else if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 48) {
        detected = "contact";
      } else {
        const activationOffset = 148;
        for (const [, id] of navItems) {
          const element = document.getElementById(id);
          if (!element) continue;
          const rect = element.getBoundingClientRect();
          if (rect.top <= activationOffset) {
            detected = id;
          }
        }
      }

      if (detected !== activeSectionRef.current) {
        setActiveSection(detected);
        syncCleanUrl(detected, "replace");
      }
    };

    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateScrollState);
    };

    updateScrollState();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [syncCleanUrl]);

  // Close mobile menu on Escape, outside click, or desktop resize
  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onResize = () => {
      if (window.innerWidth > 860) setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!selectedProject) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedProject(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [selectedProject]);

  function toggleSkillGroup(group: string) {
    setExpandedSkills((prev) => ({
      ...prev,
      [group]: !prev[group],
    }));
  }

  async function handleCopyContact(kind: "whatsapp" | "email", value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedContact(kind);
      window.setTimeout(() => {
        setCopiedContact((current) => (current === kind ? null : current));
      }, 2000);
    } catch {
      // Fallback ignored if clipboard permission is blocked
    }
  }

  function focusContactForm() {
    const input = document.getElementById("contact-name") as HTMLInputElement | null;
    if (input) {
      input.focus({ preventScroll: false });
    }
  }

  const publicProjects = useMemo(
    () => (preview ? projects : projects.filter((project) => project.published !== false)),
    [preview, projects],
  );

  const visibleProjects = useMemo(
    () => (activeFilter === "All" ? publicProjects : publicProjects.filter((project) => project.category === activeFilter)),
    [activeFilter, publicProjects],
  );

  const visibleVentures = useMemo(
    () => ventures.filter((venture) => preview || venture.published !== false),
    [preview, ventures],
  );

  const visibleSkills = useMemo(
    () => skills.filter((skill) => preview || skill.published !== false),
    [preview, skills],
  );

  const visibleJourney = useMemo(
    () => journey.filter((item) => preview || item.published !== false),
    [preview, journey],
  );

  const visibleCertificates = useMemo(
    () => (content.certificates ?? []).filter((cert) => preview || cert.published !== false),
    [preview, content.certificates],
  );

  const nameParts = profile.name.trim().split(/\s+/);
  const firstName = nameParts[0] ?? profile.name;
  const lastName = nameParts.slice(1).join(" ");
  const logoSrc = profile.logoUrl || "/images/logo-rm.jpg";
  const heroPhotoSrc = profile.heroImageUrl || "/images/hero-portrait.jpg";
  const aboutPhotoSrc = profile.aboutImageUrl || "/images/about-portrait.jpg";

  const whatsappRaw = (profile.whatsapp ?? "").trim();
  const whatsappHref = buildWhatsAppHref(whatsappRaw);
  const linkedinUrl = profile.linkedin.trim();
  const githubUrl = profile.github.trim();
  const emailAddress = profile.email.trim();

  async function handleContactSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity() || sendingContact) return;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    if (!name || !email || !message) {
      setFormError("Please complete all fields before continuing.");
      return;
    }
    setSendingContact(true);
    setFormNotice("");
    setFormError("");
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      const result = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !result.ok) {
        throw new Error(result.error || "Failed to send message.");
      }
      form.reset();
      setFormNotice("Thank you! Your message has been sent directly to Raden Mahesa's email.");
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Unable to send message right now.");
    } finally {
      setSendingContact(false);
    }
  }

  return (
    <main className="portfolio-page">
      {preview && (
        <div className="preview-ribbon">
          DRAFT PREVIEW — Only visible to authenticated administrators <a href="/admin">Return to CMS</a>
        </div>
      )}

      {/* Navigation */}
      <div ref={headerRef} className={`header-wrap ${isScrolled ? "is-scrolled" : ""}`}>
        <div className="scroll-progress-bar" aria-hidden="true">
          <span style={{ width: `${scrollProgress}%` }} />
        </div>
        <header className="site-header">
          <a
            className="brand"
            href={sectionToPath.home}
            onClick={(event) => navigateToSection("home", event)}
            aria-label={`${profile.name}, back to top`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className="brand-logo" src={logoSrc} alt="RM Logo" width={38} height={38} />
            <span className="brand-text">
              <strong>{profile.name}</strong>
              <small>{profile.role}</small>
            </span>
          </a>

          <nav className={`desktop-nav ${menuOpen ? "nav-open" : ""}`} aria-label="Main navigation">
            {navItems.map(([label, id, path]) => (
              <a
                key={id}
                href={path}
                className={activeSection === id ? "nav-active" : undefined}
                aria-current={activeSection === id ? "page" : undefined}
                onClick={(event) => navigateToSection(id, event)}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="icon-button"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
              aria-label={`Switch to ${theme === "light" ? "dark" : "light"} theme`}
              title="Toggle theme"
            >
              {theme === "light" ? <MoonIcon /> : <SunIcon />}
            </button>
            <a
              className="pill-button pill-primary header-cta"
              href={sectionToPath.contact}
              onClick={(event) => navigateToSection("contact", event)}
            >
              Let&apos;s Talk <ArrowRight size={14} />
            </a>
            <button
              type="button"
              className="icon-button mobile-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={menuOpen}
            >
              <MenuIcon open={menuOpen} />
            </button>
          </div>
        </header>
      </div>

      {/* Hero Section */}
      <section className="hero-band" id="home">
        <div className="section-shell hero">
          <div className="hero-copy">
            <span className="kicker">{site.heroGreeting.toUpperCase()}</span>
            <h1>
              {firstName} {lastName && <span className="accent-text">{lastName}</span>}
            </h1>
            <p className="hero-role">{profile.role}</p>
            <p className="hero-description">{site.heroDescription}</p>
            <div className="hero-actions">
              <a
                className="pill-button pill-primary"
                href={sectionToPath.works}
                onClick={(event) => navigateToSection("works", event)}
              >
                View My Work <ArrowRight size={15} />
              </a>
              <a
                className="pill-button pill-outline"
                href={sectionToPath.contact}
                onClick={(event) => navigateToSection("contact", event)}
              >
                Hire Me <MailIcon size={15} />
              </a>
              <a className="pill-button pill-outline" href="/cv">
                Download CV <DownloadIcon size={15} />
              </a>
            </div>
            <div className="hero-socials">
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noreferrer" aria-label="WhatsApp" title={`WhatsApp (${whatsappRaw})`}>
                  <WhatsAppIcon />
                </a>
              )}
              {linkedinUrl && (
                <a href={linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn">
                  <LinkedInIcon />
                </a>
              )}
              {githubUrl && (
                <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
                  <GitHubIcon />
                </a>
              )}
              {emailAddress && (
                <a href={`mailto:${emailAddress}`} aria-label="Email" title={emailAddress}>
                  <MailIcon size={17} />
                </a>
              )}
              <span className="hero-location">Based in {profile.location}</span>
            </div>
          </div>

          <div className="hero-visual">
            <div className="hero-photo-stage">
              <div className="hero-accent-shape" aria-hidden="true" />
              <div className="hero-photo-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={heroPhotoSrc} alt={profile.name} />
              </div>
              <div className="hero-handnote" aria-hidden="true">
                <span>Building<br />Better<br />Products</span>
                <svg viewBox="0 0 110 14" fill="none">
                  <path d="M3 10.5C32 4 74 2.5 107 6.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
              </div>
            </div>
            <a
              className="scroll-cue"
              href={sectionToPath.capabilities}
              onClick={(event) => navigateToSection("capabilities", event)}
              aria-label="Scroll down to skills"
            >
              <span className="scroll-cue-line" />
              <span>Scroll<br />Down</span>
              <span className="scroll-cue-arrow">↓</span>
            </a>
          </div>
        </div>
      </section>

      {/* Capabilities / Skills Section */}
      <section className="section-band surface-white" id="capabilities">
        <div className="section-shell skills-layout">
          <div className="skills-intro">
            <span className="kicker">MY CAPABILITIES</span>
            <h2>Skills That Bring Ideas to Life</h2>
            <p>
              A practical toolkit across software engineering, product development, and business operations — built to ship real solutions.
            </p>
            <a
              className="pill-button pill-accent-outline"
              href={sectionToPath.journey}
              onClick={(event) => navigateToSection("journey", event)}
            >
              Explore Journey <ArrowRight size={14} />
            </a>
          </div>

          <div className="skills-grid">
            {visibleSkills.map((skill, index) => {
              const isExpanded = Boolean(expandedSkills[skill.group]);
              const hasOverflow = skill.items.length > 5;
              const displayedItems = isExpanded ? skill.items : skill.items.slice(0, 5);
              const remainingCount = skill.items.length - 5;

              return (
                <article className={`skill-card ${isExpanded ? "is-expanded" : ""}`} key={skill.group}>
                  <div className="skill-icon-badge">
                    <SkillIcon index={index} />
                  </div>
                  <h3>{skill.group}</h3>
                  <p className="skill-sub">{skill.items.length} core competencies</p>
                  <div className="skill-chips">
                    {displayedItems.map((item) => (
                      <span key={item} className="skill-chip">
                        {item}
                      </span>
                    ))}
                    {hasOverflow && (
                      <button
                        type="button"
                        className={`chip-more ${isExpanded ? "is-expanded" : ""}`}
                        onClick={() => toggleSkillGroup(skill.group)}
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded
                            ? `Show fewer skills in ${skill.group}`
                            : `Show ${remainingCount} more skills in ${skill.group}`
                        }
                        title={isExpanded ? "Collapse skills" : `Show ${remainingCount} more`}
                      >
                        {isExpanded ? "Show less" : `+${remainingCount}`}
                      </button>
                    )}
                  </div>
                  <div className="skill-bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(96, 76 + skill.items.length * 3)}%` }} />
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* About Me Section */}
      <section className="section-band surface-soft" id="about">
        <div className="section-shell about-layout">
          <div className="about-visual">
            <div className="about-handnote" aria-hidden="true">
              <span>Product<br />Builder</span>
              <svg viewBox="0 0 46 32" fill="none">
                <path d="M5 5c8 12 20 18 35 19m-7-7 8 7-9 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="about-photo-stage">
              <div className="about-accent-shape" aria-hidden="true" />
              <div className="about-photo-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={aboutPhotoSrc} alt={`${profile.name} working on a laptop`} />
              </div>
              <div className="about-floating-card">
                <span className="about-floating-icon" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={logoSrc} alt="" width={28} height={28} />
                </span>
                <div>
                  <strong>{profile.gpa}</strong>
                  <span>{profile.fieldOfStudy} · UPI</span>
                </div>
              </div>
            </div>
          </div>

          <div className="about-copy">
            <div className="dot-pattern" aria-hidden="true" />
            <span className="kicker">ABOUT ME</span>
            <h2>I&apos;m {profile.name}</h2>
            <p className="about-role">{profile.role}</p>
            <p className="about-lead">{site.aboutLead}</p>
            <p className="about-text">{site.aboutParagraph1}</p>
            <p className="about-text">{site.aboutParagraph2}</p>

            <div className="about-stats">
              <div>
                <strong>{publicProjects.length}+</strong>
                <span>Selected Projects</span>
              </div>
              <div>
                <strong>{visibleVentures.length}</strong>
                <span>Active Ventures</span>
              </div>
              <div>
                <strong>{profile.education.split(" ").map((w) => w[0]).join("")}</strong>
                <span>{profile.education}</span>
              </div>
            </div>

            <div className="about-cta-row">
              <a
                className="pill-button pill-primary"
                href={sectionToPath.contact}
                onClick={(event) => navigateToSection("contact", event)}
              >
                Let&apos;s Work Together <ArrowRight size={15} />
              </a>
              <a className="pill-button pill-outline" href="/cv">
                Download CV <DownloadIcon size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Projects Section */}
      <section className="section-band surface-white" id="works">
        <div className="section-shell">
          <div className="section-header-row">
            <div>
              <span className="kicker">MY PORTFOLIO</span>
              <h2>Featured Projects</h2>
              <p className="section-sub">
                A collection of products, platforms, and systems built through engineering and product thinking.
              </p>
            </div>
            <div className="filter-pills" role="group" aria-label="Filter projects">
              {filters.map((filter) => {
                const count =
                  filter === "All"
                    ? publicProjects.length
                    : publicProjects.filter((project) => project.category === filter).length;
                return (
                  <button
                    type="button"
                    key={filter}
                    className={`filter-pill ${activeFilter === filter ? "is-active" : ""}`}
                    onClick={() => setActiveFilter(filter)}
                    aria-pressed={activeFilter === filter}
                  >
                    {filter} <span>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="projects-grid">
            {visibleProjects.map((project) => (
              <button
                type="button"
                className="project-card"
                key={project.id}
                onClick={() => setSelectedProject(project)}
                aria-label={`View details for ${project.title}`}
              >
                <div className={`project-thumb thumb-${project.visual}`}>
                  {project.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img className="project-thumb-img" src={project.imageUrl} alt={project.title} />
                  ) : (
                    <div className="project-thumb-fallback">
                      <span className="project-thumb-badge">{project.category}</span>
                      <strong>{project.title}</strong>
                      <div className="project-thumb-tags">
                        {project.stack.slice(0, 3).map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="project-card-body">
                  <div className="project-card-meta">
                    <h3>{project.title}</h3>
                    <p>{project.category} · {project.role}</p>
                  </div>
                  <span className="project-arrow-circle" aria-hidden="true">
                    <ArrowRight size={15} />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Ventures Section */}
      <section className="section-band surface-soft" id="ventures">
        <div className="section-shell">
          <div className="section-header-row">
            <div>
              <span className="kicker">ENTREPRENEURSHIP</span>
              <h2>Business &amp; Ventures</h2>
              <p className="section-sub">
                Connecting software engineering with real-world operations, infrastructure, and measurable business growth.
              </p>
            </div>
          </div>

          <div className="ventures-grid">
            {visibleVentures.map((venture, index) => (
              <article className="venture-card" key={`${venture.code}-${index}`}>
                <div className="venture-card-top">
                  {venture.imageUrl ? (
                    <div className="venture-thumb">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={venture.imageUrl} alt={venture.name} />
                    </div>
                  ) : (
                    <div className="venture-mark-badge">{venture.mark}</div>
                  )}
                  <span className="venture-category-pill">{venture.category}</span>
                </div>
                <h3>{venture.name}</h3>
                <p>{venture.description}</p>
                <div className="venture-focus-list">
                  {venture.focus.map((item) => (
                    <span key={item}>{item}</span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Journey Section */}
      <section className="section-band surface-white" id="journey">
        <div className="section-shell journey-layout">
          <div className="journey-intro">
            <span className="kicker">EXPERIENCE &amp; EDUCATION</span>
            <h2>An Ongoing Journey</h2>
            <p>{site.futureDescription}</p>
            <div className="journey-philosophy">
              <span>PERSONAL PHILOSOPHY</span>
              <blockquote>&ldquo;{profile.philosophy}&rdquo;</blockquote>
            </div>
          </div>

          <div className="journey-list">
            {visibleJourney.map((item, index) => (
              <article className="journey-item" key={`${item.title}-${index}`}>
                <div className="journey-rail" aria-hidden="true">
                  <span className="journey-dot" />
                  {index < visibleJourney.length - 1 && <span className="journey-line" />}
                </div>
                <div className="journey-card">
                  <div className="journey-card-meta">
                    <span className="journey-type">{item.type}</span>
                    <span className="journey-date">{item.date}</span>
                  </div>
                  <div className="journey-card-row">
                    {item.imageUrl && (
                      <div className="journey-thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={item.imageUrl} alt={item.title} />
                      </div>
                    )}
                    <div className="journey-card-copy">
                      <h3>{item.title}</h3>
                      <h4>{item.organization}</h4>
                      <p>{item.description}</p>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        {visibleCertificates.length > 0 && (
          <div className="section-shell certificates-block">
            <div className="certificates-head">
              <span className="kicker">CERTIFICATIONS</span>
              <h3>Certificates &amp; Credentials</h3>
            </div>
            <div className="certificates-grid">
              {visibleCertificates.map((cert) => (
                <article className="certificate-card" key={cert.id}>
                  <div className="certificate-preview">
                    {cert.fileUrl ? (
                      cert.fileType === "pdf" ? (
                        <div className="certificate-pdf-fallback">
                          <span>PDF</span>
                          <small>Certificate Document</small>
                        </div>
                      ) : (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={cert.fileUrl} alt={cert.title} />
                      )
                    ) : (
                      <div className="certificate-pdf-fallback">
                        <span>CERT</span>
                        <small>{cert.issuer}</small>
                      </div>
                    )}
                  </div>
                  <div className="certificate-body">
                    <span className="certificate-date">{cert.date}</span>
                    <h4>{cert.title}</h4>
                    <p>{cert.issuer}</p>
                    {cert.credentialId && <small className="certificate-id">ID: {cert.credentialId}</small>}
                    <div className="certificate-links">
                      {cert.fileUrl && (
                        <a href={cert.fileUrl} target="_blank" rel="noreferrer" className="certificate-link">
                          View Certificate <ExternalArrowIcon size={13} />
                        </a>
                      )}
                      {cert.credentialUrl && (
                        <a href={cert.credentialUrl} target="_blank" rel="noreferrer" className="certificate-link is-secondary">
                          Verify <ExternalArrowIcon size={13} />
                        </a>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Dark CTA & Contact Banner */}
      <section className="section-band surface-white contact-band" id="contact">
        <div className="section-shell">
          <div className="cta-banner">
            <div className="cta-shape cta-shape-left" aria-hidden="true" />
            <div className="cta-shape cta-shape-right" aria-hidden="true" />

            <div className="cta-copy">
              <span className="kicker kicker-light">LET&apos;S TALK</span>
              <h2>Got a Project in Mind?</h2>
              <p>{site.contactDescription}</p>

              <div className="contact-info-grid" aria-label="Direct contact channels">
                {/* WhatsApp / Phone */}
                <div className={`contact-info-card ${whatsappHref ? "" : "is-placeholder"}`}>
                  {whatsappHref ? (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-main"
                      aria-label={`Chat on WhatsApp ${whatsappRaw}`}
                    >
                      <span className="contact-info-icon is-whatsapp">
                        <WhatsAppIcon size={18} />
                      </span>
                      <span className="contact-info-body">
                        <small>WhatsApp / Phone</small>
                        <strong>{whatsappRaw}</strong>
                      </span>
                    </a>
                  ) : (
                    <button type="button" className="contact-info-main" onClick={focusContactForm}>
                      <span className="contact-info-icon is-whatsapp">
                        <WhatsAppIcon size={18} />
                      </span>
                      <span className="contact-info-body">
                        <small>WhatsApp / Phone</small>
                        <strong>Available upon request</strong>
                      </span>
                    </button>
                  )}
                  {whatsappRaw && (
                    <button
                      type="button"
                      className={`contact-copy-btn ${copiedContact === "whatsapp" ? "is-copied" : ""}`}
                      onClick={() => void handleCopyContact("whatsapp", whatsappRaw)}
                      aria-label="Copy WhatsApp number"
                      title={copiedContact === "whatsapp" ? "Copied!" : "Copy number"}
                    >
                      {copiedContact === "whatsapp" ? <CheckIcon /> : <CopyIcon />}
                    </button>
                  )}
                </div>

                {/* Email */}
                <div className={`contact-info-card ${emailAddress ? "" : "is-placeholder"}`}>
                  {emailAddress ? (
                    <a
                      href={`mailto:${emailAddress}`}
                      className="contact-info-main"
                      aria-label={`Send email to ${emailAddress}`}
                    >
                      <span className="contact-info-icon is-email">
                        <MailIcon size={17} />
                      </span>
                      <span className="contact-info-body">
                        <small>Email</small>
                        <strong>{emailAddress}</strong>
                      </span>
                    </a>
                  ) : (
                    <button type="button" className="contact-info-main" onClick={focusContactForm}>
                      <span className="contact-info-icon is-email">
                        <MailIcon size={17} />
                      </span>
                      <span className="contact-info-body">
                        <small>Email</small>
                        <strong>Send via contact form</strong>
                      </span>
                    </button>
                  )}
                  {emailAddress && (
                    <button
                      type="button"
                      className={`contact-copy-btn ${copiedContact === "email" ? "is-copied" : ""}`}
                      onClick={() => void handleCopyContact("email", emailAddress)}
                      aria-label="Copy email address"
                      title={copiedContact === "email" ? "Copied!" : "Copy email"}
                    >
                      {copiedContact === "email" ? <CheckIcon /> : <CopyIcon />}
                    </button>
                  )}
                </div>

                {/* LinkedIn */}
                <div className={`contact-info-card ${linkedinUrl ? "" : "is-placeholder"}`}>
                  {linkedinUrl ? (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-main"
                      aria-label="Visit LinkedIn profile"
                    >
                      <span className="contact-info-icon is-linkedin">
                        <LinkedInIcon />
                      </span>
                      <span className="contact-info-body">
                        <small>LinkedIn</small>
                        <strong>{formatSocialDisplay(linkedinUrl, "LinkedIn Profile")}</strong>
                      </span>
                      <span className="contact-info-ext" aria-hidden="true">
                        <ExternalArrowIcon />
                      </span>
                    </a>
                  ) : (
                    <button type="button" className="contact-info-main" onClick={focusContactForm}>
                      <span className="contact-info-icon is-linkedin">
                        <LinkedInIcon />
                      </span>
                      <span className="contact-info-body">
                        <small>LinkedIn</small>
                        <strong>Connect via message</strong>
                      </span>
                    </button>
                  )}
                </div>

                {/* GitHub */}
                <div className={`contact-info-card ${githubUrl ? "" : "is-placeholder"}`}>
                  {githubUrl ? (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="contact-info-main"
                      aria-label="Visit GitHub profile"
                    >
                      <span className="contact-info-icon is-github">
                        <GitHubIcon />
                      </span>
                      <span className="contact-info-body">
                        <small>GitHub</small>
                        <strong>{formatSocialDisplay(githubUrl, "GitHub Profile")}</strong>
                      </span>
                      <span className="contact-info-ext" aria-hidden="true">
                        <ExternalArrowIcon />
                      </span>
                    </a>
                  ) : (
                    <button type="button" className="contact-info-main" onClick={focusContactForm}>
                      <span className="contact-info-icon is-github">
                        <GitHubIcon />
                      </span>
                      <span className="contact-info-body">
                        <small>GitHub</small>
                        <strong>Ask for repositories</strong>
                      </span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <form className="contact-form-card" onSubmit={handleContactSubmit}>
              <div className="form-row-2">
                <div className="form-field">
                  <label htmlFor="contact-name">Your name</label>
                  <input id="contact-name" name="name" type="text" placeholder="Raden Mahesa" autoComplete="name" required minLength={2} />
                </div>
                <div className="form-field">
                  <label htmlFor="contact-email">Email address</label>
                  <input id="contact-email" name="email" type="email" placeholder="you@example.com" autoComplete="email" required />
                </div>
              </div>
              <div className="form-field">
                <label htmlFor="contact-message">Project or message</label>
                <textarea id="contact-message" name="message" placeholder="Tell me about what you'd like to build together..." rows={3} required minLength={10} />
              </div>
              <button className="pill-button pill-primary submit-full" type="submit" disabled={sendingContact}>
                {sendingContact ? "Sending…" : <>Send Message <ArrowRight size={15} /></>}
              </button>
              {formNotice && (
                <p className="form-notice" role="status">
                  {formNotice}
                </p>
              )}
              {formError && (
                <p className="form-notice" style={{ color: "#fca5a5" }} role="alert">
                  {formError}
                </p>
              )}
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="site-footer">
        <div className="section-shell">
          <div className="footer-top">
            <a
              className="brand"
              href={sectionToPath.home}
              onClick={(event) => navigateToSection("home", event)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="brand-logo" src={logoSrc} alt="RM Logo" width={36} height={36} />
              <span className="brand-text">
                <strong>{profile.name}</strong>
                <small>{profile.role}</small>
              </span>
            </a>

            <nav className="footer-nav" aria-label="Footer navigation">
              {navItems.slice(0, 6).map(([label, id, path]) => (
                <a
                  key={id}
                  href={path}
                  className={activeSection === id ? "footer-nav-active" : undefined}
                  aria-current={activeSection === id ? "page" : undefined}
                  onClick={(event) => navigateToSection(id, event)}
                >
                  {label}
                </a>
              ))}
            </nav>

            <div className="footer-socials">
              {whatsappHref && (
                <a href={whatsappHref} target="_blank" rel="noreferrer" aria-label="WhatsApp" title={`WhatsApp (${whatsappRaw})`}>
                  <WhatsAppIcon />
                </a>
              )}
              {linkedinUrl && (
                <a href={linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn">
                  <LinkedInIcon />
                </a>
              )}
              {githubUrl && (
                <a href={githubUrl} target="_blank" rel="noreferrer" aria-label="GitHub" title="GitHub">
                  <GitHubIcon />
                </a>
              )}
              {emailAddress && (
                <a href={`mailto:${emailAddress}`} aria-label="Email" title={emailAddress}>
                  <MailIcon size={17} />
                </a>
              )}
              <a
                className="back-top-link"
                href={sectionToPath.home}
                onClick={(event) => navigateToSection("home", event)}
              >
                Top ↑
              </a>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© {currentYear} {profile.name}. All rights reserved.</span>
            <span>Based in {profile.location}</span>
          </div>
        </div>
      </footer>

      {/* Project Detail Modal */}
      {selectedProject && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedProject(null);
          }}
        >
          <section className="project-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button
              type="button"
              className="modal-close"
              onClick={() => setSelectedProject(null)}
              aria-label="Close project details"
            >
              ×
            </button>
            <div className={`modal-visual thumb-${selectedProject.visual}`}>
              {selectedProject.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="modal-cover-img" src={selectedProject.imageUrl} alt={selectedProject.title} />
              ) : (
                <div className="modal-visual-inner">
                  <span className="project-thumb-badge">Project {selectedProject.number}</span>
                  <strong>{selectedProject.title}</strong>
                </div>
              )}
            </div>
            <div className="modal-content">
              <span className="kicker">{selectedProject.category.toUpperCase()}</span>
              <h2 id="modal-title">{selectedProject.title}</h2>
              <p className="modal-desc">{selectedProject.description}</p>
              <div className="modal-detail">
                <span>Role &amp; Contribution</span>
                <p>{selectedProject.role}</p>
              </div>
              <div className="modal-detail">
                <span>Outcome &amp; Direction</span>
                <p>{selectedProject.outcome}</p>
              </div>
              <div className="modal-stack">
                {selectedProject.stack.map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
      {/* Public AI Portfolio Assistant */}
      <PublicAiWidget brandName={profile.name} logoSrc={logoSrc} />
    </main>
  );
}
