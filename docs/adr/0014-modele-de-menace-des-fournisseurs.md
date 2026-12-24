# ADR-0014 — Modèle de menace des fournisseurs

- **Statut** : proposé (2026-12-24, #507)
- **Portée** : `paulperigault.fr` et `design.paulperigault.dev`. L'infrastructure personnelle a son propre ADR, dans son dépôt.

## Contexte

Les deux sites sont statiques et publics. Ils reposent sur Cloudflare (DNS, TLS, hébergement, Worker du formulaire, registrar du `.dev`), OVH (registrar du `.fr`), GitHub (code, CI, signature) et npm. Une erreur ou une compromission chez l'un d'eux ne doit pas suffire à nous tromper longtemps, ni à nous bloquer.

Ce que nous protégeons, dans l'ordre : ce que lisent les visiteurs (intégrité), les messages du formulaire et l'e-mail, la disponibilité. Hors portée : un poste du propriétaire compromis, un État qui contraint un fournisseur.

## Décision

Aucun fournisseur n'est cru sur parole : nous cherchons pour chaque dépendance une parade chez nous, prouvée par une commande. Ce qui n'en a pas est écrit ici.

| Dépendance | Ce qui peut arriver | Ce que nous contrôlons | Parade | Risque qui reste |
| --- | --- | --- | --- | --- |
| **TLS** (Cloudflare) | version ou échange de clés affaibli ; Cloudflare termine TLS et lit tout | le minimum TLS des zones ; rien sur les hôtes Pages | contrôle quotidien des six hôtes (`npm run check:transport`, #503), minimum TLS 1.3 (#501) ; secours où nous terminons TLS (#504) | tant que Cloudflare sert le site, il peut lire et modifier les réponses ; TLS 1.2 reste accepté sur Pages (#502) |
| **Certificats** (Let's Encrypt, Google Trust Services, SSL.com, Sectigo) | un certificat émis pour un autre, une chaîne P-256 bientôt refusée | la liste CAA, le contrôle de la chaîne | CAA en OpenTofu (`infra/modules/dns-caa`), `npm run check:cert-chain`, `npm run check:transport` | CAA lie les autorités honnêtes, pas une autorité compromise ; personne ne surveille encore les journaux Certificate Transparency |
| **DNS** (Cloudflare) | réponses falsifiées en route, enregistrement changé | les enregistrements en OpenTofu, DNSSEC | DNSSEC du `.fr` (actif) et du `.dev` (#506), plan OpenTofu sur chaque PR, comparaison quotidienne du CAA, du DS et du DMARC publiés avec le code (`npm run check:transport`) | Cloudflare détient les clés de signature : DNSSEC ne protège pas contre lui. Un `A`, `CNAME` ou `MX` changé hors du code n'est vu qu'au plan suivant |
| **Registrar du `.fr`** (OVH) | délégation ou DS changés | compte d'écriture limité à ce domaine et à l'IP du propriétaire, compte de lecture limité à ce domaine | plan quotidien (`registrar-drift.yml`) | le compte OVH lui-même ; sans ses secrets de lecture, le plan est sauté et le run reste vert |
| **Registrar du `.dev`** (Cloudflare) | domaine et DNS perdus ensemble avec le compte | rien | aucune : Cloudflare Registrar [impose ses serveurs de noms](https://developers.cloudflare.com/registrar/faq/) | compte perdu : `design.paulperigault.dev` et le formulaire n'ont pas de secours avant un transfert du domaine |
| **Hébergement** (Cloudflare Pages) | panne, compte suspendu, fichiers remplacés | l'artefact, les en-têtes | secours Caddy essayé en CI (#504), en-têtes comparés à `public/_headers` (`npm run check:live`) | personne ne compare encore les fichiers servis à ceux qui ont été construits |
| **CI** (GitHub Actions) | étape ou action modifiée, artefact remplacé | actions épinglées par SHA, droits minimaux, jeton Pages isolé | provenance signée puis vérifiée avant l'envoi (#505) | GitHub signe et vérifie : rien contre GitHub lui-même. Le site se construit aussi en local. Le code du Worker est déployé sans provenance (#510) |
| **Documentation du design system** (construite par Cloudflare depuis Git) | build modifié sans trace | le code, les en-têtes générés | mêmes contrôles externes que le site ; en-têtes et secours Caddy essayés dans la CI de son dépôt ([design-system #574](https://github.com/PaulPerigault/design-system/pull/574)) | aucune provenance : le build n'est pas le nôtre |
| **Registre npm** | paquet piégé | versions et empreintes figées par le lockfile | `npm audit signatures` avant le build du site (#505), `npm audit` | une version piégée et correctement signée, avant son signalement. Le Worker n'a pas le contrôle des signatures, et `deploy-worker.yml` installe ses paquets, scripts compris, dans le job qui reçoit ensuite le jeton de déploiement (#510) |
| **E-mail** (iCloud, Resend) | usurpation de l'expéditeur | SPF, DKIM, DMARC | DMARC en OpenTofu, vérifié par `npm run check:transport` | `p=none` sur le `.fr` : l'usurpation est vue, pas refusée. SPF et DKIM ne sont pas contrôlés en production |
| **Formulaire** (Cloudflare Worker, Resend) | messages lus ou perdus | le code du Worker, qui ne garde et ne journalise rien | aucune : les deux fournisseurs voient le message en clair | un visiteur qui veut éviter les deux écrit par e-mail, lien affiché sur la page |

## État au 24 décembre 2026

Écrit et pas encore en production : CAA des deux zones, DMARC du `.fr`, `p=quarantine` du `.dev` (code fusionné, jamais appliqué), TLS 1.3 minimum (#501), DNSSEC du `.dev` (#506). `check:transport` les signale comme écarts connus, avec une date limite : passé celle-ci, il échoue.

## Conséquences

- Le contrôle externe se lance de n'importe quelle machine avec Docker et Node, sans GitHub ni secret. En CI, il dépend de GitHub : si GitHub s'arrête, l'alerte aussi.
- Le secours n'est pas exposé. La bascule est une décision du propriétaire (`docs/runbook-fallback.md`).
- À décider par le propriétaire : transférer le `.dev` hors de Cloudflare (payant), ou servir la documentation sous le `.fr`.

## Options écartées

- **Deux hébergeurs actifs en permanence** : deux configurations TLS à tenir et un coût, pour un site personnel.
- **Chiffrer jusqu'à notre serveur, sans Cloudflare** : c'est le secours. Le choisir au quotidien expose une machine à nous et retire la protection contre les attaques de volume.
- **Limiter le CAA à une seule autorité** : Cloudflare change d'autorité sans prévenir, le renouvellement échouerait.
