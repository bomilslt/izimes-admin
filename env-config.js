/**
 * env-config.js — Injection des variables d'environnement Cloudflare dans window.ENV
 * 
 * Ce script doit être inclus AVANT les autres scripts JS dans index.html
 * Cloudflare Pages peut remplacer ce fichier ou injecter les variables via _headers/redirects
 */

// Variables par défaut pour le développement local
window.ENV = window.ENV || {
  SUPERADMIN_API_BASE_URL: 'http://127.0.0.1:5000/superadmin/api'
};

// Sur Cloudflare Pages, ces variables peuvent être injectées via:
// 1. Remplacement de ce fichier pendant le build
// 2. Variables d'environnement dans les settings du projet
// 3. Injection via un edge function

console.log('[ENV] Configuration chargée:', window.ENV);
