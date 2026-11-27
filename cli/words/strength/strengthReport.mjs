// The line rdv strength prints for one word: how many deliberate breaks its recorded answers catch, and how many by never finishing.
export function strengthReport(name, caught, total, answers, hung) {
  return `STRENGTH  ${name}   catches ${caught} of ${total} deliberate breaks   (${answers} recorded answers)${hung > 0 ? `   ${hung} of them by never finishing` : ''}`;
}
