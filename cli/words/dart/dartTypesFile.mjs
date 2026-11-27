// The text of types.dart in a Dart builder's room: the classes and enums the function takes and answers, written out as data; none when it uses neither.
export function dartTypesFile(classes, enums) {
  if (classes.length + enums.length === 0) return null;
  const written = [
    ...classes.map((c) => `class ${c.name} {\n${c.fields.map((f) => `  ${f.type} ${f.name};`).join('\n')}\n  ${c.name}(${c.fields.map((f) => `this.${f.name}`).join(', ')});\n}`),
    ...enums.map((e) => `enum ${e.name} { ${e.values.join(', ')} }`),
  ];
  return `// The shapes this function takes and answers. They are data: fields and a constructor. Do not edit.\nimport 'dart:typed_data';\n\n${written.join('\n\n')}\n`;
}
