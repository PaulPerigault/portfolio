# Infrastructure : domaines, HTTPS, en-têtes, référencement

> Cloudflare (zones `paulperigault.dev` et `paulperigault.fr`, enregistrements, redirections, limitation de débit, DNSSEC) est décrit en **OpenTofu** dans `infra/` et appliqué par le propriétaire. Restent **hors du dépôt** : le registrar OVH (DNSSEC, serveurs de noms, DS : `docs/runbook-cloudflare.md` §4), les réglages GitHub et les consoles des moteurs. `npm run check:live` vérifie le site réellement en ligne et dit exactement ce qui manque.

## 1. Domaine canonique et HTTPS (Cloudflare Pages)

Le site est servi par le projet Cloudflare Pages `paulperigault` (ADR-0008, `infra/modules/pages-site`), déployé par `deploy.yml`. La zone `paulperigault.fr` est chez Cloudflare ; l'apex et `www` sont des `CNAME` **Proxied** vers `paulperigault.pages.dev`, déclarés comme domaines personnalisés du projet (`custom_domains`). Procédure de bascule et retour arrière : `docs/runbook-cloudflare.md`. GitHub Pages n'est plus utilisé (#208) : aucun fichier `CNAME`, aucun enregistrement `A` vers GitHub.

## 2. `paulperigault.dev` → `paulperigault.fr` (301)

Le `.dev` appartient à une extension **HSTS préchargée** : les navigateurs n'y parlent qu'en HTTPS. Une redirection « web » d'un registrar qui ne sert que du HTTP ne fonctionne donc pas ; il faut un redirecteur qui sert aussi du HTTPS. Avec Cloudflare :

1. Ajouter `paulperigault.dev` à Cloudflare (plan gratuit) et pointer les serveurs de noms chez le registrar.
2. DNS : il faut que l'apex et `www` soient **Proxied**, pour que Cloudflare réponde lui-même et applique la règle de redirection. État réel (relevé du 2026-10-13) : quatre `A` `@` vers les adresses de GitHub Pages (`185.199.108.153` à `185.199.111.153`) et un `CNAME` `www` vers `paulperigault.github.io`, tous proxifiés. Le trafic ne doit pas atteindre GitHub Pages : la redirection de l'étape 3 répond avant. Une adresse factice (`192.0.2.1`) conviendrait aussi. Ces enregistrements, créés à la main, ne sont pas encore dans `infra/` ; ne pas les modifier sans raison.
3. Redirection : module `infra/modules/canonical-redirect` (`dev_redirect` dans `infra/main.tf`) : `http.host in {"paulperigault.dev" "www.paulperigault.dev"}` → `concat("https://paulperigault.fr", http.request.uri.path)`, **301**, paramètres conservés. Le ruleset existait (créé à la main, apex seulement : relevé du 2026-10-19, `www.paulperigault.dev` répondait **404 servi par GitHub Pages**) : il est **importé** (`infra/imports.tf`, identifiant donné par `npm run infra:rulesets`), et l'`apply` y ajoute `www`.
4. `www.paulperigault.fr` → apex : règle `fr_www_redirect` (même module, zone `.fr`), active depuis que `www` est proxifié (runbook §5) ; Cloudflare Pages ne fait pas cette redirection lui-même.

## 3. En-têtes HTTP et réglages Cloudflare pour `paulperigault.fr`

Les en-têtes de sécurité viennent de `public/_headers` (servi par Cloudflare Pages, testé par `scripts/pages-headers.test.mjs`) ; aucune _Transform Rule_ n'est nécessaire, et `npm run check:live` exige les 8 en-têtes avec leurs valeurs exactes. HSTS sans `includeSubDomains` : tous les sous-domaines du `.fr` ne sont pas forcément en HTTPS (préparé, avec ses risques, par #210). N'ajouter `preload` qu'une fois tout stable (l'inscription à la liste de préchargement est difficile à défaire).

**Désactivés dans la zone `.fr` par OpenTofu** (module `zone-fr` : `cloudflare_zone_setting`, `cloudflare_bot_management`), sinon ils cassent le site ou ses garanties :

- _Scrape Shield → Email Address Obfuscation_ : réécrit l'adresse e-mail avec un script que la CSP bloque (le lien `mailto:` deviendrait « [email protected] »).
- _Speed → Rocket Loader_ : script tiers, contraire à la CSP. _Auto Minify_ n'existe plus ; l'injection automatique de _Web Analytics_ (réglage du site, hors zone) reste à vérifier dans le tableau de bord : contraire à la mention « aucune mesure d'audience ».
- _Security → Bots → Block AI bots_ et _AI Crawl Control / Managed robots.txt_ : Cloudflare bloquerait GPTBot, ClaudeBot, etc. ou réécrirait `robots.txt`, à l'opposé du but (être connu des assistants IA).

**TLS 1.3 minimum** (module `zone-tls`, les deux zones) : le chiffrement post-quantique n'existe qu'en TLS 1.3. Inventaire du 2026-12-24 :

| Hôte | Service | Effet du réglage |
| --- | --- | --- |
| `paulperigault.fr`, `design.paulperigault.dev` | Cloudflare Pages | **aucun** : Cloudflare ne permet pas de le régler pour Pages, TLS 1.2 reste accepté |
| `www.paulperigault.fr`, `paulperigault.dev`, `www.paulperigault.dev` | redirection 301 | TLS 1.0 à 1.2 refusés |
| `contact.paulperigault.dev` | Worker du formulaire, appelé par le navigateur | TLS 1.0 à 1.2 refusés |
| MX, SPF, DKIM, `send`, `rsend` | messagerie iCloud et Resend, DNS seul | aucun : ce trafic ne passe pas par le proxy |

Aucun service de ces zones n'exige TLS 1.2. Risque restant : un robot limité à TLS 1.2 ne suivrait plus les redirections. Des propriétaires de sites l'ont signalé pour Bingbot (2020 et 2021) et l'aperçu de liens LinkedIn (2023), sans confirmation récente. Les pages elles-mêmes ne sont pas touchées, car elles sont servies par Pages.

Procédure du propriétaire :

1. Avant : tableau de bord, zone, _Analytics & Logs → Traffic_ ou _SSL/TLS → Overview_, part du trafic en TLS 1.2 et moins.
2. `npm run infra:tf -- plan -out=tls13.tfplan '-target=module.zone_tls'` : deux réglages `min_tls_version` à `1.3`, rien d'autre. Sans `-target`, le plan montre aussi les changements déjà en attente (CAA et DMARC, absents du DNS public le 2026-12-24).
3. `npm run infra:tf -- apply tls13.tfplan`
4. Après, une fois par zone, avec `contact.paulperigault.dev` puis `www.paulperigault.fr` :
   - `openssl s_client -connect <hôte>:443 -servername <hôte> -tls1_2 </dev/null` doit échouer (`alert protocol version`) ;
   - la même commande avec `-tls1_3` doit réussir ;
   - puis `npm run check:live`.
5. Retour arrière (un revert ne suffit pas) : ajouter `min_version = "1.2"` au bloc `module "zone_tls"` de `infra/main.tf`, puis `npm run infra:tf -- plan -out=tls12.tfplan '-target=module.zone_tls'` et `npm run infra:tf -- apply tls12.tfplan`.

**Certificats** : Cloudflare les émet et les renouvelle seul, rien n'est à commander ni à changer. Il réémet en P-384 toute chaîne qui contient une CA P-256 d'ici au 15 janvier 2027 ([annonce](https://blog.cloudflare.com/pq-your-domain/)), avant que Windows (23 février) puis Chrome, Edge et Apple (15 mars) la refusent. `npm run check:cert-chain` (chaque jour, `cert-chain.yml`) lit la chaîne des six hôtes publics : une CA P-256 donne un avertissement jusqu'au 15 janvier 2027, un échec ensuite. En cas d'échec, regarder _SSL/TLS → Edge Certificates_ dans la zone (et le domaine personnalisé dans _Workers & Pages_ pour un hôte Pages), puis ouvrir un ticket chez Cloudflare. P-384 n'est pas post-quantique : c'est une marge, en attendant des CA post-quantiques.

## 4. Moteurs de recherche

- **Google Search Console** : propriété de type **Domaine** (`paulperigault.fr`) vérifiée par un enregistrement DNS `TXT` (module `zone-fr`, variable `google_site_verification` ; couvre aussi les sous-domaines, sans toucher au code). Soumettre `https://paulperigault.fr/sitemap-index.xml`.
- **Bing Webmaster Tools** : importer la propriété depuis Search Console. IndexNow est déjà notifié à chaque déploiement.
- Si vous préférez la balise : créer les variables de dépôt `PUBLIC_GOOGLE_SITE_VERIFICATION` / `PUBLIC_BING_SITE_VERIFICATION` (Settings → Secrets and variables → Actions → Variables) ; `build.yml` les transmet au build.
- Alignement LinkedIn/GitHub et vérification par les assistants : `docs/geo-checklist.md`.

## 5. Vérifier

```
npm run check:live
```

Contrôle : HTTP → HTTPS, `www` → apex, `.dev` → `.fr` (301, chemin et paramètres conservés), pages FR/EN, en-têtes de sécurité, `robots.txt` intact (aucun `Disallow`, aucun `Content-Signal` ajouté par un CDN), GPTBot/ClaudeBot/PerplexityBot non bloqués, sitemap, `llms.txt`, `security.txt`, vrai 404. Les domaines se changent avec `LIVE_DOMAIN` et `LIVE_ALIAS`. Relancer après chaque modification DNS ou Cloudflare ; le certificat peut mettre jusqu'à une heure à être émis.

### TLS, certificats, en-têtes et DNS

```
npm run check:transport
```

Lecture seule, sans secret et sans GitHub ; Docker et le réseau suffisent. Pour les six hôtes publics, testssl.sh (image épinglée par empreinte, `scripts/lib/testssl.mjs`) lit les versions TLS, X25519MLKEM768, la chaîne de chaque certificat servi (CA P-256 : règle de `check:cert-chain`), son expiration (échec sous 14 jours) et, sur `paulperigault.fr` et `design.paulperigault.dev`, la présence des en-têtes de sécurité. Sur ces deux hôtes Pages, TLS 1.2 est admis (#502). Pour les deux zones : CAA égal à la liste d'`infra/modules/dns-caa`, DS publié et zone validée par `1.1.1.1` et `8.8.8.8` (deux exploitants distincts, car `1.1.1.1` est à Cloudflare, qui sert les zones), DMARC au moins aussi strict que le code. Un réseau qui bloque l'un de ces résolveurs fait échouer le contrôle.

Les écarts connus sont dans `scripts/lib/transport-gaps.mjs` : avertissement avant le 2027-02-01 (UTC), échec ensuite. Quand le contrôle annonce un écart refermé, retirer son entrée.

`npm run check:transport -- --report` (avec `GITHUB_TOKEN` et `GITHUB_REPOSITORY`) ouvre en cas d'échec une issue « Régression TLS, en-têtes ou DNS », une seule à la fois ; c'est le lancement quotidien de `transport.yml`. GitHub désactive un workflow planifié après 60 jours sans activité sur le dépôt : le réactiver dans l'onglet Actions.

## 6. Services Cloudflare gérés par OpenTofu (`infra/`)

Décrits en OpenTofu (un module par service, state dans R2) : formulaire de contact (Worker `contact.paulperigault.dev`, widget Turnstile, limitation de débit), enregistrements Resend importés, projet Cloudflare Pages, redirections `.dev` → `.fr` et `www.fr` → apex, zone `paulperigault.fr` (DNS, DNSSEC). Lecture seule des rulesets et de leurs identifiants d'import : `npm run infra:rulesets`. Répartition Terraform / Wrangler, scripts npm `infra:*`, séquence de premier déploiement et rotation des tokens : `infra/README.md` ; décision : `docs/adr/0007-formulaire-de-contact-worker-terraform.md`. Aucun `apply` en CI : le propriétaire applique lui-même après lecture du `plan`.

**Limite connue (limitation de débit).** La règle de limitation de débit ne filtre que sur le chemin (contrainte de l'offre gratuite). Elle s'applique donc à tous les noms d'hôte de la zone `paulperigault.dev` dont le chemin est exactement `/`, y compris `design.paulperigault.dev`. Les seuils sont ceux de la brique (5 requêtes par 10 s et par IP) et le Worker garde sa propre limite. Si le chemin du Worker changeait un jour (par exemple `/contact`), la règle pourrait être restreinte à ce chemin. Détail : `infra/modules/contact-form/README.md`.

Secrets Actions : `CLOUDFLARE_API_TOKEN_DEPLOY` (déploiement du code du Worker, `deploy-worker.yml`) et `TOKEN` (release-please, `release.yml`) vivent dans l'environnement GitHub `production`, limité à la branche `main` (`infra/github/actions.tf`) ; les autres secrets restent au niveau dépôt. Un lancement manuel du déploiement du Worker depuis une autre branche que `main` est refusé par la règle de l'environnement : c'est le comportement voulu.

Relevé du 2026-10-13 (lecture seule, relevé DNS aujourd'hui `npm run infra:dns`) : l'état réel des enregistrements `A`/`www` du `.dev` est décrit à l'étape 2 de la section 2. L'enregistrement `_dmarc` (`p=quarantine; pct=100`, rapports vers `contact@paulperigault.fr`) est géré par OpenTofu (module `resend-domain`) ; l'étape suivante (`p=reject`) est prévue dans `ROADMAP.md`. Les buckets R2 du state (`tfstate-portfolio`, et `tfstate-portfolio-identity` pour `infra/identity/`) ne doivent avoir aucun accès public : contrôle dans `infra/README.md` (« Accès au state »).

## 7. Dépôt design-system et documentation `design.paulperigault.dev` (ADR-0011, #268)

- **Dépôt** `PaulPerigault/design-system` : `infra/github/design-system.tf` et `design-system-protections.tf` (importé, squash seul, rulesets, environnements `npm-publish` et `docs-deploy` limités à `main`).
- **Protections du portfolio** (`infra/github/protections.tf`) : `develop` comme `main`, PR obligatoire (0 approbation), checks `ci` et `commitlint`, force-push et suppression refusés, aucun acteur de contournement ; `enforce_admins = true` sur `develop`. Méthodes de fusion : celles du dépôt.
- **Actions du portfolio** (`infra/github/actions-permissions.tf`, A14) : jeton des workflows en lecture seule (`default_workflow_permissions = "read"`), aucune approbation de PR par un workflow (`can_approve_pull_request_reviews = false` ; l'auto-merge Dependabot n'exécute plus que `gh pr merge --auto`), actions de GitHub plus 6 actions tierces listées (`owner/repo@*`), `sha_pinning_required = true`. Les deux réglages existent déjà côté GitHub : importés (`imports.tf`, id `portfolio`). Une nouvelle action tierce s'ajoute à la liste dans la même PR (`scripts/infra-github-actions.test.mjs`).
- **Docs** : projet Pages `paulperigault-ds` (`module.ds_docs_site`, construit par Cloudflare depuis `design-system`, `main` en production, une preview par PR, `git_source` du module `pages-site`) et CNAME proxifié `design.paulperigault.dev` (`module.ds_docs_dns`, `infra/modules/dns-cname`).
- **Jeton** : `portfolio-ds-pages-deploy` (Pages Write), secret de l'environnement `docs-deploy` (`infra/identity/github.tf`).
- **Étapes propriétaire**, dans l'ordre : étendre `GITHUB_IAC_TOKEN` et `IAC_GITHUB_READONLY_TOKEN` au dépôt (réglages des jetons fine-grained, aucune API) ; puis, sur la machine des secrets IaC :

```shell
npm run infra:github -- plan -out=github.tfplan && npm run infra:github -- apply github.tfplan
npm run infra:identity -- plan -out=identity.tfplan && npm run infra:identity -- apply identity.tfplan
npm run infra:tf -- plan -out=infra.tfplan && npm run infra:tf -- apply infra.tfplan
```

Tant que `IAC_GITHUB_READONLY_TOKEN` n'a pas accès au dépôt, le job `tofu-plan` saute le dépôt design-system (avis « plan du dépôt design-system sauté ») et reste vert.
