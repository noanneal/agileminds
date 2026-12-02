// The one file that carries this site's wiring: identity, navigation, the nine disciplines and what it reads from NOAN.
// Page copy lives in src/data/content.mjs.

export const SITE = {
  name: 'Agile Minds Collective',
  category: 'Strategic communications + public relations',
  tagline: 'Strategic by nature. Flexible by design. Results with impact.',
  description: 'A senior-led strategic communications and public relations consultancy. Your story has many facets. We bring them into focus.',
  // Netlify sets URL to the site's main address on every build.
  canonicalOrigin: process.env.URL || 'http://localhost:4321',
  // The picture shown when a page is shared. Its source is art/og.html.
  shareImage: { src: '/og.jpg', width: 1200, height: 630, alt: 'Agile Minds Collective. Your story has many facets. We bring them into focus.' },
  email: 'hello@agilemindscollective.com',
  offices: 'New York | Chicago',
  linkedin: 'https://www.linkedin.com/company/agile-minds-collective',

  nav: [
    { href: '/services', label: 'Services' },
    { href: '/case-studies', label: 'Case studies' },
    { href: '/in-focus', label: 'In focus' },
    { href: '/about', label: 'About' },
    { href: '/collective', label: 'The Collective' },
  ],
  action: { href: '/#work', label: 'Work with us' },

  noan: {
    // An asset is published on In focus only while it carries this tag.
    piecesTag: 'In focus',
    // An asset is published under Case studies only while it carries this tag.
    caseStudiesTag: 'Case study',
  },
};

// A discipline's tag in NOAN is its name here, or that name after "Discipline: ".
// `glass` names its star in public/glass and its lens in public/lens.
export const DISCIPLINES = [
  {
    slug: 'media-relations', name: 'Media Relations', short: 'Media', glass: 'blue', persona: 'The Newsroom Navigator',
    line: 'Strategy, relations, monitoring, training',
    offers: ['Media strategy', 'Media relations', 'Media monitoring & analysis', 'Media training'],
  },
  {
    slug: 'executive-communications', name: 'Executive Communications', long: 'Executive Communications + Thought Leadership', short: 'Executive', glass: 'amber',
    line: 'Thought leadership, positioning, coaching',
    offers: ['Narrative shaping, platform development', 'Thought leadership strategy', 'Content strategy & development', 'Executive positioning & cross-channel visibility', 'Presentation coaching'],
  },
  {
    slug: 'corporate-communications', name: 'Corporate Communications', short: 'Corporate', glass: 'lilac', persona: 'The Executive Whisperer',
    line: 'Messaging, reputation, change',
    offers: ['Messaging + corporate narrative development', 'C-Suite positioning', 'Internal Communications + Employee engagement', 'Reputation management', 'Community relations; philanthropy + ESG', 'Change management communications'],
  },
  {
    slug: 'conferences-speaking', name: 'Conferences & Speaking', short: 'Speaking', glass: 'orange', persona: 'The Keynote Connector',
    line: 'Speaker placement, speeches, presentations',
    offers: ['Conference strategy, outreach and relations', 'Speaker placement & development', 'Speech writing', 'Presentation development'],
  },
  {
    slug: 'content-creation', name: 'Content Creation', short: 'Content', glass: 'sky', persona: 'The Executive Scribe',
    line: 'Bylines, white papers, ghostwriting',
    offers: ['Byline article', 'White papers/research reports', 'Speeches', 'Newsletters', 'Social media graphics', 'Annual reports', 'Ghostwriting'],
  },
  {
    slug: 'social-media', name: 'Social Media', short: 'Social', glass: 'purple', persona: 'The Social Strategist',
    line: 'Strategy, executive profiles, channels',
    offers: ['Social strategy', 'Executive profile development & support', 'Content development', 'Channel management', 'Graphics creation'],
  },
  {
    slug: 'author-publicity', name: 'Author Publicity + Book Launches', short: 'Authors', glass: 'leaf', persona: 'The Book Maestro',
    line: 'Editorial, launch planning, media',
    offers: ['Editorial support', 'Launch planning', 'Media & speaking strategies, execution'],
  },
  {
    slug: 'financial-communications', name: 'Financial Communications', short: 'Financial', glass: 'peri',
    line: 'Earnings, M&A, IPO, analyst days',
    offers: ['IR’s narrative partner: earnings, funding milestones, M&A, IPO + secondary offerings, other material events', '“Outside-in” perspective / narrative shaping', 'Media strategy and execution', 'Executive Q&A / interview prep', 'Internal communications re: material events', 'Support for Capital Markets Events (Analyst Days, IR Roadshows)'],
  },
  {
    slug: 'crisis-comms', name: 'Crisis Comms', short: 'Crisis', glass: 'red', persona: 'The Crisis Operator',
    line: 'Preparedness to command center',
    offers: ['Daily Issues Management to High-Stakes Command Center Activation', 'Strategic communications counsel', 'Message Architecture, Q&As, Holding Statements', 'Multi-channel execution: internal + external stakeholders', 'C-Suite Media Coaching', 'Reputation Recovery', 'Crisis Preparedness Planning'],
  },
];

// A piece carrying a tag with one of these names shows that person as its writer.
export const PEOPLE = [
  {
    name: 'Tara Baumgarten', role: 'Principal, Co-founder', photo: '/img/tara.jpg', focus: 'center 18%', zoom: '118%',
    short: 'Executive thought leadership, conference and media relations, corporate storytelling.',
  },
  {
    name: 'Jodi Sorensen', role: 'Principal, Co-founder', photo: '/img/jodi.jpg', focus: 'center 30%', zoom: '112%',
    short: 'More than 20 years in technology communications, on the corporate and the agency side.',
  },
];
