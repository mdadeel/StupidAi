/**
 * Suggested Questions Prompt v1
 * Generates 4-6 document-specific high-priority questions
 */

export const SUGGEST_PROMPT_VERSION = 'v1.0.0';

export function buildSuggestPrompt(summaryPages) {
  const context = summaryPages.map(p => `Page ${p.pageNumber}: ${p.heading ? `[${p.heading}] ` : ''}${p.text.slice(0, 400)}`).join('\n\n');

  return `You are Fine Print. Analyze the following document excerpts and generate 4 to 6 natural, high-value questions that a student would urgently want answered about this document (such as payment deadlines, penalties for late payment or termination, visitor curfews, refund rules, or exceptions).

EXCERPTS:
${context}

OUTPUT FORMAT:
Return pure JSON:
{
  "suggestedQuestions": [
    "What happens if I pay my accommodation fee late?",
    "Under what conditions can the university terminate my agreement?"
  ]
}`;
}
