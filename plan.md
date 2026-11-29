# Plan d’implémentation — SentiMind Analytics

## Approche produit

Application frontend-first React 19 + TypeScript, servie statiquement par Vite. Aucun backend, dataset, fournisseur d’IA ni moteur de calcul n’est fourni par défaut ; l’interface n’en crée pas et ne les imite pas. Les seuls contenus affichés comme résultats proviennent de saisies locales, d’un fichier choisi/inspecté ou d’une réponse observée d’un service réel. Les modules non branchés expliquent leur état et leur contrat sans fabriquer de résultat.

## Direction visuelle et conception

**Référence de conformité :** preview Corbel `https://demo.codeandchill.store/corbel/#/dashboard`, les six captures de `UI.zip`, et `princ.png` (capture du thème Ocean de Corbel). Le but est d’adapter l’architecture visuelle — et non les données ou la marque e-commerce — à SentiMind. À 1280 px, les repères relevés sur Corbel sont : en-tête x=100/y=22/1144×48 ; capsule de navigation x=357/y=22/714×48 ; contenu x=100/y=94/1144 ; cartes de synthèse y=218/1144×186 ; composition 1/3–2/3 y=420, hauteur 354 ; panneau pleine largeur y=790, hauteur 258 ; carte suivante y=1063, hauteur 254. Ce sont des cibles de composition, ajustées lorsque les contenus métier SentiMind exigent une hauteur supérieure.

**Mouvement de design :** administration Corbel/Ocean, nette, calme et tactile, transposée en console d’analyse explicable. Les surfaces, le rythme, la capsule de navigation, le rail flottant, les cartes généreusement arrondies et les transitions s’alignent sur la référence ; aucun contenu Corbel ni aucune statistique e-commerce ne sont repris.

**Principes :** (1) une capsule de navigation horizontale en haut et un rail flottant d’accès rapide, sans la grande sidebar textuelle ; (2) titres, commandes et états immédiatement repérables ; (3) panneaux fondés sur des données réelles ou des états vides honnêtes ; (4) même langage visuel sur les dix routes, avec les formulaires et contrats métier prioritaires sur la décoration.

**Philosophie colorielle :** reprendre la palette Ocean visible dans `princ.png` : bleu profond `#173F5F`, aqua `#A2D4E6`, bleus poudrés `#C8DCEC`, `#D7E5F1`, `#DFEBF1`, `#EDF4F7`, fonds `#F3F6F9` et blanc. Garder contraste texte/fond accessible. Vert, ambre et rouge sont réservés aux états de service réellement observés. **Signature SentiMind :** `#173F5F` souligné d’aqua, sans copier le logo Corbel.

**Disposition :** wrapper centré et largeur fluide ; barre supérieure compacte (logo à gauche, capsule de navigation au centre, état de connectivité et menu mobile à droite) ; rail flottant vertical hors du contenu principal sur desktop ; entête de page et actions contextuelles ; dashboard composé de quatre cartes KPI, d’un panneau sombre au tiers et d’un panneau factuel aux deux tiers, puis d’un panneau pleine largeur et d’un second panneau de données locales. Le panneau large peut être une matrice lisible des neuf ports (état réellement connu/configuré/non vérifié), jamais une heatmap chiffrée inventée. Le panneau secondaire liste les sources de session et brouillons réellement stockés, ou un état vide. Les vues formulaire/table/contrat gardent une largeur adaptée à leur usage.

**Dashboard — métriques permises :** nombre de sources de session issu de `sentimind.dataset.meta` ; nombre de ports activés et configurés, distinct des ports joignables ; nombre de brouillons de `sentimind.surveys.v1` ; nombre de ports `available` uniquement après contrôle réel. Signaler clairement le statut « non vérifié » lorsque pertinent. Pas de valeurs d’exemple, de courbe, d’historique, de score local, de heatmap ou de « dernière activité » fictifs. En l’absence de données de graphe fournies par un service, conserver des panneaux typographiques et des états vides explicites.

**Éléments-signature :** capsule supérieure en fond clair, rail flottant à icônes, cartes au rayon généreux (environ 20–22 px), pictogramme S ouvert original SentiMind et détails aqua. Réutiliser le logo SentiMind existant, jamais la marque Corbel.

**Interactions et mouvement :** transitions courtes proches de 200 ms sur focus, survol, sélection et tiroir mobile ; le rail et la capsule conservent leurs cibles/routes. Sur mobile, les destinations restent accessibles depuis un menu/télécommande à tiroir avec backdrop et fermeture Échap. Labels, `aria-current`, `aria-expanded`, focus visible, navigation clavier et `prefers-reduced-motion` obligatoires. Aucune animation ne suggère un calcul ou une connexion en cours si aucun traitement réel n’a lieu.

**Typographie :** Urbanist pour le rythme et les titres du preview (33 px environ pour H1, poids 600), avec repli sans-serif système ; corps lisible, libellés compacts et contraste suffisant.

**Essence de marque :** SentiMind Analytics — espace explicable d’exploration des données d’opinion où chaque résultat garde sa provenance. Traits : lucide, méthodique, accessible. Voix : « Votre analyse commence par vos données. » et « Chaque recommandation doit montrer ses preuves. » Logo : pictogramme S rubané ouvert au noyau aqua, accompagné du mot-symbole SentiMind Analytics.

## Périmètre fonctionnel à préserver

- Routes `/`, `/surveys`, `/ingestion`, `/scraping`, `/guardrail`, `/intent`, `/quant`, `/nlp`, `/copilot`, `/connections`, `/404` et le fallback NotFound restent déclarés et atteignables.
- Enquêtes : brouillons dans `sentimind.surveys.v1`, édition locale et publication marquée seulement après confirmation réelle du service Survey.
- Ingestion : sélection CSV/XLSX, inspection locale réelle, aperçu limité à 12 lignes, options transmises sans nettoyage implicite, transfert explicite, `datasetId` seulement si retourné par le serveur ; conserver `sentimind.dataset.meta`.
- Neuf ports conservés : Survey, Ingestion, Scraping, Guardrail, Intent, Quant, NLP, Copilot et Gateway. Préserver `PortId`, `PORTS`, `PORT_BY_ID`, les types/schémas, chemins, timeouts, `endpoint`, `sendJson`, `loadPortConfigs`, `savePortConfigs`, `checkPortHealth`, enveloppes `{data}`, Bearer temporaire en mémoire et réponses asynchrones périmées protégées.
- Guardrail : diagnostics et scores seulement issus du service ; seuil de référence 80 envoyé comme paramètre ; arbitrage soumis explicitement.
- Intent : plan et `planId` issus du service ; conserver `sentimind.intent.planId`. Quant/NLP/Copilot : paramètres déclaratifs, transmission au clic et réponses/provenances seulement si reçues.
- Configuration non secrète dans `sentimind.port-configs.v1`; ne jamais persister le jeton temporaire.

## Architecture des fichiers visée

- `client/src/App.tsx` : routes applicatives et fallback inchangés.
- `client/src/pages/Home.tsx` : composition des routes/vues et unique propriétaire du `usePortState`, afin que configuration, état de santé et jeton survivent à la navigation.
- `client/src/components/sentimind/AppFrame.tsx` : barre supérieure, capsule, rail flottant, contrôle mobile et zone de contenu ; navigation pilotée par `path`/`navigate`.
- `client/src/components/sentimind/Primitives.tsx` : titres, états vides, statuts et avis de service accessibles et réutilisables.
- `client/src/pages/Overview.tsx` : tableau de bord Corbel, avec uniquement les métriques et contenus locaux/service attestés.
- `client/src/pages/features/` : vues Survey, Ingestion et Connections et vues d’analyse, chacune propriétaire de son état de formulaire local ; sous-composants spécialisés Intent/Guardrail/Quant/NLP/Copilot gardés près de leur fonction.
- `client/src/integrations/contracts.ts`, `registry.ts`, `http-client.ts` : contrats et transport réels préservés.
- `client/src/index.css` : un système de tokens Corbel/Ocean centralisé, composants cohérents et breakpoints uniques ; supprimer l’empilement d’overrides au profit d’une couche lisible.
- `client/public/manus-routes.json` : manifeste complet des dix routes.
- `plan.md`, `TODO.md`, `README.md` : direction, critères, instructions de branchement et état de livraison cohérents.

## Stratégie d’intégration et livraison

Chaque port conserve ses interfaces TypeScript et requêtes explicites. Les états sont différenciés en non configuré, configuré/non vérifié, disponible, indisponible et erreur, uniquement selon configuration ou contrôles effectivement réalisés. URLs non secrètes sauvegardées en local ; jeton uniquement en mémoire de session. Aucune couche backend ou base de données ajoutée. Après refonte, résoudre les diagnostics et exécuter les vérifications déjà prévues par le projet. Ne pas publier automatiquement ; enregistrer le résultat sur le checkpoint WebDev, puis actualiser le dépôt GitHub demandé si le connecteur/les autorisations permettent un push distinct.
