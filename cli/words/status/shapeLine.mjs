// The line of rdv's status about shape: how many functions outside the dictionary fit none of the three shapes, or none when nothing was judged.
export function shapeLine(misfits, judged) {
  if (judged <= 0) return null;
  return `  Shape: ${misfits > 0 ? `${misfits} of the ${judged} function(s) outside the dictionary fit none of the three shapes. To see which: rdv glue --shape` : `all ${judged} function(s) outside the dictionary decide, compose, or touch the outside, and only one of those.`}`;
}
