// One line of a questions file an asker or an adversary wrote, as a question: a line that begins with a number (1. 2) 3: or
// Q4.) or a list mark (- or *) and then says something. The answer is the line without the white space around it; none for
// any other line.
export function questionLine(line) {
  return /^\s*(Q?\d+[.):]|[-*])\s+\S/.test(line) ? line.trim() : null;
}
