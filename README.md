# SentiMind Analytics — frontend

Frontend React 19 / TypeScript / Vite pour préparer les parcours SentiMind Analytics, inspecter des fichiers, créer des brouillons locaux et appeler des services explicitement configurés. Supabase est retenu comme futur socle de persistance multi-workspace ; ses scripts sont livrés dans `sql/` mais aucune base n’est connectée ni migration appliquée. Aucun moteur d’analyse, modèle IA ou service de collecte n’est simulé.

## Démarrage

Le projet utilise pnpm 10.18.0, déjà installé dans l’environnement de développement.

```sh
pnpm dev:static
```

Compilation statique et vérification des types :

```sh
pnpm check
pnpm test
pnpm build:static
```

La version actuelle fonctionne sans backend connecté. Les données durables Supabase et les services métier ne seront disponibles qu’après configuration, migrations, tests RLS et branchement explicite.

## Structure

- `client/src/App.tsx` déclare les routes principales.
- `client/src/pages/Home.tsx` compose les routes conditionnelles et garde le hook `usePortState` monté pour partager configuration, santé observée et jeton temporaire entre les vues.
- `client/src/components/sentimind/AppFrame.tsx` porte la capsule centrale des six modules principaux, le dock vertical NLP/Copilot/Veille/Paramètres, sa variante responsive mobile et les transitions de route ; `Primitives.tsx` regroupe les entêtes, statuts et états vides.
- `client/src/pages/Overview.tsx` construit le dashboard à partir des métadonnées réellement disponibles en session/localStorage et des états des neuf ports.
- `client/src/pages/features/` sépare les vues Enquêtes, Ingestion, Connexions et les vues d’analyse sans déplacer leurs opérations vers la coque.
- `client/src/integrations/use-port-state.ts` conserve l’état commun, la sauvegarde locale, l’invalidation de santé et la protection contre les réponses obsolètes.
- `client/src/integrations/contracts.ts` expose les types partagés des ports, états de santé, enveloppes d’échange, questionnaires, import et Intent Engine.
- `client/src/integrations/registry.ts` décrit les neuf ports et rend leurs schémas d’échange consultables dans l’interface.
- `client/src/integrations/port-facade.ts` expose le contrat v1, un adaptateur navigateur explicitement de compatibilité et le remplacement global ou par port ; appels JSON, upload multipart et santé transitent par cette frontière. Le transport actif demeure navigateur et n’est pas un proxy de sécurité.
- `client/src/integrations/http-client.ts` conserve les URLs/configurations non secrètes dans le localStorage, distingue les états et envoie les requêtes uniquement après activation et action explicite.
- `client/src/index.css` définit les tokens neutres et Pastel, les surfaces, le zoom UI à 110 %, la navigation responsive, les animations d’arrivée, les états de focus et la réduction de mouvement.
- `client/public/sentimind-mark.svg` est le favicon SentiMind ; `app.config.ts` référence le logo durable du projet WebDev.
- `client/public/manus-routes.json` est le manifeste des routes servi pour la Preview.
- `sql/` contient les migrations Supabase, dont le registre immuable des snapshots de questionnaire, le modèle des buckets privés, les policies RLS, un smoke test et leur guide d’application différée.

Les brouillons d’enquête sont enregistrés sous `sentimind.surveys.v1` dans le localStorage du navigateur. Le dernier fichier importé n’est gardé que dans la session du navigateur. Les CSV et XLSX sont inspectés localement ; un aperçu préparé déterministe peut normaliser les en-têtes et retirer les espaces sans altérer le fichier source. Au transfert explicite, le fichier original et les options sont envoyés au service configuré.

## Identité visuelle et navigation

La composition s’inspire du dashboard Corbel (`https://demo.codeandchill.store/corbel/#/dashboard`) et des captures de `UI.zip` : capsule de navigation centrée, titre de page, quatre cartes KPI pastels, jauge, histogramme et panneau de répartition. Les six modules principaux sont dans la capsule ; NLP, Copilot, Veille et Paramètres se trouvent dans un dock vertical distinct, sans route dupliquée. Sur mobile, la capsule passe sous l’en-tête et défile horizontalement ; un dock compact à libellés courts prend sa place dans le flux sous la capsule afin de ne masquer aucune action. L’ensemble de l’interface et des textes est porté à environ 110 %, avec ajustements responsive. Aucune image, marque ou donnée e-commerce Corbel n’est reprise. Le pictogramme « S » rubané et le wordmark SentiMind restent propres au produit.

La référence live Corbel donne le ton principal : fond gris chaud `#EFEFED`, encre `#121212`, surfaces blanc cassé et choix Appearance > Colour > Pastel activé pour observer la palette. Ses quatre accents vérifiés — bleu `#a9d2f1`, menthe `#a7e1ca`, jaune `#f1e08f` et corail `#f6b4a3` — distinguent les KPI, graphiques et états. Le thème sombre adapte les surfaces et textes sans modifier le sens des états de service. La bascule clair/sombre et le résumé de connectivité agrégé se trouvent dans Paramètres ; le choix est stocké dans `sentimind.theme.v1` (localStorage). La typographie privilégie Urbanist avec repli système, et les grandes cartes gardent un rayon proche de 20 px.

La vue d’ensemble affiche quatre mesures factuelles : source de session, ports activés/configurés (sans assimiler configuration et disponibilité), brouillons locaux et ports disponibles après vérification réelle. Recharts présente une jauge de proportion des ports disponibles, un histogramme des états observés des neuf ports et, si des brouillons ont des questions, le nombre réel de questions par type. Ces visualisations n’inventent ni historique, ni projection, ni résultat d’analyse ; elles affichent des états vides explicites lorsque les objets requis manquent. Les sources et brouillons réellement présents restent listés plus bas.

Les transitions de route utilisent une entrée/sortie discrète (environ 240 ms) et chaque vue ainsi que ses panneaux principaux ont une arrivée progressive, respectent `prefers-reduced-motion` et ne suggèrent aucun calcul ni aucune connexion. La navigation conserve le focus visible, les libellés, `aria-current`, le clavier et l’accès à toutes les routes.

## Branchement d’un service réel

Ouvrir **Paramètres** depuis le dock, choisir le thème voulu, puis saisir dans les réglages de ports l’URL de base, le chemin `/health`, le chemin d’action, le délai maximal et activer le port. La configuration non sensible est conservée dans le navigateur. Utiliser **Tester la santé** pour envoyer un GET réel et afficher l’état HTTP observé. La configuration active seule n’est pas considérée comme une preuve de disponibilité.

Les contrats indicatifs attendus sont affichés dans chaque carte de port. Les services peuvent répondre avec l’objet métier directement ou l’envelopper dans `{ "data": ... }`. Le client vérifie le JSON et la forme objet de premier niveau ; les vues Intent et Copilote contrôlent aussi les champs nécessaires à leur rendu spécialisé. Le backend reste responsable de la validation métier complète. Les erreurs HTTP, réseau, délai et format inattendu restent visibles, sans résultat de remplacement.

1. **Survey** : `POST /surveys` reçoit `schemaVersion` et le brouillon saisi, puis renvoie l’état réel de publication, un identifiant et éventuellement une URL de collecte.
2. **Ingestion & Cleaning** : `POST /ingest` reçoit un multipart réel avec `file`, `schemaVersion` et `options` sérialisées. La réponse peut retourner l’identifiant du dataset, ses colonnes et les avertissements réels.
3. **Scraping & Social Listening** : port d’évolution désactivé par défaut. Le contrat attend une requête ciblée, les sources et la politique de conformité. L’interface ne lance aucune collecte simulée.
4. **Guardrail & Governance** : `POST /guardrail/audit` reçoit une action `diagnose` ou `arbitrate` avec un `datasetId` réel. L’interface n’affiche le score/diagnostic que s’ils viennent du service et ne propose à l’arbitrage que les options renvoyées par celui-ci. Le seuil de référence `80/100` est une politique métier, jamais un score calculé par le frontend.
5. **Intent Engine** : `POST /intent/plan` reçoit `schemaVersion`, le profil du fichier inspecté lorsqu’il existe (et le `datasetId` si Ingestion l’a réellement retourné), la question métier et le mode quantitatif/qualitatif/hybride. Le plan et son flux visuel sont présentés uniquement à partir de la réponse réelle.
6. **Quantitative & Sandbox / Self-Healing** : `POST /quant/execute` reçoit l’identifiant du dataset, l’identifiant du plan et les opérations déclarées ; résultats, code et tentatives doivent venir du moteur.
7. **Qualitative NLP / SLM** : `POST /nlp/analyze` reçoit le dataset réel, la colonne texte choisie à partir des en-têtes inspectés, les cibles et les dimensions sélectionnées ; aspects, stance, émotions, sarcasme et sources viennent uniquement du service.
8. **Decision Co-Pilot / Audit / Lineage** : `POST /copilot/query` reçoit la question et le mode preuve. Les réponses, citations, recommandations et `lineageId` effectivement renvoyés sont présentés en vue d’audit. Le rapport Lineage distinct reste désactivé tant qu’un endpoint dédié n’est pas configuré et documenté.
9. **LLM/SLM Gateway & Service Health** : le test `/health` observe une réponse HTTP réelle et l’action explicite sur le chemin `/capabilities` demande les modèles/capacités réellement actifs. Aucun modèle par défaut n’est présumé disponible.

### Sécurité, navigateur et CORS

L’interface appelle directement les URLs configurées depuis le navigateur. Les endpoints doivent permettre l’origine Preview et gérer le preflight CORS, surtout pour les appels multipart et Bearer. HTTPS est requis hors `localhost`/`127.0.0.1` de développement pour tous les appels, y compris multipart. Le jeton Bearer optionnel saisi dans l’interface reste en mémoire, il n’est pas conservé dans le localStorage. Ne collez pas de clé de production dans le navigateur : un proxy backend doit protéger les secrets, l’identité, les en-têtes secrets et les autorisations avant toute mise en production.


## Supabase et évolution des services

Le schéma multi-workspace, les permissions minimales, les policies RLS/Storage, les buckets privés et les snapshots immuables de questionnaires sont décrits dans [sql/README.md](sql/README.md). Ils restent non appliqués : le projet est encore statique, sans connexion Supabase ni dépôt Auth/repository configuré. Ne pas ajouter de clés tant que le socle n’a pas été revu dans un projet de test avec tests RLS par identités.

**Natif dans l’application :** préférences, formulaires, brouillons temporaires, validations déterministes, aperçu CSV/XLSX et affichage des réponses réelles. **Supabase :** authentification et accès tenant, persistance relationnelle, métadonnées et Storage privé, avec RLS et tests. **Edge Functions / backend :** publication, ingestion serveur, mutations de gouvernance, orchestration, quotas et secrets. **Services séparables :** sandbox quantitative, NLP/SLM, RAG/Copilot, veille et routage multi-modèle. Les ports gardent leurs contrats typés ; commencer par un backend modulaire et n’extraire un microservice qu’en cas de besoin réel d’isolation, charge ou déploiement autonome.

Les clés `sb_secret_...`, `service_role`, modèles, fournisseurs et tokens restent côté Edge Function/backend ; seul un client Supabase publiable peut être exposé au navigateur, et uniquement avec Auth/RLS correctement testés. Les réponses, traces, citations et statuts affichés restent ceux effectivement renvoyés, jamais des exemples inventés.
