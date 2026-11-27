// What a Dart function is called on, decided from where it stands: "none" (a top-level function, or a static one), "on" (a
// member of an extension: the type the extension is on), or "class" (a member of a class: the class, if it has fields to hand
// over). A member of an abstract class, or of a class built on another, cannot be held, and throws saying why.
export function dartReceiverGate(className, isStatic, hasOn, isAbstract, base) {
  if (className === null || isStatic) return 'none';
  if (hasOn) return 'on';
  if (isAbstract) throw new Error(`the class ${className} is abstract: there is nothing to make and call. Hold a class that fills it in, or the function that decides`);
  // a class built on another holds what that one holds too, which is not written here (an action, a notifier, a widget). Equatable holds nothing.
  if (base !== null && base !== 'Equatable') throw new Error(`the class ${className} is built on ${base}, so what it holds is not written in it and cannot be handed over. Hold the part that decides as a function of plain data`);
  return 'class';
}
