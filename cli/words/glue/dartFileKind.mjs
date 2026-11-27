// What kind of Dart file this is, for the measure of where logic lives: "generated" (a tool wrote it: nobody's logic to hold),
// "flutter" (it imports Flutter or dart:ui, so it cannot run on the Dart VM and nothing in it can be held where it is), or "plain".
const MADE = ['g', 'freezed', 'mapper', 'gen', 'gr', 'config', 'chopper', 'mocks'];
export function dartFileKind(path, src) {
  const lines = src.split('\n').map((l) => l.replace(/^[ \t]+/, ''));
  if (MADE.some((m) => path.endsWith(`.${m}.dart`)) || lines.some((l) => l.startsWith('// GENERATED CODE'))) return 'generated';
  if (lines.some((l) => /^import[ \t]+['"](?:package:flutter\/|dart:ui)/.test(l))) return 'flutter';
  return 'plain';
}
