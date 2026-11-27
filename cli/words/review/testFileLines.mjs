// The review's lines for what changed in a test file besides answers and inputs: other keys of a test, keys of the file, the order, and tests moved between the visible and the hidden set.
export function testFileLines(otherChanged, fileChanged, reordered, moved) {
  return [...otherChanged.map((x) => `- Test \`${x.name}\`: its ${x.keys.map((k) => `\`${k}\``).join(', ')} changed`),
    ...fileChanged.map((k) => `- The test file's \`${k}\` changed${k === 'encoding' ? ': this changes what every value means' : ''}`),
    ...(reordered ? ['- The order of the tests changed.'] : []),
    ...moved.map((x) => `- Test \`${x.name}\` moved from the ${x.from} set to the ${x.to} set${x.to === 'visible' ? ': the builders can now see it' : ''}`)];
}
