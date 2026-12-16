export interface CoAuthor {
  name: string;
  /** Empty when the line names only a person. */
  email: string;
}

const TRAILER = /^\s*co-authored-by\s*:(.*)$/i;
const PERSON = /^(.*?)<([^<>]*)>$/;

/**
 * The people named by `Co-Authored-By` lines of a commit message. Every line counts, in any letter case and in any paragraph,
 * because squash merges put trailers in the middle. A person is listed once: repeats are found by email, or by name when
 * there is no email, and the first spelling wins. The patterns end in no optional spaces; the values are trimmed in code, so the
 * time stays linear in the length of the message.
 */
export function coAuthorsOf(message: string): CoAuthor[] {
  const found = new Map<string, CoAuthor>();
  for (const line of message.split(/\r?\n/)) {
    const value = TRAILER.exec(line)?.[1].trim();
    if (!value) continue;
    const person = PERSON.exec(value);
    const email = person ? person[2].trim() : "";
    const name = person ? person[1].trim() : value;
    const label = name || email;
    if (!label) continue;
    const key = email ? `email:${email.toLowerCase()}` : `name:${label.toLowerCase()}`;
    if (!found.has(key)) found.set(key, { name: label, email });
  }
  return [...found.values()];
}
