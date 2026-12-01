/** Escapes a string so it can be used inside a RegExp. */
export const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** RegExp that matches a URL whose pathname starts with the given path. */
export const pathRegex = (p: string): RegExp => new RegExp(`${escapeRegex(p)}(/|\\?|#|$)`);
