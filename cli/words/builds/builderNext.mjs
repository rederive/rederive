// What is done next with one builder's file while a build is graded, given what is known of it so far: it wrote nothing; it
// is to be read as a composition first; it was refused as one; it is to be loaded; it does not load; or it is graded. It is
// asked again after each of the two things that can be done (the reading and the loading) with what that showed.
export function builderNext(f) {
  if (!f.present) return 'missing';
  if (f.composition && !f.checked) return 'checkComposition';
  if (f.refused !== null) return 'refused';
  if (f.loaded === null) return 'load';
  return f.loaded ? 'grade' : 'broken';
}
