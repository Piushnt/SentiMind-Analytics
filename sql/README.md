# Socle SQL SentiMind — Supabase

Ces fichiers constituent un **socle proposé, non appliqué**. Ils ciblent un projet Supabase de développement/staging vide après inventaire préalable ; `IF NOT EXISTS` ne répare pas un schéma existant divergent. Une fois versionnée/appliquée, toute évolution se fait dans une nouvelle migration. Le projet WebDev est encore statique (`features.server=false`, `database=false`), aucune URL/clé Supabase n’a été fournie et aucune migration ni bucket n’a été exécuté sur un projet distant. Le frontend actuel garde ses brouillons et certaines métadonnées dans le navigateur ; la création de ces scripts ne les migre pas.

## Fichiers et ordre d’application

1. `migrations/20261201203000_senti_core.sql` : socle métier multi-workspace, RLS et grants minimaux.
2. `migrations/20261201203100_senti_storage.sql` : quatre buckets privés et policies d’objets par workspace.
3. `migrations/20261201203200_survey_versions.sql` : snapshots de questionnaire versionnés, lecture membre, ajout éditeur et immutabilité SQL.
4. `tests/schema_smoke.sql` : contrôles en lecture seule du schéma, du RLS, des versions immuables et des buckets.

La migration des versions n’active pas de synchronisation distante : les brouillons existants restent dans `localStorage` et ne sont pas automatiquement copiés. Les snapshots sont des objets JSON persistés par version; mise à jour et suppression sont interdites, et les tests d’accès croisé restent à effectuer avec de vraies identités. Les migrations utilisent `DROP POLICY IF EXISTS` et `DROP TRIGGER IF EXISTS` pour leurs objets nommés ; elles ne doivent pas être utilisées pour écraser un schéma divergent. Le smoke test contrôle maintenant la présence des policies et les buckets, mais ne remplace pas des tests RLS avec identités réelles. Les migrations ciblent PostgreSQL/Supabase et les rôles `anon`/`authenticated`, ainsi que `auth.users`, `auth.uid()`, `storage.buckets`, `storage.objects` et `storage.foldername()`. Elles ne sont **pas** des migrations Drizzle/MySQL et ne remplacent pas `drizzle/`.

### Application future (après accès fourni et revue)

- Créer un dépôt/une branche de test, installer la Supabase CLI et préparer le lien vers le **projet de staging**. Vérifier d’abord les tables, extensions, policies, buckets et noms déjà utilisés.
- Copier les fichiers datés dans le répertoire de migrations Supabase (`supabase/migrations/`) sans écraser de migration existante : `mkdir -p supabase/migrations && cp sql/migrations/*.sql supabase/migrations/`.
- Revoir le diff, vérifier un backup, puis exécuter en local `supabase start` et `supabase db reset` sur une base de test jetable. Contrôler ensuite avec `supabase test db` si les tests pgTAP du projet sont installés, ou `psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/tests/schema_smoke.sql`.
- Pour un environnement hébergé, lier explicitement le projet de staging, faire un dry-run avec la version de CLI installée et revue, appliquer une migration à la fois puis lancer `sql/tests/schema_smoke.sql`. Le déploiement production ne vient qu’après sauvegarde, revue RLS indépendante et validation métier.
- `db reset` détruit les données de la base locale concernée. Ne pas l’utiliser avec une URL de production. Ne pas lancer `db push` contre une base distante sans autorisation et revue explicites.

## Modèle de sécurité retenu

- Toute donnée métier durable porte `workspace_id`; les liens parent/enfant utilisent des clés étrangères composées pour empêcher l’association d’objets de workspaces différents.
- Rôles : `owner`, `admin`, `analyst`, `viewer`. Les analysts peuvent modifier les objets éditables, les viewers lisent, les admins gèrent les membres non-owner. La création d’un workspace ajoute le créateur comme owner par trigger.
- RLS activé sur chaque table applicative ; policies distinctes lecture/écriture selon le rôle. Les réponses d’enquête, diagnostics, runs, messages, citations, exports, veille collectée, références vectorielles, lineage et audit sont écrits par les Edge Functions/services, pas directement par le navigateur authentifié.
- Les événements d’audit et les snapshots de versions d’enquête sont append-only. Chaque snapshot est associé à un survey et à son workspace, possède un numéro de version unique par questionnaire et conserve l’auteur/horodatage disponibles. Les résultats gardent provider/modèle, identifiants de requête, états et réserves lorsque ces champs sont effectivement connus.
- Les policies Storage exigent que le premier segment du chemin soit l’UUID du workspace ; seuls owner/admin/analyst lisent ou écrivent les sources brutes. Les rôles viewer ne lisent pas les réponses brutes, les contenus Copilot ni les éléments collectés. Une URL signée reste un accès temporaire à une ressource privée, pas une ressource publique.
- Les grants PostgreSQL sont minimaux et n’accordent aucun accès aux rôles anonymes ; ils complètent le RLS, sans le remplacer. Les policies Storage s’ajoutent à celles déjà présentes : inspecter et supprimer explicitement tout accès trop large préexistant. Les policies sont une base de départ à faire tester avec des identités viewer/analyst/admin et des workspaces croisés avant production.

## Buckets

| Bucket | Visibilité | Limite initiale | Accès client |
|---|---:|---:|---|
| `source-datasets` | privé | 250 MiB | owner/admin/analyst en lecture et écriture |
| `survey-attachments` | privé | 25 MiB | owner/admin/analyst seulement |
| `analysis-exports` | privé | 100 MiB | membres du workspace en lecture ; écriture service seulement |
| `audit-evidence` | privé | 100 MiB | admins en lecture ; écriture service seulement |

Convention de chemin : `<workspace-uuid>/<resource>/<file>` ; les chemins enregistrés en base doivent commencer par le même UUID que leur `workspace_id`. Les types MIME et durées de conservation ne sont pas figés ici. Les limites doivent être ajustées à la taille des fichiers, au coût, à la sensibilité, aux obligations de résidence et aux formats réellement retenus. La suppression d’une ligne SQL ne supprime pas automatiquement l’objet Storage ; prévoir une suppression coordonnée et journalisée côté service.

## Ce qui reste côté navigateur et ce qui doit être isolé

**À développer nativement dans l’application** : navigation/préférences, formulaires d’enquête, brouillons et validations locales, aperçu CSV/XLSX, contrôles de format, graphiques descriptifs simples calculés depuis des données réellement présentes, affichage des statuts et des réponses reçues. Les brouillons déjà présents ne deviennent persistants dans Supabase qu’après une migration applicative explicite.

**À garder derrière des adaptateurs/service remplaçables** : ingestion et nettoyage serveur, publication/réponses d’enquête, Guardrail et décisions, Intent/orchestration, calculs statistiques et sandbox d’exécution, NLP/SLM et embeddings, Copilot/RAG/citations, veille web/social, Gateway/provider routing, audit et lineage. Ce découpage isole secrets, files d’attente, coûts, limites d’exécution, évolution des modèles et fournisseurs. Garder les contrats versionnés TypeScript/OpenAPI et mapper chaque port vers un adaptateur indépendant ; l’UI ne doit connaître ni clé fournisseur ni adresse d’infrastructure interne.

Le scraping et la veille restent désactivés jusqu’à validation du fournisseur, des conditions d’usage, de robots.txt, du débit, de la minimisation et de la conservation. La sandbox quantitative doit être isolée, limitée en ressources, réseau et durée avant d’accepter du code ou des calculs utilisateur.

## Secrets, clés et authentification

- Une clé Supabase `sb_publishable_...` peut être utilisée par le frontend uniquement après configuration correcte de l’authentification et revue RLS/Storage.
- `sb_secret_...`, l’ancienne `service_role`, les clés de modèles, mots de passe, tokens de connecteurs et secrets de signature restent exclusivement dans les secrets des Edge Functions ou du service backend. Ne jamais les mettre dans `VITE_*`, le bundle, `localStorage`, les tables de configuration lisibles par l’utilisateur ou le dépôt.
- Les requêtes métier privilégiées et les écritures serveur-only passent par des Edge Functions/API avec validation d’identité, d’appartenance au workspace, de schéma, de taille, quotas et journalisation. Le service doit vérifier l’auth utilisateur et ne pas faire confiance au seul `workspace_id` fourni dans le JSON.
- Le formulaire de jeton Bearer actuel en mémoire de session est réservé aux ports de test externes ; il ne remplace ni Supabase Auth ni un backend de production.

## Limites et décisions encore ouvertes

Ce schéma est un premier socle, pas une spécification réglementaire finale. À confirmer avant production : fournisseur et modes d’authentification/invitation ; portée réelle des projets/workspaces et règles de transfert/suppression ; résidence/région et exigences RGPD ; consentement, rétention, export et effacement des réponses ; formats/MIME et volumes ; flux de publication/réponse des enquêtes ; contrôles antivirus et stratégie de chiffrement des sources ; fournisseurs des neuf ports et contrats d’erreur/retry ; exigences de disponibilité, idempotence et observabilité.

La colonne vectorielle n’est volontairement pas créée : le fournisseur d’embeddings, le modèle, la dimension et les exigences d’indexation ne sont pas décidés. `embedding_references` ne conserve que des métadonnées/références, jamais un vecteur simulé. Choisir ensuite Supabase Vector/pgvector ou un service vectoriel indépendant dans une migration séparée.

Aucune donnée métier de démonstration n’est insérée. Les seules lignes générées plus tard seront les vrais workspaces, utilisateurs et objets transmis par l’application ou les services.

## Références Supabase officielles

- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Storage Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals)
- [API Keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Secrets des Edge Functions](https://supabase.com/docs/guides/functions/secrets)
- [Database Migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Database Testing](https://supabase.com/docs/guides/database/testing)


## Façade des neuf ports (état local)

`client/src/integrations/port-facade.ts` définit le contrat de transport `1.0` et un point de remplacement commun; les appels JSON métier passent par cette façade. Son adaptateur actuel ne fait que déléguer au client HTTP navigateur existant et est identifié comme compatibilité, pas comme proxy sécurisé. Il ne cache donc pas les URLs ni les Bearer configurés pour les tests. Les requêtes JSON, health-check et multipart transitent maintenant par cette même façade remplaçable; le multipart transmet le fichier source original. Avant production, installer un adaptateur serveur contrôlant identité/workspace et gardant URLs internes, tokens fournisseurs et secrets hors du navigateur. Aucun serveur n’a été activé.
