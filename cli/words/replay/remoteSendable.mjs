import { importsOther } from './importsOther.mjs';
// Whether a word can be sent to the held-out verifier, which runs one file on its own, given the text of the word's file as
// it is now and as it was at the commit compared against (none where there is no such file): a word whose file is missing
// now is gone; a word whose file brings in other files, now or as it was, is not sent; any other is sent.
export function remoteSendable(head, was) {
  const either = { true: 'notSent', false: { true: 'notSent', false: 'send' }[String(importsOther(was))] }[String(importsOther(head))];
  return { true: 'gone', false: either }[String(head === null)];
}
