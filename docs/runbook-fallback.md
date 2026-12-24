# Runbook : site de secours avec Caddy (propriétaire)

`fallback/Caddyfile` sert `dist/` hors de Cloudflare Pages : TLS 1.3 seul, X25519MLKEM768 (x25519 pour les clients sans ML-KEM), certificat P-384 de Let's Encrypt, mêmes en-têtes que la production. Décision : `docs/adr/0013-site-de-secours-caddy.md`. Les commandes DNS et DNSSEC de référence sont dans [runbook-cloudflare.md](runbook-cloudflare.md) §4.

## 0. Quand et qui

1. Seul le propriétaire décide. Motifs : compte Cloudflare perdu ou suspendu, Pages en panne sans délai de rétablissement acceptable, réglage TLS de Cloudflare devenu inacceptable.
2. Une panne courte ne justifie pas la bascule : DNS et certificats prennent au moins une heure.

## 1. Préparer la machine

1. Une machine que le propriétaire a déjà, joignable d'Internet sur les ports 80 et 443, avec une adresse fixe (`IP_SECOURS`). Rien n'est exposé aujourd'hui, et rien ne doit coûter.
2. Installer Caddy 2.11.9 depuis sa release officielle et comparer l'empreinte de l'archive à celle qu'épingle la CI (`.github/actions/setup-caddy/action.yml`, archive Linux amd64).
3. Construire le site (`npm ci`, puis `npm run build`), ou reprendre l'artefact `site` de la CI. Un `dist/` à jour gardé hors de GitHub évite d'en dépendre.
4. Depuis la racine du dépôt (les ports 80 et 443 demandent un droit particulier sous Linux) :

```shell
node scripts/fallback-headers.mjs
caddy run --config fallback/Caddyfile
```

Lancé comme service depuis un autre dossier : donner un chemin absolu dans `FALLBACK_ROOT`, sinon toutes les pages répondent 404.

Il sert `paulperigault.fr` et redirige `www.paulperigault.fr`, `paulperigault.dev` et `www.paulperigault.dev`.

## 2. Certificats

1. Le CAA doit autoriser `letsencrypt.org` (c'est le cas).
2. Le domaine est sous HSTS : un visiteur ne peut pas passer outre une erreur de certificat.
3. Coupure courte acceptée : Caddy obtient le certificat seul dès que le DNS pointe sur lui.
4. Sans coupure (cas A seulement : en B, le défi DNS demande la zone perdue, donc une coupure le temps d'obtenir le certificat) : obtenir avant la bascule un certificat P-384 par défi DNS-01 (par exemple `certbot --manual --preferred-challenges dns --key-type ecdsa --elliptic-curve secp384r1`, un `-d` par nom), puis écrire `tls <chaîne> <clé> {` à la place de `tls {` dans `fallback/Caddyfile`. Ce certificat ne se renouvelle pas seul.

## A. Pages en panne, DNS encore chez Cloudflare

1. Démarrer Caddy (§1).
2. PR dans `infra/` : `fr_site_host = "github-pages"`, et dans `module "zone_fr"` (`infra/main.tf`) `github_pages_ipv4 = ["IP_SECOURS"]` et `github_pages_host = var.canonical_domain`. Malgré leur nom, ces variables créent des enregistrements en **DNS seul** : `A` sur l'apex, `CNAME` `www` vers l'apex. Ce plan détruit les `CNAME` du site et les domaines Pages : la même PR doit écrire leurs adresses exactes, lues dans le plan, dans `infra/allowed-destroys.txt`, sinon l'`apply` est refusé.
3. `npm run infra:tf -- plan`, relire, puis `apply`.
4. `design.paulperigault.dev` : dans `infra/main.tf`, remplacer `module "ds_docs_dns"` (CNAME proxifié) par un enregistrement `A` en DNS seul vers `IP_SECOURS` (destruction à déclarer aussi). Ses fichiers et son Caddyfile viennent du dépôt design-system : `apps/docs/deploy/Caddyfile`, écrit par `npm -w @paulperigault/docs run build`. Un seul Caddy peut écouter sur les ports 80 et 443 : copier le bloc `design.paulperigault.dev { … }` de ce fichier (sans son bloc d'options globales, identique) à la fin de `fallback/Caddyfile`, écrire un chemin absolu dans les deux lignes `root`, ne définir aucune variable `FALLBACK_*`, puis `caddy validate --config fallback/Caddyfile`.
5. La redirection `.dev` reste chez Cloudflare : rien à changer.

## B. Compte Cloudflare perdu

Le state OpenTofu est dans R2, donc perdu lui aussi : tout se fait à la main chez OVH.

**Ne pas changer les serveurs de noms tant que l'ancien DS est publié** : la nouvelle zone n'est pas signée par la clé qu'il désigne, et les résolveurs validants répondent `SERVFAIL`. Le domaine devient injoignable, site et messagerie.

1. Démarrer Caddy (§1).
2. Préparer la zone OVH de `paulperigault.fr` (conservée, mais périmée) avec les enregistrements de `infra/modules/zone-fr/records.tf` : les deux `MX`, les `TXT` (SPF, Apple, Google, DMARC, autorisation de rapports), le `CNAME` DKIM. Ajouter le `CAA` avec `letsencrypt.org`, un `A` `@` vers `IP_SECOURS` et un `CNAME` `www` vers l'apex. Retirer les anciens `A` de GitHub Pages.
3. OVH : supprimer le DS. Attendre qu'il ait disparu de 1.1.1.1 et 8.8.8.8, puis encore son TTL (3600 s), comme aux §4.2 et §4.3.
4. OVH : remettre les serveurs de noms d'OVH (`dns14.ovh.net`, `ns14.ovh.net`).
5. Vérifier `MX` et `A`, attendre une heure (§4.5), puis réactiver DNSSEC chez OVH, ce qui publie un nouveau DS.
6. `paulperigault.dev` et `design.paulperigault.dev` : **pas de bascule possible**. Le registrar du `.dev` est Cloudflare, qui [impose ses serveurs de noms](https://developers.cloudflare.com/registrar/faq/) : compte perdu, domaine perdu avec lui jusqu'à un transfert vers un autre registrar, qui demande l'accès au compte ou le support de Cloudflare. En attendant, servir la documentation sous un nom du `.fr` (`design.paulperigault.fr`, un `A` vers `IP_SECOURS`, même bloc qu'au point A.4 avec ce nom).

## 3. Ce qui n'a pas de secours

Le formulaire de contact (Worker et Turnstile) : la page garde son lien `mailto:`.

## 4. Vérifier

```shell
npm run check:live
npm run check:transport
npm run check:cert-chain
```

Vérifier aussi qu'un e-mail de test arrive. `check:cert-chain` lit aussi `contact.paulperigault.dev` : échec attendu si le compte est perdu. `check:transport` (Docker) échouera aussi sur les hôtes du `.dev`, et sur le CAA s'il n'autorise que `letsencrypt.org`.

## 5. Retour arrière

- Après A : PR inverse (`fr_site_host = "cloudflare-pages"`, les autres changements annulés), `plan`, `apply`, contrôles du §4, puis arrêter Caddy.
- Après B : recréer le compte et les zones avec OpenTofu, puis refaire [runbook-cloudflare.md](runbook-cloudflare.md) §4 et §5, avec la même règle : retirer le DS et attendre avant de changer les serveurs de noms. Arrêter Caddy seulement quand les contrôles passent.
