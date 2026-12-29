// These values end up in file paths and URLs, so only allow what they can
// really contain.
export const isGameId = (value) =>
  typeof value === 'string' && /^[\dA-Za-z]{4,50}$/.test(value);

export const isCmocEntryNo = (value) =>
  typeof value === 'string' && /^\d{12}$/.test(value);
