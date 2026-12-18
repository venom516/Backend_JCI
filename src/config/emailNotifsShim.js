/**
 * Contournement de src/config/email.js — SANS modifier ce fichier.
 *
 * Pourquoi ce fichier existe
 * --------------------------
 * Dans email.js, le bloc module.exports liste les fonctions sous forme courte :
 *
 *     module.exports = { sendEmail, ..., sendNewEventEmail, ... };
 *
 * Les fonctions encore suspendues sont :
 *   sendNewPublicationEmail
 *
 * En JavaScript non strict, un identifiant non declare dans un objet est
 * d'abord cherche dans la portee globale. Definir global.<nom> AVANT le
 * require() suffit donc a evanter le ReferenceError au chargement :
 *
 *     ReferenceError: sendNewPublicationEmail is not defined
 *
 * Ce shim doit donc etre require() AVANT email.js (fait en tete de server.js).
 * Aucun email n'est envoye : ce sont des no-op.
 */

const NOTIFS_SUSPENDUES = [
  'sendNewPublicationEmail',
];

let installes = 0;

for (const nom of NOTIFS_SUSPENDUES) {
  if (typeof global[nom] === 'undefined') {
    global[nom] = async () => ({ skipped: true, raison: 'notifications email suspendues' });
    installes++;
  }
}

console.log(`\x1b[33m[shim] ${installes} notification(s) email desactivee(s) : ${NOTIFS_SUSPENDUES.join(', ')}\x1b[0m`);

module.exports = { NOTIFS_SUSPENDUES };
