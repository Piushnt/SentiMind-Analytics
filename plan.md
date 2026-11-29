# Plan d’implémentation — SentiMind Analytics

## Approche produit

Application frontend-first React 19 + TypeScript, servie statiquement par Vite. Aucun backend, dataset, fournisseur d’IA ni moteur de calcul n’est fourni par défaut ; l’interface n’en crée pas et ne les imite pas. Les seuls contenus affichés comme résultats proviennent de saisies locales, d’un fichier choisi/inspecté ou d’une réponse observée d’un service réel. Les modules non branchés expliquent leur état et leur contrat sans fabriquer de résultat.

## Direction visuelle et conception

**Référence de conformité :** dashboard live Corbel `https://demo.codeandchill.store/corbel/#/dashboard` (revisité le 30 novembre 2026), les captures `UI.zip` et `princ.png`. La capture à 1280×1100 montre un fond gris chaud `rgb(239,239,237)` (#EFEFED), texte quasi noir `rgb(18,18,18)` (#121212), capsule principale translucide à x=357/y=22 (714×48), et rail « dock » flottant sombre (60×326, rayon 999 px) à gauche. Quatre cartes KPI alternent le noir, le blanc et les gris doux ; la composition analytique oppose une jauge sombre à un histogramme mensuel, puis une heatmap pleine largeur. Reprendre cette hiérarchie, le contraste, les cartes et les graphes — pas les valeurs, périodes, marques, textes ni illustrations e-commerce. Les dimensions s’ajustent au contenu SentiMind.

**Mouvement de design :** console Corbel transposée en poste d’analyse explicable, avec le preset `Pastel` activé dans Appearance > Colour sur le preview live. Les quatre pastels effectivement exposés par ses swatches sont bleu `#a9d2f1`, menthe `#a7e1ca`, jaune `#f1e08f` et corail `#f6b4a3` ; ils servent à distinguer KPI et états, au-dessus des surfaces neutres de référence. La capsule horizontale est centrée géométriquement dans le header, indépendamment du wordmark ; le rail flottant vertical à gauche porte NLP, Copilot, Veille et Paramètres, chacun une seule fois. Sur mobile, la capsule des six modules principaux défile horizontalement ; le rail compact reste accessible, son espace est réservé après le contenu, et l’axe principal évite le chevauchement du rail. Aucun actif visuel, texte ou marque Corbel n’est repris.

**Principes :** (1) capsule des modules et dock vertical de paramètres, avec aucune route répétée ; (2) transitions de pages fluides, discrètes et désactivées lorsque `prefers-reduced-motion` le demande ; (3) graphiques et cartes animés à partir des seules sources réelles observées, états vides à défaut ; (4) mêmes contrastes, proportions et langage visuel sur les dix routes sans remplacer les comportements métier.

**Philosophie colorielle :** conserver le fond chaud clair `#EFEFED`, l’encre `#121212`, les cartes neutres et les séparations fines du preview, tout en appliquant les quatre tons Pastel réellement observés : bleu `#a9d2f1`, menthe `#a7e1ca`, jaune `#f1e08f` et corail `#f6b4a3`. Utiliser les couleurs comme accents de KPI, graphiques, sélection et états correspondants, avec texte à contraste accessible. Le thème sombre adapte les surfaces sans mélanger ces sémantiques.

**Disposition :** wordmark aligné à gauche, capsule principale centrée horizontalement, rail vertical distinct pour `/nlp`, `/copilot`, `/scraping` et `/connections`. Le statut agrégé des neuf ports et la commande de thème restent dans Paramètres. Dashboard : bandeau de quatre KPI, jauge calculée à partir de la proportion de ports réellement disponibles, histogramme des états réels des neuf ports, puis représentation des questions des brouillons locaux selon leur type. Chaque graphique affiche des données réellement dérivées et une vraie vue vide lorsqu’il n’y en a pas ; aucune courbe/heatmap fabriquée, aucun score d’analyse local ou résultat fictif. Les actions secondaires et schémas avancés restent séparés. Appliquer une échelle d’ensemble de 110 % aux UI et textes, en vérifiant l’absence de débordement desktop/mobile.

**Dashboard — métriques permises :** nombre de sources de session issu de `sentimind.dataset.meta` ; nombre de ports activés et configurés, distinct des ports joignables ; nombre de brouillons de `sentimind.surveys.v1` ; nombre de ports `available` uniquement après contrôle réel. Signaler clairement le statut « non vérifié » lorsque pertinent. Pas de valeurs d’exemple, de courbe, d’historique, de score local, de heatmap ou de « dernière activité » fictifs. En l’absence de données de graphe fournies par un service, conserver des panneaux typographiques et des états vides explicites.

**Éléments-signature :** dock noir à capsule verticale, capsule supérieure translucide, KPI noirs/blancs/gris aux coins arrondis (environ 20–22 px), pictogramme S ouvert original SentiMind et accents aqua limités. Réutiliser le logo SentiMind existant, jamais la marque Corbel.

**Interactions et mouvement :** transitions de page à l’entrée/sortie fluides (environ 240 ms), puis arrivée décalée du titre, des principaux composants et panneaux à chaque navigation ; animation de tracé/valeurs sans données transitoires fictives. La capsule mobile défile horizontalement ; le rail mobile conserve NLP, Copilot, Veille et Paramètres accessibles sans masquer les appels à l’action. `aria-current`, focus, clavier et `prefers-reduced-motion` restent pris en compte. Thème et résumé de connectivité sont accessibles dans Paramètres. Aucune animation ne laisse croire à un calcul ou une vérification non exécutés.

**Typographie :** Urbanist pour le rythme et les titres du preview (33 px environ pour H1, poids 600), avec repli sans-serif système ; corps lisible, libellés compacts et contraste suffisant.

**Essence de marque :** SentiMind Analytics — espace explicable d’exploration des données d’opinion où chaque résultat garde sa provenance. Traits : lucide, méthodique, accessible. Voix : « Votre analyse commence par vos données. » et « Chaque recommandation doit montrer ses preuves. » Logo : pictogramme S rubané ouvert au noyau aqua, accompagné du mot-symbole SentiMind Analytics.

## Correspondances visuelles route par route avec Corbel

Corbel est une démo d’administration e-commerce : ses pages ne sont pas des équivalents fonctionnels des modules d’analyse SentiMind. Pour chaque route, la vue ci-dessous est le meilleur motif visuel observé à adapter ; aucune donnée, action ou sémantique métier Corbel n’est transposée. Il n’existe pas de correspondance métier exacte pour ces dix routes.

| Route SentiMind | Vue Corbel observée | Type de correspondance | Motif réutilisé et limite métier |
|---|---|---|---|
| `/` Vue d’ensemble | [Dashboard](https://demo.codeandchill.store/corbel/#/dashboard) | Analogie de dashboard | Hiérarchie titre → KPI → jauge/graphes ; mesures calculées uniquement depuis les états SentiMind réels. |
| `/surveys` Enquêtes | [Messages](https://demo.codeandchill.store/corbel/#/messages) | Analogie de contenu organisé | Parcours de liste et lecture de contenu ; pas d’éditeur de questionnaire, d’envoi ni de collecte d’enquêtes dans Corbel. |
| `/ingestion` Ingestion | [Automations › Integrations](https://demo.codeandchill.store/corbel/#/automations) | Analogie structurelle | Présentation groupée de sources/configurations et de leurs états ; pas d’import/aperçu de fichier ni de pipeline de données. |
| `/scraping` Veille web | [Analytics](https://demo.codeandchill.store/corbel/#/analytics) | Analogie de visualisation | Hiérarchie filtres → indicateurs → répartitions par source ; pas de scraping, social listening ni collecte Corbel équivalente. |
| `/guardrail` Qualité & gouvernance | [Products](https://demo.codeandchill.store/corbel/#/products) | Analogie de statuts | Cartes, filtres et badges d’état comme motifs de balayage ; pas de diagnostic qualité, de score ou d’arbitrage équivalent. |
| `/intent` Intention | [Automations](https://demo.codeandchill.store/corbel/#/automations) | Analogie de workflow | Séquences/étapes visualisées ; pas d’interprétation de langage naturel ni de plan d’analyse dans Corbel. |
| `/quant` Analyse quantitative | [Analytics](https://demo.codeandchill.store/corbel/#/analytics) | Analogie de visualisation | KPI, filtres et graphiques détaillés ; métriques, échelles et résultats exclusivement issus d’un vrai service SentiMind. |
| `/nlp` NLP qualitatif | [Messages](https://demo.codeandchill.store/corbel/#/messages) | Analogie de contenu textuel | Hiérarchie pour consulter du texte ; aucun sentiment, extraction linguistique, score ou modèle NLP n’est fourni par Corbel. |
| `/copilot` Copilote & audit | [Messages](https://demo.codeandchill.store/corbel/#/messages) | Analogie d’échange | Organisation lisible du contenu conversationnel ; pas d’assistant IA, de recommandation sourcée ni de traçabilité équivalente. |
| `/connections` Paramètres | [Settings › Profile / Appearance](https://demo.codeandchill.store/corbel/#/settings/profile) | Analogie visuelle forte | Formulaires de préférences et choix d’apparence ; cette page ne configure pas les neuf ports/API SentiMind. Pastel y a été sélectionné pour vérifier les swatches. |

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
- `client/src/components/sentimind/AppFrame.tsx` : capsule centrale des six modules, dock flottant vertical NLP/Copilot/Veille/Paramètres, transition par route et emplacement des préférences intégrées à `/connections`.
- `client/src/components/sentimind/Primitives.tsx` : titres, états vides, statuts et avis de service accessibles et réutilisables.
- `client/src/pages/Overview.tsx` : dashboard de type Corbel ; KPI et graphiques calculés exclusivement depuis les neuf états de ports et les données locales réelles.
- `client/src/pages/features/` : vues Survey, Ingestion et Connections et vues d’analyse, chacune propriétaire de son état de formulaire local ; sous-composants spécialisés Intent/Guardrail/Quant/NLP/Copilot gardés près de leur fonction.
- `client/src/integrations/contracts.ts`, `registry.ts`, `http-client.ts` : contrats et transport réels préservés.
- `client/src/index.css` : tokens neutres et quatre accents Pastel vérifiés de Corbel, thème clair/sombre, échelle d’interface 110 %, dock, capsule, animations des vues/composants et variantes responsive ; styles adaptatifs sans changer les statuts métier.
- `client/public/manus-routes.json` : manifeste complet des dix routes.
- `plan.md`, `TODO.md`, `README.md` : direction, critères, instructions de branchement et état de livraison cohérents.

## Stratégie d’intégration et livraison

Chaque port conserve ses interfaces TypeScript et requêtes explicites. Les états sont différenciés en non configuré, configuré/non vérifié, disponible, indisponible et erreur, uniquement selon configuration ou contrôles effectivement réalisés. URLs non secrètes sauvegardées en local ; jeton uniquement en mémoire de session. Aucune couche backend ou base de données ajoutée. Après refonte, résoudre les diagnostics et exécuter les vérifications déjà prévues par le projet. Le checkpoint suit la configuration WebDev existante (`publishing.auto_publish` est actuellement activé) ; ne modifier ni les ports ni les contrats métier.
