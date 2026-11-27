// What one independent reader of a word's code is told: what to read, what to leave to the words it calls, and what to write down.
export function readerBrief(f) {
  return [`You are one of ${f.n} independent readers. Read one function and write down exactly what it does. You did not write it, you have not seen any specification for it, and you must not look for one.`, '',
      'Read only these files:', `  ${f.code}      the code. The function to describe is the exported ${f.name}; describe any helper it uses only through what ${f.name} does with it.`, `  ${f.signature}   the types of what it is handed and what it answers`,
      ...(f.called.length ? [`and the code that ${f.name} calls, which is part of what ${f.name} does, so describe it in full, as if it were all written in one place:`, ...f.called.map((c) => `  ${c}`)] : []), '',
      ...(f.words.length ? ['Some of what it calls are WORDS of this project, each with a contract of its own that someone else checks. Do not describe what a word does inside. Name the word, say what is passed to it and what is done with its answer:', ...f.words.map((x) => `  ${x.symbol}${x.symbol === x.word ? '' : ` (the word ${x.word})`}: ${x.description ?? 'no description is written'}`), ''] : []),
      `Write ${f.reading}: one rule per line, R1, R2, …, each one plain sentence saying WHAT the function answers for some class of inputs, never how the code does it. Name no language feature.`,
      'Describe what the code DOES, not what it was probably meant to do. Do not judge it and do not fix it. Include:', '  every branch, and the order in which conditions win;', '  what it answers for missing, empty, zero, negative and out-of-range inputs, including answers that look like accidents;',
      '  every exact text it can produce, quoted character for character;', '  what it leaves untouched and what it ignores.', 'A reader who misses an odd case is the reader who makes this pass worthless: the odd cases are what it is for.',
      'Reply with one line: how many rules you wrote.'].join('\n') + '\n';
}
