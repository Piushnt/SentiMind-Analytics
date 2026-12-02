# SentiMind Analytics

Application React 19, TypeScript, Vite et Express pour préparer l’analyse de données d’opinion. L’interface privilégie les données réelles, les états vides explicites et les accents Pastel de référence ; aucun jeu de données, résultat analytique ou état de service n’est simulé.

## Démarrage

```sh
pnpm install
pnpm dev
```

La Preview lance Express avec Vite en mode développement pour servir l’interface et tester l’API REST Survey de même origine. Ce serveur de développement est temporaire et ne rend pas l’API disponible dans la publication. `pnpm dev:static` reste disponible pour servir uniquement l’interface ; `pnpm build:static` produit les fichiers statiques publiables.

Cette configuration n’active pas un backend publié et n’ajoute aucune configuration de port à l’interface utilisateur.

## Vérifications

```sh
pnpm check
pnpm test
pnpm build:static
```

## Parcours et état des données

- Les questionnaires sont des brouillons conservés dans le `localStorage` du navigateur (`sentimind.surveys.v1`). La saisie non enregistrée est protégée contre certains départs de page ; la publication n’est pas disponible.
- Le CSV/XLSX est lu et prévisualisé localement dans le navigateur. Le contenu du fichier n’est pas transféré par l’écran Ingestion. Choisir un nouvel import ou rencontrer une erreur invalide les anciennes métadonnées de session.
- La vue d’ensemble présente uniquement des compteurs issus des brouillons locaux et des métadonnées d’aperçu effectivement disponibles. Ses graphiques comptent les questions réelles ; aucun score d’analyse n’est produit.
- Les vues Qualité, Intention, Quantitatif, Analyse qualitative, Copilote et Veille décrivent honnêtement leurs capacités non actives. Elles ne fabriquent aucun diagnostic, plan, résultat, collecte ou recommandation.

## Première API métier : Survey REST

Le serveur Express expose une API JSON de même origine sous `/api/v1/surveys` :

- `GET /api/v1/surveys` — liste les questionnaires créés pendant l’exécution du serveur ;
- `POST /api/v1/surveys` — valide et crée un questionnaire et sa première version ;
- `POST /api/v1/surveys/:surveyId/versions` — crée une version immuable ;
- `GET /api/v1/surveys/:surveyId/versions` — renvoie l’historique disponible dans le processus.

Le dépôt actuel est en mémoire, démarre vide et disparaît à l’arrêt/redémarrage du serveur. L’interface indique explicitement « version temporaire » : ce n’est ni une persistance durable, ni une publication, ni un lien de collecte. Les tests HTTP utilisent un serveur local éphémère.

La Preview utilise `pnpm dev` et permet d’exercer l’API temporaire pendant le développement. La publication reste statique : **l’API Express n’est pas publiée**, et le redémarrage du serveur efface son dépôt mémoire. Aucun backend hébergé distinct n’a été configuré.

## Architecture

- `client/src/App.tsx` : dix routes de l’application et récupération 404.
- `client/src/components/sentimind/AppFrame.tsx` : capsule principale centrée, dock desktop icon-only en verre, navigation flottante mobile, animations et focus d’accessibilité.
- `client/src/pages/Overview.tsx` : synthèse issue des brouillons et de l’aperçu local réellement présent.
- `client/src/pages/features/` : éditeur Survey, inspection locale, paramètres d’apparence et vues de capacités non actives.
- `client/src/integrations/survey-service.ts` : client REST Survey same-origin typé.
- `server/features/surveys/` : validation, dépôt mémoire sans données préchargées, routeur REST et tests HTTP.
- `server/_core/index.ts` : montage du routeur Survey sous Express.
- `client/src/index.css` : direction Corbel Pastel adaptée à SentiMind, mode clair/sombre, responsive et mouvements réduits.
- `client/public/manus-routes.json` : manifeste des routes applicatives.
- `sql/` : schéma Supabase préparé précédemment, non connecté ni appliqué.

## Supabase et prochaines étapes

Aucune base distante n’est connectée, aucune migration n’est exécutée et aucun bucket distant n’est créé. Les accès Supabase seront demandés uniquement à la fin du développement, comme prévu. Les prochaines briques doivent remplacer le dépôt mémoire par un repository durable après revue de staging, Auth/RLS et sécurité ; puis relier l’ingestion réelle, les contrôles qualité, une décision explicite et une première restitution reproductible. Les moteurs NLP, veille, Copilote et calcul spécialisé restent derrière des contrats internes jusqu’à leur implémentation effective.

Les services métier futurs doivent communiquer par une API REST interne de même origine, derrière des adaptateurs typés et sans URL, token ou port externe à configurer dans l’interface. Un service ne sera décrit comme disponible qu’après une réponse réellement observée.
