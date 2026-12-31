import { inText, mentions } from '@resume/shared';

// Ordinary code, not AI. It catches added tools, names, numbers and seniority. It cannot judge meaning, so a person still reads the result.

/** Words that raise the level of someone's work. They need a source like any other claim. */
const STRONG = new Set(
  `led lead leading managed managing mentored mentoring headed spearheaded owned owning architected expert expertise extensive proven certified award winning
  production enterprise compliant compliance year two three four five six seven eight nine ten dozen hundred thousand million billion`.split(/\s+/),
);
const base = (w: string) => w.toLowerCase().replace(/['’]s$/, '').replace(/\.?js$/, '').replace(/(?<=[^s]{3})s$/, '');
const tokens = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}+#.'’]*/gu)?.map((t) => t.replace(/[.'’]+$/, '')) ?? [];

/** Lists the words in an AI sentence that its source does not back up. An empty list means it passed. */
export function unsupported(text: string, source: string, knownTerms: string[]): string[] {
  const clean = (s: string) => s.replace(/(\d),(?=\d{3})/g, '$1');
  const have = new Set(tokens(clean(source)).map(base));
  const found = new Set<string>();
  for (const sentence of clean(text).split(/(?<=[.!?])\s+/)) {
    tokens(sentence).forEach((word, i) => {
      const name = /\d/.test(word) || /^.+\p{Lu}/u.test(word) || (i > 0 && /^\p{Lu}/u.test(word));
      if ((name || STRONG.has(base(word))) && !have.has(base(word))) found.add(word);
    });
  }
  for (const term of knownTerms) {
    // Short names such as "Go" are matched with their capitals, so ordinary words don't count.
    const has = (s: string) => (term.length >= 5 ? mentions(s, term) : inText(s, term));
    if (has(text) && !mentions(source, term)) found.add(term);
  }
  return [...found];
}

/** A proposal is about the future, so it may not say the work was done before. */
export function claimsPastWork(text: string): boolean {
  return /\b(have|has|had|having|previously|already|past|earlier|experienced?|expertise|track record|portfolio|years?|proven|was|were|launched|used by|delivered|we built|we developed|we implemented|our clients?|worked (on|with))\b/i.test(text);
}

/** True when an answer is mostly the example idea copied back. */
export function copiesIdea(answer: string, idea: string): boolean {
  const runs = (s: string) => {
    const w = tokens(s).map(base);
    return w.slice(0, -3).map((_, i) => w.slice(i, i + 4).join(' '));
  };
  const from = new Set(runs(idea));
  const own = runs(answer);
  return own.length > 0 && own.filter((r) => from.has(r)).length / own.length > 0.5;
}
