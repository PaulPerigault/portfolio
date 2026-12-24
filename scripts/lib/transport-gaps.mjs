// Écarts connus au 2026-12-24 : avertissement avant `until`, échec à partir de cet instant.
// Retirer une entrée dès que le contrôle le demande.
const until = new Date('2027-02-01T00:00:00Z');
const gap = (id, reason) => ({ id, until, reason });

export const GAPS = [
  ...[
    'www.paulperigault.fr',
    'paulperigault.dev',
    'www.paulperigault.dev',
    'contact.paulperigault.dev',
  ].map((host) => gap(`tls-versions:${host}`, 'TLS minimal pas encore appliqué (#501)')),
  gap('caa-absent:paulperigault.fr', 'CAA déclaré mais pas encore appliqué'),
  gap('caa-absent:paulperigault.dev', 'CAA déclaré mais pas encore appliqué'),
  gap('dmarc-absent:paulperigault.fr', 'DMARC déclaré mais pas encore appliqué'),
  gap('dmarc-weak:paulperigault.dev', 'quarantaine déclarée mais pas encore appliquée'),
  gap(
    'dnssec-ds:paulperigault.dev',
    'DNSSEC pas encore activé (#506) ; Cloudflare, registrar, publie le DS',
  ),
];
