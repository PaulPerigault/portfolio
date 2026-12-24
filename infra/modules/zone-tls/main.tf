# Version TLS minimale d'une zone. Elle vaut pour les hôtes proxifiés de la zone, sauf ceux de
# Cloudflare Pages, dont la version minimale n'est pas réglable (README.md de ce module).
# L'API n'a pas de suppression pour ce réglage : retirer ce module ne rétablit pas l'ancienne valeur.
resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = var.zone_id
  setting_id = "min_tls_version"
  value      = var.min_version
}
