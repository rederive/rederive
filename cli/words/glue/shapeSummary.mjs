// The first line of rdv glue --shape: how many functions outside the dictionary were judged, how many fit each shape, and how many fit none.
export function shapeSummary(s) {
  return `Shape: ${s.judged} function(s) outside the dictionary (and ${s.words} inside it, not judged here). ${s.fit} fit: ${s.leaf} that decide, ${s.composite} that compose${s.lists > 0 ? ` (${s.lists} written as a list of words)` : ''}, ${s.edge} at the edge. ${s.misfits} do not.\n`;
}
