# TODO — SentiMind Analytics

## 13. Navigation, thèmes et parcours allégés

- [x] « Inspire toi des couleur de https://demo.codeandchill.store/corbel/#/dashboard (oublie les images) pour toute l'app et de sa naviguation mobile pour l'applique à notre app. » Palette neutre gris chaud `#EFEFED`, encre `#121212` et surfaces ivoire adaptées sur toute l’interface ; aucun visuel Corbel n’est repris. Sur mobile, six destinations cœur restent dans la capsule du haut et quatre destinations secondaires dans le dock flottant du bas ; pas de libellés ni de doublons.
- [x] « Inspecte aussi dans les navbars les lien en trop car y'a des sessions qui sont dans les deux navbar » Accueil, Enquêtes, Ingestion, Qualité, Intention et Quantitatif sont chacun une seule fois dans la capsule ; NLP, Copilot, Veille et Paramètres sont chacun une seule fois dans le dock vertical. Les dix routes sont répertoriées dans le manifeste, qui renvoie HTTP 200.
- [x] « implemente un mode sombre en plus du claire. » Le contrôle de thème est dans Paramètres ; son choix est conservé localement et s’applique aux surfaces, textes et champs sans modifier les couleurs métier des statuts.
- [x] « Optimise les UI car les action possible sur chaque interface doit etre réfléchis, optimer, et separer. Le parcours de l'app doit pas encombrer l'utilisateur » Chaque écran hiérarchise son action principale et sépare les options, actions secondaires ou contrats avancés ; les raccourcis redondants sont retirés sans supprimer les interactions métier, les états honnêtes ni les neuf ports. Contrats, registre et client HTTP inchangés ; tests existants conservés.

## 14. Navigation animée, paramètres et dashboard graphique

- [x] « Chaque changement de page doit avoir une animation smooth. » Toute navigation entre les routes existantes produit une transition d’entrée/sortie fluide, sans bloquer les interactions ; elle respecte `prefers-reduced-motion`.
- [x] « Mes stats doivent etre des graphiques styles qui se charge de facon dynamique. » Les cartes et graphiques du dashboard reprennent la hiérarchie Corbel et s’animent au rendu ; les valeurs proviennent exclusivement des métadonnées de session, états des neuf ports et questions de brouillons réellement enregistrés. Aucune donnée d’exemple, série factice, prévision ou score métier ; le graphique des questions affiche un état vide sans question.
- [x] « Ramene moi mon navbar flottant vertical en enlevant les options configuration de la navbar horizontal et les mettre dans celle verticale. » Dock desktop vertical pour NLP, Copilot, Veille et Paramètres ; cette capsule principale conserve les six destinations cœur une seule fois. Sur mobile, les quatre secondaires deviennent un dock horizontal flottant en bas.
- [x] « Enleve “Non connecté” et le bouton de chang de couleur d'as coté du dashboard et met dans parametre. » Aucun statut « Non connecté » ni contrôle de thème dans l’en-tête/dashboard ; l’apparence et le résumé de connectivité sont accessibles dans `/connections`, avec préférence de thème persistante.
- [x] « Je veux que tu me fasse les graphiques et stat exactement comme celle de https://demo.codeandchill.store/corbel/#/dashboard et les couleurs de la demo aussi ... Couleur inspire toi du lien. » Palette neutre, contrastes et hiérarchie KPI/jauge/graphiques adaptés à SentiMind. Les métriques portent sur les ports, sources et questions réels ; aucune marque, donnée e-commerce ou résultat analytique fictif n’est repris.

## 15. Refonte page par page et navigation étendue

- [x] « Y'a un probleme avec la navbar en haut, elle n'est pas centré. » La capsule principale est centrée dans le header desktop indépendamment de la largeur du logo et de l’espace libre ; mesure DOM finale : centre x=639,98 px pour un viewport de 1280 px. `scrollWidth` vaut 1280 : aucun débordement horizontal mesuré. Sur mobile, la navigation reste défilante.
- [x] « Pour chaque page, cherche impérativement un correspondant sur le lien demo (critique) et inspire t'en. Chaque page, et chacune de ces composant doit avoir une animation de chargement quand je vient sur une page. » La matrice des dix routes SentiMind vers les meilleures analogies observées sur Corbel, avec la limite explicite qu’aucune n’est une équivalence métier exacte, est consignée dans `plan.md`. La route et ses panneaux principaux ont une arrivée animée à chaque navigation ; `prefers-reduced-motion` est respecté.
- [x] « Pour avoir la couleur que je veux vas sur https://demo.codeandchill.store/corbel/#/settings/profile et choisi colour Pastel puis revisualise chque pas puis refonte les UI. » Pastel est activé dans Appearance > Colour sur la référence ; les swatches vérifiés (`#a9d2f1`, `#a7e1ca`, `#f1e08f`, `#f6b4a3`) sont appliqués aux KPI, sélections, graphiques et états. Les dix routes SentiMind ont été revisitées et capturées sous cette direction, sans reprendre les données métier Corbel.
- [x] « Zoom de 10% tout les UI et texte puis verifie les erreurs d'affichage ou bugs visuel avant de me livrer. » L’échelle d’ensemble est portée à 110 %. Les vues desktop et mobile ont été revues ; les captures ciblées de cette tranche couvrent Accueil, Ingestion et Enquêtes à 375 px. Le dock mobile flotte au-dessus de la zone visible pendant le défilement ; un dégagement inférieur sûr permet d’atteindre le contenu final.
- [x] « Ramene NLP, Copilot et Veille dans la navbar Vertical » NLP, Copilot, Veille et Paramètres sont dans le rail vertical desktop ; les six autres routes restent dans la capsule principale. Sur mobile, le dock secondaire devient une capsule flottante du bas à quatre icônes.

## 16. Dock vitré, navigation mobile et thème sombre cohérent

- [x] « Reduit la taille de la barre vertical en largeur et rend la responsive puis tranparent facon glassmorphisme. » Dock desktop resserré à 46 px avec icônes de 32 px ; sur mobile ses quatre destinations sont conservées dans une capsule horizontale fixe.
- [x] « Sur mobile la barre superieur horizontal doit etre en bas comme menus flottante. » La navigation mobile comporte deux capsules séparées : six destinations cœur dans le header et quatre icônes secondaires dans la capsule fixe du bas, sans libellés ni routes en doublon ; l’espace de sécurité inférieur est réservé. Contrôle CSS effectué ; vues Accueil/Ingestion/Enquêtes capturées à 375 px.
- [x] « En mode sombre les cartes ne conserve pas leur couleur, et les couleur en mode sombre sont pas coherent partout, trop noir ou pas conforme des fois. » KPI bleu/menthe/jaune/corail restent visiblement distincts en variantes ardoise foncées ; fonds, cartes, bordures, textes, navigation, champs et graphiques utilisent une palette ardoise cohérente. Thème sombre réel vérifié sur Paramètres et dashboard.
- [x] « Puis fait moi la liste des modules a developper et dans quel ordre pour avoir le produit final. » La séquence et l’état construit/restant de chaque module sont décrits dans « Ordre de développement vers le produit final » de `plan.md` et détaillés dans la livraison.

## 1. Structure de l’application et navigation

- [x] Construire l’application frontend complète de SentiMind Analytics avec une architecture modulaire, des ports/contrats d’intégration prêts à recevoir de futurs services et backends, zéro donnée fictive cachée ou maquillée et zéro fonctionnalité simulée faisant croire à un vrai calcul.
- [x] Couvrir le cycle de vie des données d’opinion : création d’enquêtes, ingestion multi-sources, gouvernance/qualité, orchestration par intention, analyse quantitative et qualitative, copilote décisionnel, mode audit et traçabilité de bout en bout.
- [x] Distinguer visiblement le périmètre cœur/MVP des modules futurs/extensibles, avec navigation cohérente et présentation responsive : densité analytique sur desktop et lecture claire des vues sur mobile.
- [x] Adapter la référence Corbel (`https://demo.codeandchill.store/corbel/#/dashboard`) à SentiMind : capsule des modules, KPI réels, sans reprendre la marque ni le contenu e-commerce ; README actualisé.
- [x] Garder une seule occurrence par route sur les dix routes ; sur mobile six destinations sont dans la capsule du haut et quatre dans le dock fixe du bas, icônes seulement ; conserver `aria-current`, clavier, focus visible et `prefers-reduced-motion`.
- [x] Composer le dashboard en quatre KPI réellement dérivés (source(s) de session, ports activés/configurés, brouillons locaux et disponibilité seulement vérifiée), puis des panneaux de proportions proches de Corbel ; aucune donnée, série, heatmap, score ou historique d’activité fictifs ; conserver des états vides honnêtes en l’absence de réponse réelle.
- [x] Découpler coque, primitives de présentation, dashboard et vues/features tout en laissant `usePortState` au niveau partagé ; préserver les routes, les états communs, les contrats des neuf ports et chaque interaction métier existante.

## 2. Intégrité des données et états de service

- [x] N’injecter aucun jeu de données factice, faux sondage, fausse statistique, faux score, faux log ou faux rapport comme s’il s’agissait de données/résultats réels.
- [x] Ne simuler aucun calcul statistique, analyse NLP, scraping, exécution Python ou appel IA lorsqu’aucun service réel n’est connecté.
- [x] Afficher l’état réel des formulaires, des fichiers choisis/chargés localement, de la validation client, de la configuration des ports API, de leur santé observée, et de toute réponse effectivement reçue d’un service connecté.
- [x] Pour tout module dépendant d’un backend, moteur, sandbox, base vectorielle ou connecteur, montrer l’état réel de connexion/disponibilité, le contrat typé documenté, le schéma de requête/réponse et un contrôle explicite de configuration/envoi, sans inventer de réponse.

## 3. Module 1 — Survey Creator & Manager

- [x] Fournir un espace de conception/gestion d’enquêtes et un éditeur de questionnaires avec questions fermées, échelles et questions ouvertes.
- [x] Gérer les brouillons et publications de manière explicite ; les brouillons créés localement ne sont pas présentés comme publiés.
- [x] Publier une version Survey uniquement après confirmation HTTP réelle, produire un lien public à jeton, valider et collecter les réponses aux types choix/échelle/ouverte ; le résumé réel se met à jour par interrogation toutes les cinq secondes. La publication et la collecte sont temporaires en Preview seulement ; aucune API serveur ni persistance n’est publiée.

## 4. Module 2 — Ingestion & Auto-Cleaning

- [x] Fournir sélection/dépôt de fichiers CSV et Excel/XLSX, inspection réelle côté navigateur, aperçu des colonnes et des lignes qui existent dans le fichier sélectionné.
- [x] Valider la structure du fichier côté client ; offrir la préparation/configuration du nettoyage et de la normalisation sans prétendre exécuter un pipeline serveur absent.
- [x] Prévoir l’extension vers JSON, PDF, TXT, SQL, connecteurs API, fusion d’en-têtes, gestion avancée des valeurs manquantes/aberrantes, typage automatique et anonymisation PII/RGPD, avec ports d’envoi réels.

## 5. Module 2B — Web Scraping & Social Listening (futur)

- [x] Présenter le scraping et la veille sociale comme module futur/extensible, non actif par défaut et non connecté comme collecte réelle.
- [x] Exposer son périmètre prévu : mots-clés/entités/URLs, connecteurs multi-sources, courtoisie/conformité robots.txt, limitation de débit, anonymisation, déduplication et croisement avec les données internes.
- [ ] Préparer les paramètres/ports sans effectuer ni simuler de scraping ou de collecte.

## 6. Module 2C — Guardrail & gouvernance

- [x] Présenter diagnostics multi-critères disponibles depuis le service : bruit/spam/réponses vides, biais/couverture, volume/significativité, variabilité/déséquilibre, intégrité linguistique/jargon.
- [x] Afficher un score de qualité uniquement s’il est réellement retourné par Guardrail ; le seuil de référence 80/100 déclenche une explication/dialogue configurable et ne doit jamais être maquillé en résultat local.
- [x] Présenter les arbitrages Human-in-the-Loop : nettoyage/pondération, import complémentaire ou enrichissement futur, poursuite forcée avec réserves méthodologiques visibles.

## 7. Module 3 — Intent Engine

- [x] Permettre la saisie d’une intention en langage naturel et afficher le schéma JSON de requête/réponse attendu.
- [x] Prévoir l’inspection réelle des métadonnées/profil, l’interprétation d’intention, le plan d’exécution structuré, le graphe/flux de tâches et le routage quantitatif/qualitatif lorsqu’ils sont renvoyés par le service.
- [x] Représenter les aspects prédéfinis et la découverte hybride uniquement comme paramètres/plans fournis par l’utilisateur ou le moteur, jamais comme résultat local inventé.

## 8. Module 4A — Quantitatif, Sandbox & Self-Healing

- [x] Préparer l’explorateur pour statistiques descriptives, distributions, croisements, tests d’hypothèses, segmentation/clustering à partir de réponses réelles du moteur uniquement.
- [x] Afficher code, stack trace, erreurs, correctifs, tentatives et statuts de la boucle Self-Healing seulement à partir du port réel Sandbox/Quant.
- [ ] Exposer les limites d’exécution et le contrat de sandbox ; ne jamais annoncer comme réalisée une exécution ou une correction qui n’a pas eu lieu.

## 9. Module 4B — NLP/SLM multidimensionnel

- [x] Exposer la configuration du prétraitement, détection de langue, anonymisation, sarcasme/ironie, ABSA, stance, émotions et vectorisation/RAG.
- [x] Rendre aspects, polarités/scores, posture, émotions, extraits source et embeddings uniquement si ces résultats proviennent du port réel.
- [x] Identifier comme évolutions futures les dialectes/régionalismes et boucles MLOps, avec statut exact.

## 10. Module 5 — Copilote, Audit & Data Lineage

- [ ] Préparer les ports copilote/RAG, les citations sourcées, l’espace conversationnel, la vue scindée Audit et l’export/consultation de rapport Lineage ; aucun résultat/réponse fictif.
- [ ] Relier les recommandations reçues à leurs preuves statistiques/textuelles, IDs/lignes sources et code réellement exécuté.
- [ ] Prévoir la traçabilité réelle de l’identité/ingestion, Guardrail/arbitrages, transformations/anonymisation, logs modèles/auto-correction, limites méthodologiques et synthèse sourcée.

## 11. Centre de configuration des ports

- [x] Fournir des ports/adaptateurs/contrats documentés pour Survey ; Ingestion & Cleaning ; Scraping & Social Listening ; Guardrail & Governance ; Intent Engine ; Quantitative & Sandbox/Self-Healing ; Qualitative NLP/SLM ; Decision Co-Pilot/Audit/Lineage ; LLM/SLM Gateway & Service Health.
- [ ] Permettre la configuration des URLs de base, chemins d’endpoints, timeouts, activation/capacités et en-têtes nécessaires ; inspecter contrats d’entrée/sortie sans produire de faux retour.
- [x] Mesurer l’état de santé seulement par requête réelle, différencier non connecté/configuré non vérifié/disponible/indisponible/erreur et exposer la réponse HTTP observée.
- [x] Ne pas stocker durablement des clés/secrets côté navigateur ; si une information sensible de test est fournie, ne la garder qu’en mémoire de session et expliquer la nécessité d’un backend/proxy sécurisé en production.

## 12. Livraison technique et guide de branchement

- [x] Fournir un code propre, modulaire, typé et lançable ; routes synchronisées avec `public/manus-routes.json`, diagnostics activés et démarrage/état HTTP vérifiés.
- [x] Expliquer l’adaptation du style Corbel, l’organisation de la base de code et les étapes concrètes de branchement de chaque port/service réel.
- [x] Garder les vues futures distinctes, l’accessibilité clavier/focus et les états responsive.

## 17. Lisibilité, socle Supabase et frontières d’architecture

- [x] « Sur les différentes pages y'a trop d'infos qui ne rende pas crédible le rendu car du textes et precision technique inutile. Nettoie tout ca. » Réduire les paragraphes et libellés visibles sur les dix routes ; garder contrats et détails techniques dans des sections repliables ; préserver les états non vérifiés et les précisions nécessaires sur les données envoyées.
- [x] « Tes textes grise sont pas lisible et la navbar superieur en mode sombre l’onglet actifs est banche pas visible. » Renforcer le contraste des textes secondaires dans les thèmes clair et sombre ; distinguer l’onglet actif sombre avec un fond pastel bleu et un texte sombre lisible, sans confondre actif et survol.
- [x] « Je vais utiliser une base de donnée supabase donc procede a l’etape 1, puis fournis dans un dossiers sql le script complet de toutes les fonctionnalité, donnée et buckets pour les phases. » Livrer sous `sql/` les migrations versionnées couvrant workspaces, rôles, projets, enquêtes/réponses, datasets/versions, ingestion, gouvernance, exécutions/résultats, Copilot/citations, veille, audit/lineage, grants, RLS, Storage privé et test de contrôle ; fournir l’ordre d’application et les dépendances. Aucune connexion, migration distante, donnée fictive ou bucket réel ne doit être créé avant la fin du développement et les informations d’accès fournies.
- [x] « Pour les port on va revoir des stratégie, les modules qui peuvent etre developper natifement directement developpe les et ceux qu'on vas garder et brancher pour etre efficace ou modifier apres sans tout casser (modules coeur, important avec logique complexe pouvant etre evolue) comme des microservice. » Documenter le choix critique entre frontend natif, Supabase/Edge Functions et services séparés ; conserver des contrats/adaptateurs remplaçables ; ne pas créer prématurément neuf microservices ; isoler les moteurs complexes, secrets, tâches lourdes et fournisseurs changeants.

## 18. Phases 1–4 — socle, ports, enquêtes et ingestion

- [ ] **Phase 1 — Socle plateforme et sécurité.** Conserver les migrations Supabase multi-workspace, RLS, buckets privés et tests sous `sql/`; préparer le dépôt client Auth/repositories et le versionnement des enquêtes; ne pas lier de projet ni appliquer les migrations sans credentials et revue du staging. Socle SQL préparé et migration immuable `survey_versions` ajoutée; Auth, repository Supabase, revue RLS et staging restent bloqués jusqu’aux accès et vérifications réelles.
- [ ] **Phase 2 — Façade des neuf ports.** Définir une interface de transport versionnée et des adaptateurs par port remplaçables; les requêtes privilégiées, tokens et URLs d’infrastructure restent côté serveur. N’activer le serveur hébergé qu’après choix explicite et configuration sécurisée. Le contrat client v1 et l’adaptateur remplaçable par port couvrent les requêtes JSON, multipart Ingestion et contrôles santé; l’adaptateur actif reste un transport navigateur direct. La façade serveur sécurisée, la protection des identifiants et l’upload Ingestion via proxy ne sont pas implémentés.
- [ ] **Phase 3 — Survey Creator & Manager.** Conserver le brouillon local existant; ajouter un historique de versions auditable au schéma et préparer l’adaptateur de sauvegarde, publication et récupération des réponses. Sans Supabase ni fournisseur Survey, ne pas afficher de succès distant. La migration `survey_versions` et ses assertions smoke sont préparées sans exécution; l’adaptateur de persistance distante, l’interface d’historique et les flux de réponses restent à réaliser.
- [x] **Phase 4 — Ingestion & Auto-Cleaning.** Solidifier l’inspection CSV/XLSX et les transformations déterministes réelles de l’aperçu local; conserver le fichier original et indiquer clairement ce qui est envoyé. Le parsing persistant, le nettoyage serveur et Storage restent en attente d’un backend connecté. Parseur CSV à séparateur détecté, gestion des guillemets/retours de ligne, validation des colonnes, en-têtes uniques normalisés, trim optionnel, aperçu de 12 lignes et tests Vitest (délimiteurs, guillemets, lignes irrégulières, doublons et immutabilité); l’envoi explicite transmet toujours le fichier original avec les options via l’adaptateur multipart v1.

## 19. Audit UX transversal et nouvelle frontière des services

- [x] « Fait un audit critique de chaque UI et du parcout utilisateur de A à Z sur un parcourt métier. » Examiner les dix routes métier, l’écran 404, la coque commune et un scénario métier complet; citer les preuves du code, distinguer défauts constatés et risques, identifier les ruptures d’identifiants/données et conserver les états de service réellement observés. Synthèse dans `UX_AUDIT.md`.
- [ ] « Les cartes on aussi des graphiques statistiques stylé… Inspire toi exactement de ces differents composant. » « Fait une refonte totale de l’UI suivant ces images (critique) » / « style futuriste léger et pro ». Première passe appliquée à la vue d’ensemble, Enquêtes, Ingestion, Paramètres, les six vues de capacité, la coque et le 404 : palette pastel, cartes, graphique calculé depuis les brouillons et états honnêtes. Reste une revue visuelle/réglage responsive avant de clore l’acceptation.
- [ ] « Y'as des infos technique qui ne te concerne pas les Users et tu n'est pas obligé d'emcombre d'explication chaque UI et mettre module X mvp comme tu l'as fait. » Les libellés utilisateur ont été simplifiés et les badges « Module X · MVP » retirés des vues refondues; poursuivre la revue de tous les états/messages et vérifier les textes dans les différents thèmes.
- [x] « Enleve l'option port a config si possible, pourquoi ne pas developper de facon pro et natifement les services et les faire communiquer via API REST entre eux sans config dans l'interface comme Services externes. » Les réglages de ports, URLs, tokens, délais et tests externes ont été retirés des vues. La première API interne Survey est versionnée et testée localement; le dépôt reste mémoire éphémère, le Preview/la publication restent statiques et l’API n’est pas publiée. Les autres services restent explicitement inactifs.
- [ ] « Je te fournirai a la fin du dev infos de connexion bdd. » Ne demander ni utiliser d’identifiants Supabase avant la fin du développement; ne connecter aucune base distante et n’appliquer aucune migration ni créer de bucket distant avant que l’utilisateur fournisse les accès et que le staging/RLS soit revu.

## 20. Première tranche native — API Survey

- [x] Développer le premier service métier un par un : contrat JSON REST same-origin versionné, validation serveur et dépôt mémoire remplaçable; couvrir création/version immuable, publication, lecture publique par jeton et collecte de réponses réellement soumises. La mémoire est éphémère ; le lien n’est présenté qu’après le reçu de publication ; rien n’annonce une persistance durable.
- [x] Garder les brouillons locaux explicitement distincts des versions de mémoire temporaires; protéger la saisie non enregistrée, valider les questions, conserver le brouillon en cas d’erreur REST et confirmer avant remplacement/suppression. Une version n’est affichée qu’après création effective par le service.
- [x] Garder la publication statique inchangée tant que l’API serveur hébergée n’est pas explicitement autorisée et sécurisée; la Preview Express/Vite et les tests ne prouvent pas que l’API est publiée. Ne pas activer Supabase ni configurer les ports externes pour contourner cette limite. Configuration consultée : `features.server=false`, `features.database=false`, Preview `pnpm dev`, publication `build:static`.

## 21. Ingestion CSV via REST interne

- [x] Créer un parseur partagé et une route multipart `POST /api/v1/datasets`, montée avant les parseurs génériques, qui exige `schemaVersion`, fichier CSV et association à une version Survey réellement présente.
- [x] Valider UTF-8, structure CSV, en-têtes uniques, 10 MiB, 20 000 lignes, 200 colonnes et un million de cellules ; dépôt temporaire limité à 25 datasets et 50 MiB cumulés de fichiers sources. Ce quota n’est pas un plafond strict de mémoire heap après décodage. Le reçu d’API ne révèle pas les lignes de données.
- [x] Brancher l’UI à l’API par une action manuelle séparée de l’aperçu ; n’afficher l’identifiant que sur réponse de succès. XLSX demeure aperçu local. Aucun nettoyage automatique, stockage durable ou base distante.
- [x] Tests HTTP multipart pour upload, version absente, XLSX, CSV invalide, en-têtes dupliqués, contenu manquant, fichier vide, limite de taille et dataset absent après perte du dépôt. Vérifications actuelles : `pnpm check`, 37 tests, `pnpm build:static`, `git diff --check`.
- [ ] Revue visuelle navigateur de la capsule sur appareils 320–640 px et vérification complète du parcours upload via Preview.
- [ ] Étape suivante : persistance/authentification et accès Supabase seulement après la fin du développement, fourniture des identifiants et revue explicite staging/RLS ; pas de migration ou bucket distant avant cela.

## 22. Première brique qualité déterministe

- [x] Ajouter `POST /api/v1/datasets/:datasetId/quality-checks`, accessible uniquement sur un dataset déjà présent en mémoire ; le calcul lit les lignes stockées par le vrai upload CSV et renvoie un ruleset versionné avec provenance.
- [x] Contrôler les valeurs manquantes, lignes exactes dupliquées, colonnes constantes, types mixtes, `NaN`/`Infinity`/débordements numériques et candidats dates ISO invalides ; calculer les types par colonne, distincts et agrégats numériques. Détailler règles, compteurs, fichier et heure réels.
- [x] Ajouter l’action et deux graphiques de comptage dans Ingestion, plus une série numérique tirée des lignes réelles inspectées dans le navigateur ; ne pas révéler de cellule dans la réponse API, ne pas générer de score global, ne pas modifier les données et ne pas revendiquer de persistance.
- [x] Couvrir le service par tests unitaires et l’endpoint par tests HTTP : résultats réels, cas propre, cellules manquantes, doublons exacts, colonne constante, absence de fuite des valeurs et dataset introuvable.
- [ ] Prochaine tranche : persister évaluations et décisions avec identifiants stables, puis créer un workflow d’arbitrage humain avant toute transformation ou analyse.


## 23. Profil qualité enrichi et restitution réelle

- [x] Étendre les contrôles CSV aux types de données, aux dates ISO strictes, aux types mixtes et aux valeurs numériques non finies (`NaN`, `Infinity`, débordement), en plus des valeurs manquantes, doublons et colonnes constantes ; garder des règles explicites, déterministes et sans mutation automatique.
- [x] Présenter un rapport de comptages par colonne, une répartition des types observés et une série numérique utilisant des valeurs réellement lues du fichier ; aucun échantillon fictif, valeur inventée, score composite ni cellule de réponse dans l’API qualité.
- [ ] Revoir visuellement les trois graphiques en Preview sur petits écrans et vérifier les axes/contrastes en thème sombre.

## 24. Gestion, publication et collecte Survey en session Preview

- [x] Prendre en charge les questions choix, échelle de 1 à 5 et ouvertes, avec validation côté serveur des options, bornes, contenus et réponses obligatoires/facultatives.
- [x] Après création d’une version réelle, proposer une publication confirmée ; n’afficher/copier le lien qu’après le reçu du service ; servir `/r/:token`, enregistrer les réponses valides en mémoire et actualiser le résumé réel toutes les cinq secondes.
- [x] Afficher clairement que publications, versions et réponses ne persistent pas au redémarrage ; la publication reste Preview-only tant que l’API de serveur n’est pas déployée et sécurisée.
- [ ] Remplacer les dépôts mémoire et ajouter identité/autorisation, stockage durable, protection anti-abus, consultation sécurisée des réponses et déploiement API avant toute collecte publique persistante. Aucun accès Supabase n’est demandé ou utilisé à cette étape.
