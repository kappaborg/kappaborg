// Curated project list for the profile README.
// `lines` are pre-wrapped so the SVG cards never overflow (max ~54 chars each).

export const groups = [
  {
    title: 'Flagship',
    projects: [
      {
        slug: 'socialxchange',
        name: 'SocialXchange',
        url: 'https://apps.apple.com/ba/app/socialxchangee/id6764408128',
        badge: 'live',
        lines: [
          'Campus app for IUS students: marketplace, lost and',
          'found, group orders. On the App Store; Android next.',
        ],
        tags: ['Swift', 'Supabase', 'Azure AD'],
      },
      {
        slug: 'rebucate',
        name: 'Rebucate',
        url: 'https://rebucate.com',
        badge: 'live',
        lines: [
          'Software studio behind SocialXchange, the Komšija',
          'food-delivery app and the ATMS traffic platform.',
        ],
        tags: ['mobile', 'real-time', 'cloud'],
      },
    ],
  },
  {
    title: 'Research & applied ML',
    projects: [
      {
        slug: 'ogledalo',
        name: 'OGLEDALO',
        url: 'https://kappaborg.github.io/ogledalo-site/',
        badge: 'paper',
        lines: [
          'South Slavic video deepfake benchmark. A probe on a',
          "detector's frozen features hits 0.962; its head: 0.486.",
        ],
        tags: ['computer vision', 'deepfakes', 'research'],
      },
      {
        slug: 'atms',
        name: 'ATMS',
        url: 'https://github.com/kappaborg/ATMS',
        lines: [
          'Adaptive traffic management: live cameras, on-device',
          'detection, explainable signal timing, safety evidence.',
        ],
        tags: ['Python', 'Svelte + Tauri', 'Docker'],
      },
      {
        slug: 'reading-resistance',
        name: 'Reading Resistance',
        url: 'https://github.com/kappaborg/amr-resistance-predictor',
        lines: [
          'Predicts antibiotic resistance from bacterial genomes,',
          'validated on unseen lineages and explained with SHAP.',
        ],
        tags: ['Python', 'scikit-learn', 'Streamlit'],
      },
      {
        slug: 'netnou',
        name: 'NetNou',
        url: 'https://github.com/kappaborg/NetNou',
        lines: [
          'Attendance and engagement from live video, with a',
          'neural network written from scratch in NumPy.',
        ],
        tags: ['Python', 'OpenCV', 'Flask'],
      },
    ],
  },
  {
    title: 'Products',
    projects: [
      {
        slug: 'studyforge',
        name: 'StudyForge',
        url: 'https://study-forge-web.vercel.app',
        badge: 'live',
        lines: [
          'Turns course material into cited tutoring, flashcards,',
          'quizzes and a knowledge graph. Free for students.',
        ],
        tags: ['Next.js', 'Python', 'pgvector'],
      },
      {
        slug: 'extasy',
        name: 'ExTaSy',
        url: 'https://ocr-bills.vercel.app',
        badge: 'live',
        lines: [
          'Receipt OCR and expense tracking on web and mobile.',
          'Handles ~40 currencies and a dozen writing systems.',
        ],
        tags: ['FastAPI', 'Next.js', 'Flutter'],
      },
      {
        slug: 'picture-book',
        name: 'Picture Book',
        url: 'https://github.com/kappaborg/tutoringApp',
        lines: [
          'Offline tap-to-read books for kids on five platforms,',
          'with an on-device neural voice and dictionary.',
        ],
        tags: ['Flutter', 'ONNX', 'SQLite'],
      },
      {
        slug: 'toeic',
        name: 'TOEIC Master Pro',
        url: 'https://toeic-master-pro.vercel.app',
        badge: 'live',
        lines: [
          'TOEIC prep: vocabulary, reading, grammar, full test',
          'simulation and a dashboard for teachers.',
        ],
        tags: ['JavaScript', 'Tailwind'],
      },
    ],
  },
  {
    title: 'Systems',
    projects: [
      {
        slug: 'task-manager',
        name: 'Task-Manager',
        url: 'https://github.com/kappaborg/Task-Manager',
        lines: [
          'Process manager and task scheduler for Unix: process',
          'tree, priorities, batch operations, all in C.',
        ],
        tags: ['C', 'POSIX'],
      },
      {
        slug: 'hijack-audio',
        name: 'HIJACK Audio',
        url: 'https://github.com/kappaborg/HIJACK-Audio',
        lines: [
          'macOS app that routes any audio input to any output,',
          'with several routes running at once.',
        ],
        tags: ['Swift', 'Core Audio'],
      },
    ],
  },
];

// Used in the "Recently pushed" table when a repo has no GitHub description.
export const fallbackDescriptions = {
  'ius-fall-2026-study-pack': 'Study site for my Fall 2026 courses: notes, quizzes and exam prep',
  'ogledalo-site': 'Project site for OGLEDALO, a South Slavic video deepfake benchmark',
  ATMS: 'Adaptive traffic management: camera detection to explainable signal timing',
  tutoringApp: 'Offline tap-to-read picture books for kids, on five platforms',
  MT7: 'Zero-dependency drone trajectory prediction pipeline',
  'quantum-memory-compiler': 'Memory-aware quantum circuit compiler and simulator',
  'Task-Manager': 'Unix process manager and task scheduler in C',
  FrameSplitter: 'Splits a video into individual frames',
};
