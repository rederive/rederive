// The error a Dart harness's answer stands for, or none when it answered: the function threw, its answer cannot be recorded, or the input could not be handed over.
export function dartAnswerError(threw, miss, harness) {
  if (threw !== null) return { message: threw, harness: false };
  if (miss !== null) return { message: `not a value this can record: ${miss}`, harness: false };
  if (harness !== null) return { message: `this input cannot be handed to the Dart function: ${harness}`, harness: true };
  return null;
}
