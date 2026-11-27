// How the review's report counts the tests a pull request added and removed.
export function testsDelta(added, removed) {
  return [added && `${added} added`, removed && `${removed} removed`].filter(Boolean).join(', ') || 're-hashed';
}
