# Module `zone-tls`

Version TLS minimale d'une zone Cloudflare (`min_tls_version`). Utilisé pour `paulperigault.dev` et `paulperigault.fr` : TLS 1.3, seule version qui permet le chiffrement post-quantique (X25519MLKEM768).

**Limite** : Cloudflare ne permet pas de régler la version minimale d'un hôte Pages ([documentation](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/minimum-tls/)). `paulperigault.fr` et `design.paulperigault.dev` restent donc ouverts à TLS 1.2. Un navigateur récent y négocie quand même TLS 1.3 : le protocole empêche de le faire redescendre.

| Ressource                                 | Rôle                        |
| ----------------------------------------- | --------------------------- |
| `cloudflare_zone_setting.min_tls_version` | version minimale de la zone |

## Entrées

`zone_id`, `min_version` (`1.3` par défaut, `1.2` pour un retour arrière).

**Retour arrière** : mettre `min_version = "1.2"` et appliquer. Retirer le module ne suffit pas, l'API ne sait pas effacer ce réglage.

Testé par `infra/tests/zone_tls.tftest.hcl` (provider simulé).
