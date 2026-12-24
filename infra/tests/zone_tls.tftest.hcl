# Module zone-tls avec un provider simulé : aucun appel à Cloudflare, aucun secret (`tofu test`).
mock_provider "cloudflare" {}

variables {
  zone_id = "zone-de-test"
}

run "tls_1_3_par_defaut" {
  command = plan

  module {
    source = "./modules/zone-tls"
  }

  assert {
    condition     = cloudflare_zone_setting.min_tls_version.setting_id == "min_tls_version" && cloudflare_zone_setting.min_tls_version.value == "1.3" && cloudflare_zone_setting.min_tls_version.zone_id == "zone-de-test"
    error_message = "TLS 1.3 minimum attendu sur la zone."
  }
}

run "retour_arriere_en_1_2" {
  command = plan

  module {
    source = "./modules/zone-tls"
  }

  variables {
    min_version = "1.2"
  }

  assert {
    condition     = cloudflare_zone_setting.min_tls_version.value == "1.2"
    error_message = "Le retour arrière doit donner TLS 1.2."
  }
}

run "version_obsolete_refusee" {
  command = plan

  module {
    source = "./modules/zone-tls"
  }

  variables {
    min_version = "1.1"
  }

  expect_failures = [var.min_version]
}
