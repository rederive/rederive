// What the end of a turn says about the shape of the code the turn wrote: functions that fit none of the three shapes, and
// small functions that decide something and are held by nothing. At most ten of each are listed. none: nothing to say.
export function shapeNotice(misfit, unheld) {
  if (!misfit.length && !unheld.length) return null;
  return 'SHAPE  This turn left code that needs another look.'
    + (misfit.length ? `\n\n${misfit.length} function(s) that fit none of the three shapes:\n${misfit.slice(0, 10).join('\n')}${misfit.length > 10 ? `\n    …and ${misfit.length - 10} more (rdv glue --shape)` : ''}\nA function does one of three things. It decides: a few decisions (six at most), calling nothing else of this project. It composes: it calls this project's functions and decides at most once itself. Or it touches the outside (keys, the screen, the clock, randomness) and decides at most once. Split each of these along those lines, and give every piece a name someone using the product would recognise.` : '')
    + (unheld.length ? `\n\n${unheld.length} small function(s) that decide something and are held by nothing:\n${unheld.slice(0, 10).join('\n')}${unheld.length > 10 ? `\n    …and ${unheld.length - 10} more` : ''}\nIf one holds a rule of the product (a price, a rate, a limit, a formula, the condition for something to happen), make it a word: its own file, a contract, recorded answers. If it only lays things out or wires them together, leave it.` : '')
    + '\n\nSay in your report what you split or recorded, and name anything you left as it is with one line saying why. Do not hide logic to make this go away. Each function is brought up once.';
}
