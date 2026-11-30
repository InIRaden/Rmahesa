export const profile = {
  name: "Raden Mahesa",
  brand: "MAHESA",
  role: "Digital Visionary & Product Builder",
  location: "Indonesia",
  email: "iniradenmahesa8@gmail.com", // Add a verified contact email before enabling form delivery.
  whatsapp: "", // Add WhatsApp / phone number when available (e.g. +62 812-3456-7890).
  linkedin: "https://id.linkedin.com/in/r-arya-mucharom-dwi-mahesa",
  github: "", // Add the real profile URL when available.
  philosophy: "Think Beyond Possibilities. Build Beyond Boundaries.",
};

export type ProjectCategory = "All" | "Product" | "Engineering" | "Business";

export const projects = [
  {
    id: "atlas",
    number: "01",
    title: "Atlas Makananku",
    category: "Product" as const,
    role: "Frontend & Backend Development",
    description:
      "A web-based experience that helps estimate adult food portions in Indonesia, developed in a collaboration context involving BRIN and UPI.",
    stack: ["Next.js", "TypeScript", "Go", "PostgreSQL"],
    outcome: "A practical digital tool built around Indonesian food portion data.",
    visual: "atlas",
  },
  {
    id: "readonly",
    number: "02",
    title: "ReadOnly",
    category: "Engineering" as const,
    role: "Frontend Engineering",
    description:
      "A library management application focused on clear administrative workflows for books, genres, and loan management.",
    stack: ["SolidJS", "TypeScript", "Vite", "TanStack Query"],
    outcome: "An interface-led implementation built around documented API contracts.",
    visual: "readonly",
  },
  {
    id: "mock-data",
    number: "03",
    title: "Mock Data Generator",
    category: "Engineering" as const,
    role: "Backend Engineering",
    description:
      "A developer-focused tool for creating structured mock datasets with an emphasis on reliable API behavior and data validation.",
    stack: ["TypeScript", "Node.js", "PostgreSQL", "API"],
    outcome: "Backend workflows designed for predictable, repeatable data generation.",
    visual: "mock",
  },
  {
    id: "mpu",
    number: "04",
    title: "PT Mahesa Pilar Utama",
    category: "Business" as const,
    role: "Digital Product & Business Systems",
    description:
      "A digital presence for an engineering and infrastructure business working across electrical installation and related services.",
    stack: ["Next.js", "Prisma", "Neon", "PostgreSQL"],
    outcome: "A business-facing digital foundation with room to grow alongside operations.",
    visual: "mpu",
  },
  {
    id: "noc",
    number: "05",
    title: "NOC Command Center",
    category: "Product" as const,
    role: "Dashboard & Interface Development",
    description:
      "An operational monitoring dashboard concept focused on presenting important information in a clear, actionable workspace.",
    stack: ["Dashboard", "Monitoring", "UI/UX"],
    outcome: "A command-center style experience for operational visibility.",
    visual: "noc",
  },
  {
    id: "baletani",
    number: "06",
    title: "BaleTani",
    category: "Product" as const,
    role: "Digital Product Development",
    description:
      "A digital product initiative exploring how technology can support practical needs in the agriculture ecosystem.",
    stack: ["Product Thinking", "Web", "UI/UX"],
    outcome: "A product exploration grounded in real-world use cases.",
    visual: "baletani",
  },
  {
    id: "vyl",
    number: "07",
    title: "Vyl Bouquet",
    category: "Business" as const,
    role: "Website Development",
    description:
      "A digital business website project designed to present a brand and its offerings through a focused online experience.",
    stack: ["Web Development", "UI/UX", "Responsive Design"],
    outcome: "A brand-focused digital storefront experience.",
    visual: "vyl",
  },
];

export const ventures = [
  {
    code: "VENTURE / 01",
    name: "PT Mahesa Pilar Utama",
    category: "Engineering · Infrastructure",
    description:
      "An engineering and infrastructure business focused on electrical installation and related service opportunities. The digital direction connects business presence with more structured operational workflows.",
    focus: ["Electrical installation", "Infrastructure", "Business development"],
    mark: "MPU",
  },
  {
    code: "VENTURE / 02",
    name: "Ayam Rempah Mahes",
    category: "Food & Beverage",
    description:
      "A food business initiative with an interest in making day-to-day operations more measurable through point-of-sale, inventory, and accounting workflows.",
    focus: ["Business operations", "POS & accounting", "Inventory workflows"],
    mark: "ARM",
  },
];

export const skills = [
  { group: "Software Engineering", items: ["Frontend Engineering", "Backend Development", "Fullstack Development", "REST API", "Database Design"] },
  { group: "Technology Stack", items: ["Next.js", "TypeScript", "React", "SolidJS", "Node.js", "Go", "Laravel"] },
  { group: "Data & Infrastructure", items: ["PostgreSQL", "MySQL", "Prisma", "Neon", "Supabase", "Vercel", "Cloudflare", "Docker"] },
  { group: "Business & Product", items: ["Product Thinking", "Business Development", "Operational Systems", "UI/UX Collaboration", "Process Improvement"] },
  { group: "Tools & Automation", items: ["Git & GitHub", "Figma", "n8n", "Make", "Zapier", "AI-assisted Development"] },
];

export const journey = [
  {
    date: "2026",
    title: "Software Engineering Internship",
    organization: "PT YukMari Project Indonesia (Fundunity)",
    description: "Contributed to software development work in a professional team environment.",
    type: "Experience",
  },
  {
    date: "2023 — Present",
    title: "Rekayasa Perangkat Lunak",
    organization: "Universitas Pendidikan Indonesia",
    description: "Building a foundation in software engineering, systems thinking, and digital product development.",
    type: "Education",
  },
  {
    date: "Ongoing",
    title: "Technology & Business Initiatives",
    organization: "Independent Projects & Ventures",
    description: "Exploring the relationship between software, business operations, and opportunities to create useful products.",
    type: "Exploration",
  },
];

export type CertificateItem = {
  id: string;
  title: string;
  issuer: string;
  date: string;
  credentialId?: string;
  credentialUrl?: string;
  fileUrl?: string;
  fileType?: "image" | "pdf";
  published?: boolean;
};

export type StoredAtsCv = {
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

export type PortfolioContent = {
  profile: typeof profile & {
    education: string;
    fieldOfStudy: string;
    gpa: string;
    logoUrl?: string;
    heroImageUrl?: string;
    aboutImageUrl?: string;
  };
  projects: Array<(typeof projects)[number] & { published?: boolean; imageUrl?: string }>;
  ventures: Array<(typeof ventures)[number] & { published?: boolean; imageUrl?: string }>;
  skills: Array<(typeof skills)[number] & { published?: boolean }>;
  journey: Array<(typeof journey)[number] & { published?: boolean; imageUrl?: string }>;
  certificates: CertificateItem[];
  atsCv?: StoredAtsCv | null;
  site: {
    heroGreeting: string;
    heroTitleLine1: string;
    heroTitleLine2: string;
    heroTitleLine3: string;
    heroDescription: string;
    aboutLead: string;
    aboutParagraph1: string;
    aboutParagraph2: string;
    futureTitleLine1: string;
    futureTitleLine2: string;
    futureTitleLine3: string;
    futureDescription: string;
    contactDescription: string;
    metaTitle: string;
    metaDescription: string;
  };
  media: Array<{ id: string; name: string; url: string; alt: string; publicId?: string }>;
};

export const initialContent: PortfolioContent = {
  profile: {
    ...profile,
    education: "Universitas Pendidikan Indonesia",
    fieldOfStudy: "Software Engineering",
    gpa: "3.68 / 4.00",
    logoUrl: "/images/logo-rm.jpg",
    heroImageUrl: "/images/hero-portrait.jpg",
    aboutImageUrl: "/images/about-portrait.jpg",
  },
  projects: projects.map((project) => ({ ...project, published: true })),
  ventures: ventures.map((venture) => ({ ...venture, published: true })),
  skills: skills.map((skill) => ({ ...skill, published: true })),
  journey: journey.map((item) => ({ ...item, published: true })),
  certificates: [],
  site: {
    heroGreeting: "Hello, I'm",
    heroTitleLine1: "Think beyond",
    heroTitleLine2: "possibilities.",
    heroTitleLine3: "Build what's next",
    heroDescription: "A Digital Visionary & Product Builder exploring the intersection of technology, business, and innovation.",
    aboutLead: "I see technology as a way to create possibilities — and business as a space to turn those possibilities into value.",
    aboutParagraph1: "I'm Raden Mahesa, a Software Engineering student and entrepreneur from Indonesia. My interests move between building software, understanding business operations, and exploring ideas that can become useful products.",
    aboutParagraph2: "I enjoy connecting the dots: understanding a problem, thinking through the system behind it, and shaping a solution that works for people in the real world.",
    futureTitleLine1: "The next idea",
    futureTitleLine2: "could change",
    futureTitleLine3: "everything.",
    futureDescription: "I believe the most interesting opportunities exist where different disciplines meet. I want to keep learning, keep building, and create things that have a meaningful impact.",
    contactDescription: "Have an idea, a challenge, or an opportunity worth exploring? I'd be glad to hear what you're thinking.",
    metaTitle: "Raden Mahesa — Digital Visionary & Product Builder",
    metaDescription: "The personal portfolio of Raden Mahesa — exploring the intersection of technology, business, and innovation.",
  },
  media: [],
};
