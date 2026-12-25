// E-Mail-Normalisierung, identisch zum Frontend (local-gateway.js).

/** @param {unknown} email */
export const normEmail = (email) => String(email).trim().normalize('NFC').toLowerCase();
