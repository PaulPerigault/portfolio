# ADR-0013 : site de secours avec Caddy

## Contexte

Les deux sites dépendent de Cloudflare Pages. Rien n'est prêt pour servir les mêmes fichiers ailleurs.

## Décision

- `fallback/Caddyfile` sert `dist/` avec Caddy 2.11.9, sans conteneur ni service exposé en temps normal.
- TLS 1.3 seul, clé de certificat P-384, groupes X25519MLKEM768 puis x25519. x25519 reste pour les clients sans ML-KEM : TLS 1.3 empêche une descente forcée entre les deux.
- Les en-têtes sont générés depuis `public/_headers`. La génération échoue quand Caddy ne peut pas reproduire Pages (valeurs jointes, retrait seul suivi d'une pose, paramètre de chemin, `_redirects`).
- `npm run check:fallback` contrôle le résultat avec l'autorité locale et jetable de Caddy.

## Conséquences

La bascule reste manuelle (`docs/runbook-fallback.md`). Le formulaire de contact n'a pas de secours.
