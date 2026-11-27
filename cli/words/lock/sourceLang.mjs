// The language a function's file is held in, from what kind of file it is: Go, Dart, TypeScript, or else JavaScript.
export function sourceLang(go, dart, ext) {
  if (go) return 'go';
  if (dart) return 'dart';
  return /\.[mc]?tsx?$/.test(ext) ? 'ts' : 'js';
}
