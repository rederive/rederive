// The rungs a graded artifact has reached: its types were checked, and it gave every answer it could be run on, having been run on at least one.
export function gradeRungs(typeApplicable, typeOk, missed, ran) {
  const rungs = [];
  if (typeApplicable && typeOk === true) rungs.push('type-checked');
  if (missed === 0 && ran > 0) rungs.push('harness-verified');
  return rungs;
}
