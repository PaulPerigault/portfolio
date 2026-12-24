# Module zone-dnssec avec un provider simulé : aucun appel à Cloudflare (`tofu test`).
mock_provider "cloudflare" {}

run "zone_signee" {
  command = plan

  module {
    source = "./modules/zone-dnssec"
  }

  variables {
    zone_id = "zone-de-test"
  }

  assert {
    condition     = cloudflare_zone_dnssec.zone.status == "active" && cloudflare_zone_dnssec.zone.zone_id == "zone-de-test"
    error_message = "La zone donnée doit être signée."
  }
}
