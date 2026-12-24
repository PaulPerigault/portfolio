variable "zone_id" {
  description = "Zone Cloudflare à régler."
  type        = string
}

variable "min_version" {
  description = "Version TLS minimale. `1.3` par défaut ; `1.2` est le seul retour arrière admis."
  type        = string
  default     = "1.3"

  validation {
    condition     = contains(["1.2", "1.3"], var.min_version)
    error_message = "Version attendue : 1.3, ou 1.2 pour un retour arrière."
  }
}
