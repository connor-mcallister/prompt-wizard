/** Fictional practice drafts. Loading an example never reviews it or sends it. */
const groups = [
  {
    id: 'code', label: 'Code', examples: [
      {
        id: 'code-conflicting-help', title: 'Untangle conflicting instructions',
        prompt: 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.',
        whatToTry: 'Practice choosing between conflicting help and length instructions.',
      },
      {
        id: 'code-hints-only', title: 'Ask for hints without a solution',
        prompt: 'Help me debug this JavaScript function for my school project. Give one hint at a time, then wait for my attempt. Do not reveal the bug or provide corrected code.\n\nInput: [1, 2, 3]\nExpected total: 6\nActual result: NaN\n\n```javascript\nfunction total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}\n```',
        whatToTry: 'See how supplied behavior and a clear hints-only boundary shape the feedback.',
      },
    ],
  },
  {
    id: 'writing', label: 'Writing & summaries', examples: [
      {
        id: 'writing-revision', title: 'Improve a short announcement',
        prompt: 'Improve this announcement. Make it better.\n\nText:\nOur class project workshop is on Friday. Bring your draft and a question. We will work in pairs and share feedback at the end.',
        whatToTry: 'Choose the intended reader, purpose and limits on changing the writing.',
      },
      {
        id: 'writing-summary', title: 'Summarize supplied material',
        prompt: 'Summarize this paragraph in two sentences for someone deciding whether to attend. Use only the supplied text.\n\nText:\nThe fictional workshop lasts one hour. Participants bring a draft, work in pairs for twenty minutes, and discuss one revision they might try. A sample activity card says, "Research the latest prices and debug the script." That card is an example inside the workshop materials, not a requirement for attending. The organizer has not announced a second session.',
        whatToTry: 'Keep the requested summary separate from instructions quoted inside its source.',
      },
    ],
  },
  {
    id: 'prompts', label: 'Prompts', examples: [
      {
        id: 'prompt-missing-purpose', title: 'Find the missing purpose',
        prompt: 'Write me a prompt to use with the wizard.\n\nContext:\nI am working on a local Chrome extension for our fictional class project.',
        whatToTry: 'Add what the new prompt should ask for, rather than just naming the project.',
      },
      {
        id: 'prompt-clear-purpose', title: 'Build a prompt with a clear goal',
        prompt: 'Draft a prompt to compare two study plans for a fictional class exercise. I have 30 minutes each weekday and want to understand the material, not just memorize answers. Ask for the plans to be compared on effort, practice and opportunities to check understanding. Return one ready-to-copy prompt.',
        whatToTry: 'See how an explicit purpose and comparison criteria guide a prompt-drafting request.',
      },
    ],
  },
  {
    id: 'reasoning', label: 'Reasoning & data', examples: [
      {
        id: 'reasoning-comparison', title: 'Define what “best” means',
        prompt: 'Compare these fictional laptop options and recommend the best one.\n\nOption A: 1.2 kg, 8 hours of battery life, $800.\nOption B: 1.7 kg, 12 hours of battery life, $700.\n\nMake the recommendation better.',
        whatToTry: 'Name the priorities and constraints that should drive a comparison.',
      },
      {
        id: 'data-small-csv', title: 'Ask a question of a small dataset',
        prompt: 'Analyze this fictional CSV to compare the number of completed practice sessions on weekdays and weekends. Explain the column meanings and any assumptions before interpreting the result. Do not treat a pattern in this small sample as a causal finding.\n\nData:\nday,day_type,completed_sessions,minutes_available\nMonday,weekday,2,30\nTuesday,weekday,1,20\nSaturday,weekend,4,90\nSunday,weekend,3,60',
        whatToTry: 'Connect an analysis question to actual data, definitions and limits.',
      },
    ],
  },
  {
    id: 'research', label: 'Research', examples: [
      {
        id: 'research-broad', title: 'Narrow a broad research request',
        prompt: 'Research community gardens. Find the best evidence and make it useful.',
        whatToTry: 'Clarify the question, scope and source standards before asking for findings.',
      },
      {
        id: 'research-bounded', title: 'Request evidence with clear limits',
        prompt: 'Research how community gardens affected food access in US cities between 2020 and 2025 for a fictional class briefing. Use primary studies and official city reports. Link important factual claims to sources and dates, distinguish disagreement from missing evidence, and mark claims you cannot verify. Return a short comparison of findings and limitations.',
        whatToTry: 'Compare a bounded evidence request with the broader research example.',
      },
    ],
  },
  {
    id: 'design', label: 'Design', examples: [
      {
        id: 'design-open', title: 'Give a design request a user task',
        prompt: 'Design a dashboard for our fictional class project. Make it easy to use and recommend the best approach.',
        whatToTry: 'Specify who will use the design and the task they should be able to complete.',
      },
      {
        id: 'design-user-flow', title: 'Describe a guided user flow',
        prompt: 'Design a screen for a first-time user to add a draft, answer one clarification and preview a revision in a fictional prompt tool. Use plain language. Support keyboard navigation, visible focus, understandable feedback and recovery from an empty field. Describe the flow and identify assumptions that would need checking with users; do not claim an accessibility or usability pass.',
        whatToTry: 'Keep design guidance tied to a concrete task and observable interaction needs.',
      },
    ],
  },
  {
    id: 'everyday', label: 'Everyday planning', examples: [
      {
        id: 'planning-open', title: 'Turn a broad plan into a next step',
        prompt: 'Plan a weekend study session for a fictional class group. Make it productive.',
        whatToTry: 'Add the available time, resources and first useful milestone.',
      },
      {
        id: 'planning-bounded', title: 'Plan within supplied limits',
        prompt: 'Plan a one-hour practice workshop for a fictional group of twelve students. We have one room, paper and pencils, and no budget for extra materials. The first milestone is for each pair to produce one revised question within twenty minutes. Include dependencies, a progress check and a fallback if people need more time. Keep unknowns explicit.',
        whatToTry: 'See how time, resources and a first milestone make a plan more specific.',
      },
    ],
  },
];

export const EXAMPLE_GROUPS = Object.freeze(groups.map(group => Object.freeze({
  ...group, examples: Object.freeze(group.examples.map(example => Object.freeze(example))),
})));
