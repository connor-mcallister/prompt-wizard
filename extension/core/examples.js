/** Fictional practice drafts. Loading an example never reviews it or sends it. */
const groups = [
  {
    id: 'code', label: 'Code', examples: [
      {
        id: 'code-help-boundary', title: 'Choose hints or a full answer',
        prompt: 'Help me debug the JavaScript function below for my school project.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nInput: [1, 2, 3]\nExpected behavior: total([1, 2, 3]) should return 6.\nActual behavior: total([1, 2, 3]) returns NaN.\n\n```javascript\nfunction total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}\n```',
      },
      {
        id: 'code-hints-only', title: 'Ask for hints without a solution',
        prompt: 'Help me debug this JavaScript function for my school project. Give one hint at a time, then wait for my attempt. Do not reveal the bug or provide corrected code.\n\nInput: [1, 2, 3]\nExpected behavior: total([1, 2, 3]) should return 6.\nActual behavior: total([1, 2, 3]) returns NaN.\n\n```javascript\nfunction total(items) {\n  let sum = 0;\n  for (let i = 0; i <= items.length; i++) sum += items[i];\n  return sum;\n}\n```',
        whatToTry: 'See how supplied behavior and a clear hints-only boundary shape the feedback.',
      },
      {
        id: 'code-conflicting-help', title: 'Combined practice: conflicting instructions',
        prompt: 'Help me debug the code below for my school project. It returns the wrong total.\n\nGive hints only because I need to work out my own solution. Also provide the corrected code and explain how to fix it.\n\nMake it better and recommend the best approach.\n\nKeep the response under 100 words, but write at least 500 words.',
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
        prompt: 'Compare these fictional laptop options and recommend the best one for carrying between classes. Return a short comparison table and explain the tradeoffs.\n\nOption A: 1.2 kg, 8 hours of battery life, $800.\nOption B: 1.7 kg, 12 hours of battery life, $700.',
        whatToTry: 'Name the priorities and constraints that should drive a comparison.',
      },
      {
        id: 'data-small-csv', title: 'Choose how to handle missing data',
        prompt: 'Analyze this fictional CSV to compare completed practice sessions on weekdays and weekends. Do not treat a pattern in this small sample as a causal finding.\n\nColumns: day is the day name; day_type is weekday or weekend; completed_sessions is a count of sessions; minutes_available is time available in minutes. Each row represents one day. One completed_sessions value is blank.\n\nData:\nday,day_type,completed_sessions,minutes_available\nMonday,weekday,2,30\nTuesday,weekday,1,20\nSaturday,weekend,4,90\nSunday,weekend,,60',
        whatToTry: 'Connect an analysis question to actual data, definitions and limits.',
      },
    ],
  },
  {
    id: 'research', label: 'Research', examples: [
      {
        id: 'research-broad', title: 'Narrow a broad research request',
        prompt: 'Research community gardens for a fictional class briefing. Use primary studies and official city reports. Link factual claims to sources, distinguish disagreement from missing evidence, and mark claims you cannot verify. Return a summary and source list.',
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
        id: 'design-open', title: 'Add access and interaction needs',
        prompt: 'Design a dashboard for first-time teammates in our fictional class project. The main user task is to add a task, then check the next deadline. Use plain language and explain any assumptions.',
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
        prompt: 'Plan a study session for a fictional class group preparing for a quiz. Use paper notes we already have. Outline a sequence of activities with a short progress check. We have not decided how long the session can last.',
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

// Learning instructions describe the feature to practice, not additional prompt facts.
const learning = {
  'code-help-boundary': {
    feature: 'Resolve one conflicting instruction',
    whatToTry: 'Review, choose Help me resolve it, then keep Hints only.',
    whatToNotice: 'Check that the preview drops the corrected-code request while preserving the supplied code and your learning boundary.',
  },
  'code-hints-only': {
    feature: 'Preserve a limit you already supplied',
    whatToTry: 'Review and build a preview. Keep only extra details that help.',
    whatToNotice: 'The hints-only request and original function should remain in your preview; a full solution is not needed to improve this prompt.',
  },
  'code-conflicting-help': {
    feature: 'Combine conflict recovery and manual editing',
    whatToTry: 'Choose how much help to request, then edit the competing word limits in the preview.',
    whatToNotice: 'This is the longer practice case. Help, length and missing-material points can appear together.',
  },
  'writing-revision': {
    feature: 'Define what “better” should mean',
    whatToTry: 'Use Add details to name the reader and the change you want in the announcement.',
    whatToNotice: 'Your chosen details should enter the preview while the workshop facts stay intact.',
  },
  'writing-summary': {
    feature: 'Keep source material separate from instructions',
    whatToTry: 'Review the request and decide whether its summary needs a more specific focus.',
    whatToNotice: 'The quoted activity card is material to summarize, not a new request to research prices or debug code.',
  },
  'prompt-missing-purpose': {
    feature: 'Answer a missing-purpose question',
    whatToTry: 'Say what the new prompt should ask an assistant to do, then build the preview.',
    whatToNotice: 'Naming the project supplies context; your answer supplies the actual task.',
  },
  'prompt-clear-purpose': {
    feature: 'Keep useful details you already have',
    whatToTry: 'Review and build without adding details you do not need.',
    whatToNotice: 'The comparison goal, study time and learning preference should remain. A clear request does not need every optional addition.',
  },
  'reasoning-comparison': {
    feature: 'Turn “best” into a choice with priorities',
    whatToTry: 'Add which matters most: price, weight or battery life.',
    whatToNotice: 'The preview should state your priorities without changing either laptop’s supplied figures.',
  },
  'data-small-csv': {
    feature: 'Choose a rule for missing information',
    whatToTry: 'Answer the missing-data question. For example, ask for a report before any rows are excluded.',
    whatToNotice: 'The preview should keep the CSV and your handling rule without inventing the missing session count.',
  },
  'research-broad': {
    feature: 'Set boundaries for a research request',
    whatToTry: 'Add the location and time period the briefing should cover.',
    whatToNotice: 'Your scope should appear beside the existing source and evidence requirements.',
  },
  'research-bounded': {
    feature: 'Preserve evidence requirements',
    whatToTry: 'Review the bounded request, then check its dates, sources and uncertainty instructions in the preview.',
    whatToNotice: 'The wizard organizes the request; it has not performed the research or verified any findings.',
  },
  'design-open': {
    feature: 'Add interaction needs to a clear task',
    whatToTry: 'Add keyboard, labeling or small-screen requirements that matter for these teammates.',
    whatToNotice: 'The preview should combine those needs with the existing add-task flow. This does not certify accessibility.',
  },
  'design-user-flow': {
    feature: 'Leave an already specific request concise',
    whatToTry: 'Review, skip unnecessary additions, and build a preview.',
    whatToNotice: 'You can keep your existing wording. The wizard has not tested this design with users.',
  },
  'planning-open': {
    feature: 'Add one missing practical limit',
    whatToTry: 'Specify how much time the study session can take.',
    whatToNotice: 'The preview should include that limit and keep the supplied notes and progress check.',
  },
  'planning-bounded': {
    feature: 'Preserve constraints through a revision',
    whatToTry: 'Review and check the built preview against the supplied time, people and materials.',
    whatToNotice: 'You can keep the existing details without adding an invented budget, resource or deadline.',
  },
};

export const EXAMPLE_GROUPS = Object.freeze(groups.map(group => Object.freeze({
  ...group, examples: Object.freeze(group.examples.map(example => Object.freeze({ ...example, ...learning[example.id] }))),
})));
