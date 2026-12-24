# Module `zone-dnssec`

Signe une zone Cloudflare (DNSSEC). Utilisé pour `paulperigault.dev`, dont le registrar est Cloudflare : il publie le DS lui-même, [un à deux jours après](https://developers.cloudflare.com/dns/dnssec/). La zone `paulperigault.fr` garde sa propre ressource dans `zone-fr` et son DS chez OVH.

| Variable  | Rôle                     |
| --------- | ------------------------ |
| `zone_id` | Zone Cloudflare à signer |

## Appliquer (propriétaire)

```shell
npm run infra:tf -- plan -out=dnssec-dev.tfplan '-target=module.dev_dnssec'
npm run infra:tf -- apply dnssec-dev.tfplan
```

Le plan doit montrer une seule création.

## Vérifier

Un à deux jours plus tard :

```shell
dig +short DS paulperigault.dev @8.8.8.8
dig +dnssec A paulperigault.dev @8.8.8.8 | grep 'flags:'
```

La première commande rend un DS, la seconde montre `ad`. Un `SERVFAIL` à la seconde est une panne : revenir en arrière.

## Revenir en arrière

Ne pas retirer la signature tant que le DS est publié : les résolveurs qui valident répondraient `SERVFAIL`.

1. Désactiver DNSSEC pour `paulperigault.dev` dans le tableau de bord Cloudflare (réglages DNS), qui est aussi le registrar. Le retrait du DS prend un à deux jours et ne s'accélère pas.
2. Attendre que la première commande ne rende plus rien.
3. Retirer `module "dev_dnssec"` de `infra/main.tf` par une PR, puis `plan` et `apply`.
