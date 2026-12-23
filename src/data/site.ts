// Site-wide copy and the copy for the intro, websites, about and contact sections and the 404 page.
// Services are in services.ts, the work history is in work.ts and the figure captions are in figures.ts.
// Edit wording here, not in the components.

export interface Link {
  label: string;
  href: string;
}

/** A labelled line: mono label on the left, sentence on the right. */
export interface Row {
  label: string;
  text: string;
  /** Makes the text a link (footer only). */
  href?: string;
}

export const site = {
  name: 'Beardmore Development',
  wordmark: 'beardmoreDevelopment()',
  email: 'matthew.beardmore@beardmoredevelopment.com',
  emailButton: 'Email me',
  skipLink: 'Skip to content',
  // Each entry is the id of a section on the home page.
  nav: ['services', 'websites', 'work', 'about', 'contact'],
  /** Describes public/og.png, the picture shown when a link to the site is shared. */
  shareAlt: 'Beardmore Development: Salesforce engineering for the hard parts',
  copyButton: 'Copy address',
  copied: 'Copied',
  copiedLong: 'Email address copied',
  copySelected: 'Address selected',
  copySelectedLong: 'Could not reach the clipboard. The address is selected, ready to copy.',
  // Screen-reader names for the light and dark switch in the header.
  theme: { toDark: 'Switch to the dark theme', toLight: 'Switch to the light theme' },
  contact: {
    availability: 'Available for contract work alongside a full-time role.',
    location: 'UK / Remote',
  },
  titleBlock: [
    { label: 'Project', text: 'Beardmore Development' },
    { label: 'Drawn by', text: 'Matthew Beardmore', href: 'https://matthewbeardmore.com' },
    { label: 'Based', text: 'UK / Remote' },
    // The date of the build, so it is the date of the last change.
    { label: 'Rev', text: new Date().toISOString().slice(0, 10) },
  ] as Row[],
  /** Who trades under the name, e.g. "Beardmore Development is ...". Shown in the footer once it is filled in. */
  legal: '',
  /** Public profiles (LinkedIn, Trailhead), shown in About. An empty list shows nothing. */
  profiles: [] as Link[],
};

// The subject and body each email button starts with. The body asks for the same things as `contact.include`.
export const enquiry = {
  subject: 'Salesforce contract enquiry',
  body: 'The system:\n\n\nThe problem:\n\n\nTimescale:\n\n',
  website: 'Website enquiry',
  websiteBody: 'What the business does:\n\n\nAny site you have now:\n\n\nWhen you need it live:\n\n',
};

export const home = {
  title: 'Contract Salesforce developer, UK | Beardmore Development',
  description:
    'Matthew Beardmore, contract Salesforce developer, UK and remote: integration frameworks, Apex architecture, async at scale and LWC libraries. Websites too.',
  hero: {
    eyebrow: 'Salesforce contract work and websites',
    // The headline is rendered as `headline` followed by `highlight` in the accent colour.
    headline: 'Salesforce engineering for the',
    highlight: 'hard parts',
    lede: 'Code-first contract work: integration frameworks, Apex architecture, async at scale and LWC libraries. Engineering, not admin.',
    byline: 'Matthew Beardmore, previously Engineering Team Leader at Certinia.',
    /** Facts from work.ts. */
    proof: [
      'At Certinia: 2,000+ work items matched in minutes',
      'At Certinia: LWC used by tens of thousands of people a day',
    ],
  },
  /** Words in the static diagram. Its description is the figure's `alt` in figures.ts. */
  diagram: {
    source: 'SALESFORCE',
    framework: ['INTEGRATION', 'FRAMEWORK'],
    targets: ['REST API', 'DATA STORE', 'QUEUES'],
  },
};

// The band between Services and Work, with its own nav link.
export const websites = {
  label: '// websites',
  heading: 'I build websites too',
  lede: 'I design and build websites, from a gym’s site to a CV. The one you are reading is mine as well.',
  button: 'Email me about a website',
  /** The cell for this section in the index under the intro. */
  card: { id: 'W-01', title: 'Websites', summary: 'Design and build, from a gym’s site to a CV.' },
  exampleLabel: 'Example work',
  examples: [
    { label: 'Fit with Finn', href: 'https://fitwithfinn.com', note: 'Gym website', image: 'fit-with-finn' },
    { label: 'My CV', href: 'https://matthewbeardmore.com', note: 'matthewbeardmore.com, drawn as a code editor', image: 'matthewbeardmore' },
  ] satisfies (Link & { note: string; /** Name of a screenshot in src/images/. */ image: string })[],
};

export const about = {
  label: '// about',
  heading: 'Who you’d work with',
  lede: 'I’m Matthew Beardmore, a Salesforce contractor. My full-time role is Senior Salesforce Developer at Hargreaves Lansdown, and I was previously an Engineering Team Leader at Certinia.',
  whoLabel: '// who i am',
  who: [
    'I work in code: Apex, Lightning Web Components and the integration frameworks that connect Salesforce to external systems. I design bulk-processing and asynchronous systems that push platform limits, backed by CI/CD, packaging and release management.',
    'I lead as well as build. I led an engineering team at Certinia, and at Hargreaves Lansdown I lead the technical architecture decisions for the Salesforce practice and led the rollout of AI.',
  ],
  howLabel: '// how i work',
  how: [
    { label: 'Code-first', text: 'Apex and Lightning Web Components rather than configuration.' },
    {
      label: 'Structure',
      text: 'Code laid out on the Controller–Service–Selector pattern, so logic, data access and UI each have one place to live.',
    },
    {
      label: 'KISS',
      text: 'Keep it simple. The simplest design that does the job is the one a team can maintain.',
    },
    {
      label: 'Code review',
      text: 'Standards are written down and then reinforced through code review.',
    },
    {
      label: 'Documentation',
      text: 'Designs are documented so that technical and non-technical stakeholders can follow the decisions.',
    },
    {
      label: 'Handover',
      text: 'The team is left able to extend the work: documented designs, code review and mentoring.',
    },
  ] satisfies Row[],
  profilesLabel: '// profiles',
  historyIntro: 'My CV, with education and more detail on each role, is at',
  historyLink: { label: 'matthewbeardmore.com', href: 'https://matthewbeardmore.com' } satisfies Link,
};

export const contact = {
  label: '// contact',
  heading: 'Get in touch',
  /** Which address this is. */
  use: 'For contract work and websites. For my CV, or anything about me rather than a project, see',
  howLabel: '// how an engagement works',
  // Add rows here for hours a week, reply time and price once they are settled.
  how: [
    { label: 'Fit', text: 'Scoped pieces of work rather than full-time cover: an integration framework, Apex standards and review, async processing or a component library.' },
    { label: 'First step', text: 'An email with the system, the problem and the timescale. The button starts one with those headings.' },
    { label: 'Handover', text: 'Documented designs your developers can follow, and code review while they adopt the work.' },
  ] satisfies Row[],
  includeLabel: '// what to include in your email',
  include: [
    { label: 'The system', text: 'Your Salesforce setup and what it connects to.' },
    { label: 'The problem', text: 'What isn’t working, or what you need built.' },
    { label: 'Timescale', text: 'When you need it by, and roughly how much work you expect.' },
    { label: 'A website', text: 'What the business does, any site you have now, and when you need it live.' },
  ] satisfies Row[],
};

export const notFound = {
  title: 'Page not found | Beardmore Development',
  description: 'This page does not exist.',
  label: '// 404',
  heading: 'Page not found',
  lede: 'There’s nothing at this address.',
  link: { label: 'Back to the home page', href: '/' } satisfies Link,
};
