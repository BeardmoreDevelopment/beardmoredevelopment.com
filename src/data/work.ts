// The Work section: a few pieces of work told as problem, build and result, then the employment
// history in short. Facts only, and no customer names. The CV site (src/data/roles.ts in the
// matthewbeardmore.com repo) holds the full list of points for each role and is the source of
// truth for all of them: change a fact there first.

export interface Case {
  title: string;
  employer: string;
  /** Title of the role it was done in; must match an entry in `roles`. */
  role: string;
  problem: string;
  built: string;
  result: string;
}

export interface Role {
  title: string;
  employer: string;
  dates: string;
}

export const workPage = {
  label: '// selected work',
  heading: 'Selected work',
  lede: 'Four pieces of work I have designed, built or helped to build as an employee.',
  labels: { problem: 'Problem', built: 'Built', result: 'Result' },
  historyLabel: '// employment',
};

export const cases: Case[] = [
  {
    title: 'One integration framework for a Salesforce practice',
    employer: 'Hargreaves Lansdown',
    role: 'Senior Salesforce Developer',
    problem: 'Salesforce had to work with external systems and services, and with data it is not the system of record for.',
    built:
      'An inbound and outbound integration framework, and the core data-access layer that reads and writes off-platform data.',
    result: 'One standard way for Salesforce to connect to external systems and services.',
  },
  {
    title: 'Bulk resource matching',
    employer: 'Certinia',
    role: 'Engineering Team Leader',
    problem: 'Matching people to thousands of work items is too much for a single Salesforce transaction.',
    built:
      'A matching system in Queueable Apex, which I co-architected. Before it, I co-created an off-platform matching engine in Python and AWS, using vector databases and scoring algorithms.',
    result: '2,000+ work items matched, with results back in minutes.',
  },
  {
    title: 'Org-wide async management',
    employer: 'Certinia',
    role: 'Engineering Team Leader',
    problem: 'Async jobs from several packages share one org, and depend on each other.',
    built:
      'Helped design and implement a service that balances load across packages, handles dependent jobs and supports cancellation.',
    result: 'One place to see and control what is running, through a monitoring UI.',
  },
  {
    title: 'A skills flow rebuilt in LWC',
    employer: 'Certinia',
    role: 'Software Engineer',
    problem: 'One of Certinia’s largest customers needed the skills flow of its Professional Services Automation product rebuilt.',
    built: 'The entire flow, rewritten in Lightning Web Components to best-practice accessibility standards.',
    result: 'Reusable shared components that went on to serve tens of thousands of users a day.',
  },
];

/** Newest first. The staircase drawing has one step per role. */
export const roles: Role[] = [
  { title: 'Senior Salesforce Developer', employer: 'Hargreaves Lansdown', dates: 'Jan 2026 – present' },
  { title: 'Engineering Team Leader', employer: 'Certinia', dates: 'Oct 2024 – Jan 2026' },
  { title: 'Software Engineer', employer: 'Certinia', dates: 'Mar 2023 – Oct 2024' },
  { title: 'Associate Software Engineer', employer: 'Certinia', dates: 'Aug 2022 – Mar 2023' },
  { title: 'Full Stack Developer', employer: 'Self-employed / OTB Vendors', dates: 'Jan 2022 – Oct 2023' },
];
