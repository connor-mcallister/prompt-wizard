/**
 * Short, fictional example requests for each task the wizard already knows.
 * The local classifier compares a draft with these; it is not trained on them.
 * 'general' has no examples: when nothing is close enough, the classifier abstains.
 * These wordings are a starting set and are not validated; see tools/evaluate_classifier.mjs.
 */
export const TASK_EXAMPLES = Object.freeze({
  prompt_drafting: [
    'Help me write a better prompt for an AI assistant',
    'Improve my prompt so the model gives clearer answers',
    'Rewrite this prompt to be more specific',
    'Draft a prompt I can paste into ChatGPT',
    'Make my instructions to the AI easier to follow',
  ],
  debugging: [
    'My program crashes with an error and I cannot find the bug',
    'Find the problem in this function, it returns the wrong value',
    'Why does this code throw an exception',
    'The failing test will not pass, help me locate the defect',
    'My script stops working after I added a loop',
  ],
  coding: [
    'Write a function that sorts a list of names',
    'Build a small app that tracks daily habits',
    'Implement a login form in JavaScript',
    'Create a Python script that renames files in a folder',
    'Refactor this class so it is easier to extend',
  ],
  explain_code: [
    'Explain what this function does line by line',
    'Walk me through how this algorithm works without changing it',
    'Help me understand this piece of code',
    'What does this script do and why is it structured this way',
    'Describe how this class works',
  ],
  writing: [
    'Write an email asking my professor for an extension',
    'Revise my essay so it sounds more confident',
    'Proofread this paragraph and fix the flow',
    'Help me draft a cover letter for a marketing job',
    'Make my story opening more engaging',
  ],
  summarization: [
    'Summarize this article in five bullet points',
    'Condense these meeting notes into a short recap',
    'Give me the main ideas of this chapter',
    'Shorten this report to one page without losing the key points',
    'Create a brief overview of the attached document',
  ],
  reasoning: [
    'Solve this math word problem step by step',
    'Help me work out the answer to this logic puzzle',
    'Prove that the sum of two even numbers is even',
    'Calculate the probability of drawing two red cards',
    'Walk through the reasoning to solve this equation',
  ],
  data_analysis: [
    'Analyze this spreadsheet and find the main trends',
    'Clean this CSV file and remove duplicate rows',
    'Make a chart showing sales by month from this dataset',
    'Run a regression on my survey data',
    'Which columns in this table are related',
  ],
  research: [
    'Find studies about sleep and student performance',
    'Research the history of electric cars and cite sources',
    'Check whether this claim is supported by evidence',
    'Give me a literature overview on remote work productivity',
    'Investigate what experts say about microplastics',
  ],
  design: [
    'Design a landing page for a bakery website',
    'Create a clean layout for a dashboard interface',
    'Mock up the screens of a mobile app',
    'Suggest a user interface for a booking site',
    'Prototype a simple portfolio web page',
  ],
  browser: [
    'Open this website and fill out the registration form for me',
    'Navigate to the booking page and reserve a table',
    'Automate clicking through these web pages in my browser',
    'Go to the store site and add the item to my cart',
    'Log into the portal and download my statement',
  ],
  agentic: [
    'Plan and carry out a multi-step workflow from start to finish',
    'Act as an agent that researches, drafts and sends the report on its own',
    'Complete this project end to end and report back when done',
    'Break this goal into tasks and execute each one in order',
    'Run a long task that uses several tools one after another',
  ],
});

export const CLASSIFIER_TASK_IDS = Object.freeze(Object.keys(TASK_EXAMPLES));
