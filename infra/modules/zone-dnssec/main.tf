# Signe la zone. Sans DS au registre, la signature ne protège rien et ne casse rien.
resource "cloudflare_zone_dnssec" "zone" {
  zone_id = var.zone_id
  status  = "active"
}
