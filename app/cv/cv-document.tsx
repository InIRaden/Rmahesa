"use client";

import { downloadAtsCvWord, type AtsCvData } from "@/lib/cv-export";

export default function CvDocument({ cv }: { cv: AtsCvData }) {
  const contactParts = [
    cv.location,
    cv.phone,
    cv.email,
    cv.linkedin?.replace(/^https?:\/\/(www\.)?/, ""),
    cv.github?.replace(/^https?:\/\/(www\.)?/, ""),
    cv.portfolioUrl?.replace(/^https?:\/\/(www\.)?/, ""),
  ].filter(Boolean);

  return (
    <div className="cv-page-shell">
      <div className="cv-toolbar no-print">
        <a href="/" className="cv-toolbar-back">
          ← Kembali ke Portofolio
        </a>
        <div className="cv-toolbar-actions">
          <button type="button" className="cv-btn cv-btn-primary" onClick={() => window.print()}>
            Download PDF (ATS)
          </button>
          <button type="button" className="cv-btn cv-btn-outline" onClick={() => downloadAtsCvWord(cv)}>
            Download Word (.doc)
          </button>
        </div>
      </div>

      <article className="cv-sheet" aria-label={`CV ATS ${cv.fullName}`}>
        <header className="cv-sheet-header">
          <h1>{cv.fullName}</h1>
          <p className="cv-sheet-headline">{cv.headline}</p>
          <p className="cv-sheet-contact">{contactParts.join("  |  ")}</p>
        </header>

        {cv.summary && (
          <section className="cv-section">
            <h2>Professional Summary</h2>
            <p className="cv-summary">{cv.summary}</p>
          </section>
        )}

        {cv.experience.length > 0 && (
          <section className="cv-section">
            <h2>Work &amp; Leadership Experience</h2>
            {cv.experience.map((item, idx) => (
              <div className="cv-entry" key={`${item.role}-${idx}`}>
                <div className="cv-entry-row">
                  <strong>{item.role}</strong>
                  <span>{item.period}</span>
                </div>
                <div className="cv-entry-sub">
                  {item.organization}
                  {item.location ? ` · ${item.location}` : ""}
                </div>
                {item.bullets.length > 0 && (
                  <ul>
                    {item.bullets.map((bullet, bIdx) => (
                      <li key={bIdx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {cv.projects.length > 0 && (
          <section className="cv-section">
            <h2>Selected Projects</h2>
            {cv.projects.map((proj, idx) => (
              <div className="cv-entry" key={`${proj.name}-${idx}`}>
                <div className="cv-entry-row">
                  <strong>
                    {proj.name} — {proj.role}
                  </strong>
                  {proj.period && <span>{proj.period}</span>}
                </div>
                {proj.stack.length > 0 && (
                  <div className="cv-entry-sub">Tech Stack: {proj.stack.join(", ")}</div>
                )}
                {proj.bullets.length > 0 && (
                  <ul>
                    {proj.bullets.map((bullet, bIdx) => (
                      <li key={bIdx}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {cv.education.length > 0 && (
          <section className="cv-section">
            <h2>Education</h2>
            {cv.education.map((edu, idx) => (
              <div className="cv-entry" key={`${edu.institution}-${idx}`}>
                <div className="cv-entry-row">
                  <strong>{edu.institution}</strong>
                  <span>{edu.period}</span>
                </div>
                <div className="cv-entry-sub">
                  {edu.degree}
                  {edu.gpa ? ` · GPA: ${edu.gpa}` : ""}
                </div>
                {edu.highlights && edu.highlights.length > 0 && (
                  <ul>
                    {edu.highlights.map((h, hIdx) => (
                      <li key={hIdx}>{h}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </section>
        )}

        {cv.skills.length > 0 && (
          <section className="cv-section">
            <h2>Technical &amp; Core Skills</h2>
            {cv.skills.map((skill, idx) => (
              <p className="cv-skill-line" key={`${skill.category}-${idx}`}>
                <strong>{skill.category}:</strong> {skill.items.join(", ")}
              </p>
            ))}
          </section>
        )}

        {cv.certifications && cv.certifications.length > 0 && (
          <section className="cv-section">
            <h2>Certifications</h2>
            {cv.certifications.map((cert, idx) => (
              <div className="cv-entry-row cv-cert-row" key={`${cert.title}-${idx}`}>
                <span>
                  <strong>{cert.title}</strong> — {cert.issuer}
                </span>
                <span>{cert.date}</span>
              </div>
            ))}
          </section>
        )}

        {cv.languages && cv.languages.length > 0 && (
          <section className="cv-section">
            <h2>Languages</h2>
            <p className="cv-skill-line">{cv.languages.join(" · ")}</p>
          </section>
        )}
      </article>
    </div>
  );
}
