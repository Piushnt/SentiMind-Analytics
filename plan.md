# Plan d’implémentation — SentiMind Analytics

## Approche produit

Application frontend-first React 19 + TypeScript, servie statiquement par Vite. Aucun backend, dataset, fournisseur d’IA ni moteur de calcul n’est fourni par défaut ; l’interface n’en crée pas et ne les imite pas. Les seuls contenus affichés comme résultats proviennent de saisies locales, d’un fichier choisi/inspecté ou d’une réponse observée d’un service réel. Les modules non branchés expliquent leur état et leur contrat sans fabriquer de résultat.

## Direction visuelle et conception

**Référence de conformité :** dashboard live Corbel `https://demo.codeandchill.store/corbel/#/dashboard` (revisité le 30 novembre 2026), les captures `UI.zip` et `princ.png`. La capture à 1280×1100 montre un fond gris chaud `rgb(239,239,237)` (#EFEFED), texte quasi noir `rgb(18,18,18)` (#121212), capsule principale translucide à x=357/y=22 (714×48), et rail « dock » flottant sombre (60×326, rayon 999 px) à gauche. Quatre cartes KPI alternent le noir, le blanc et les gris doux ; la composition analytique oppose une jauge sombre à un histogramme mensuel, puis une heatmap pleine largeur. Reprendre cette hiérarchie, le contraste, les cartes et les graphes — pas les valeurs, périodes, marques, textes ni illustrations e-commerce. Les dimensions s’ajustent au contenu SentiMind.

**Mouvement de design :** console Corbel transposée en poste d’analyse explicable : base neutre gris chaud/noir/blanc, accents SentiMind contrôlés, surfaces et typographie Urbanist, rail flottant vertical à gauche et capsule horizontale pour les modules. Chaque destination apparaît une seule fois ; « Paramètres » est dans le rail, pas dans la capsule. Sur mobile, la capsule défile horizontalement sous l’en-tête et le rail devient un dock compact bas, sans dupliquer les modules. Aucun actif visuel, texte ou marque Corbel n’est repris.

**Principes :** (1) capsule des modules et dock vertical de paramètres, avec aucune route répétée ; (2) transitions de pages fluides, discrètes et désactivées lorsque `prefers-reduced-motion` le demande ; (3) graphiques et cartes animés à partir des seules sources réelles observées, états vides à défaut ; (4) mêmes contrastes, proportions et langage visuel sur les dix routes sans remplacer les comportements métier.

**Philosophie colorielle :** reprendre d’abord les tons effectivement observés dans Corbel : fond `#EFEFED`, encre `#121212`, blanc cassé `#F6F6F4` et gris neutres gradués. Réserver le bleu profond et l’aqua propres à SentiMind aux accents de marque et d’état plutôt que de colorer chaque surface. Le thème sombre adapte le contraste sans modifier la signification des états de service. Garder les contrastes accessibles.

**Disposition :** logo et capsule des neuf modules en haut ; dock vertical flottant pour la seule destination de configuration (`/connections`, libellée « Paramètres »), sans doublons. Le statut agrégé des neuf ports et la commande de thème quittent l’en-tête et sont placés dans un panneau Paramètres. Dashboard : bandeau de quatre KPI, jauge calculée à partir de la proportion de ports réellement disponibles, histogramme des états réels des neuf ports, puis représentation des questions des brouillons locaux selon leur type. Chaque graphique affiche des données réellement dérivées et une vraie vue vide lorsqu’il n’y en a pas ; aucune courbe/heatmap fabriquée, aucun score d’analyse local ou résultat fictif. Les actions secondaires et schémas avancés restent séparés.

**Dashboard — métriques permises :** nombre de sources de session issu de `sentimind.dataset.meta` ; nombre de ports activés et configurés, distinct des ports joignables ; nombre de brouillons de `sentimind.surveys.v1` ; nombre de ports `available` uniquement après contrôle réel. Signaler clairement le statut « non vérifié » lorsque pertinent. Pas de valeurs d’exemple, de courbe, d’historique, de score local, de heatmap ou de « dernière activité » fictifs. En l’absence de données de graphe fournies par un service, conserver des panneaux typographiques et des états vides explicites.

**Éléments-signature :** dock noir à capsule verticale, capsule supérieure translucide, KPI noirs/blancs/gris aux coins arrondis (environ 20–22 px), pictogramme S ouvert original SentiMind et accents aqua limités. Réutiliser le logo SentiMind existant, jamais la marque Corbel.

**Interactions et mouvement :** transitions de page à l’entrée/sortie fluides (environ 240 ms), mouvements courts sur survol/sélection et animation de tracé/valeurs sans données transitoires fictives. La capsule mobile défile horizontalement ; le dock mobile ne duplique aucun module. `aria-current`, focus, clavier et `prefers-reduced-motion` restent pris en compte. Thème et résumé de connectivité sont accessibles dans Paramètres. Aucune animation ne laisse croire à un calcul ou une vérification non exécutés.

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
- `client/src/components/sentimind/AppFrame.tsx` : capsule des modules, dock flottant Paramètres vertical/compact mobile, transition par route et emplacement des préférences réellement intégrées à `/connections`.
- `client/src/components/sentimind/Primitives.tsx` : titres, états vides, statuts et avis de service accessibles et réutilisables.
- `client/src/pages/Overview.tsx` : dashboard de type Corbel ; KPI et graphiques calculés exclusivement depuis les neuf états de ports et les données locales réelles.
- `client/src/pages/features/` : vues Survey, Ingestion et Connections et vues d’analyse, chacune propriétaire de son état de formulaire local ; sous-composants spécialisés Intent/Guardrail/Quant/NLP/Copilot gardés près de leur fonction.
- `client/src/integrations/contracts.ts`, `registry.ts`, `http-client.ts` : contrats et transport réels préservés.
- `client/src/index.css` : système de tokens Corbel neutre centralisé pour les thèmes clair/sombre, dock, capsule, graphiques et composants cohérents ; styles adaptatifs sans changer les statuts métier.
- `client/public/manus-routes.json` : manifeste complet des dix routes.
- `plan.md`, `TODO.md`, `README.md` : direction, critères, instructions de branchement et état de livraison cohérents.

## Stratégie d’intégration et livraison

Chaque port conserve ses interfaces TypeScript et requêtes explicites. Les états sont différenciés en non configuré, configuré/non vérifié, disponible, indisponible et erreur, uniquement selon configuration ou contrôles effectivement réalisés. URLs non secrètes sauvegardées en local ; jeton uniquement en mémoire de session. Aucune couche backend ou base de données ajoutée. Après refonte, résoudre les diagnostics et exécuter les vérifications déjà prévues par le projet. Le checkpoint suit la configuration WebDev existante (`publishing.auto_publish` est actuellement activé) ; ne modifier ni les ports ni les contrats métier.
