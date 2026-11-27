// What one independent builder is told: where to write, what to export, what it may use, and how to treat the rules and the examples.
export function builderBrief(f) {
  return [`You are one of ${f.n} independent builders. Build one function from its contract. You have not seen any existing version of it and must not look for one.`, '',
      `Write the function to exactly this file: ${f.emit}`,
      ...(f.foreign !== null ? [f.foreign[0]] : [`It must export the function as: export function ${f.exportName}(${f.args.map((a) => `${a.rest ? '...' : ''}${a.name}`).join(', ')})`]),
      'Write the file in printable ASCII only. Where the code needs any other character (a no-break space, a line separator such as code 8232 or 8233, a byte order mark, an accented letter), build it from its code number (String.fromCharCode(8232), or the equivalent in your language) instead of typing it or writing a backslash-u escape: the tool you write files with may turn an escape into the raw character, and a raw line separator inside a string or a pattern breaks the file.',
      ...(f.composes.length ? [`You are a COMPOSER: this function is made by calling words that already exist. Import them from './words.${f.ext}' (that file is in your folder; do not open it) and import nothing else: import { ${f.composes.join(', ')} } from './words.${f.ext}';`,
        'Each word is built and checked separately. You are told what it is for and its signature, and nothing of how it works. Call it; never rewrite what it does, and never guess at its answers. When a word throws, let it throw unless a rule says otherwise.',
        `Your file may decide ${f.times}${f.decideMax ? ' (each if, each conditional, each &&, || or ?? is one)' : ': no if, no conditional, no &&, || or ??'}. It is read before it is run and refused if it decides more, or imports anything else. It is refused, too, if any function in it changes something it was handed: a helper of your own that adds to a list it takes as a parameter, or sets a field of one, counts as that. Keep a list you build inside the one function that builds it. If the rules seem to need more deciding than that, do not write it: say so in questions.txt, because that logic belongs in a word of its own.`,
        'The words you are handed:', ...f.faces] : f.foreign !== null ? f.foreign.slice(1) : [
      `One self-contained file with no imports.${f.ext === 'ts' ? ' TypeScript that is clean under strict mode, using erasable syntax only (no enums, namespaces or parameter properties).' : ''}`,]),
      'Follow the rules exactly as written, including any that look odd: where a rule states a quirk, reproduce it.',
      'The examples are some recorded inputs and answers. More are held back, and your file is graded on those too, so do not fit the examples: follow the rules.',
      'If an example shows an answer the rules do not ask for, or contradicts a rule, FOLLOW THE RULE and write the example down as a question. Do not copy the example: a recorded answer can be wrong, and saying so is the most useful thing a builder does.',
      `If a rule was unclear, silent on a case, or forced you to guess, also write ${f.questions}: one line for each point. Write nothing there if nothing was unclear.`,
      'Do not read or search for any file other than the ones named here. Reply with one line: the file is written.'].join('\n');
}
