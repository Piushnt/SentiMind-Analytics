# SentiMind Analytics

Application React 19, TypeScript, Vite et Express pour préparer l’analyse de données d’opinion. L’interface privilégie les données réelles, les états vides explicites et les accents Pastel de référence ; aucun jeu de données, résultat analytique ou état de service n’est simulé.

## Démarrage

```sh
pnpm install
pnpm dev
```

La Preview lance Express avec Vite en mode développement pour servir l’interface et tester les API REST Survey et Ingestion de même origine. Ces services sont temporaires et ne rendent pas les API disponibles dans la publication. `pnpm dev:static` sert uniquement l’interface ; `pnpm build:static` produit les fichiers statiques publiables.

Cette configuration n’active pas un backend publié et n’ajoute aucune configuration de port à l’interface utilisateur.

## Vérifications

```sh
pnpm check
pnpm test
pnpm build:static
```

## Parcours et état des données

- Les questionnaires sont des brouillons conservés dans le `localStorage` du navigateur (`sentimind.surveys.v1`). Trois types de questions sont pris en charge : choix fermé, échelle de 1 à 5 et question ouverte. Après création d’une vraie version de session, l’utilisateur peut confirmer sa publication et partager le lien public renvoyé par le service.
- Le CSV/XLSX est d’abord lu et prévisualisé localement dans le navigateur. Pour un CSV seulement, un envoi séparé et explicite transmet le fichier original au service de développement après sélection d’une version Survey réelle. XLSX reste un aperçu local. Un nouvel import invalide les anciennes métadonnées d’aperçu.
- La vue d’ensemble présente uniquement des compteurs issus des brouillons locaux et des métadonnées d’aperçu effectivement disponibles. Ses graphiques comptent les questions réelles ; aucun score d’analyse n’est produit.
- La vue Guardrail ainsi que les vues Intention, Quantitatif, Analyse qualitative, Copilote et Veille n’annoncent que les capacités effectivement disponibles. Après un upload CSV confirmé, les contrôles qualité déterministes sont accessibles depuis Ingestion ; aucun score, diagnostic probabiliste, nettoyage ou recommandation automatique n’est produit.

## Première API métier : Survey REST

Le serveur Express expose une API JSON de même origine sous `/api/v1/surveys` :

- `GET /api/v1/surveys` — liste les questionnaires créés pendant l’exécution du serveur ;
- `POST /api/v1/surveys` — valide et crée un questionnaire et sa première version ;
- `POST /api/v1/surveys/:surveyId/versions` — crée une version immuable ;
- `GET /api/v1/surveys/:surveyId/versions` — renvoie l’historique disponible dans le processus.
- `POST /api/v1/surveys/:surveyId/publish` — publie une version existante et retourne un jeton de collecte après confirmation réelle ;
- `GET /api/v1/surveys/public/:token` et `POST /api/v1/surveys/public/:token/responses` — chargent le questionnaire public et valident/collectent les réponses aux trois types de question ;
- `GET /api/v1/surveys/:surveyId/responses/summary` — renvoie le nombre et les horodatages des réponses, actualisés par l’interface toutes les cinq secondes.

Les brouillons restent locaux. Versions, publications et réponses sont en mémoire du processus, démarrent vides et disparaissent à son arrêt/redémarrage. Les liens ne valent que pour la session Preview active ; une publication et une collecte statiques ou durables ne sont pas disponibles. L’interface n’affiche le lien qu’après le reçu de publication et le compteur n’est fondé que sur le résumé reçu du serveur. Les tests HTTP utilisent un serveur local éphémère.

La Preview utilise `pnpm dev` et permet d’exercer l’API temporaire pendant le développement. La publication reste statique : **les API Express ne sont pas publiées**, et le redémarrage du serveur efface les dépôts mémoire. Aucun backend hébergé distinct n’a été configuré.

## Ingestion CSV — REST interne

`POST /api/v1/datasets` accepte un formulaire `multipart/form-data` avec `schemaVersion=1.0`, `surveyId`, `versionId` et un fichier `file`. Le service n’accepte que CSV UTF-8, impose 10 MiB, 20 000 lignes, 200 colonnes et un million de cellules au maximum, puis vérifie que la version Survey existe dans la session. `GET /api/v1/datasets/:datasetId` renvoie les métadonnées du dataset, sans lignes de réponses.

Le CSV chargé est gardé uniquement en mémoire du processus, dans un dépôt temporaire limité à 25 datasets et à 50 MiB cumulés d’octets de fichiers sources. Cette limite de quota n’est pas une mesure stricte de la mémoire heap : les lignes décodées peuvent consommer davantage. Les données disparaissent au redémarrage ; ce n’est ni un stockage durable ni un pipeline de nettoyage/analyse. La limite de format Excel concerne l’aperçu navigateur uniquement. Les tests HTTP couvrent l’upload réussi, le lien Survey, les erreurs de format/CSV et le dépassement de taille.

Après l’upload, `POST /api/v1/datasets/:datasetId/quality-checks` calcule six diagnostics reproductibles : valeurs manquantes, lignes exactement dupliquées, colonnes constantes, types mixtes, nombres non finis (`NaN`, `Infinity`, débordements) et candidats dates ISO invalides. Les profils fournissent comptages de types, valeurs distinctes et agrégats min/max/moyenne/médiane pour les nombres finis. La réponse cite le dataset, l’heure, le ruleset et sa provenance, sans révéler les cellules ; aucun nettoyage, mutation ou score global n’est produit. Les résultats sont calculés à la demande et ne sont pas conservés après l’appel.

La page affiche deux rapports de comptages par colonne et, s’il existe des nombres finis, une série numérique tirée des lignes présentes dans le navigateur (jusqu’à 500 points réguliers pour les gros fichiers). Les valeurs du graphique viennent du fichier inspecté ; ce graphe ne remplace pas une analyse statistique. Aucun nombre d’exemple n’est injecté.

## Architecture

- `client/src/App.tsx` : dix routes de gestion, route publique `/r/:token` et récupération 404.
- `client/src/components/sentimind/AppFrame.tsx` : capsule principale centrée, dock desktop icon-only en verre, navigation flottante mobile, animations et focus d’accessibilité.
- `client/src/pages/Overview.tsx` : synthèse issue des brouillons et de l’aperçu local réellement présent.
- `client/src/pages/features/` : éditeur Survey, formulaire public de réponse, inspection locale, paramètres d’apparence et vues de capacités non actives.
- `client/src/integrations/survey-service.ts` et `ingestion-service.ts` : clients REST same-origin.
- `server/features/surveys/` et `server/features/ingestion/` : validations, parsing CSV, contrôles qualité déterministes, dépôts mémoire, routeurs REST et tests HTTP.
- `server/_core/index.ts` : montage des routeurs Survey et Ingestion sous Express, avant les parseurs génériques.
- `client/src/index.css` : direction Corbel Pastel adaptée à SentiMind, mode clair/sombre, responsive et mouvements réduits.
- `public/manus-routes.json` : manifeste des routes applicatives, dont `/r/:token`.
- `sql/` : schéma Supabase préparé précédemment, non connecté ni appliqué.

## Supabase et prochaines étapes

Aucune base distante n’est connectée, aucune migration n’est exécutée et aucun bucket distant n’est créé. Les accès Supabase seront demandés uniquement à la fin du développement, comme prévu. Les prochaines briques doivent persister les évaluations qualité avec provenance et décision humaine explicite, puis bâtir une première restitution descriptive reproductible sur les mêmes données réelles. Le dépôt mémoire sera remplacé par un repository durable après revue de staging, Auth/RLS et sécurité. Les moteurs NLP, veille, Copilote et calcul spécialisé restent derrière des contrats internes jusqu’à leur implémentation effective.

Les services métier futurs doivent communiquer par une API REST interne de même origine, derrière des adaptateurs typés et sans URL, token ou port externe à configurer dans l’interface. Un service ne sera décrit comme disponible qu’après une réponse réellement observée.
