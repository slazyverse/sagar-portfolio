// EVERYTHING YOU CAN EDIT LIVES HERE: text, projects, skills, story, links, chat answers and video files.
// Everything here comes from the CV and github.com/slazyverse.
// Videos go in public/media (16:9 mp4, ideally under 6 MB for backgrounds).
export const content = {
  title: 'Sagar Tailor | Portfolio',
  scrollHint: 'Scroll down',
  scrollHintTouch: 'Swipe up to dive',
  waitHint: 'Diving deeper',
  // Shown only when a browser is drawing without its graphics chip. {where} is filled in for the visitor's browser.
  slow: { title: 'Your browser is not using your graphics chip', text: 'This site is drawn live, and your browser is doing it without the graphics chip, so it will be slow. Turn it on here, then restart the browser:', none: 'Your browser could not start 3D graphics, so this is the plain version. To see the real one, turn this on, then restart the browser:', where: { chrome: 'Settings → System → Use graphics acceleration when available', firefox: 'Settings → General → Performance → Use hardware acceleration', other: 'Browser settings → Hardware or graphics acceleration' }, address: { chrome: 'chrome://settings/system', edge: 'edge://settings/system' }, copy: 'Copy the address', copied: 'Copied. Paste it in a new tab', close: 'Carry on anyway' },
  // The depth gauge, bottom right: how deep each part of the page is (in metres) and what it's called.
  depth: { unit: 'M', zones: { hero: [0, 30, 'The reef'], intro: [30, 45, 'The reef'], work: [45, 120, 'The trench'], studio: [120, 300, 'Engine room'], skills: [300, 600, 'Open water'], build: [600, 900, 'The workshop'], story: [900, 1400, 'The tunnel'], play: [1400, 2200, 'The ruins'], end: [2200, 3800, 'The abyss'] } },
  reel: 'media/reel.mp4', reelStill: 'media/reel.jpg', // blurred background video, and the frame shown when a phone won't play it (battery saver)

  intro: {
    headline: ['HELLO,', 'MY NAME', 'IS SAGAR'],
    body: ['B.TECH CSE · LPU · 2024–2028', 'BACKEND · SYSTEMS · AI / ML', '', 'PEOPLE TOUCH THE SURFACE.', 'I WORK ON THE LAYER UNDER IT.'],
  },

  workHeading: 'Selected work',
  // links: [{ label: 'Live site', url: 'https://...' }]. Videos are loops of the project figures from github.com/slazyverse.
  projects: [
    {
      slug: 'adityanet', kicker: 'ISRO ADITYA-L1 DATA', title: ['ADITYANET'], meta: '2026 / Team project / ISRO hackathon finalist', accent: '#f07a4a', video: 'media/adityanet.mp4', hd: 'media/hd/adityanet.mp4', poster: 'media/adityanet.jpg',
      links: [{ label: 'GitHub', url: 'https://github.com/Rexy-5097/AdityaNet' }, { label: 'My pull request', url: 'https://github.com/Rexy-5097/AdityaNet/pull/23' }, { label: 'Live', url: 'https://adityanet-re1t.onrender.com' }],
      text: 'A verifiable research platform for the Aditya-L1 SoLEXS and HEL1OS solar X-ray archive. I wrote the HEL1OS instrument parsers: light curves, spectra, housekeeping, good-time intervals and photon events, plus orbit identity and version precedence. Where real data broke a rule in the spec, the parser kept the rule and recorded the evidence instead of bending it.',
      facts: [['Role', 'HEL1OS parsers'], ['Stack', 'Python · FITS instrument data · pytest'], ['Result', '389 of 391 orbits parse clean, up from 134 · took us to the Bharatiya Antariksh Hackathon 2026 final']],
    },
    {
      slug: 'cartograph', kicker: 'CODE INDEXING ENGINE', title: ['CARTOGRAPH'], meta: 'Dec 2026 – now / Team project / Rust', accent: '#c88ad6', video: 'media/cartograph.mp4', hd: 'media/hd/cartograph.mp4', poster: 'media/cartograph.jpg',
      links: [{ label: 'GitHub', url: 'https://github.com/Rexy-5097/cartograph' }, { label: 'Live', url: 'https://cartograph.co.in' }],
      text: 'Cartograph reads TypeScript and Python and draws one call graph, from the button to the database table, with evidence for every link. I replaced an O(n) scan with an O(1) hash index, made the resolver refuse ambiguous matches instead of guessing (false edges it had drawn on Airflow, PostHog and Zulip), and closed a Markdown-injection hole in the PR-review CI bot.',
      facts: [['Role', 'Core contributor, Wrightgarth'], ['Stack', 'Rust · tree-sitter · petgraph · Criterion'], ['Result', 'Edge lookups ~2,500× faster · 12 pull requests opened · 58 new tests']],
    },
    {
      slug: 'deadlockd', kicker: 'CONCURRENCY ENGINE', title: ['DEADLOCKD'], meta: 'Apr 2026 / Sole author / Go + Next.js', accent: '#4fc3e8', video: 'media/deadlockd.mp4', hd: 'media/hd/deadlockd.mp4', poster: 'media/deadlockd.jpg',
      links: [{ label: 'GitHub', url: 'https://github.com/slazyverse/deadlockd' }, { label: 'Live', url: 'https://deadlockd.vercel.app' }],
      text: 'A deadlock simulator. Every process is a goroutine, and every request goes through a channel-based arbiter that applies it tentatively, runs the Banker’s-algorithm safety check, then commits or rolls back. When a circular wait closes, an iterative DFS finds the cycle and the engine recovers by terminating a victim, streaming live state over WebSockets.',
      facts: [['Role', 'Sole author'], ['Stack', 'Go · WebSockets · Next.js · React Flow · Docker'], ['Detail', 'The lock only copies state; the O(P²·R) check runs outside it']],
    },
    {
      slug: 'akash', kicker: 'SATELLITE AIR QUALITY', title: ['AKASH'], meta: 'Jul – Oct 2026 / Team of 4 / Python', accent: '#6fd39a', video: 'media/akash.mp4', hd: 'media/hd/akash.mp4', poster: 'media/akash.jpg',
      links: [{ label: 'GitHub', url: 'https://github.com/slazyverse/AKASH-Atmospheric-Knowledge-AQI-from-Satellite-Harmonics-' }],
      text: 'Surface air quality, formaldehyde hotspots and fire monitoring over India, estimated from Sentinel-5P, MODIS and ERA5 satellite data. I led the team and owned the backend: a FastAPI service over PostgreSQL / PostGIS, async migrations, one trace ID on every request, and the GIS dashboard.',
      facts: [['Role', 'Team lead · backend and dashboard'], ['Stack', 'FastAPI · PostGIS · SQLAlchemy · Alembic · Docker'], ['Result', '11 versioned REST endpoints · 170 tests']],
    },
    {
      slug: 'apix', kicker: 'MOSPI HACKATHON', title: ['APIX'], meta: 'Sep 2026 / Team of 3 / MoSPI PS 26056', accent: '#e8a54a', video: 'media/apix.mp4', hd: 'media/hd/apix.mp4', poster: 'media/apix.jpg',
      links: [{ label: 'GitHub', url: 'https://github.com/slazyverse/apix' }],
      text: 'A quality-adjusted airfare price index for India, and the auditable infrastructure that produces it. I owned the data ingestion layer: collectors, a scheduler and a SQLite observation store with a content-addressed evidence directory, so every index input traces back to its exact source. A fail-closed boundary rejects automated runs before a single row is written.',
      facts: [['Role', 'Data ingestion layer'], ['Stack', 'Python · SQLite · pytest · ruff · GitHub Actions'], ['Result', '395 of 573 tests · 16 of 29 commits · 17 merged PRs']],
    },
  ],

  // Your video about yourself: the first glass card, near the top. People click it, go inside, and can play it with sound.
  about: {
    kicker: 'START HERE', title: ['ABOUT', 'ME'], meta: 'Video', accent: '#58b7c9', video: 'media/about.mp4', card: 'media/about_1080.mp4', loop: 'media/about_card.mp4', poster: 'media/about.jpg', // video: 4K, for the player on large screens; card: 1080p, for the player everywhere else; loop: silent and light, for the card itself
    text: 'People touch the surface. I work on the layer underneath: backend, systems and AI / ML. 47 seconds, sound on.',
    button: 'Play with sound',
  },

  // The engine room of the submarine: the machine, and the S made of beads.
  studio: { heading: 'Slazyverse Studio', text: 'Thousands of beads hold our letter. Move through them. Press to scatter them.' },

  // Three to five groups, three to seven items each.
  skills: {
    heading: 'Skills',
    text: 'What I build with, and what I build on.',
    groups: [
      { name: 'Languages', items: ['Python', 'Go', 'Rust', 'TypeScript', 'Java', 'C++', 'SQL'] },
      { name: 'Backend', items: ['FastAPI', 'Node.js', 'PostgreSQL', 'PostGIS', 'SQLAlchemy', 'MongoDB', 'WebSockets'] },
      { name: 'Interface', items: ['React', 'Next.js', 'Three.js', 'Streamlit'] },
      { name: 'Delivery', items: ['Docker', 'GitHub Actions', 'Linux', 'Git', 'pytest', 'Vercel'] },
      { name: 'Foundations', items: ['Algorithms', 'Data Structures', 'Operating Systems', 'DBMS', 'OOP'] },
    ],
  },

  // The keyboard that comes apart. Five layers, top to bottom: the principles from github.com/slazyverse, each with the project it was practised in.
  build: {
    heading: 'How I think',
    name: 'SAGAR', // shown on the wall behind the keyboard until someone types
    layers: [
      { title: 'Short locks', text: ['Copy the state you need, release,', 'then compute. (deadlockd)'] },
      { title: 'Fail early', text: ['A dangerous configuration should', 'fail to construct. (AKASH)'] },
      { title: 'Trace it all', text: ['One trace ID, from middleware', 'to query. (AKASH)'] },
      { title: 'Don’t bend', text: ['When the data breaks the spec,', 'record it. (AdityaNet)'] },
      { title: 'Prove it', text: ['No number gets published that', 'the data can’t prove. (APIx)'] },
    ],
    prompt: 'Now type your name',
    promptTouch: 'Tap the keys, or', keys: 'open your keyboard',
  },

  story: {
    heading: 'The story so far',
    items: [
      { year: '2024', title: 'Started B.Tech CSE', text: ['Lovely Professional University,', 'Punjab. CGPA 8.74 so far.'] },
      { year: '2024', title: 'CEO, Bootstrap', text: ['The technical club that runs', 'hackathons across LPU.'] },
      { year: '2026', title: 'ISRO hackathon finalist', text: ['AdityaNet took us to the final', 'of Bharatiya Antariksh Hackathon.'] },
      { year: '2026', title: 'Won LPU’s hackathon', text: ['Nominated by the university', 'for Smart India Hackathon.'] },
      { year: '2026', title: 'Co-founded Wrightgarth', text: ['Took Cartograph to Startup', 'Buildathon India 2026.'] },
      { year: '2026', title: 'Right now', text: ['Deeper Go concurrency, and from', 'the platform to the models.'] },
    ],
  },

  // The sunken ruins: the studio's name in colossal stone (the letters themselves are modelled in tools/blender/monument.py).
  play: { title: 'The ruins', text: 'It is dark this deep. Your hand is the torch, and the stone wakes where it shines. Wake every letter and see what happens. Press to send a sonar pulse, then watch the dark.', touch: 'Your finger is the torch. Wake every letter and see what happens. Tap to send a sonar pulse.' },

  contact: {
    kicker: 'That is the end. Or the start.',
    headline: 'Say hello',
    email: 'sagar885402@gmail.com',
    links: [{ label: 'LinkedIn', url: 'https://www.linkedin.com/in/tailorsagar' }, { label: 'GitHub', url: 'https://github.com/slazyverse' }, { label: 'Instagram', url: 'https://www.instagram.com/sag.frm/' }], // a link with an empty url is shown but not clickable
    top: 'Back to the top',
    credit: 'Created by Slazyverse Studio', // small line at the very end, next to the S mark (the studio's logo)
  },

  // The chat answers from this list (no AI service, nothing leaves the page). `ask`: words that trigger the answer.
  chat: {
    placeholder: 'Ask me anything',
    suggestions: ['Who are you?', 'What have you built?', 'How do I reach you?'],
    call: { label: 'Call one over', verb: 'Call the', names: ['Turtle', 'Dolphin', 'Manta', 'Fish', 'Whale', 'Shark'] }, // the animals that come when asked
    answers: [
      { ask: ['hi', 'hello', 'hey', 'namaste', 'yo'], answer: 'Hi! Ask about my work, my skills, my story, or how to reach me.' },
      { ask: ['who', 'name', 'about', 'yourself', 'introduce'], answer: 'I am Sagar Tailor, a B.Tech CSE student at Lovely Professional University. I work on the layer underneath: backend, systems and AI / ML. My video is the first card in the work section.', go: 'about' },
      { ask: ['skill', 'skills', 'stack', 'can you do', 'tools', 'know', 'language', 'good at'], answer: 'Mostly Python, Go, Rust and TypeScript, with FastAPI, PostgreSQL / PostGIS, Docker and GitHub Actions. The full list is in the skills section.', go: 'skills' },
      { ask: ['work', 'project', 'projects', 'portfolio', 'made', 'built', 'show'], answer: 'Five projects: AdityaNet, Cartograph, deadlockd, AKASH and APIx. Click any card to open it.', go: 'work' },
      { ask: ['story', 'experience', 'background', 'study', 'degree', 'college', 'university', 'history', 'when'], answer: 'The short version is in the tunnel: one year at a time.', go: 'story' },
      { ask: ['hire', 'free', 'available', 'freelance', 'job', 'internship', 'price', 'cost', 'rate'], answer: 'If you are working on systems, data infrastructure or research software, I would like to hear about it. Email is the quickest way to reach me.', go: 'contact' },
      { ask: ['contact', 'email', 'mail', 'reach', 'phone', 'linkedin', 'github', 'instagram', 'insta', 'talk'], answer: 'Email sagar885402@gmail.com, or find me on LinkedIn, GitHub and Instagram. Everything is at the very end of the page.', go: 'contact' },
      { ask: ['hackathon', 'isro', 'antariksh', 'sih', 'award', 'win', 'won', 'achievement'], answer: 'AdityaNet took my team to the final of ISRO’s Bharatiya Antariksh Hackathon 2026. I also won LPU’s internal hackathon, which nominated me for Smart India Hackathon 2026.', go: 'story' },
      { ask: ['leetcode', 'dsa', 'algorithm', 'algorithms', 'certificate', 'certification'], answer: 'My accepted LeetCode solutions sync to github.com/slazyverse/leetcode. I hold iamneo × LPU certificates in Java, Data Structures & Algorithms, and Object-Oriented Programming.' },
      { ask: ['how', 'site', 'website', 'webgl', 'three', 'slazyverse', 'studio', 'logo', 'created'], answer: 'This site was created by Slazyverse Studio, which is what the S stands for. Everything here is drawn live in your browser. The light in the hall and the tunnel was rendered like a film first, then mixed in real time.' },
      { ask: ['great white', 'white shark'], answer: 'A great white. Watch what everyone else does...', summon: 'white' },
      { ask: ['tiger shark', 'tiger'], answer: 'A tiger shark. Look for the stripes.', summon: 'tiger' },
      { ask: ['hammerhead', 'hammerhead shark', 'hammer'], answer: 'A hammerhead. It sees all the way round, so it has seen you already.', summon: 'hammer' },
      { ask: ['mako', 'mako shark'], answer: 'A mako, the fastest shark there is. Do not blink.', summon: 'mako' },
      { ask: ['thresher', 'thresher shark'], answer: 'A thresher. Half of it is tail.', summon: 'thresher' },
      { ask: ['blacktip', 'blacktip shark', 'black tip', 'reef shark'], answer: 'A blacktip reef shark, every fin dipped in ink.', summon: 'blacktip' },
      { ask: ['shark', 'sharks', 'jaws'], answer: 'Are you sure? Watch what everyone else does... There are six kinds: great white, tiger, hammerhead, mako, thresher and blacktip.', summon: 'shark' },
      { ask: ['baby whale', 'whale calf', 'calf', 'child whale'], answer: 'A young humpback, out exploring.', summon: 'calf' },
      { ask: ['whale', 'whales', 'humpback'], answer: 'A humpback. Turn the sound on, she sings.', summon: 'whale' },
      { ask: ['fish', 'fishes', 'shoal', 'school of fish'], answer: 'A shoal is on its way. Put your hand in and they part around it.', summon: 'fish' },
      { ask: ['animal', 'animals', 'creature', 'creatures', 'help', 'command', 'commands', 'call', 'summon'], answer: 'They come when you call: type turtle, dolphin, manta, fish, whale or, if you dare, shark.' },
      { ask: ['turtle', 'turtles'], answer: 'One is on its way. Do not chase it, they are shy.', summon: 'turtle' },
      { ask: ['manta', 'mantas', 'ray', 'manta ray'], answer: 'A manta. Slow, huge and calm. Here it comes.', summon: 'manta' },
      { ask: ['dolphin', 'dolphins'], answer: 'Listen... it is quick, so keep your eyes open.', summon: 'dolphin' },
      { ask: ['thanks', 'thank', 'cool', 'nice', 'wow', 'great', 'love'], answer: 'Thank you! Try the torch in the ruins near the end, with the sound on.', go: null },
    ],
    fallback: 'I do not have an answer for that one yet. Try asking about my work, skills or story, or send me an email.',
  },
};
