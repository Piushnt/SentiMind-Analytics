# Plan d’implémentation — SentiMind Analytics

## Approche

Construire une application Web frontend-first en React 19 et TypeScript, servie statiquement par Vite. Aucun backend, stockage serveur, fournisseur d’IA ni dataset n’est fourni à ce stade ; aucun n’est activé ni imité. Les données présentées proviendront uniquement des formulaires saisis dans la session, des fichiers effectivement choisis par l’utilisateur, de la configuration locale du navigateur ou de réponses vérifiées de services réels. Les vues qui nécessitent un moteur afficheront l’état « non connecté », leur contrat d’échange et le moyen de configurer le port.

## Conception et direction visuelle

**Référence :** Corbel, consulté page par page à `https://demo.codeandchill.store/corbel/` : Dashboard, Orders, Products, Customers, Messages, Analytics, Automations et Settings, avec essais du thème clair/sombre et de la recherche globale. Reprendre sa hiérarchie d’administration (identité et navigation supérieure, rail d’icônes, titre de page, commandes contextuelles et cartes aux contours discrets), sa densité mesurée et ses transitions de 200 ms, sans reprendre la marque Corbel ni son contenu e-commerce. Aucune métrique commerciale, donnée, graphique ou interaction non implémentée ne sera présentée comme réelle dans SentiMind.

**Design movement :** tableau de bord analytique SaaS, inspiré de la retenue fonctionnelle et de l’architecture de Corbel, réinterprétées dans le vocabulaire de la donnée et de la preuve.

**Principes :** hiérarchie compacte, titres et commandes alignés comme dans la référence ; navigation stable par icônes et libellés ; état de service toujours visible ; explication accessible au premier plan et détail technique consultable sans quitter le module ; cartes, tableaux, formulaires, erreurs et états vides explicites.

**Couleurs :** appliquer la palette fournie dans `reference-ui-sentimind/princ.png` : fond gris bleuté clair `#F2F5F8`, surfaces blanches, bleu profond signature `#173F5F`, bleus poudre `#DFEBF1`, `#DBE6F0`, `#C2DAEB`, `#D6E5F1`, `#E9F2F6`, `#EDF4F7`, `#CEDEEC`, `#CFE4F2`, et accents aqua `#9FDCE0`, `#93C7DA`, `#A1CDEC`. Employer les tons `#152939`, `#94B3C1`, `#4B687C` pour contraste, texte et détails. Le vert n’indique qu’une connexion réellement confirmée, l’ambre un avertissement et le rouge une erreur ; aucun indicateur coloré ne doit suggérer une réussite non observée.

**Disposition :** en-tête supérieur avec identité, espace courant et état réel des services ; navigation persistante en rail d’icônes couplée à une liste de modules lisible ; contenu à largeur flexible avec en-tête de page, commandes contextuelles et cartes/tableaux. L’accueil utilise des tuiles de synthèse seulement pour des décomptes locaux observables (sources de session, ports configurés, brouillons locaux), jamais des résultats analytiques inventés. En mobile, la navigation devient un tiroir accessible et les vues détaillées s’empilent.

**Éléments-signature :** un « S » distinctif construit en ruban ouvert autour d’un noyau aqua, dessiné spécialement pour SentiMind ; un filet bleu-poudre reliant rail et contenu ; cartes aux bordures froides et accents aqua sobres ; pilules de statut avec libellé textuel toujours présent ; panneaux d’audit révélant côte à côte preuve, décision et métadonnées lorsqu’elles existent.

**Interactions :** clavier utilisable, focus visible, labels explicites, confirmations uniquement pour les actions destructrices ; progression et résultats rendus seulement à partir d’événements réels. Transitions d’interface de 200 ms environ, sobres et cohérentes (couleur, bordure, élévation légère, ouverture du tiroir), sans effet décoratif assimilable à un calcul ; respecter strictement `prefers-reduced-motion`.

**Typographie :** sans-serif système lisible pour corps, navigation et valeurs ; hiérarchie sobre et contrastée entre H1, titres de section, données utilisateur et libellés techniques. Pas de dépendance à une police distante.

**Marque :** SentiMind Analytics — espace de travail explicable pour explorer des données d’opinion et relier chaque décision à sa source. Personnalité : lucide, méthodique, accessible. Voix : « Votre analyse commence par vos données. » et « Chaque recommandation doit montrer ses preuves. »

**Wordmark :** pictogramme S rubané ouvert, noyau aqua et logotype « SentiMind » accompagné du descripteur Analytics, jamais le logo Corbel. **Couleur signature :** bleu profond SentiMind `#173F5F`, relevé d’aqua `#9FDCE0` avec parcimonie.

## Périmètre fonctionnel

- Accueil / Vue d’ensemble : espace vide utile, sélection et inspection des espaces de données réellement créés/importés, état des ports, raccourcis vers les parcours, aucune statistique par défaut.
- Module 1 — Enquêtes : création et édition d’un questionnaire local (questions texte, choix, échelle et question ouverte), brouillons persistés dans le navigateur ; les fonctions de publication et de collecte restent indisponibles tant que le port Survey n’est pas configuré et joignable.
- Module 2 — Ingestion : sélection CSV/XLSX, lecture réelle côté navigateur des CSV et aperçu réel des lignes/colonnes ; validation de structure, option de nettoyage configurée mais non exécutée localement comme transformation implicite ; transmission au port Ingestion seulement après branchement. Les formats non pris en charge côté navigateur sont indiqués explicitement.
- Module 2B — Veille web/social : module futur visuellement distingué, paramètres préparables, collecte désactivée par défaut, aucune requête scraping ni collecte simulée.
- Module 2C — Guardrail : vue d’inspection des diagnostics réellement reçus, réserves et arbitrages saisis par l’utilisateur ; ne calculer aucun score qualité local fictif. Rendre visible le seuil de référence 80/100 comme politique métier à recevoir/configurer par un service, pas comme résultat.
- Module 3 — Intent Engine : saisie d’intention, contrat JSON Request/Response consultable, déclenchement réel seulement si un endpoint est configuré ; plan d’exécution généré uniquement par service et rendu à partir de sa réponse.
- Module 4A — Quantitatif/Sandbox/Self-Healing : explorateur sans graphiques préremplis ; code, résultats, erreurs et journaux uniquement issus du service Quant/Sandbox réel ; sandbox et boucle d’auto-correction non disponibles avant branchement.
- Module 4B — NLP/SLM : réglages présentés comme requête à envoyer au pipeline réel ; rendus des aspects, stance, émotions, sarcasme, langues, embeddings et sources uniquement si reçus du service. Pas d’inférence locale fictive.
- Module 5 — Copilote/Audit/Lineage : chat et audit désactivés jusqu’au branchement des ports Co-Pilot/RAG/Lineage ; schémas d’entrée/sortie documentés ; les citations, preuves, recommandations et rapports ne seront affichés qu’après réponse vérifiée du service.
- Centre de connexions : ports typés pour Survey, Ingestion, Scraping, Guardrail, Intent, Quant/Sandbox, NLP/SLM, Copilote/Audit/Lineage et Gateway/Health. Édition des URL/endpoints/timeouts/capacités ; vérification de santé réelle sur demande ; aucun résultat de santé présumé. Persistance des URLs/configurations non secrètes en localStorage ; secrets uniquement en mémoire de session et avertissement que le navigateur n’est pas un coffre-fort.

## Architecture des fichiers

- `client/src/App.tsx` : définition des routes principales.
- `client/src/pages/Home.tsx` : coque de navigation, vues composées par module, formulaires, états de service et actions explicitement déclenchées.
- `client/src/integrations/contracts.ts` : types des requêtes, réponses, questionnaires, jeux de données et ports.
- `client/src/integrations/registry.ts` : inventaire des neuf ports, phase MVP/future et contrats JSON consultables.
- `client/src/integrations/http-client.ts` : configuration locale non secrète, contrôles HTTPS, appels HTTP réels, délai maximal et états de santé observés.
- `client/src/index.css` : tokens visuels SentiMind, vues responsive, focus clavier et réduction de mouvement.
- `client/public/manus-routes.json` : manifeste des routes Preview ; `client/public/sentimind-mark.svg` : favicon de marque.
- `app.config.ts` : métadonnée de logo du projet WebDev.
- `README.md` et `TODO.md` : démarrage, branchement des ports, règles de sécurité et état des critères acceptés.

## Stratégie d’intégration

Chaque port publie des interfaces TypeScript versionnées et des schémas JSON lisibles. L’adaptateur reçoit une base URL, les chemins d’endpoints, un timeout et des capacités choisies ; une requête n’est envoyée qu’au clic explicite. Les statuts proviennent exclusivement des appels effectifs et sont différenciés en « non configuré », « configuré — non vérifié », « disponible », « erreur » ou « indisponible ». Les erreurs de validation, réseau, timeout et HTTP restent distinctes. Les URLs et options non sensibles peuvent être enregistrées localement. Un éventuel jeton saisi est temporaire et n’est jamais sauvegardé dans le navigateur. Pour un branchement de production, un proxy/backend devra protéger secrets, CORS et identité des utilisateurs ; cette couche n’est pas simulée ici.

## Contraintes de livraison

Conserver le projet dans le template React/TypeScript déjà initialisé, sans ajouter de backend ni de base de données à ce stade. Mettre à jour le manifeste de routes avant le lancement, configurer les diagnostics TypeScript gérés, créer les vues et contrats, puis déclarer le serveur de développement via la configuration WebDev. Le code doit rester compilable avec les dépendances déjà installées ; installer de nouvelles dépendances uniquement si le besoin est justifié. Après approbation de ce plan, maintenir `TODO.md` avec les critères explicites et leur avancement. Ne pas publier sans demande explicite.
