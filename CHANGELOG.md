## 1.164.7 (patch) — BC3 2026-12-03 — Event Stream KPI : noms accessibles des pistes et bandes, état des pistes pendant le chargement ou en erreur (critique F9, F13)

Suite à la recette Chrome de BC1 : la piste État UE de /signaling n'est pas accessible dans l'application déployée (redirection vers /kpi). Les points F8–F15 de la critique sont donc revus pour l'Event Stream KPI. Seuls les points de présentation qui s'y appliquent sont corrigés ; rien n'est déduit, les règles Idle / inconnu et le design ne changent pas.

- F9 — Noms accessibles : les pistes d'état et la piste Tâches sont des groupes nommés (`role="group"`, `aria-label` = titre de la piste). Chaque bande d'état, la zone « Inconnu » avant le premier état et chaque tâche ont `role="img"` et un `aria-label` identique à leur infobulle (libellé · début → fin). Avant, seule l'infobulle `title` les décrivait.
- F13 — Pistes d'état pendant le chargement ou en erreur : le message « Aucun état RRC ou NR prouvé n'est publié » ne s'affiche plus qu'une fois la requête d'états terminée. Pendant le chargement : `eventStream.stateLoading`. En cas d'échec : alerte `eventStream.stateLoadError` traduite, sans le message d'erreur brut. Avant, un chargement ou un échec était présenté comme une absence d'état.
- Tests `event-stream-f9-f13.test.tsx` (4). Mutations : branche chargement retirée, branche erreur retirée, `aria-label` des bandes retiré, groupe de piste retiré → chacune 1 échec.

## 1.164.6 (patch) — BC4 2026-12-03 — Carte : l'EARFCN du lien LTE probable n'est plus perdu

- Recette BC1 1.164.5 : l'infobulle d'un lien LTE probable lisait encore « EARFCN N/D » alors que l'API 0.138.6 publie `serving_cell_arfcn=3000`. Le correctif 1.164.5 portait sur `pointCellLinks`, mais le mappeur amont des points de carte (`drive-rsrp.ts::radioEvidence`) ne recopiait cet EARFCN que pour un lien prouvé. Il le recopie maintenant aussi pour un lien probable.
- Test : bout en bout `metricMapEvidencePoints` → lien → infobulle (EARFCN 3000, bande B7) ; preuve par mutation. Suite complète 831/831.

## 1.164.5 (patch) — BC4 2026-12-03 — Carte : les deux écarts OPEN de la recette 1.164.1

- Infobulle du lien LTE probable : EARFCN et bande lisaient N/D. Le lien probable reprend maintenant l'EARFCN mesuré par l'UE à ce point (`serving_cell_arfcn`, quand l'API le publie) et la bande sur laquelle le rattachement a été fait (`probable_serving_band_mhz`) ; bande 3GPP si l'EARFCN est connu, sinon « 2600 MHz ». Rien n'est déduit.
- Fermer la carte RF Parameters désélectionne le point : ses liens et la mise en avant du secteur disparaissent (avant : 2 liens restaient). L'hôte reçoit `null`, comme pour un clic de désélection.
- Tests : `drive-rsrp-link-layer-order` (infobulle probable), `drive-rsrp-selection-ring` (fermeture = désélection) ; preuve par mutation. Suite complète 830/830.

## 1.164.4 (patch) — BC3 2026-12-03 — RRC Connected en couleur AA partagée ; un seul libellé par intervalle d'état (critique F7, F6)

- F7 — RRC Connected : le bleu #0EA5E9 codé en dur (texte blanc à 2,77:1) est remplacé par le token `--signaling-rrc-connected` = #0a77a8. C'est la même teinte (198,6°, même saturation), assombrie : le texte blanc 12 px atteint 4,98:1 (AA). Le token est utilisé partout où la piste RRC dessine Connected : piste État RRC de la timeline Signalisation et Event Stream KPI (classe `is-rrc-connected`, texte blanc). Aucune autre couleur ne change.
- F6 — Un intervalle, un libellé : `stateIntervalLabel` (`state-presentation.ts`) nomme un intervalle prouvé à partir des seuls champs publiés (état, technologie, nombre de CC, mode des porteuses) ; un mode non publié s'affiche N/D, rien n'est déduit. Il est utilisé par la piste État UE, la piste État RRC, la lecture du curseur et l'Event Stream KPI. Avant, un même intervalle NR à 2 CC activées s'appelait « NR (2CC) · activated » sur la piste et « NR (2C) » dans l'Event Stream.
- Tests `state-label-rrc-token.test.tsx` (4) : contraste et teinte du token, token seul fond RRC Connected, même intervalle → même libellé dans la timeline, le curseur et l'Event Stream, mode non publié → N/D. Mutations : token remis à #0EA5E9, littéral remis dans la timeline, libellé propre à l'Event Stream, classe de token retirée, libellé brut dans la timeline → chacune 1 échec.

## 1.164.3 (patch) — BC3 2026-12-03 — Piste État UE (signalisation) : infobulle, piste vide expliquée, contraste AA, légende, état au curseur

Lot issu de la critique Impeccable de la piste État UE (score 17/40). Il traite les 5 P1 (F1–F5). La piste reste telle quelle : structure, demi-bandes LTE/NR, et Idle UE prouvé laissé vide (décision 1.87.1).

- F1 — Infobulle : les bandes État UE ont leur propre série ECharts (`ue-state-bands`) avec une infobulle. Elle donne le début → la fin, la durée prouvée, la technologie, la session, les porteuses (CC) et les séquences de preuve. Avant, l'infobulle globale était coupée hors KPI compact, donc aucune bande UE n'en avait.
- F2 — Piste vide expliquée : sans intervalle UE prouvé, la piste affiche `rfTimeline.ueStateEmpty` (« non déduit »). Sous un filtre technologie, elle affiche `signalingV2.ueStateFiltered`, qui nomme le filtre. Un Idle prouvé ne déclenche aucun message.
- F3 — Contraste AA : les fonds `--signaling-state-lte`, `-lte-ca`, `-nr` et `-nr-ca` passent à #0369a1, #1d4ed8, #7c3aed et #5b21b6. Le texte blanc 12 px y atteint au moins 5,7:1 (contre 2,77 et 2,72 avant). Les bandes d'état prouvées sont opaques.
- F4 — Légende et libellés : une légende État UE (LTE, LTE_A (CA), NR, NR (CA)) s'affiche dans la barre de la timeline. Sur une bande étroite, le libellé se raccourcit avant de disparaître : libellé complet, puis sans le statut des porteuses, puis LTE / NR (`fitStateLabel`).
- F5 — Curseur : la lecture du curseur affiche « État UE : <libellé de la bande> ». Hors de tout intervalle prouvé, elle affiche N/D.
- Tests `ue-state-lane.test.tsx` (7) : un test par point F1–F5. Preuves par mutation : infobulle coupée → 1 échec ; message de piste vide supprimé → 3 échecs.

## 1.164.2 (patch) — BC3 2026-12-03 — Menus ⋮ des panneaux (lot M3) : un seul ordre, Export › CSV partout

- Ordre unique sur la carte de métrique, le tableau des mesures, Radio Snapshot et Event Stream : Vues · Données · Style › · Outils (agrandir, Export ›) · Partager · Fermer. Toutes les actions existantes sont gardées, et aucun panneau n'a de plein écran.
- Carte de métrique : suppression de l'entrée morte « Paramètres » (désactivée et non traduite). « Fermer » passe par `t("panel.remove")`. Ajout d'Export › CSV des points tracés (`capture_id, seq, t_rel_s, lat, lng, value`).
- Tableau des mesures : « Agrandir » passe avant l'export, et l'export CSV de l'API est déplacé dans Export › CSV.
- Radio Snapshot : ajout d'Export › CSV des valeurs affichées (porteuses présentes : PCI, ARFCN, cellule, bande/BW/SSB, mesures ; puis métriques ajoutées). Une valeur affichée « — » donne une cellule vide.
- Event Stream : l'en-tête du panneau a désormais un ⋮ (Agrandir, Export › CSV des événements affichés, Fermer) à la place des boutons agrandir/✕. L'en-tête L3 n'est pas modifié.
- CSV : valeurs brutes, sans arrondi ni format local, lignes triées par `seq`. Une valeur absente donne une cellule vide, jamais 0 (`panel-export.ts`).
- Tests `panel-menus-m3.test.tsx` : ordre de chaque menu, et un test de comportement par élément ajouté ou déplacé. Preuves par mutation sur le CSV et sur l'ordre du menu de la carte. Deux tests existants ont été adaptés au nouvel emplacement des éléments.

## 1.164.1 (patch) — BC4 2026-12-02 — Graphes : le menu Vue (Graphe / Histogramme / Tableau) fonctionne

- Bug 1 : une carte en « Graphe » avec un calque Histogramme/CDF/Percentile actif restait un histogramme, et le menu cochait quand même « Graphe » : impossible de revenir à la courbe. « Graphe » éteint désormais ces calques, et la coche suit ce qui est réellement affiché (Histogramme coché tant qu'un calque de distribution est actif).
- Bug 2 : « Tableau » n'agissait pas sur la carte (il ouvrait seulement le grand tableau des mesures, ailleurs dans l'espace de travail). La carte affiche maintenant son propre tableau, et « Graphe » la ramène à la courbe ; le grand tableau garde son entrée « Ouvrir le tableau des mesures ».
- Tests : `metric-graph-options` (retour au graphe, coche réelle, tableau de la carte) ; preuves par mutation sur les deux correctifs. Suite complète 808/808.

## 1.164.0 (minor) — BC4 2026-12-02 — Carte : liens serving/voisines, légende et panneau Couches

- **Liens UE → cellule** : LTE PCell trait plein bleu `#2563EB` ; NR PSCell (NSA) et NR PCell (SA) tireté violet `#9333EA` ; voisines pointillé gris fin `#87919E` ; contour clair discret pour le satellite. LTE et NR vers le même site : deux courbes opposées + décalage écran ±6 px, extrémités réelles inchangées ; sites différents : deux traits directs. Jamais de trait multicolore. Rattachement probable = même style estompé, signalé dans l'infobulle, jamais présenté comme confirmé. Infobulle par lien (survol, clic pour épingler) : rôle, PCI, fréquence, bande, site, distance, confiance.
- Interrupteurs indépendants LTE / NR / voisines ; trois modes (point sélectionné par défaut, points visibles, tous les points, plafonné à 4000 traits) ; épaisseur et opacité réglables. Secteur servant du point sélectionné mis en avant (PCI + site), autres secteurs atténués.
- **Légende** : titre lisible (« LTE Serving RSRP », nom technique en infobulle), unité et nombre d'échantillons dessous, colonnes alignées couleur / intervalle / nombre / %, intervalles explicites sans chevauchement `[a, b)`, % = N/D sans population, dégradé conservé ; un seul bloc de réglages repliable (auto/manuel, seuils, nombre de classes, couleurs, palette, taille des points, Count, %, dégradé, réinitialiser les couleurs). « Point → cell links » devient « Serving & Neighbour Links », styles identiques au rendu.
- **Couches** : section Opérateur supprimée (aucun changement aux métadonnées ni au filtrage opérateur côté données), sections inactives « Types de site » et « Heatmap » retirées ; bandes et 3G affichées seulement si présentes dans les sites chargés.
- **Barre latérale** : redimensionnable 300–420 px (poignée, flèches clavier), onglets toujours visibles, bouton de repli séparé, défilement vertical propre.
- Champ API optionnel `serving_cell_system` lu pour reconnaître une NR PCell SA ; sans lui, le lien serving reste LTE (jamais déduit).
- Tests : `drive-rsrp-link-layer-order` (grammaire, rôles, courbes et décalages, modes, visibilité, bandes, secteur), `sector-focus`, `legend-format`, `map-workspace-controls` (pas d'Opérateur, onglets, largeur) ; preuves par mutation (décalage, secteur par PCI seul). Suite complète : 796/796 ; 4 fichiers non chargeables ici (module `xlsx` bloqué par le proxy, garde live sans `BC2_METRICS_AUDIT`).
## 1.163.4 (patch) — BC3 2026-12-02 — Graphes de métriques : options Axe Y, Grille, Légende, Aire/Escalier, Lissage et Export dans le ⋮

- Audit préalable du ⋮ : l'ordre est conservé (vues · tableau · Style › · Gérer les séries · Analysis › · Repères › · Réinitialiser le zoom · Partager · Fermer). Seules des options réellement appliquées au rendu Recharts ont été ajoutées.
- Style › Axe Y : Auto / Min–Max (deux champs, mêmes réglages que l'axe gauche de « Axe avancé ») / Échelle log. Le log est refusé, avec la note « Échelle log N/D », dès qu'une valeur visible de l'axe principal est ≤ 0 ; aucune valeur n'est écrêtée et le choix reste mémorisé.
- Style › Grille et Légende (activées par défaut). Les types de tracé ajoutent « Aire » et « Escalier » (`stepAfter`), sans relier les trous.
- Analysis › Lissage : moyenne glissante sur 3, 5 ou 10 points, désactivée par défaut. Elle est tracée en pointillé en plus de la série brute, qui reste inchangée, et repart de zéro à chaque valeur manquante ou trou.
- Nouvel élément Export › (entre Réinitialiser le zoom et Partager) : PNG du graphe, et CSV des points tracés (`capture_id, seq, t_rel_s`, une colonne par série visible et par lissage, cellule vide pour une valeur absente, jamais 0).
- Chaque option est enregistrée avec les séries du graphe (`GraphSeriesSettings.chart`, localStorage par workspace) et restaurée au rechargement. Les réglages enregistrés avant cette version gardent les valeurs par défaut.
- Tests `metric-graph-options.test.tsx` : ordre du menu, props reçues par le graphe (domaine et échelle de l'axe Y, grille, légende, Aire/Escalier, nombre de lignes de lissage), contenu du CSV avec une valeur manquante, persistance après rechargement. Preuves par mutation sur l'axe Y et sur le CSV.

## 1.163.3 (patch) — BC4 2026-12-02 — Tableau KPI : nom de cellule « probable » étiqueté comme sur la carte

- La carte rattache chaque point à sa cellule servante par bande + PCI + site le plus proche (≤ 10 km), étiqueté « Probable ». Le tableau, lui, n'acceptait que l'ECI exact ou un couple ARFCN/PCI unique — d'où PCI/ARFCN sans nom. Le back va publier dans le tableau le même rattachement que la carte (prompt BC1) ; le front l'affiche avec une étiquette « probable » et l'explication en infobulle. Les correspondances prouvées (ECI, ARFCN/PCI unique) restent sans étiquette.
- Test : `kpi-cell-probable`.

## 1.163.2 (patch) — BC3 2026-12-02 — Projets : la fiche projet s'affiche enfin

- Bug : `/projects/$projectId` est une route enfant de `/projects`, mais `_app.projects.tsx` ne rendait pas de `<Outlet />`. La fiche projet était matchée mais jamais affichée : la liste restait à l'écran.
- Correctif : quand une route enfant est active (`useChildMatches`), la route `/projects` rend l'`<Outlet />` à la place de la liste. Design inchangé, aucun nouveau texte.
- Intégré par BC4 sur main (livré par BC3 en 1.162.10 sur `bc3/projects-detail-outlet`, renuméroté après 1.163.1).
- Test de routage (`projects-detail-routing.test.tsx`, historique mémoire) : `/projects/TEST-p1` affiche la fiche, `/projects` affiche la liste. Preuve par mutation : sans l'Outlet, le test de la fiche échoue.

## 1.163.1 (patch) — BC4 2026-12-02 — Données de capture : préchargées à l'ouverture du projet, gardées pendant la navigation

- Audit : seules 6 familles de requêtes étaient gardées (30 min). Tout le reste — tableau des mesures (`metrics-v3`), cartes, séries, L3 — était jeté après 5 min hors écran et, pour la plupart, redemandé à chaque changement d'onglet de workspace (« Loading measurements » à chaque retour).
- Les données d'une capture importée ne changent pas : 32 familles de requêtes de capture sont désormais gardées 60 min, sans rechargement au retour ; un import ou une suppression les invalide toujours (instantané de la liste des projets).
- Ouverture d'un projet : dès que la page est au repos, préchargement de la population complète des messages L3 (comptes du filtre) et de la série radio servante (colonnes RSRP/RSRQ/SINR), dans les mêmes entrées de cache que le panneau L3 lit (`signaling-queries.ts`).
- Tests : `capture-data-cache` ; suite complète : 693/693 tests, mêmes 26 fichiers non chargeables qu'avant (modules echarts/maplibre absents en local).

## 1.163.0 (minor) — BC4 2026-12-02 — L3 : filtres dans les en-têtes de colonnes + messages visibles à l'ouverture

- Filtre (entonnoir) dans les en-têtes Layer, Dir, Message et Tech : cases à cocher (Layer, Message, avec recherche et comptes de la capture) ou choix unique (Dir, Tech). Ils modifient les mêmes filtres que le panneau Filtres — jamais un second filtrage ; l'entonnoir est bleu quand le filtre est actif, « Tout » le retire, la dernière valeur ne peut pas être décochée.
- Ouverture d'un projet : avec un filtre Messages enregistré, le tableau restait vide tant que la liste complète des types n'était pas chargée (sélection vide = aucune ligne). Il affiche désormais « Chargement… » jusqu'à ce qu'elle arrive, puis les lignes.
- Tests : `signaling-header-filter` (multi, dernière valeur, choix unique, état de chargement) ; preuve par mutation.

## 1.162.9 (patch) — BC4 2026-12-02 — L3 : intensité des couleurs de messages

- « Colorer les messages » : curseur « Intensité des couleurs » de 25 % à 300 % (pas de 25 %), 100 % = pastel actuel. Sous 100 % la couleur s'estompe ; au-dessus elle est saturée et foncée (luminosité jamais sous 55 %, texte lisible). S'applique aux catégories et aux règles personnalisées, aperçu dans les pastilles, enregistré avec le workspace.
- Test : `signaling-filter-color-v2` (100 % inchangé, atténuation, renforcement, bornes, lecture d'un réglage ancien sans intensité = 100 %).

## 1.162.8 (patch) — BC4 2026-12-02 — L3 : le filtre Messages respecte les canaux décochés

- Bug : un message porte un canal (PCCH…) ET une technologie (RRC LTE…). Le filtre gardait un message dès qu'UNE de ses catégories était cochée : avec PCCH/Paging décoché mais RRC LTE coché, les Paging restaient affichés (29 820 lignes, rien de filtré).
- Correctif : deux axes indépendants — canal et RRC LTE/NR. Si un canal est coché, le canal du message doit l'être ; idem pour RRC LTE/NR. Un axe sans rien de coché ne restreint pas ; NAS/S1AP… restent des familles simples.
- Test de régression (état de la capture d'écran) + preuve par mutation : l'ancienne règle le fait échouer.

## 1.162.7 (patch) — BC4 2026-12-02 — L3 : les comptes du filtre Messages se chargent avec la page

- Le filtre Messages affichait « Chargement des comptes de la capture… » à l'ouverture : la liste complète n'était demandée qu'au clic. Elle est maintenant demandée dès que la première page du tableau est affichée (le tableau n'attend pas), puis gardée en cache pour la capture.
- Test : `signaling-filter-counts-preload`.

## 1.162.6 (patch) — BC4 2026-12-02 — Event Stream : « Masquer le tableau » referme le panneau

- Tableau masqué : le panneau garde sa hauteur mémorisée et laissait une zone blanche vide sous le graphe. Il se referme désormais sur son contenu (`height: auto`) ; la hauteur mémorisée revient quand on réaffiche le tableau.
- Test : `event-stream-table-hidden`.

## 1.162.5 (patch) — BC4 2026-12-02 — Tableau agrandi : toute la largeur de la zone de travail

- Recette BC1 (1.162.4) : le tableau agrandi prenait toute la hauteur mais
  738,8 px de largeur sur 1428,4 px. Cause : la coque du tableau est
  `width: fit-content` + `justify-self: start` ; sur une boîte en position
  absolue, cet alignement la réduit à son contenu. L'état agrandi force
  `justify-self/align-self: stretch`, `max-width: none` et largeur 100 %.

## 1.162.4 (patch) — BC4 2026-12-02 — Menu ⋮ des graphes Metrics réorganisé, Marqueurs dans le menu

- Le bouton « Markers » de l'en-tête des graphes disparaît : les marqueurs
  sont un sous-menu du ⋮ (couleur du prochain marqueur, liste avec
  suppression par ligne, tout effacer, rappel « double-clic pour ajouter »).
  Même stockage qu'avant (projet / capture / workspace), touche Suppr
  inchangée sur le graphe.
- Ordre du menu : Visualisation · Ouvrir le tableau · Style (type de tracé,
  couleur, épaisseur / taille) · Gérer les séries · Analyse (Histogramme,
  CDF, Percentiles, réglages d'histogramme) · Marqueurs · Réinitialiser le
  zoom · Partager · Retirer. Séparateurs en double supprimés.

## 1.162.3 (patch) — BC4 2026-12-02 — Table L3 : état RRC prouvé par le message, contenu des reconfigurations

- Colonne RRC State : hors intervalle prouvé (connexion déjà ouverte au
  début de la capture), un message LTE qui ne circule que sur DCCH
  (TS 36.331 : RRCConnectionReconfiguration/Complete, UECapability*,
  SecurityMode*, MeasurementReport, Release…) affiche « Connecté » à son
  propre instant, bordure pointillée, infobulle expliquant la preuve. Aucun
  intervalle n'est déduit ; Paging, SIB, CCCH et événements Nemo restent « — ».
- Colonne Info : affiche le contenu d'une reconfiguration quand l'API publie
  `reconf_tags` (HO intra/inter-fréq → PCI, ajout/modif./libération SCG,
  ajout/libération SCell ×n, config. mesures, DRB). Contrat préparé, à
  remplir côté back.
- Test : rrc-by-message.test.ts.

## 1.162.2 (patch) — BC4 2026-12-02 — KPI Data Table : « Agrandir dans la zone de travail »

- Menu ⋮ du tableau des mesures : nouvelle entrée « Agrandir dans la zone de
  travail » / « Restaurer la taille du panneau ». Le tableau remplit la zone
  de travail KPI (à droite du catalogue, au-dessus des onglets), en-tête et
  catalogue restent visibles ; la zone défilante prend toute la hauteur.
  Jamais le plein écran du navigateur. Échap restaure.
- Test : metrics-table-panel-menu (agrandir → `is-frame-max`, Échap → retour,
  `requestFullscreen` jamais appelé).

## 1.162.2 (patch) — BC1 2026-12-02 — Templates : largeur 12 colonnes typée et rétrocompatible

- Le schéma des templates transporte désormais `panelLayout.span12`, ce qui
  conserve les largeurs de la grille 12 colonnes lors d'une sauvegarde puis
  restauration. Les anciens templates sans ce champ reçoivent `{}` et gardent
  la migration documentée `span × 4`.
- Corrige l'erreur TypeScript de 1.162.0 dans `restoreWorkspaceTemplate` sans
  modifier les règles de grille, de déplacement ou d'animation.
## 1.162.1 (patch) — BC4 2026-12-02 — Plus aucun plein écran : cartes, graphes, tableau

- Décision propriétaire (répétée) : pas de plein écran.
- Cartes : bouton ⤢ « agrandir / plein écran » et bouton de restauration
  retirés (rail de la carte réseau et carte KPI) ; `useMapFullscreen.advance`
  ne fait plus rien (ni cadre de l'app, ni API plein écran du navigateur).
- Menus ⋮ : entrée « Plein écran » retirée du tableau des mesures (KPI Data
  Table), des graphes Metrics et des graphes KPI.
- La largeur d'un panneau se règle par la poignée d'angle ou le bouton de
  largeur (grille 12 colonnes, 1.162.0).
- Tests adaptés : map-fullscreen, map-expansion-keeps-chrome,
  metrics-table-panel-menu.

## 1.162.0 (minor) — BC4 2026-12-02 — Espace de travail : grille fluide 12 colonnes, sans sélecteur « Layout »

- Suppression du sélecteur « Layout » (Auto / 1 / 2 / 3 par ligne) du bas de
  l'espace de travail. Chaque panneau porte sa propre largeur.
- Grille fluide de 12 colonnes : la largeur d'un panneau s'aimante sur ¼, ⅓,
  ½, ⅔, ¾ ou pleine largeur (poignée d'angle, lecture « n/12 · h px »).
  `grid-auto-flow: row dense` rebouche les trous.
- Adaptatif au conteneur (pas à la fenêtre) : sous 1100 px au moins ½ par
  panneau, sous 720 px un panneau par ligne.
- Déplacement par insertion (le panneau prend la place visée, les autres se
  décalent) au lieu d'un échange ; déplacements et redimensionnements sont
  animés (FLIP 200 ms, désactivé si « réduire les animations »).
- Migration sans perte : une largeur enregistrée en tiers (1/2/3) est lue
  comme 4/8/12 douzièmes ; la nouvelle valeur est stockée dans `span12`.

## 1.161.26 (patch) — BC4 2026-12-02 — KPI Data Table : nom de cellule issu de cell_ref

- Colonne Cell : « Serving · LTE · PCI 81 · ARFCN 3000 » devient
  « Serving · LTE · <nom de cellule> » quand l'API publie une correspondance
  prouvée dans cell_ref (`cell_name`, sinon site · secteur ; back 0.137.3).
  PCI / ARFCN restent dans l'infobulle.
- Sans correspondance prouvée (aucune ou plusieurs cellules pour ce couple
  PCI / ARFCN, pas d'ECI), la colonne garde PCI / ARFCN : aucun nom n'est
  deviné côté front.

## 1.161.25 (patch) — BC4 2026-12-02 — Tests : délai par test 5 s → 20 s

- Les runs complets de BC1 et BC3 montraient des `Test timed out in 5000ms`
  intermittents sur les rendus KPI lourds (metric-map-view,
  metrics-table-panel-menu, metric-view-table, metrics-table-below-graphs),
  aussi sur la base c4b8111 ; lancés seuls, ils passent. `testTimeout`
  passe à 20 s dans `vitest.config.ts` : aucun test n'est sauté.

## 1.161.24 (patch) — BC5 2026-12-02 — Projets : dialogues, page détail et panneaux d'import traduits (EN/FR)

- Suite de 1.161.21 : plus aucune chaîne française en dur dans
  `src/features/projects/*` ni dans `src/routes/_app.projects.$projectId.tsx`.
  Les libellés passent par `t('projects.*')`, avec les clés dans `en.json` et `fr.json`.
- `CreateProjectDialog` : titre, aide, champs, options, erreur, Annuler/Créer.
  Les libellés Niveau/Binning reprennent les clés existantes
  `projects.decodeLevel.label` (« Niveau de décodage ») et
  `projects.binningMode.label` (« Agrégation »).
- `DeleteProjectDialog` (texte riche via `<Trans>`), `ProjectShareDialog`.
- `ProjectPage` et méta de la route détail, `DecodePanel` (statuts d'analyse,
  progression, estimation, pluriels `_one`/`_other`), `NmfImportPanel`,
  `NmfImportReportView`, `ProjectRowDetails`, message de suivi de
  `useNmfUpload`.
- `fmtBytes` : unités B/KiB/MiB/GiB en anglais, o/Kio/Mio/Gio en français.
  `errMsg` : « Unknown error » / « Erreur inconnue ».
- Valeurs absentes : toujours « N/D », jamais 0. Design inchangé.
- Tests : nouveau `src/test/projects-detail-i18n.test.tsx` (rendu EN de tous
  ces écrans sans aucune chaîne française, rendu FR conservé). Les deux tests
  i18n lisent désormais le texte nœud par nœud : `textContent` collait les
  éléments voisins (« précisée » + « Operators ») et masquait une régression.
  Le contrôle de mutation détecte maintenant une valeur française dans `en.json`.
## 1.161.23 (patch) — BC4 2026-12-02 — Garde metrics-v3 : feuilles servies ⊂ release, pas égalité

- Mesure BC3 (15:46, catalogue 2.68.6, back 0.137.4) : `n_leaves` = 8735,
  feuilles servies = 4170, réponses scopée / non scopée / complète
  identiques. `n_leaves` compte toute la release ; l'API ne sert que l'arbre
  affiché (`build_catalog_v4` écarte les feuilles non affichées, séries
  masquées, placeholders NR fantômes, MIMOMEAS/CSI/PMI sur voisines, STRUCT).
  Le garde exigeait l'égalité, contrat d'avant 0.88 : il exige maintenant
  0 < feuilles servies ≤ n_leaves. Le reste du garde est inchangé.

## 1.161.22 (patch) — BC4 2026-12-02 — Arbre ASN.1 : plus de badge « masqués », textes en i18n

- Le badge « 🔒 n/m masqués » (et son infobulle « CLAUDE.md P0 … ») est retiré :
  depuis le back 0.137.4 rien n'est masqué (décision propriétaire du
  2026-12-02), il ne pouvait plus qu'afficher une règle abrogée.
- Arbre de décodage : recherche, « Tout développer / Tout réduire », copie du
  chemin, message vide et libellé de valeur masquée passent par
  `decoderTree.*` (en/fr).
- Colonnes RSRP/RSRQ/SINR de la table L3 : infobulles via
  `sigTable.metricExact/metricPrev` au lieu du français codé en dur.

## 1.161.21 (patch) — BC5 2026-12-02 — Page Projets : libellés traduits (EN/FR)

- Page Projets (`src/routes/_app.projects.tsx`) : toutes les chaînes françaises
  en dur passent par `t('projects.*')` : titre, sous-titre et méta de la page,
  « Nouveau projet », recherche, filtres Statut/Opérateur/Technologie/Tous,
  statuts Prêt/Traitement/Échec, en-têtes de colonnes, Ouvrir/Projet actif,
  « Plus d'actions pour … », Partager, Supprimer le projet, notifications de
  chargement et de suppression, pied de page « Affichage de 1 à n sur n
  projets » (pluriel `_one`/`_other`), Page précédente/suivante.
- `ProjectRowNmfAction` : « Ajouter des logs », progression d'envoi,
  « Requête d'import échouée », erreur ZIP sans .nmf/.veg.
- `importProgressLabel(job, t)` : étapes d'import et « n/n fichiers traités »
  traduits avec pluriel ; `NmfImportPanel` passe son `t`.
- Valeur absente du nombre de logs : `projects.metadata.unavailable`
  (« N/D » en FR, comme les colonnes voisines), jamais 0.
- Nouvelles clés ajoutées à `en.json` et `fr.json`. Design inchangé.
- Test `src/test/projects-page-i18n.test.tsx` : rendu en anglais, aucune des
  chaînes françaises (texte, `aria-label`, `placeholder`, `title`) ; rendu en
  français conservé.

## 1.161.20 (patch) — BC4 2026-12-02 — Garde live metrics-v3 : témoin capturé, plus de capture morte

- `metrics-v3-contract.test.ts` exigeait la capture `99e59c9fbf4f` et une
  ligne 10:35:48 de TEST2 : capture absente depuis la remise à zéro du 27/10
  (BC3 : `SELECT … WHERE capture_id='99e59c9fbf4f'` → 0 ligne). Le garde ne
  pouvait donc passer que sur des réponses anciennes.
- Le témoin vient maintenant de `witness.json` (capture_id, préfixe d'heure,
  codes d'événements), écrit lors de la capture live dans le même répertoire
  `BC2_METRICS_AUDIT` que `catalog-live.json` et `table-live.json`.

## 1.161.19 (patch) — BC4 2026-12-02 — Écarts de recette BC1 : panneau agrandi pleine largeur, segments RRC courts

- Panneau agrandi : la gouttière de barre de défilement réservée
  (`scrollbar-gutter: stable`) laissait ~10 px vides à droite de la zone de
  travail (mesure BC1). Gouttière libérée tant qu'un panneau est agrandi.
- Event Stream : un état RRC plus court que ~1,5 % de l'axe garde sa vraie
  largeur (sans padding, sans libellé) et ne déborde plus sur la bande
  d'état ouvert qui le suit.

## 1.161.18 (patch) — BC4 2026-12-02 — Table L3 : RSRP/RSRQ/SINR de la cellule serveuse, une seule fois par mesure

- Les colonnes RSRP / RSRQ / SINR demandaient les codes nus `cell_rsrp`,
  `cell_rsrq`, `ci_rs_snr` (ancien chemin, plus la cellule serveuse) sur une
  série réduite à 2000 points : la table restait à « — ». Elles lisent
  maintenant la PCell LTE (`cell_*@lte-type-0`) et la PSCell NR
  (`cell_*@nr-type-199`) selon la techno de la ligne, à pleine résolution.
- Plus de répétition : une mesure s'affiche sur une seule ligne, le premier
  message à son instant ou juste après ; les autres lignes affichent « — ».
- Test : `radio-owners.test.ts`.

## 1.161.17 (patch) — BC4 2026-12-02 — Panneau agrandi dans la zone de travail (layout de l'app)

- ⤢ sur Event Stream / L3 Signaling : le panneau remplit la zone de travail
  KPI (à droite du catalogue, au-dessus des onglets Workspace) au lieu de
  couvrir toute la fenêtre. Barre du haut, filtres, catalogue et onglets
  restent en place. Toujours pas de plein écran navigateur.
- La zone de travail revient en haut avant d'agrandir ; ⤡ ou Échap restaurent.
- Bande d'état RRC ouvert : classe `is-open-state` (ne touche plus les tâches
  ouvertes `is-task.is-open`).

## 1.161.16 (patch) — BC4 2026-12-02 — KPI : suppression du ruban d'événements

- Le ruban « Events · N markers » (RRC / HO / RLF / Task) au-dessus de la
  grille KPI et des cartes Metrics est supprimé, avec son appel
  `GET /captures/{cap}/events` au démarrage. Les événements restent dans
  l'Event Stream.
- Libellé « Capture N · … » du superstream : clé `kpi.captureBoundary`.

## 1.161.15 (patch) — BC4 2026-12-02 — Arbre ASN.1 : tout ouvert par défaut

- L'arbre de décodage de l'inspecteur Signaling s'ouvre entièrement pour tout
  message réel (seuil d'ouverture complète 400 → 5000 conteneurs ; au-delà,
  ouverture progressive pour ne jamais bloquer le navigateur).
- Le démasquage des identités (`🔒 REDACTED` sur mmec / m-TMSI…) dépend du
  back : le front affiche la valeur telle que l'API la renvoie.

## 1.161.14 (patch) — BC4 2026-12-02 — KPI : plus de barre « Loading events… » au démarrage

- `MetricsEventsRibbon` (ruban des marqueurs RRC / HO / RLF / Task au-dessus
  de la grille) n'affiche plus de barre « Loading events… » pendant le
  chargement : il n'apparaît qu'une fois les marqueurs reçus (et reste masqué
  s'il n'y en a aucun). La page ne saute plus au démarrage.
- Textes du ruban passés en i18n (`eventsRibbon.*`, en/fr) : en-tête,
  indisponibilité, libellé de capture en superstream.

## 1.161.13 (patch) — BC4 2026-12-02 — Agrandir dans le cadre de l'app réparé + état RRC ouvert dans l'Event Stream

- Agrandissement : l'animation d'entrée du panneau laisse un `transform` qui
  faisait de la coque du panneau le bloc conteneur du panneau en position
  fixe (mesure BC1 : rectangle `{x:318,y:199,…}` au lieu du cadre de l'app).
  Animation, transform et containment neutralisés sur les ancêtres tant qu'un
  panneau est agrandi.
- Event Stream : le dernier état RRC publié par le serveur comme ouvert
  (`t_rel_end_s` nul, cause `missing_terminal_event`, mesuré sur
  veg-drive-083308 : CONNECTED à 6194.902 s) est dessiné en bande hachurée
  jusqu'à la fin de l'axe, libellé « ouvert : aucun événement de fin dans la
  capture ». Il n'est jamais présenté comme prouvé.
- Test : `event-stream-open-state.test.ts`.

## 1.161.12 (patch) — BC4 2026-12-02 — Panneaux Signaling : agrandir dans le cadre de l'app (pas de plein écran navigateur)

- Le bouton ⤢ des panneaux Event Stream / L3 Signaling n'élargit plus
  seulement la colonne : il agrandit le panneau à tout le cadre de l'app,
  sous la barre du haut, sans passer en plein écran navigateur.
- L'Event Stream agrandi donne toute la hauteur restante à la table.
- ⤡ ou Échap restaurent la taille du panneau. Un seul panneau agrandi à la fois.

## 1.161.11 (patch) — BC4 2026-12-02 — Event Stream : NR Leg masqué en LTE, navigateur temporel

- Filtre LTE : la piste « NR Leg », sa puce d'état et sa ligne de lecture au
  curseur disparaissent (All et NR inchangés).
- Nouveau navigateur sous le graphe : toute la capture en barre, la fenêtre
  visible en plage déplaçable. Poignées gauche/droite pour agrandir ou réduire
  l'espace temps, glisser la plage pour se déplacer ; flèches clavier sur les
  poignées. Un clic sur 1 / 5 / 15 min / All revient au préréglage.
- Affichage uniquement : aucune requête, aucune sélection publiée.
- Test : `event-stream-navigator.test.ts`.

## 1.161.10 (patch) — BC4 2026-12-02 — Radio Snapshot : libellé de porteuse centré, sans sous-ligne

- La colonne PCell / SCell n / PSCell est centrée (en-tête et lignes).
- Suppression de la sous-ligne « Bxx · RSSI … » sous le libellé de porteuse
  (largeur moyenne). La bande et le RSSI restent dans leurs colonnes en
  largeur large.
- Nom de cellule : le panneau affiche déjà `cell_name`, sinon site · secteur
  de la référence `cell_ref`. Il reste « — » tant que l'API ne publie aucune
  référence pour la cellule (aucune déduction côté front).

## 1.161.9 (patch) — BC4 2026-12-02 — Inspecteur Signaling : suppression du bandeau « Identity unverified » et du bloc de décodage

- Onglet Payload : retrait du badge d'état (« Identity unverified » / « Identité
  non vérifiée »…), des textes « Payload ASN.1 non disponible pour ce
  message. » et du motif `hex_reason`, et du panneau Capture Light /
  Analyse approfondie / Estimation.
- Un message sans paramètre décodé affiche « — » (valeur manquante, jamais
  inventée). L'arbre décodé reste inchangé quand il existe.

## 1.161.8 (patch) — BC4 2026-12-02 — Carte KPI : fin de la boucle de sélection et des points choisis tout seuls

- La couche RSRP sous la carte KPI se remettait à zéro d'elle-même quand
  l'instance de carte ou la capture résolue changeait (chargement, plein
  écran, largeur). Elle signalait ce « null » à l'hôte, qui le prenait pour
  une désélection et vidait la sélection partagée (Sync ON) : les autres
  panneaux republiaient chacun leur point le plus proche → points qui
  sautent sans clic.
- En mode contrôlé (`externalSelection` fourni), la couche ne se réinitialise
  plus et ne renvoie plus l'écho de la sélection de l'hôte ; une couche non
  interactive ne renvoie plus rien.
- La carte KPI réapplique le point partagé après un changement d'instance de
  carte au lieu de perdre l'anneau.
- Test : `drive-selection-identity.test.ts`.

## 1.161.7 (patch) — BC4 2026-12-02 — Radio Snapshot : plus de « No service » pendant le chargement, tuiles My Metrics lisibles

- Pendant le chargement d'un nouvel instant, les valeurs précédentes (gardées
  à l'écran) étaient comparées à l'heure du nouveau clic : tous les carriers
  paraissaient périmés et le panneau affichait « No service » / « Not
  connected ». La fraîcheur est maintenant jugée à l'instant pour lequel les
  données affichées ont été lues.
- « No service » affirmait un état non prouvé : remplacé par « Aucun
  échantillon récent » ; une technologie absente quand rien n'est présent
  indique « Aucun échantillon dans les 3 dernières s ».
- Fenêtre de fraîcheur portée de 2 à 3 s (périodes de mesure en veille de
  1,28 / 2,56 s).
- My Metrics : les métadonnées de capture (CAP_FILE_*, nom de fichier, taille,
  version du décodeur…) ne sont plus proposées ni conservées : elles n'ont pas
  de valeur à un instant. Tuiles redessinées : nom sur deux lignes, techno,
  valeur et unité, barre seulement pour une vraie valeur numérique.

## 1.161.6 (patch) — BC4 2026-12-01 — Radio Snapshot : sources de configuration fixes

- Les colonnes fixes Band / BW / SSB acceptent maintenant les métriques
  `DIMENSION` publiées par le catalogue. Le sélecteur My Metrics continue de
  refuser les dimensions arbitraires : seul le contrat des colonnes fixes est
  élargi.
- Corrige 1.161.5, qui savait décoder B7 / n78 mais éliminait encore
  `cell_band@…` avant l'appel `/metrics/latest`.

## 1.161.6 (patch) — BC4 2026-12-01 — Carte Signalisation : une seule sélection

- La carte de Signalisation (aussi intégrée au KPI) portait deux sélections
  indépendantes : le point de signalisation (anneau + marqueur GPS) et le
  point RSRP de la couche drive (anneau + carte « RF Parameters »). Un clic ou
  une sélection venue d'un autre panneau ne déplaçait que l'un des deux :
  plusieurs points paraissaient sélectionnés « tout seuls » et la carte RF
  montrait un autre point. La couche RSRP suit désormais la sélection de la
  carte ; un clic sur un point RSRP sélectionne cette séquence pour toute la
  carte ; un clic qui touche à la fois un point de signalisation et un point
  RSRP garde le point de signalisation.

## 1.161.5 (patch) — BC4 2026-12-01 — Radio Snapshot : la bande s'affiche

- La bande (et la BW / le SSB quand ils sont catégoriels) n'apparaissait
  jamais : le panneau ne retenait que les métriques « numériques » du
  catalogue, alors que `cell_band` y est catégorielle. Toute métrique non
  événement du projet est désormais éligible pour ces colonnes (un carrier
  n'existe toujours que par son RSRP / RSRQ / SINR).
- Les valeurs catégorielles arrivent en texte (« 70007.0 ») : le nombre est
  lu puis décodé (B7, n78) au lieu d'afficher le texte brut.

## 1.161.4 (patch) — BC4 2026-12-01 — KPI : plus de fausse alerte « métriques indisponibles » à l'ouverture

- Pendant le chargement d'un projet, le bandeau « Metrics unavailable for this
  source » listait des métriques (ex. cell_rsrp@lte-type-0) comme absentes du
  catalogue, puis disparaissait. Il n'est plus évalué tant que les catalogues
  KPI / métriques et les dimensions de la capture ne sont pas chargés.

## 1.161.3 (patch) — BC4 2026-12-01 — Radio Snapshot : bande décodée

- L'API publie la bande encodée (70000 + n en LTE, 90000 + n en NR : 70007,
  90078). Le Radio Snapshot affichait « B70007 » ; il affiche maintenant
  « B7 » / « n78 ». Une valeur hors de ce codage reste « — ».

## 1.161.2 (patch) — BC4 2026-12-01 — Radio Snapshot : pas de bande ni de SSB moyennés

- Le SSB affichait « 1.3333333333333333 » : la valeur publiée est une moyenne
  sur la seconde, sans sens pour un indice de faisceau. Bande et SSB ne sont
  affichés que si la valeur est entière ; sinon « — » (aucune valeur déduite).

## 1.161.1 (patch) — BC4 2026-12-01 — Radio Snapshot : barres en largeur moyenne, « — » dans My Metrics

- En largeur moyenne, les mesures LTE / NR gardent leur barre de niveau
  (le brief demande de conserver les barres) ; seule la mise en page change.
- My Metrics : une métrique sans échantillon affiche « — » au lieu de
  « N/A », comme les tables LTE / NR.

## 1.161.0 (minor) — BC4 2026-12-01 — Radio Snapshot : en-tête technologie / CA, carriers actifs seulement, trois largeurs

- En-tête compact : horodatage et numéro de séquence de l'échantillon, badge
  de technologie (LTE, NR NSA, NR SA, Hors service), configuration (Sans CA,
  CA, EN-DC, NR-CA) et nombre de carriers (« 3 CC », « 2 LTE + 1 NR »,
  « 2 NR »), tous lus des carriers présents à l'instant sélectionné.
- Tables LTE (bleu) et NR (vert) : seuls les carriers réellement actifs à
  l'instant sont affichés ; sans carrier actif, la section se réduit à
  « LTE — Non connecté » / « NR — Non connecté ». Colonnes ajoutées quand
  l'API publie la donnée : bande, BW LTE configurée (LTE_BW_CFG_*), RSSI LTE,
  SSB NR (indice de faisceau) ; les SCells NR (SCGSCELL) sont reconnues.
- Une mesure absente ou trop ancienne (plus de 2 s avant l'instant) s'affiche
  « — » en gris, jamais zéro ni une valeur obsolète. Seuils de couleur
  propres à chaque mesure et à chaque technologie.
- Trois mises en page selon la largeur réelle du widget : large (toutes les
  colonnes, barres de niveau), moyenne (bande / BW / RSSI / SSB regroupés sous
  le carrier, PCI / ARFCN dans une colonne), petite (une carte par carrier,
  identification puis grille des mesures). Aucun défilement horizontal.
- My Metrics : bouton « + Ajouter une métrique » sur la ligne de titre,
  métriques en grille de tuiles ; la section se réduit à cette ligne quand
  aucune métrique n'est choisie.
- Pendant le chargement d'un nouvel instant, les valeurs précédentes restent
  affichées (indicateur dans l'en-tête) : plus de panneau vide ni de saut.
- Limites (aucune donnée inventée) : pas de BW NR par carrier ni de RSSI NR
  dans les métriques publiées par l'API (le « RSSI » NR publié est celui de
  la porteuse E-UTRA) ; bande, BW, RSSI et SSB ne sont lus que via
  /metrics/latest (backend 0.137.0) — sur une API plus ancienne ces colonnes
  restent « — ».

## 1.160.0 (minor) — BC4 2026-12-01 — Radio Snapshot en une requête, délai de 90 s sur les métriques

- Radio Snapshot : quand l'API publie `GET /metrics/latest` (backend 0.137.0),
  toutes les métriques du panneau sont lues en une seule requête (dernière
  ligne avant le point sélectionné, par métrique) au lieu de 42 lectures de
  tableau (10,3 s mesurées). Sur une API plus ancienne (404 / 405), le panneau
  garde automatiquement les lectures par métrique : l'ordre des déploiements
  front / back n'a pas d'importance. Un échantillon absent reste N/D.
- Le délai client de 90 s ne couvrait que `apiFetch` ; les lectures de
  métriques (`kpiFetch` : graphes, tableaux, carte, Radio Snapshot) n'en
  avaient aucun. Les deux passent désormais par le même délai.

## 1.159.3 (patch) — BC4 2026-12-01 — Event Stream : pages de 5 000 événements

- L'Event Stream lisait les événements par pages de 2 000, l'une après
  l'autre, avant de s'afficher (12 pages et 6,8 s mesurées sur la capture
  a4b0c321c52e). Il demande maintenant la taille maximale acceptée par le
  backend (5 000) : environ 2,5 fois moins d'allers-retours, même contenu.

## 1.159.2 (patch) — BC4 2026-12-01 — Tests Superstream de nouveau verts

- `http.ts` importait `@/lib/i18n`, ce qui initialisait les traductions dans
  chaque test utilisant l'API : le test Superstream SS-02, qui attend des clés
  brutes, échouait (2 tests). Le message de délai dépassé passe désormais par
  l'instance `i18next` nue, initialisée par l'app ; aucun changement visible.

## 1.159.1 (patch) — BC4 2026-12-01 — Login : page entièrement traduite, sélecteur de langue actif

- La page de connexion mélangeait du français écrit en dur et deux phrases
  traduites (affichées en anglais). Tous ses textes passent maintenant par les
  traductions, et le bouton de langue (en haut à droite), qui ne faisait rien,
  bascule réellement entre EN et FR.

## 1.159.0 (minor) — BC4 2026-12-01 — Fiabilité et charge serveur : moins de requêtes, délai client, sélection conservée

- Relances automatiques : une requête n'est renvoyée qu'une fois, et
  seulement si le serveur n'a pas répondu ou a répondu 502 / 503 / 504.
  Une erreur 500, un refus ou un délai dépassé ne sont plus renvoyés trois
  fois à un serveur déjà chargé.
- Revenir sur l'onglet du navigateur ne recharge plus tous les graphes et le
  Radio Snapshot (les données d'une capture importée ne changent pas seules ;
  l'invalidation explicite et les interrogations périodiques restent actives).
- Délai client de 90 s sur les lectures (GET) : passé ce délai, la requête est
  arrêtée et un message « pas de réponse du serveur » s'affiche au lieu d'un
  chargement sans fin. Les envois (imports, uploads) n'ont pas de délai.
- Radio Snapshot : chaque métrique est d'abord lue sur les 20 000 séquences
  qui précèdent le point cliqué, au lieu de tout le début de la capture ; la
  lecture complète n'est faite que si cette fenêtre ne contient aucun
  échantillon. La valeur affichée est la même, la charge serveur bien moindre.
- Ajouter ou réafficher un panneau Event Stream / timeline, ou activer la
  synchronisation, n'efface plus le point sélectionné dans les autres panneaux.
  La sélection n'est effacée que sur un vrai changement de capture.

## 1.158.1 (patch) — BC4 2026-12-01 — Event Stream : la fenêtre 1 / 5 / 15 min n'est plus vide

- Les fenêtres 1, 5 et 15 min se terminent sur le dernier événement au lieu
  de la fin de la capture (qui pouvait être vide). Quand un instant est
  sélectionné dans un autre panneau (Sync), la fenêtre se centre dessus.

## 1.158.0 (minor) — BC4 2026-12-01 — KPI Analytics : écran de chargement du projet

- À l'ouverture d'un projet, un écran de chargement animé (anneau, barre de
  progression, « Chargement du projet… ») s'affiche dès la première image,
  au lieu d'une page vide suivie d'un texte de chargement. Il reste affiché
  tant que le catalogue et la liste des captures ne sont pas lus.

## 1.157.1 (patch) — BC4 2026-12-01 — Synchronisation : un point déjà sélectionné n'est plus republié

- Republier le point déjà sélectionné ne change plus rien (ni nouvel état,
  ni diffusion vers les autres onglets). Avec la correction de la carte
  (1.156.2), cela coupe les allers-retours de sélection entre panneaux.

## 1.157.0 (minor) — BC4 2026-12-01 — Import : fichiers .veg (Vega Mobile) acceptés

- L'import de logs accepte les fichiers `.veg` comme les `.nmf` : sélection
  directe, dossier et ZIP. Avant, un `.veg` était ignoré sans message et
  le projet restait vide.

## 1.156.3 (patch) — BC4 2026-12-01 — Radio Snapshot : moins de requêtes quand la sélection bouge

- Le Radio Snapshot attend 400 ms que la sélection se stabilise avant de
  relire ses métriques, au lieu de relancer toutes ses requêtes à chaque
  déplacement du point sélectionné.

## 1.156.2 (patch) — BC4 2026-12-01 — Carte : plus de boucle entre deux points

- La carte ne republie plus le point que sa couche de liens lui renvoie en
  écho. Seul un vrai clic sur la carte publie un point vers les autres
  panneaux ; la sélection ne peut plus osciller entre deux points.

## 1.156.1 (patch) — Vega Studio 2026-12-01 — Nouvelle identité produit

- Le nom visible de l'application devient « Vega Studio » dans l'en-tête, la
  connexion, les titres du navigateur, les métadonnées et les écrans de
  paramètres. Les identifiants techniques BC4 des API et du déploiement restent
  inchangés pour préserver la compatibilité.

## 1.156.0 (minor) — BC4 2026-12-01 — Radio Snapshot : vrai nom de cellule de la référence

- La colonne « Nom cellule » affiche d'abord le nom de cellule propre à la
  référence (`cell_name`, colonne `source_cellule` du fichier), sinon
  « site · secteur ».
- Un nom issu d'une correspondance probable (non prouvée) est précédé de
  « ≈ » ; le niveau de correspondance reste dans l'info-bulle.
## 1.155.3 (patch) — BC4 2026-12-01 — Récupération automatique du workspace KPI

- Si un ancien état local du workspace fait planter `/kpi`, la page sauvegarde
  cet état, recrée un onglet vide compatible et recharge automatiquement le
  projet actif. Le bouton KPI Analytics redevient utilisable sans effacer les
  projets, captures ou données métier.

## 1.155.2 (patch) — BC4 2026-12-01 — Call Flow : conservé au changement de page

- Quand on change de page dans la liste L3 alors qu'un message reste
  sélectionné, le Call Flow garde les messages de la page qui contient ce
  message au lieu d'afficher « Pas de procédure prouvée ».

## 1.155.1 (patch) — BC4 2026-12-01 — Call Flow : le message sélectionné est centré

- À l'ouverture d'un message, le diagramme défile jusqu'à ce message et le
  place au milieu de la zone Call Flow (il restait en haut de la liste, sur
  les messages précédents). Seule la zone Call Flow défile, jamais la page.

## 1.155.0 (minor) — BC4 2026-12-01 — Titres de panneau fixes, Radio Snapshot robuste, nom de cellule

- Le titre d'un panneau ne peut plus être renommé (plus de double-clic ni de
  champ de saisie) ; un ancien titre enregistré est ignoré.
- Radio Snapshot : chaque métrique est lue séparément, quatre à la fois. Une
  métrique en échec affiche N/D au lieu de vider tout le panneau ; le message
  d'erreur n'apparaît que si toutes échouent.
- Radio Snapshot : colonne « Nom cellule » par porteuse, lue dans les champs
  `cell_site_name` / `cell_sector` de l'API (référence cellules). Tant que
  l'API ne les publie pas, la colonne affiche « — » ; l'interface ne cherche
  jamais de site elle-même.

## 1.154.0 (minor) — BC4 2026-12-01 — Call Flow : lignes eNB, gNB, MME / AMF et cellules voisines

- Le diagramme a une ligne de vie par nœud réellement présent dans les
  messages affichés : l'UE, chaque cellule LTE (eNB · PCI) et NR (gNB · PCI),
  puis MME et AMF. Un message RRC va jusqu'à sa cellule, un message NAS
  jusqu'au MME (LTE) ou à l'AMF (NR).
- Une cellule de PCI différent (cible de handover, voisine) a sa propre
  ligne. Les nœuds sont lus sur la couche, la technologie et le PCI publiés
  par l'API ; rien n'est déduit du nom du message.

## 1.153.9 (patch) — BC4 2026-12-01 — L3 Signaling (workspace KPI) : colonnes RSRP / RSRQ / SINR

- Correctif : dans le panneau L3 Signaling d'un workspace KPI, les colonnes
  RSRP, RSRQ et SINR restaient toujours à « — » car les mesures radio de la
  capture n'étaient demandées que sur la page Signaling. Elles sont
  maintenant chargées dès qu'une de ces colonnes est affichée.

## 1.153.8 (patch) — BC4 2026-11-30 — Call Flow : vrai diagramme en échelle

- Le Call Flow est redessiné en diagramme en échelle : deux lignes de vie
  (UE à gauche, réseau à droite), une flèche pleine par message dans le sens
  UL (vert, vers la droite) ou DL (bleu, vers la gauche), nom au-dessus,
  détails dessous, heure et délai à gauche, lignes compactes.
- Le message sélectionné est surligné et amené dans la zone visible du Call
  Flow, sans faire défiler le workspace.

## 1.153.7 (patch) — BC4 2026-11-30 — Call Flow : diagramme même sans procédure

- Quand le message sélectionné n'appartient à aucune procédure prouvée, le
  Call Flow affiche le diagramme UE ↔ réseau des vrais messages UL/DL listés
  autour de lui (12 avant, 12 après, page courante), avec la mention que ce
  n'est pas une procédure. Avec une procédure prouvée, rien ne change.

## 1.153.6 (patch) — BC4 2026-11-30 — L3 Signaling (workspace KPI) : Call Flow à côté du Payload

- Dans le panneau L3 Signaling d'un workspace KPI, le Call Flow est affiché en
  permanence à droite du Payload / Paramètres au lieu d'être un onglet. La
  page Signaling garde ses trois onglets.

## 1.153.5 (patch) — BC4 2026-11-30 — Redimensionnement des panneaux en bas du workspace

- Correctif : réduire la hauteur d'un panneau situé en bas du workspace (cas
  du L3 Signaling) le faisait s'effondrer à sa hauteur minimale. Le défilement
  de la page provoqué par le rétrécissement était compté comme un déplacement
  de la souris. Seul le défilement automatique du geste est désormais compté.
- Le défilement automatique pendant l'agrandissement vers le bas de l'écran
  est deux fois plus lent, pour garder la main sur la hauteur.

## 1.153.4 (patch) — BC4 2026-11-30 — L3 Signaling : hauteur du panneau

- Le panneau L3 Signaling s'ouvre à 640 px (au lieu de 360) pour afficher la
  liste des messages et l'inspecteur placé dessous, et ne peut plus être
  réduit sous 420 px, hauteur minimale utile aux deux zones. Le coin de
  redimensionnement se comporte comme sur les autres panneaux.

## 1.153.3 (patch) — BC4 2026-11-30 — L3 Signaling (workspace KPI) : inspecteur sous la liste

- Dans le panneau L3 Signaling d'un workspace KPI, l'inspecteur (Payload,
  Paramètres, Call Flow) est placé sous la liste des messages au lieu d'être
  à droite ; la séparation reste réglable à la souris. La page Signaling
  garde sa disposition côte à côte.

## 1.153.2 (patch) — BC4 2026-11-30 — L3 Signaling : ajout d'une colonne métrique

- Correctif : dans « Add a metric column », un clic sur une métrique ouvrait
  sa fiche d'information au lieu de l'ajouter. Le clic ajoute (ou retire) la
  colonne ; la fiche reste accessible par le menu ⋮ de la métrique.

## 1.153.1 (patch) — BC4 2026-11-30 — Marqueurs : trait visible sur les graphes, drapeau de ligne

- Correctif : les traits des marqueurs (M1, M2…) n'étaient dessinés que sur
  les graphes de séries catégorielles ; ils le sont maintenant sur les
  graphes numériques (cas courant).
- KPI Data Table : un drapeau au début de chaque ligne (visible au survol)
  marque ou démarque la ligne d'un clic, en plus du menu du clic droit.

## 1.153.0 (minor) — BC4 2026-11-30 — Marqueurs dans les graphes et lignes marquées

- Graphes KPI : double-clic = marqueur vertical pointillé (M1, M2…, rouge par
  défaut) posé sur l'échantillon réel ; sélection au clic, Suppr pour
  supprimer, clic droit (couleur / supprimer), menu compact « Marqueurs »
  dans l'en-tête, légende des marqueurs sous le graphique.
- Sync ON : marqueurs partagés par les graphes du workspace, visibles dans
  l'Event Stream et sur la ligne correspondante de la KPI Data Table ;
  Sync OFF : marqueurs locaux au graphe.
- KPI Data Table : clic droit sur une ligne = marquer / changer la couleur /
  retirer / tout effacer ; fond teinté + drapeau, conservé après tri,
  pagination, filtre et rechargement.
- Persistance par projet, fichier source et workspace. Aucun changement des
  données ni des calculs.

## 1.152.1 (patch) — BC4 2026-11-30 — Radio Snapshot : barres de niveau

- Blocs fixes LTE / NR : une barre de niveau colorée sous chaque valeur RSRP,
  RSRQ et SINR (mêmes seuils et couleurs que les barres de « Mes métriques ») ;
  barre grise quand l'échantillon est ancien.

## 1.152.0 (minor) — BC4 2026-11-30 — Passe UI/UX workspace, table de données, filtres L3, page projets

- KPI Data Table : grille de données (menu ⋮ par colonne, tri de page,
  déplacement, épinglage, redimensionnement, masquage / retrait local, noms
  lisibles, décimales, règles de couleur par colonne, pagination « Tout »),
  panneau déplaçable et redimensionnable comme les graphes.
- Panneaux : hauteur sans limite d'écran (défilement pendant le
  redimensionnement), jetons de design `--bc4-*`.
- Graphes : noms lisibles, légende toujours sous le graphique et le slider,
  nuage X-Y affiné.
- Event Stream : ligne Tâches et curseur de temps.
- L3 Signaling : couches en multi-sélection, messages listés sous chaque
  famille du filtre.
- Radio Snapshot : blocs fixes LTE / NR (porteuses, CA), liste « Mes
  métriques » libre, pastilles supprimées.
- Page « Mes projets » : passe UI compacte (aucun changement fonctionnel).

## 1.151.0 (minor) — BC4 2026-11-28 — Arbre Métriques = registre Vega RB (Agent BC1)

- L'onglet Métriques construit son arbre depuis `GET /metrics/registry`
  (back 0.136.0) : racines ‹nom du log› · LTE · NR · UMTS · GSM · Signaling ·
  Application · Location · Device, dossiers découpés sur « › », paramètres et
  lignes par porteuse (`LTE_RSRP_PCell`…). Remplace le nommage du 1er
  novembre (`LTE_SERVING_RSRP_PCELL`). Design de la page inchangé.
- Filtre Basic / Advanced / All (Routing visible seulement en All).
- Une feuille sans donnée affiche « -- (raison) », jamais 0.
- Tests `registry-tree.test.ts` (3) ; `metrics-catalog-v6.test.tsx` adapté
  à l'arbre RB (11 passed).

## 1.150.1 (patch) — BC4 2026-11-28 — Réconciliation entrée directe déjà déployée (Agent BC1)

- Commite l'écran d'entrée directe (`POST /auth/guest`, clés `login.*`)
  servi par l'image `bc4-front-v2:1.150.0-tti-nsplus` du 2026-11-27 mais
  absent de tout commit. Aucun changement par rapport à la prod.

## 1.150.0 — TTI_NSPLUS 1 ms dans Métriques — 2026-11-17 (BC4)

- Conserve l'extension documentée `TTI_NSPLUS` dans l'arbre Métriques avancé
  même si elle n'existe pas dans l'oracle NFF statique.
- Rend les sélecteurs MCS, PRB, TBS, CRC, HARQ, RV, SFN et subframe visibles
  sans modifier ni inventer les observations brutes du décodeur.

## 1.149.9 (patch) — fin du chargement Mesures sans sélection — 2026-11-17 (BC4)

- Le panneau Mesures affiche immédiatement son état vide lorsqu'aucune
  métrique n'est sélectionnée. La requête restant volontairement désactivée,
  il ne confond plus cet état avec un chargement en cours infini.
- Ajoute une régression ciblée qui exige l'état vide, l'absence du chargeur et
  l'absence d'appel d'analyse dans ce cas.

## 1.149.8 (patch) — Provenance opérateur exacte — 2026-11-17 (BC4)

- Remplace la mention figée `bc4-decoder 1.0.0` par la version réellement
  rapportée pour les fichiers quand aucun PLMN n'est disponible.
- Distingue explicitement l'absence de PLMN d'un échec de décodage.

## 1.149.7 (patch) — Synchronisation Graph / Tableau / Carte — 2026-11-09 (BC4)

- Graph/Carte → Tableau : la sélection conserve le `seq` exact et reconnaît la ligne agrégée du même bucket temporel d'une seconde.
- Carte : l'état `null` initial de la couche RF ne supprime plus une sélection partagée existante.
- Aucun changement des données KPI, filtres, axes, zooms ou contrats backend.

## 1.149.6 (patch) — Types de tracé Graph synchronisés — 2026-11-09 (BC4)

- Relie le menu Style au rendu Recharts réel : Line sans marqueurs, Bars verticales et Points sans ligne.
- Conserve type, couleur, épaisseur et taille de marqueur par série, panneau et Workspace, y compris après zoom et rafraîchissement.
- Coupe les lignes sur les valeurs invalides, les gaps temporels significatifs et les timestamps dupliqués sans modifier les échantillons source.

## 1.149.5 (patch) — Style Line sans point de survol — 2026-11-09 (BC4)

- Supprime le marqueur actif implicite de Recharts en mode Line, y compris au survol.
- Conserve les points uniquement dans les styles Points et Points + Line.

## 1.149.4 (patch) — Valeurs colorées dans les résumés de rapports — 2026-11-09 (BC4)

- Ajoute des couleurs sémantiques discrètes aux cartes et tableaux Summary, y compris aux comparaisons par opérateur ou stream.
- Réserve le vert aux succès, le rouge aux échecs et conserve les valeurs indisponibles en gris sans suggérer de résultat inexistant.

## 1.149.3 (patch) — Graphiques KPI en ligne par défaut — 2026-11-09 (BC4)

- Ouvre les graphiques KPI en mode Ligne sans marqueurs lorsque aucun style historique n'est enregistré.
- Aligne le rendu réel sur le sélecteur de type de graphique et conserve explicitement le choix Ligne à l'ouverture.

## 1.149.2 (patch) — Comparaison côte à côte des splits — 2026-11-09 (BC4)

- Remplace les sections successives par des tableaux pivotés où opérateurs ou streams apparaissent côte à côte.
- Superpose tous les splits dans les mêmes graphes avec couleurs et légendes cohérentes pour les séries temporelles, distributions, CDF et corrélations.
- Affiche les populations de chaque split et conserve les agrégats backend exacts dans le tableau KPI.

## 1.149.1 (patch) — Rapports séparés par opérateur ou stream — 2026-11-09 (BC4)

- Ajoute le contrôle global `Split report` avec les modes Operator et Stream, appliqué lors de la génération.
- Génère une section complète par groupe avec KPI, population, sources, tableaux et graphes issus du même périmètre filtré.
- Propage le groupe dans les exports Excel/CSV et dans les modèles de rapport.

## 1.149.0 (minor) — Drive Test Reports — 2026-11-09 (BC4)

- Ajoute l’entrée **Drive Test Reports** dans RF Modules et la route `/rf/reports` en mode clair professionnel.
- Ajoute les rapports Summary, Service, Throughput Investigation, Radio, Fails, Task/NEM, Benchmark et Custom sur un jeu de données filtré commun.
- Ajoute les exports PDF, Excel et CSV, les modèles de rapports, les populations/échantillons et les états `N/A` explicites sans métrique synthétique.

## 1.148.4 (patch) — Points Map sans cerclage sombre — 2026-11-09 (BC4)

- Supprime le contour noir des points de mesure dans les cartes KPI Analytics et Metrics, sans modifier leur couleur, leur position ni leur taille.
- Conserve l'anneau distinct du point sélectionné pour préserver la synchronisation et les interactions Map.

## 1.148.3 (patch) — Largeur réelle des barres statistiques — 2026-11-07 (BC1)

- Corrige la largeur de bande nulle de l’ancienne superposition sur axe X numérique : les barres gardent leur hauteur Count/% derrière la CDF et les marqueurs de percentiles.
- Unifie le tooltip statistique avec plage, Count, pourcentage, CDF/CCDF et valeurs exactes des percentiles sans mélanger les unités.
- Rend les trois couches comme séries ECharts indépendantes : Histogramme bleu, CDF violette et courbe quantile verte `(Q(p), p)` sur l’axe droit 0–100 %, sans lissage ni décalage artificiel.
- Ajoute les marqueurs verts, guides rouges P10/P50/P90, réglages lignes/marqueurs/libellés et migration du bref défaut rouge historique, tout en conservant la persistance par Workspace.

## 1.148.2 (patch) — Synchronisation visuelle Table / Map / Graph / Timeline — 2026-11-07 (BC4)

- Remplace les contrôles Sync redondants par un toggle unique vert `Sync ON` / rouge `Sync OFF` et distingue explicitement le contrôle `Events`.
- Le clic sur une ligne de mesures colore la ligne, agrandit le point Map correspondant et affiche un curseur temporel pointillé commun dans les Graphs et la Timeline.

## 1.148.1 (patch) — Barres conservées avec CDF et Percentiles — 2026-11-07 (BC1)

- Conserve systématiquement les barres de l’histogramme comme base lorsque CDF, CCDF ou Percentiles sont activés, y compris pour les Workspaces déjà persistés.

## 1.148.0 (minor) — Distributions RF configurables et superposables — 2026-11-07 (BC1)

- Rend Histogramme, CDF/CCDF et Percentiles activables indépendamment dans un même Graph, avec axes RF lisibles sans artefacts flottants.
- Ajoute plage X, largeur ou nombre de classes, Count/%, couleurs, opacité et percentiles configurables dans un popover compact persistant par Workspace.
- Calcule les distributions multi-KPI sur tous les points numériques de la série, avec quantiles R-7 déterministes, population incluse/hors plage et aucune conversion de `NULL` en zéro.

## 1.147.0 (minor) — Synchronisation globale KPI Analytics — 2026-11-07 (BC4)

- Remplace le switch ambigu par un sélecteur explicite `Sync ON / OFF` et synchronise, lorsque ON, le point et le temps sélectionnés entre tous les Workspaces, Graphs, Tables, Maps et Timelines du projet.
- Conserve l'isolation entre projets et migre automatiquement une préférence de synchronisation déjà activée.

## 1.146.2 (patch) — Histogramme sur les points de série — 2026-11-07 (BC1)

- L'action Histogramme du catalogue et les panneaux historiques utilisent désormais `/metrics/series` en conservant le sélecteur de cellule, au lieu de l'ancien agrégat par opérateur qui renvoyait à tort un panneau vide.

## 1.146.1 (patch) — Recherche Metrics déterministe — 2026-11-07 (BC4)

- Réduit le délai de recherche du catalogue Metrics et applique le filtre hors transition basse priorité, afin que les résultats BLER restent réactifs avec plusieurs panneaux actifs.

## 1.146.0 (minor) — Distributions Histogramme, CDF et Percentile — 2026-11-07 (BC1)

- Ajoute aux Graphs trois modes statistiques calculés exclusivement depuis les points numériques déjà chargés : Histogramme, CDF et courbe Percentile complète.
- Conserve le graphe temporel comme mode par défaut ; un second clic sur le mode actif y revient, sans requête API supplémentaire.
- Persiste le mode par panneau et Workspace, sans modifier les valeurs, timestamps, couleurs, axes ni le DataZoom temporel.

## 1.145.3 (patch) — Manage Series compact final — 2026-11-07 (BC1)

- Aligne chaque série sur une unique ligne Eye, couleur, nom catalogue, axe Y, palette et suppression, sans drag handle ni colonne implicite.
- Replace le mode Points/Ligne/Points + ligne individuel dans la palette compacte de chaque série, en complément du sélecteur global.

## 1.145.2 (patch) — Chargement KPI et Map allégé — 2026-11-07 (BC4)

- Réutilise les points géolocalisés de la Map pour cadrer le parcours sans second chargement Signaling, et attend le cadrage final avant les requêtes sites/cellules.
- Charge MapLibre uniquement lorsqu’une carte est effectivement montée et demande la projection compacte du catalogue Metrics.
- Accepte le contrat backend `curveType=null` des anciens Templates afin d’éviter quatre tentatives réseau identiques.

## 1.145.1 (patch) — Manage Series compact — 2026-11-06 (BC1)

- Réduit Manage Series à un popover de 352 px avec une ligne compacte par KPI et application immédiate de la visibilité, couleur, axe, suppression et mode d’affichage.
- Déplace les réglages détaillés des axes dans un popover avancé séparé, sans modifier le DataZoom ni les données RF.
- Conserve Add Metric et Remove All sans fermer le Graph, avec fermeture par X, Escape ou clic extérieur.

## 1.145.0 (minor) — Filtres et coloration L3 Signaling — 2026-11-06 (BC4)

- Place dans la toolbar L3 deux popovers indépendants « Message filter » et « Color messages » : catégories certifiées, noms exacts, presets, règles pastel réordonnables et priorité explicite.
- Applique le filtre à la population paginée complète et vérifiée de la capture, conserve la sélection hors filtre et persiste filtres, couleurs, colonnes, séparation et plein écran par Workspace.
- Utilise toute la hauteur disponible en plein écran local et distingue les états payload Décodé, Brut disponible, Non décodé, Aucun payload, Identité non vérifiée et Erreur de chargement sans fabriquer de contenu.

## 1.144.9 (patch) — Noms catalogue canoniques et gestion multi-séries — 2026-11-06 (BC1)

- Utilise strictement `display_code_lisible` du catalogue dans les titres, légendes, tooltips, tableaux, exports et Radio Snapshot, sans persister de copie divergente du libellé.
- Complète Manage Graph avec affichage Points/Ligne/Points + ligne par série, suppression individuelle ou totale, réorganisation, couleurs, axes et validation explicite.
- Met à jour immédiatement le titre sur la première série restante et conserve un panneau vide réutilisable après la suppression de toutes les métriques.

## 1.144.8 (patch) — Clic Map et remplacement des lignes radio — 2026-11-06 (BC4)

- Maintient le gestionnaire de clic actif pendant les changements de métrique, de capture et la recréation des couches MapLibre.
- Empêche le point précédemment agrandi de bloquer la sélection d'un point voisin : le clic choisit le centre rendu exact le plus proche, puis conserve la résolution certifiée pour les mesures superposées.
- Conserve les lignes Serving, Neighbour et NR Anchor strictement liées au nouveau `(project_id, capture_id, seq)` publié par l'API, sans approximation géographique.

## 1.144.7 (patch) — Liens radio sur tous les KPI Map — 2026-11-06 (BC4)

- Conserve les preuves Serving, Neighbour et NR Anchor du point API sélectionné même lorsque le KPI affiché n'est pas du RSRP.
- La sélection reste strictement liée à `(project_id, capture_id, seq)` et aucune cellule ni géométrie n'est inférée côté navigateur.

## 1.144.6 (patch) — Plein écran local L3 Signaling — 2026-11-06 (BC4)

- Étend L3 Signaling sur toute la surface du cadre Workspace sans déclencher le plein écran natif du navigateur.
- Neutralise la hauteur viewport de Signaling View en mode embarqué afin d'éviter le contenu coupé par le PanelShell.
- Escape ou le bouton Restaurer rendent immédiatement la disposition précédente.

## 1.144.4 (patch) — Liaison Serving lisible à toute distance — 2026-11-06 (BC4)

- Empêche les infobulles Site/Cell de recouvrir la liaison lorsqu'un point de mesure occupe le même pixel.
- Ajoute un halo contrasté au segment radio et un anneau cible Serving distinct, sans modifier les coordonnées RF ni déplacer la carte.

## 1.144.3 (patch) — SINR visible et sélection Serving fiable — 2026-11-06 (BC4)

- Affiche RSRP et SINR dans la hauteur compacte initiale de la Timeline tout en conservant les six mesures LTE/NR sélectionnables, sans interpolation ni modification des valeurs.
- Confie le clic d'un point KPI à une seule sélection exacte `(project_id, capture_id, seq)`, supprimant le double basculement qui annulait parfois le lien Serving.
- Agrandit immédiatement le point actif avec un contour contrasté et conserve uniquement ses liens radio certifiés et sa fiche RF.
- Affiche aussi les associations Serving `probable` publiées par l'API en pointillés, tout en conservant les associations `proven` en trait plein.
- Peint le point KPI actif dans une couche dédiée, agrandie et cerclée, au-dessus des secteurs et des sites.

## 1.144.5 (patch) — Réinitialisation de la Table Metrics — 2026-11-06 (BC4)

- Fermer le panneau Table retire ses métriques sans panneau associé afin que la prochaine ouverture reparte d'une sélection vide.
- Préserve les métriques encore utilisées par un panneau Graph, Map, Histogramme ou Snapshot.

## 1.144.2 (patch) — Gestion indépendante des séries et axes Graph — 2026-11-06 (BC1)

- Ajoute « Manage Series » au menu ⋯ des Graphs pour masquer, colorer, réordonner, affecter à l’axe gauche/droit ou retirer chaque série sans fermer le panneau.
- Persiste par panneau et Workspace les séries, couleurs, ordre, visibilité, axes, échelles Min/Max, unités et zoom, sans refetch lors d’un changement purement visuel.
- Interdit le partage d'un axe entre unités incompatibles et conserve un état vide « Add Metric » lorsque la dernière série est retirée.

## 1.144.1 (patch) — Chargement Measurements fluide — 2026-11-06 (BC4)

- Ajoute un squelette animé par transformation pendant le premier chargement du tableau, en complément de la barre de progression indéterminée.
- Conserve les lignes existantes sous un voile léger lors d’un changement de métrique au lieu de vider le panneau.
- Accompagne la pagination SQL multi-métrique du backend 0.133.2 sans modifier les valeurs ni l’ordre temporel.

## 1.144.0 (minor) — Timeline KPI V2 compacte et synchronisée — 2026-11-06 (BC4)

- Réorganise la Timeline KPI en RRC State, icônes RRC & Events, tâches DATA DL/UL/Voice certifiées, mesures LTE/NR repliables et navigateur temporel commun, sans modifier la Timeline Signaling.
- Regroupe sans perte les événements trop proches, conserve les durées et preuves réelles dans les infobulles et retire uniquement la ligne visuelle UE State de KPI Analytics.
- Persiste hauteur, zoom, mesures et sections par Workspace, accepte l'ajout de mesures depuis le catalogue et synchronise un clic avec Map, Radio Snapshot, Graph/Table et L3 via le curseur partagé.

## 1.143.4 (patch) — Superposition multi-KPI lisible — 2026-11-06 (BC4)

- Rend chaque KPI depuis ses propres échantillons sur l'axe temporel partagé, sans injecter les absences des autres séries comme des coupures artificielles.
- Bascule en points lorsqu'une série possède plusieurs valeurs au même timestamp et coupe les lignes aux véritables lacunes d'acquisition, sans supprimer, interpoler ni transformer les valeurs RF.
- Ajoute les unités aux axes et à la légende interactive, avec visibilité par série persistée dans le Workspace et zoom conservé.

## 1.143.3 (patch) — Cellules directement sous chaque KPI simplifié — 2026-11-05 (BC4)

- Affiche chaque feuille PCell/SCell directement sous son KPI dans la vue Simplifiée, avec le nom exact de la vue Avancée.
- Conserve EARFCN et PCI comme KPI indépendants possédant leurs propres feuilles PCell/SCell, sans groupe « Serving Cells » ni contexte imbriqué.
- Ne modifie ni les sélections, ni les compteurs, ni les identifiants API, ni la vue Avancée.

## 1.143.2 (patch) — Clic des liens radio non masqué par les sites — 2026-11-05 (BC4)

- Donne la priorité au point de mesure KPI lors d'un clic superposé à un site ou secteur, afin que la fiche réseau ne masque plus le lien LTE/NR sélectionné.
- Conserve le clic sur la cellule cible, les identités certifiées publiées par l'API et les contrôles de liens existants sans modifier les données RF.

## 1.143.1 (patch) — Noms avancés dans l’arbre simplifié — 2026-11-05 (BC4)

- Réutilise exactement `display_code_lisible` de la vue Avancée pour les valeurs, EARFCN et PCI affichés sous PCell/SCell.
- Conserve sans modification les sélections, compteurs, disponibilités et identifiants API.

## 1.143.0 (minor) — Cellules et identité radio dans l’arbre simplifié — 2026-11-05 (BC4)

- Structure les KPI cellulaires de la vue Simplifiée en `KPI → PCell/SCell → valeur`, sans modifier la vue Avancée.
- Ajoute sous chaque cellule les dimensions EARFCN et PCI réellement publiées par l’API, sans dupliquer ni inventer de valeur radio.
- Conserve les KPI globaux RLC, PDCP, mobilité et agrégats en feuilles globales lorsqu’aucune ventilation par cellule n’existe dans la source.

## 1.142.3 (patch) — Liens LTE Serving et NR PSCell certifiés — 2026-11-05 (Agent BC1)

- Sélectionne, parmi les points GPS superposés, l’échantillon qui porte une preuve radio publiée et ne trace que les associations `proven` de l’API.
- Unifie la Map KPI sur une seule source de liens : LTE Serving bleu continu 2 px, NR PSCell/SCG violet discontinu 2 px et voisines grises discontinues 1,25 px, masquées par défaut.
- Conserve trois contrôles indépendants dans la légende, la persistance par Workspace et les détails RF des candidats probables sans les promouvoir en liens certifiés.
- SemVer frontend : **PATCH 1.142.3** ; backend, API et données RF inchangés.

## 1.142.2 (patch) — Compteurs réels de l’arbre simplifié — 2026-11-05 (BC4)

- Construit la vue Simplifiée depuis les feuilles API brutes certifiées au lieu de la projection filtrée réservée à la vue Avancée.
- Restaure les cellules, disponibilités et compteurs réels de tous les KPI simplifiés sans ajouter de requête réseau.
- Conserve la vue Avancée et son reclassement existants inchangés.

## 1.142.1 (patch) — Map KPI indépendante et responsive — 2026-11-05 (BC4)

- Empêche le mode « Map seule » de s'activer lorsqu'une Timeline ou un panneau L3 est présent, supprimant le chevauchement des lignes du Workspace.
- Rend les contrôles Map adaptatifs à la largeur et à la hauteur du panneau, compacte la barre Sites / Cells / Z / Distance et conserve une hauteur redimensionnable par Workspace.
- Ferme RF Parameters sans perdre le point sélectionné et masque les identités radio absentes au lieu d'afficher des valeurs de remplacement.

## 1.142.0 (minor) — Arbre Métriques simplifié et avancé — 2026-11-05 (BC4)

- Ajoute le sélecteur `Simplifié | Avancé` au-dessus de l’arbre sans modifier le design des lignes existantes.
- Construit la vue simplifiée depuis le contrat API du catalogue 2.68.5 : LTE/NR → thème → KPI → cellule.
- Étend la recherche par contenu aux noms, thèmes et identifiants simples ; la vue Avancé conserve sa hiérarchie actuelle.
- Affiche explicitement les KPI `OPEN` sans fabriquer de mesure ni d’identifiant sélectionnable.

## 1.141.11 (patch) — Récupération des hauteurs Timeline persistées — 2026-11-05 (Agent BC1)

- Normalise les anciennes hauteurs de panneau hors écran produites par la boucle de redimensionnement afin de rendre immédiatement la Timeline et sa poignée accessibles.
- Borne tout nouveau redimensionnement vertical à la hauteur visible du navigateur et renforce l'affordance de la poignée commune, sans modifier les données Signaling.
- SemVer frontend : **PATCH 1.141.11** ; backend, API, catalogue, décodeur et données RF inchangés.

## 1.141.10 (patch) — Migration des préférences de liens radio — 2026-11-05 (BC4)

- Réactive une seule fois Serving, Neighbour et NR anchor pour les navigateurs dont un ancien contrôle avait persisté les liens désactivés.
- Conserve la palette et la taille des points pendant la migration, puis mémorise normalement chaque choix utilisateur sous les nouvelles clés de préférences.

## 1.141.9 (patch) — Timeline KPI redimensionnable sans boucle de hauteur — 2026-11-05 (Agent BC1)

- Contraint la hauteur initiale des panneaux Timeline et L3 afin que le canvas ne puisse plus agrandir récursivement son propre viewport.
- Aligne la hauteur minimale du contenu Signaling sur la borne de la poignée commune ; une Timeline réduite conserve ses pistes dans un scroll interne.
- Conserve le redimensionnement horizontal, la position, les données, le zoom et la persistance par Workspace.
- SemVer frontend : **PATCH 1.141.9** ; backend, API et données RF inchangés.

## 1.141.8 (patch) — Heure absolue restaurée dans les Graphs — 2026-11-05 (BC4)

- Utilise les métadonnées horaires de la réponse Series lorsque la requête Table reste volontairement inactive dans un Workspace Graph.
- Empêche un retour ou une restauration de Workspace de réafficher `0 s / 1000 s / 2000 s` quand l'heure NMF certifiée est disponible.
- Conserve le repli en secondes relatives uniquement pour les captures réellement dépourvues de `#START/#UT`.

## 1.141.7 (patch) — Sélection Serving sur les points superposés — 2026-11-05 (BC4)

- Un clic sur plusieurs mesures partageant le même pixel privilégie désormais la séquence qui porte une preuve Serving publiée par l'API.
- La ligne Serving et sa cellule cible ne disparaissent plus parce que MapLibre a retourné en premier une séquence superposée sans rattachement radio.

## 1.141.6 (patch) — Payload Signaling sans résumé décodé dupliqué — 2026-11-05 (Agent BC1)

- Retire du panneau Payload la section « Decoded values » et ses lignes de valeurs dupliquées ; l'arbre ASN.1, les paramètres décodés et les données backend restent inchangés.
- Supprime les styles devenus inutilisés et ajoute un test de non-régression sur le contenu de l'inspecteur.
- SemVer frontend : **PATCH 1.141.6** ; backend, API, catalogue, décodeur et données RF inchangés.

## 1.141.5 (patch) — Liaison Serving réellement visible — 2026-11-05 (BC4)

- Place le lien Serving sélectionné et son endpoint au-dessus des secteurs, cellules et points de mesure.
- Remplace le contour blanc peu visible sur fond clair par un contour sombre de 13 px autour du trait cyan de 7 px ; les liaisons probables restent en pointillés.
- Renforce le marqueur de cellule cible sans modifier les coordonnées ni l'association radio fournie par l'API.

## 1.141.4 (patch) — Liens radio lisibles et légende de confiance — 2026-11-05 (BC4)

- Renforce le contraste du lien radio sélectionné sur les fonds satellite et les secteurs, avec un trait de 5 px, un contour neutre de 9 px et des couleurs Serving, Neighbour et NR anchor distinctes.
- Sépare de nouveau les liens superposés de ±6 px sans modifier leurs coordonnées ni leurs associations API.
- Ajoute dans les légendes Map une clé compacte « plein · prouvé / pointillés · probable » en conservant les contrôles existants.

## 1.141.3 (patch) — Radio Snapshot compact et zoom temporel réel — 2026-11-05 (Agent BC1)

- Compacte les badges et les lignes du panneau Radio Snapshot en une grille stable nom / valeur / barre ; le déplacement et les actions deviennent disponibles au survol sans boutons permanents.
- Conserve l’ajout, le retrait, les seuils et la persistance des métriques par Workspace, sans interpolation ni conversion des valeurs absentes.
- Applique la fenêtre du Brush aux bornes visibles de l’axe X des Graphs, persiste le zoom par panneau et ajoute l’action « Réinitialiser le zoom ».
- SemVer frontend : **PATCH 1.141.3** ; backend, API, catalogue, décodeur et données RF inchangés.

## 1.141.2 (patch) — Heure réelle du log sur la Map — 2026-11-05 (BC4)

- Le point sélectionné de la Map affiche l'heure locale exacte du log au lieu du temps relatif repartant de zéro.
- Le contrat Map réutilise les métadonnées temporelles certifiées de Graph/Table (`origin_ts`, `#START`, `#UT`) sans déduction navigateur.

## 1.141.1 (patch) — Visibilité des liens radio — 2026-11-05 (BC4)

- Restaure le contraste des liens Serving, Neighbour et NR anchor sur les fonds clairs, sombres et satellite sans revenir aux anciens traits surdimensionnés.
- Renforce uniquement le lien sélectionné et son contour neutre ; les coordonnées, associations radio et filtres restent inchangés.
- Ajoute un garde ciblé sur la largeur, l'opacité et le contraste minimum du lien Serving sélectionné.
- SemVer frontend : **PATCH 1.141.1** ; backend et données radio inchangés.

## 1.141.0 (minor) — Panneaux Workspace unifiés — 2026-11-05 (Agent BC1)

- Ajoute à chaque panneau visuel une poignée commune permettant de le déplacer puis d'échanger sa position avec un autre panneau du même Workspace.
- Conserve l'ordre, la largeur et la hauteur par Workspace après changement d'onglet et rechargement.
- Agrandit la poignée de redimensionnement bidirectionnel commune aux Graphs, Maps, Radio Snapshot, Timeline et L3 Signaling.
- Rend également le canvas interne de la Timeline sensible à la hauteur disponible, sans modifier les événements, séquences ni fenêtres temporelles.
- SemVer frontend : **MINOR 1.141.0** ; backend, catalogue, décodeur et données RF inchangés.

## 1.140.3 (patch) — Liens radio fins et professionnels — 2026-11-05 (BC4)

- Affine les traits Serving, Neighbour et NR anchor sur toutes les Maps partagées, avec extrémités et jointures arrondies.
- Réduit la saturation et l’opacité des couleurs tout en conservant une identité distincte pour chaque type de lien.
- Limite le contour clair au seul lien Serving sélectionné ; les liens non sélectionnés ne portent plus un halo surdimensionné.
- Resserre l’écart visuel des liens superposés sans modifier leurs coordonnées ni les associations publiées par l’API.
- SemVer frontend : **PATCH 1.140.3** ; backend et données radio inchangés.

## 1.140.2 (patch) — Dimensions géolocalisées sur les Maps — 2026-11-05 (BC4)

- Affiche les dimensions numériques renvoyées comme chaînes par l’API (EARFCN, PCI et identifiants numériques) au lieu de les supprimer comme non géolocalisées.
- Affiche les dimensions textuelles avec des classes catégorielles stables dans les Maps indépendantes et les couches déposées sur une Map existante.
- Conserve les valeurs absentes comme absentes : aucune chaîne vide ou valeur nulle n’est convertie en zéro.
- Audit des consommateurs KPI : les séries KPI/RF numériques conservent leur contrat ; les graphes possédaient déjà leur chemin catégoriel, et les deux chemins Map étaient les seuls à rejeter les dimensions scalaires.
- SemVer frontend : **PATCH 1.140.2** ; backend, catalogue, décodeur et données RF inchangés.

## 1.140.1 (patch) — Redimensionnement bidirectionnel des panneaux — 2026-11-05 (Agent BC1)

- Rend Radio Snapshot, Timeline et L3 Signaling redimensionnables horizontalement et verticalement depuis la poignée commune du panneau.
- Aligne la largeur sur les colonnes du Workspace et conserve largeur et hauteur par Workspace après changement d'onglet ou rechargement.
- Notifie les visualisations montées pendant et après le redimensionnement afin que Timeline, graphes et cartes recalculent leur surface sans modifier leurs données.
- SemVer frontend : **PATCH 1.140.1** ; backend, catalogue, décodeur et données RF inchangés.

## 1.140.0 (minor) — Serving / Radio Snapshot — 2026-11-05 (Agent BC1)

- Ajoute un panneau Workspace indépendant `Serving / Radio Snapshot`, compatible avec le layout, le déplacement, le redimensionnement et la persistance par onglet.
- Affiche uniquement les mesures exactes à la séquence synchronisée Graph/Map/Table/Signaling ; sans sélection, utilise la dernière séquence valide et marque explicitement le mode `Latest sample`.
- Fournit les six métriques RF serving LTE/NR disponibles, des barres bornées par des seuils configurables, l’ajout/retrait/réordonnancement et le glisser-déposer depuis le catalogue, sans interpolation ni conversion des valeurs nulles.
- Ajoute l’accès `Radio Snapshot` au menu supérieur `Display`, aux côtés des panneaux L3 Signaling et Timeline.
- SemVer frontend : **MINOR 1.140.0** ; backend, catalogue, décodeur et données RF inchangés.

## 1.139.6 (patch) — Contraste du lien Serving sélectionné — 2026-11-05 (BC4)

- Restaure un contour clair sous le lien Serving sélectionné afin de le conserver lisible sur les fonds satellite, les points du parcours et les secteurs, sans modifier les associations radio publiées par l'API.
- Conserve la séparation visuelle des liens Serving, Neighbour et NR anchor superposés ainsi que les styles plein et pointillé selon la confiance.

## 1.139.5 (patch) — Contrôles des liens dans la légende KPI — 2026-11-05 (BC4)

- Restaure dans l'onglet Legend de la Map KPI la section Point → liens cellule et ses interrupteurs Serving, Neighbour et NR anchor.
- Conserve la couche de points propre à la métrique ainsi que les liens radio publiés par le serveur.

## 1.139.4 (patch) — Liens Map visibles et distincts — 2026-11-05 (BC4)

- Remonte Serving, Neighbour et NR anchor au-dessus des secteurs et des mesures de la Map KPI.
- Sépare visuellement de ±6 px les liens qui partagent exactement le même endpoint, sans modifier les coordonnées ni les associations publiées par le serveur.

## 1.139.3 (patch) — Sélection locale des liens Map — 2026-11-05 (BC4)

- Relie toujours le point sélectionné de la Map KPI à ses liens Serving, Neighbour et NR anchor, même lorsque la synchronisation inter-panneaux est désactivée.
- Réutilise les points exacts déjà chargés par la Map pour les liens radio et supprime la seconde requête concurrente qui pouvait perdre la séquence sélectionnée.
- Conserve le bouton Sync pour la propagation aux autres panneaux uniquement ; aucune association radio n'est déduite côté frontend.

## 1.139.1 (patch) — Liens cellule sélectionnée sur la Map — 2026-11-04 (BC4)

- Rétablit les liens Serving, Neighbour et NR anchor publiés par l'API pour le point sélectionné, au lieu de ne transmettre que Serving à MapLibre.
- Respecte les trois interrupteurs indépendants de la légende et ne déduit aucune association cellule/site côté frontend.

## 1.139.0 (minor) — Suppression de Signaling View autonome — 2026-11-04 (BC4)

- Supprime Signaling View de la navigation et redirige ses anciennes URL vers KPI Analytics.
- Conserve L3 Signaling et Timeline exclusivement comme panneaux du Workspace KPI.
- Retire l'ancienne implémentation Signaling V2 orpheline et diffère les modules carte/timeline/sidebar autonomes afin qu'ils ne soient plus chargés par le panneau L3.

## 1.138.14 (patch) — Timeline redimensionnable et Signaling allégé — 2026-11-04 (BC4)

- Rend le panneau Timeline redimensionnable en largeur et en hauteur, avec persistance par Workspace comme les autres panneaux KPI.
- Charge la Timeline uniquement à sa première ouverture afin d'alléger le démarrage de KPI Analytics.
- Ne monte plus les composants cachés de la sidebar et de la vue d'ensemble Signaling dans chaque panneau L3 intégré.

## 1.138.13 (patch) — Signaling View partagé dans KPI — 2026-11-04 (BC4)

- Remplace la table L3 simplifiée de KPI Analytics par le bloc exact Messages + inspecteur ASN.1 de Signaling View, avec la même recherche, les mêmes filtres, colonnes, badges, pagination et onglets de détail.
- Réutilise une seule implémentation Signaling : la page autonome reste inchangée, tandis que son intégration KPI ne monte ni sidebar, ni Map, ni Timeline, ni panneau Metrics.
- Rend le panneau L3 indépendant, déplaçable, redimensionnable en largeur et hauteur, fermable et persistant par Workspace ; le séparateur Messages/ASN.1 et le message sélectionné sont également restaurés.
- Relie la sélection L3 au bouton Sync par les identifiants réels `capture_id` et `seq`, sans corrélation inventée et sans recharger Map, Graph ou Table.

## 1.138.12 (patch) — Sections L3 et Timeline dans KPI — 2026-11-04 (BC4)

- Remplace l’intégration de la page Signaling complète par deux panneaux ciblés : la table L3 Signaling et la Timeline RF.
- Ne monte plus dans KPI la sidebar Signaling, la carte, l’inspecteur ni les autres sections de la page autonome.
- Migre automatiquement les panneaux Signaling créés en 1.138.11 vers la section L3 et conserve la page Signaling autonome.

## 1.138.11 (patch) — Signaling dans les onglets KPI — 2026-11-04 (BC4)

- Ajoute au menu supérieur KPI un menu Affichage pour créer des panneaux Signaling View et Timeline.
- Chaque panneau est une instance indépendante, duplicable, fermable et persistée dans son onglet Workspace, y compris sa capture locale.
- Conserve intégralement la page Signaling existante dans la navigation et réutilise son comportement sans dupliquer les données.

## 1.138.10 (patch) — Onglets Map et application — 2026-11-04 (BC4)

- Le bouton de la Map ouvre désormais une vue dédiée plein navigateur qui ne montre que la carte, sans header ni navigation de l’application.
- Ajoute au menu supérieur un bouton distinct pour ouvrir l’application complète dans un nouvel onglet authentifié.
- La session reste hors de l’URL et les paramètres de vue Map détachée sont retirés de l’onglet de l’application complète.

## 1.138.9 (patch) — Liens serving et ancre NR sur la Map — 2026-11-04 (Agent BC1)

- Rétablit, pour le point de mesure sélectionné, le segment vers la cellule
  serving publié par l'API et ajoute le segment vers l'ancre NR ainsi que les
  voisines lorsque leurs interrupteurs sont actifs.
- Les trois familles restent indépendantes, limitées au `(project_id,
capture_id, seq)` sélectionné et aucun lien n'est déduit côté frontend.
- SemVer front : **PATCH 1.138.9** ; backend, catalogue et données RF inchangés.

## 1.138.8 (patch) — Metrics Catalogue lisible et Active only — 2026-11-04 (BC4)

- Remplace le curseur de déplacement par un pointeur sur les métriques de la sidebar, sans modifier leur glisser-déposer.
- Stabilise les lignes du catalogue avec une hauteur adaptée, des libellés ellipsés et des colonnes réservées aux badges, compteurs et actions.
- Rend `Active only` strict : seules les feuilles disponibles ayant `n > 0` et leurs parents nécessaires restent visibles, y compris pendant une recherche.
- Aligne les combinaisons avec `Show unavailable` et supprime les groupes devenus vides.

## 1.138.7 (patch) — Montage Map différé — 2026-11-04 (BC4)

- Affiche immédiatement le panneau et son état de chargement, puis monte MapLibre seulement lorsque les mesures géographiques sont disponibles, afin que l’ajout ne bloque plus le clic et la fermeture du menu.

## 1.138.6 (patch) — Source Map unique — 2026-11-04 (BC4)

- Évite de charger les milliers de mesures une seconde fois dans la source MapLibre interne de sélection : lorsque la Map hôte dessine déjà les points, la couche radio conserve uniquement le point actif nécessaire à l’anneau et aux paramètres RF.
- Préserve tous les points de mesure, les liens publiés, la légende, les sites et la sélection exacte, sans clustering ni échantillonnage.

## 1.138.5 (patch) — Ajout Analytics sans requêtes croisées — 2026-11-04 (BC4)

- Envoie à l’agrégat Histogram le code métrique décodé, sans suffixe de cellule, afin d’éviter le HTTP 422 `unknown_metric`.
- Réutilise une seule requête Map entre le panneau et sa couche radio, et supprime le second préchargement déclenché par le menu.
- Ne charge la table de mesures que lorsque son panneau est réellement ouvert et mémorise l’intention Table avant de créer la sélection, évitant les appels Graph/Table transitoires.

## 1.138.4 (patch) — Durcissement des performances Analytics — 2026-11-04 (BC4)

- Supprime le préchargement global des catalogues Analytics sur les pages qui ne les utilisent pas et interdit l’injection du cache projet dans une requête limitée à une capture.
- Virtualise les résultats de recherche du catalogue Metrics, conserve l’ordre RF PCell/SCell, regroupe les séries Graph d’un Workspace en un appel et demande le contrat Map compact.
- Évite la fenêtre Signaling `[0,0]` et ne charge pour la carte que les types d’événements réseau réellement nécessaires.

## 1.138.3 (patch) — Onglet Map authentifié et bouton dans le rail — 2026-11-04 (BC4)

- Conserve aussi les sessions non persistantes lors de l’ouverture de la Map dans un nouvel onglet, sans placer le jeton dans l’URL ni dans `localStorage`.
- Déplace l’action d’ouverture dans le rail d’outils de la Map, avec le bouton **Plein écran** ; l’action reste également disponible dans le menu `⋯`.

## 1.138.2 (patch) — Recherche Metrics interruptible — 2026-11-04 (Agent BC1)

- Exécute le filtrage et le montage de l'arbre Metrics dans une transition
  React interruptible : une nouvelle frappe prioritaire ne reste plus bloquée
  derrière le rendu des branches correspondant à la recherche précédente.
- Porte le debounce à 400 ms (au-delà de l'intervalle humain reproduit à
  300 ms) et conserve la valeur, le focus, le curseur, les
  sélections et le catalogue courant sans nouvelle requête API.
- SemVer front : **PATCH 1.138.2** ; backend et catalogue inchangés.

## 1.138.1 (patch) — Bouton d’ouverture visible sur la Map — 2026-11-04 (BC4)

- Affiche directement sur chaque Map un bouton **Nouvel onglet**, avec icône et libellé, pour ouvrir la carte détachée sans passer par le menu `⋯`. L’action du menu reste disponible et la synchronisation entre onglets est inchangée.

## 1.138.0 (minor) — Synchronisation des points KPI entre panneaux et onglets — 2026-11-04 (BC4)

- Ajoute un bouton **Sync** dans l’en-tête KPI Analytics. Lorsqu’il est actif, une sélection exacte `(projet, workspace, capture, seq)` faite sur une Map, un Graph ou une ligne de Table est propagée aux autres composants ; une ligne agrégée utilise uniquement sa plage `seq_first–seq_last` publiée par l’API.
- La sélection est partagée entre onglets du même navigateur avec `BroadcastChannel`, strictement isolée par projet et Workspace. Sync désactivée supprime la sélection partagée et laisse chaque composant autonome.
- Ajoute à chaque Map l’action **Ouvrir la Map dans un nouvel onglet**. Le nouvel onglet affiche la Map en plein espace et reste synchronisé avec l’onglet KPI d’origine quand Sync est active.

## 1.137.2 (patch) — Recherche Metrics fluide — 2026-11-04 (Agent BC1)

- Conserve la saisie de recherche dans la sidebar afin qu'une frappe ne
  rerende plus les panneaux Graph, Table et Map du Workspace.
- Diffère de 180 ms le filtrage du catalogue tout en gardant la valeur, le
  focus et le curseur synchrones ; aucun refetch n'est lié à la saisie.
- Exclut la provenance générique `measured-catalog` de l'index textuel et
  affiche explicitement l'état sans résultat.
- SemVer front : **PATCH 1.137.2** ; backend et catalogue inchangés.

## 1.137.1 (patch) — Recherche complète du catalogue Metrics — 2026-11-04 (BC4)

- La recherche du catalogue devient insensible à la casse avec un ET entre les mots sur le code lisible, le titre de groupe, le libellé, l'event et l'identifiant technique ; les filtres de disponibilité ne masquent plus les résultats de recherche et le badge affiche la version complète du catalogue.

## 1.137.0 (minor) — Arbre Metrics à noms complets — 2026-11-04 (BC4)

- Affiche la hiérarchie Branche → Catégorie → groupe métrique → feuille avec les codes lisibles complets, le libellé Nemo, l'event, la nature, l'unité et le compteur, sans modifier le design de la sidebar.
- La recherche couvre les codes lisibles et les titres de groupe ; les feuilles sont triées selon le rôle cellule structurel et les entrées explicitement masquées par le catalogue ne sont plus rendues.

## 1.136.1 (patch) — Mobilité 3b visible : attributs radio, infobulle carte et filtre par type — 2026-11-04 (BC4)

- Affiche les événements mobilité avec leurs cellules source/cible, leur filtre par type dans Signaling et accepte le contrat du catalogue actif.

## 1.136.0 (minor) — Mobilité étape 3 : icônes + i18n events mobilité — 2026-11-03 (Agent BC5)

- **Front 1.135.0 → 1.136.0** (minor — nouveaux event types reconnus).
- `src/features/signaling/event-icons.tsx:22-51` — ajout des codes
  **RRRE** (mobilité, icône `Repeat` warning), **PSCELL_CHANGE**
  (`ArrowLeftRight` scg), **SCG_ADD** (`RadioTower` scg), **SCG_RELEASE**
  (`RadioTower` warning), **RRF / TUF / LUF / PBF** (`TriangleAlert`
  rouge), **CREL** (`PhoneOff` warning). Les anciens codes
  (HOA/HOS/HOI/MEI/SCG via regex) conservent leur mapping.
- i18n (`src/locales/en.json` + `src/locales/fr.json`, blocs
  `signaling.types` et `signaling.tooltip`) :
  - clés `types.HOA` ... `types.SCG_RELEASE` pour les 15 types mobilité
    (labels courts pour légende carte/timeline).
  - clés `tooltip.pci`, `tooltip.ecgi`, `tooltip.cause`, `tooltip.status`,
    `tooltip.seq`, `tooltip.gpsGap`, `tooltip.subtype` pour l'infobulle
    carte (backend attache déjà ces attrs sur `/signaling/events`).
- **Design inchangé** : aucun composant Timeline/Map/Filter modifié
  (les new types héritent du mapping `event-track.ts` via les lanes
  `mobilite`/`acces`/`services`/`ca`). Les labels s'appuient sur les
  clés i18n ajoutées.
- **OUVERT** :
  - Infobulle carte : nouveaux attrs backend (pci/ecgi/cause/status
    /subtype/gps_seq_gap) présents mais popup actuelle ne les affiche
    pas tous. Enrichissement UX dans un lot dédié.
  - Filtre par type (vs lane) : `SignalingFilters.tsx` actuel filtre
    par lane + success/échec ; filtre par type non ajouté.
  - Screenshot de la carte Test_6 : non produit (pas de navigateur
    dans cette session) — à produire manuellement après rebuild
    front-v2.

## 1.135.0 (minor) — Settings > Catalogue KPI masqué du menu (REPRISE 13 P2) — 2026-11-03 (Agent BC5)

- `src/features/settings/SettingsLayout.tsx:12` — entrée "Catalogue KPI"
  commentée. Le legacy /projects/{pid}/kpi/catalog (service_v2.build_catalog_v2_response,
  194 KPI figés avec "No successfully ingested NR NMF — REF = LTE only")
  n'est plus accessible depuis le menu Settings. La route /settings/kpi-catalog
  reste joignable par URL directe pour audit, mais ne figure plus dans la
  navigation. À retirer complètement dans un lot ultérieur.
- Compat back ≥ 0.128.2 recommandée (nouveau leaf chi_rrc_state_timeline).

## 1.134.0 (minor) — Export CSV avec colonne par capture (REPRISE 7 Lot 7) — 2026-11-03 (Agent BC2)

- Front **1.133.25 → 1.134.0** (minor). Nécessite back ≥ 0.126.1.
- `MetricsCatalogSidebar.exportAllMetricsCsv` (`src/features/kpi/MetricsCatalogSidebar.tsx:490-516`)
  ne reconstruit plus le CSV côté client. Il appelle désormais
  l'endpoint back `GET /projects/{projectId}/metrics/catalog-csv` qui
  renvoie un text/csv complet avec :
  - en-tête `display_code, label, kind, unit, data_type, Technology,
Category, Group, Metric, Cell, Event, Source column, Metric id,
Raw cell type, Selectable, Availability, Reason` ;
  - une colonne `n_<capture_id>` par capture du projet (serveur merge
    toutes les captures par `display_code`).
- Design UI inchangé — même bouton Export, même tooltip.

## 1.133.25 (patch) — Resizable Map and Histogram panels — 2026-11-02 (BC4)

- KPI Analytics Map panels now retain the shared vertical resize handle even
  when their title chrome is intentionally hidden; `bare` no longer disables
  resizing.
- Map, Histogram and Graph heights use the same per-Workspace persisted panel
  layout. Existing MapLibre and ECharts `ResizeObserver` hooks redraw content
  during resize without changing queries or RF values.
- Adds a focused interaction test for both Histogram and titleless Map panels,
  including persisted heights.
- Front SemVer: **PATCH 1.133.25**; backend unchanged.

## 1.133.24 (patch) — Export métriques (oracle) on /settings/kpi-catalog — 2026-11-02 (Agent BC5)

- The 1.133.22 Settings export only covered the 3 KPI definitions in
  this panel; 1.133.23 put the full oracle export in the Metrics
  workspace sidebar. The ask was: the full oracle export on Settings,
  next to the KPI button. 1.133.24 lands exactly that.
- `/settings/kpi-catalog` actions row now carries two Export buttons:
  - **Exporter KPI** — the 3 (or N) KPI definitions edited on this
    panel (code, name, famille, techno, unité, statut, version,
    événements source, description, formule). Unchanged from 1.133.22.
  - **Exporter métriques** — the full oracle catalog (~6082 KPIs).
    Fetches `/projects/{first-accessible}/metrics` on-demand and
    builds the CSV with Technology / Category / Group / Metric /
    Cell / hn / Event / Source column / Metric id / Raw cell type /
    n / Selectable / Availability / Reason. First line stamps the
    `catalog_release` version.
- The oracle catalog is release-wide, so any project works as the
  context; we take the first project returned by `getProjects()`.
  If no project is accessible, the button surfaces the error inline
  instead of silently failing.
- Button shows `Export…` while in-flight.
- SemVer front: **PATCH 1.133.24**; backend remains **0.123.3**.

## 1.133.23 (patch) — Export full metrics catalog from sidebar — 2026-11-02 (Agent BC5)

- User still wasn't finding the right export: `/settings/kpi-catalog`
  only contains 3 user-defined KPIs, not the ~6082 oracle RF metrics
  rendered in the Metrics sidebar. 1.133.23 lands the latter.
- `MetricsCatalogSidebar.tsx` header now carries a small ⬇ **Download**
  icon-button (next to the selection count). Clicking downloads a
  semicolon-delimited CSV of every leaf under the normalized tree with
  path columns resolved via the by-id lookup:
  `Technology`, `Category`, `Group`, `Metric`, `Cell`, `hn / label`,
  `Event`, `Source column`, `Metric id`, `Raw cell type`, `n`,
  `Selectable`, `Availability`, `Reason`.
- First line is the standard BC4 export header plus the
  `catalog_release` version (so the CSV self-identifies which oracle
  version the dump came from — matters because dedup and placeholder
  passes evolve per release).
- Filename `bc4-metrics-catalog-YYYY-MM-DD.csv`.
- No oracle discipline change; the export reads the exact nodes the
  sidebar already renders (including placeholders), so what you see in
  the UI is what you get in the CSV.
- SemVer front: **PATCH 1.133.23**; backend remains **0.123.3**.

## 1.133.22 (patch) — Export KPI catalogue CSV on /settings/kpi-catalog — 2026-11-02 (Agent BC5)

- 1.133.18 shipped a _users_ CSV export on `/settings/users` by mistake;
  the ask was a _metric catalogue_ export. 1.133.22 lands the right one.
- Adds an `Exporter CSV` button (download icon, next to `Ajouter`) on
  `/settings/kpi-catalog`. Downloads the currently-filtered KPI catalogue
  as a semicolon-delimited CSV with columns: `Code`, `Nom`, `Famille`,
  `Techno`, `Unité`, `Statut`, `Version`, `Événements source`,
  `Description`, `Formule`. Multi-valued `source_events` is joined with
  `|` so Excel keeps it in a single cell.
- First line is the standard BC4 export header (`# BC4 vX.Y.Z` + the
  organisation name if configured, via `exportMetadata()`).
- Filename `bc4-kpi-catalogue-YYYY-MM-DD.csv`. Button is disabled when
  the current filter yields no rows.
- The 1.133.18 users CSV button stays on `/settings/users` — it is a
  legitimate list export, just mislabelled in that lot. Users
  management keeps its CSV; the metric export now has its own home.
- SemVer front: **PATCH 1.133.22**; backend remains **0.123.3**.

## 1.133.21 (patch) — RF Parameters: drop empty sections, round RSRP — 2026-11-02 (Agent BC5)

- Users reported that `/metrics` map `Selected point` panel showed a
  Radio information section with every row N/D
  (`Band=N/D Bandwidth=N/D CA=N/D NR=N/D`) and a Serving cell section
  reading `No serving cell published for this point.` — "information
  are empty". Also RSRP rendered as `-82.94999999999999 dBm` (raw
  float).
- `RfParametersPanel.tsx` now:
  - Omits the Radio information section entirely unless an NR anchor is
    attached. The deleted rows (Band, Bandwidth, CA, LTE-only "NR N/D")
    were hard-coded to N/D and never carried any real data.
  - Omits the Serving cell section when no cell is published, instead
    of rendering the "No serving cell" placeholder.
  - Omits the Measurements section when no RSRP is available, instead
    of rendering a lone "N/D" line.
  - Rounds the RSRP value with `.toFixed(2)` → `-82.95 dBm`.
- Rows that legitimately miss data (Position when the caller doesn't
  pass coordinates, Serving site when published without name) still
  render N/D — the discipline is "no fake values", not "no N/D at all".
  Only whole sections that would read N/D top-to-bottom are dropped.
- Test `rf-parameters-panel.test.tsx` updated to assert the new
  semantics (no `-82.9499999... dBm` trail, no `Bandwidth` label,
  no `No serving cell` string; N/D still present via the Position
  fallback).
- SemVer front: **PATCH 1.133.21**; backend remains **0.123.3**.

## 1.133.20 (patch) — Reconcile DnD + map legend lots — 2026-11-02 (Agent BC5)

- Single-commit reconciliation of two parallel 1.133.19 candidates:
  1. `483f669` — DnD lot: sidebar drag-and-drop onto Table / Map / Graph
     / Histogram panels + drop-zone highlights, `Loading measurements`
     animation, removal of the global Time Axis selector.
  2. Merge of `bc1/map-legend-restore` — interactive multi-metric Map
     legend, independent persistent Graph / Table / Map panels per
     project/workspace, shared drag payload on sidebar leaves,
     Chronogram/Workspace time axis switched to automatic
     (`automaticTimeAxisMode(timeMeta)`).
- Merge conflicts resolved: HEAD's defensive `disabled` guard kept on
  the sidebar drag handler; both time-axis state (DnD) and card-panel
  machinery (bc1) kept — then the orphan `timeAxisMode` state was
  dropped since bc1 drives the axis fully from `timeMeta`.
- Follows rule n°5 (2026-10-17 incident): one commit, one build, one
  image, matching package.json 1.133.20 → tag `1.133.20-<sha>`.
- SemVer front: **PATCH 1.133.20**; backend remains **0.123.3**.

## 1.133.19 (patch) — Interactive multi-metric Map legend — 2026-11-02 (Agent BC1)

- Restores one compact, internally scrollable Map legend containing the base
  metric and every metric dropped from the catalogue, without replacing
  existing layers or moving the camera.
- Each dropped/base KPI metric independently persists expand/collapse,
  layer visibility, selected colour ranges, automatic/custom thresholds,
  class colours, Count/% and gradient settings per project/workspace/map.
- Range Count and percentages are computed from the real geolocated metric
  population before presentation filtering; unchecked ranges change only the
  MapLibre layer filter and never modify RF values or API requests.
- Restores discreet chevron, eye, settings and remove actions plus global
  Expand all / Collapse all controls; settings stay closed by default.
- Restores the shared Map drag payload on selectable leaves of the Metrics
  catalogue and gives the primary Metrics Map layer the same persistent
  Count/%, range filtering and settings controls as dropped layers.
- Keeps Graph, Table and Map panels independent and persistent: adding a
  panel never replaces an existing panel, including after workspace changes
  and browser reloads.
- Removes the global Time Axis toolbar while preserving each visualization's
  timestamps, zoom, brush and tooltips.
- SemVer front: **PATCH 1.133.19**; backend and catalogue unchanged.

## 1.133.18 (patch) — Export CSV on /settings/users — 2026-11-02 (Agent BC5)

- Adds an `Exporter CSV` button on `/settings/users` (actions row, next
  to `Ajouter`) that downloads the currently-filtered users table as a
  CSV. Columns mirror the on-screen table: `Identifiant`,
  `Nom affiché`, `Rôle`, `Statut`, `Créé le`, `Dernière connexion`.
- First line is the standard BC4 export header (`# BC4 vX.Y.Z` plus the
  organisation name if configured, via `exportMetadata()`), consistent
  with the other CSV exports in the app (dictionary, metrics table).
- Button is disabled when the current filter yields no rows.
- SemVer front: **PATCH 1.133.18**; backend remains **0.123.3**.

## 1.133.17 (patch) — Metrics sidebar search O(n→1) per keystroke — 2026-11-02 (Agent BC5)

- Users reported perceptible lag when typing in the Metrics sidebar
  search box (and the auxiliary observation: "I cannot find earfcn",
  which is a Parameters-tab entry, not an RF KPI — the oracle
  "onlyKpi" discipline drops `lf_cellscan_earfcn`,
  `lf_cellscan_nr_earfcn`, `lf_rrcsm_earfcn` from the Metrics tree
  intentionally; EARFCN surfaces in the RF Parameters panel).
- Search was rebuilding an array of 10 text fields per node, joining,
  lowercasing, and running `.includes` — on every keystroke, over
  5000+ nodes. The `byId` Map used by the ancestor walk was also
  rebuilt per keystroke inside the same memo.
- 1.133.17 pre-computes a single lowercased haystack string per node
  once (keyed on `normalizedNodes`), together with the `byId` lookup.
  Typing only runs one `.toLocaleLowerCase` on the needle and
  one `.includes` per node — no allocations per keystroke beyond the
  result set.
- The search input value is also wrapped in `useDeferredValue`, so
  React keeps the input responsive while the tree re-filters, and
  intermediate states are skipped during fast typing.
- No oracle discipline change, no backend contract change.
- SemVer front: **PATCH 1.133.17**; backend remains **0.123.2**.

## 1.133.16 (patch) — Dedup by label after placeholder pass — 2026-11-02 (Agent BC5)

- 1.133.15 only deduped two static+observed collisions keyed by
  `(parent_id, raw_cell_type)`. The audit against the live Test_6
  payload immediately after deploy exposed a second class of
  collision: the placeholder generator synthesizes a label (e.g.
  `LTE_CQI_N_PARAMS_SCELL1`) for every roster slot whose `raw`
  number is missing from the siblings, but the LTE roster uses the
  oracle cell_type codes (10..15 for SCell 1..6) while backend
  observed leaves emit 1..6. The slot looks "missing" even when the
  real sibling exists, and the synthesized hn collides with it.
  Result: 1100 placeholder+observed duplicates survived 1.133.15.
- 1.133.16 moves the dedup pass to run _after_ placeholder generation
  and re-keys by `(parent_id, lowercased label)` — the actual
  dimension the user perceives as "duplicate". Tie-break: drop any
  `ref:placeholder:*` when a non-placeholder competes; otherwise
  keep the leaf with the most samples; final tie prefers the
  `lf_observed_*` variant. Audit result on live /metrics now reads
  `total leaves 5374 / distinct (parent,label) 5374 / duplicate
groups 0`.
- SemVer front: **PATCH 1.133.16**; backend remains **0.123.2**.

## 1.133.15 (patch) — Dedup remapped leaves — 2026-11-02 (Agent BC5)

- Fixes a duplicate-label bug introduced by the fallback matcher being
  liberal enough to let two independent backend leaves land on the same
  oracle meta: typically the static catalog variant
  (`lf_cqi_req_rate_c0`, `n=0`) and the dynamic observed variant
  (`lf_observed_cqi_lte-type-0_cqi_req_rate`, `n=2909`) both resolving
  to `LTE_CQI_REQ_RATE_PCELL`. Before this patch the sidebar rendered
  the hn twice under the same metric node — once with 0 samples, once
  with the real count.
- New dedup pass in `applyReferenceHierarchy`: group `remappedLeaves`
  by `(parent_id, raw_cell_type)`, keep the leaf with the highest `n`,
  break ties by preferring the `lf_observed_*` variant (it carries the
  actual capture series). The dropped variant is still available from
  the raw `/metrics` response — the Parameters tab is untouched.
- Observed on the audit: duplicates on `NR_SERVING_RSSI_PSCELL`,
  `LTE_CQI_REQ_RATE_*`, `LTE_CQI_WB/SB_*`, `LTE_DCI_*`, `LTE_MAC_DL_*`,
  `LTE_PHY_DL_PBCH_*`, `LTE_PHY_DL_PDSCH_*`, `LTE_PDSCH_PERCENTAGE_*`,
  with up to four duplicates on `LTE_PDSCH_MCS1_*` and
  `LTE_PDSCH_TBS0/1_*` (two static variants + two observed).
- SemVer front: **PATCH 1.133.15**; backend remains **0.123.2**.

## 1.133.14 (patch) — Placeholder labels follow oracle hn format — 2026-11-02 (Agent BC5)

- Serving cell placeholders synthesised in 1.133.12 now carry the
  oracle hn-style label (e.g. `LTE_SERVING_PATHLOSS_SCELL2` instead
  of the bare `SCell 2`). The placeholder derives the hn base from a
  sibling leaf by stripping the trailing `_<ROLE>` suffix (PCELL,
  SCELL1 … SCELL6, PSCELL, SCGSCELL0, LISTED, DETECTED, SCANNER,
  CELLTYPE3, CELLTYPE4) and re-attaches the missing role's suffix.
- When the sibling label is not an all-uppercase hn (e.g. the metric
  branch is still rendered with a human label), the placeholder
  falls back to the plain role name so the sidebar never shows an
  invented hn when none is appropriate.
- SemVer front: **PATCH 1.133.14**; backend remains **0.123.2**.

## 1.133.13 (patch) — Metrics sidebar search covers hn / id / cell — 2026-11-02 (Agent BC5)

- Metrics sidebar search now walks a broader surface: label (oracle
  `hn` for remapped leaves), `metric_id`, `technical_label`,
  `cell_label`, `metric_label`, `source_column`, `selection`, `cell`,
  on top of the previous `label + source + event`. One lower-cased
  `includes` covers every match path — a user can type `PCell`,
  `SCell 1`, `cell_rsrp`, `cell_rsrp@lte-type-0`,
  `LTE_SERVING_SINR_PCELL`, `CELLMEAS`, …, and reach the same leaf.
- No oracle discipline change, no backend contract change.
- SemVer front: **PATCH 1.133.13**; backend remains **0.123.2**.

## 1.133.12 (patch) — Serving cells full roster placeholders — 2026-11-02 (Agent BC5)

- Visual consistency: every Metric node under a Serving group now
  carries the full standard roster of Serving cells, with greyed-out
  placeholder leaves (`availability_status="no_data"`,
  `selectable=false`, `n=0`, `reason="No observations recorded by the
probe on this cell"`) inserted for cells the oracle itself omits
  because the probe never recorded them.
  LTE Serving : PCell + SCell 1..6 (raws 0, 10..15)
  NR Serving : PCell + SCell 1..6 + SCG SCell 0 + PSCell
  A user never sees PCell + SCell 1 + SCell 5 without SCell 2/3/4
  again: the missing cells either carry data or stay as explicit
  placeholders.
- Placeholder leaves are non-selectable (no Graph / Table / Map
  spawn), carry a reserved `node_id=ref:placeholder:<metric>@<raw>`
  so they never collide with a real backend id, and the oracle
  reference remains the single source of truth for cells that
  actually have data.
- SemVer front: **PATCH 1.133.12**; backend remains **0.123.2**.

## 1.133.11 (patch) — Full observed-cell audit, 0 silent drops — 2026-11-02 (Agent BC5)

- Comprehensive audit across LTE, NR, EN-DC, QUARANTAINE on the 3
  project captures: 8 900 backend leaves classified, 332 with data,
  **0 silently dropped** (previously 100).
- 42 synthetic `oracle-observed:` entries now cover every backend
  observed-cell leaf currently emitted with real data on the project:
  CELLMEAS LTE × PCell/SCell1-3 for SINR / RSSI / Timing / Band / Ch / PCI
  CELLMEAS NR × PCell/PSCell for SINR
  CQI LTE × raws 0-4 for #Params
  PLAID / PLAIU LTE × raws 0-4 for Sample duration
- Fallback matcher now also strips the `(bloc XXX)` tech-selector
  suffix the backend emits for shared-event dynamic leaves
  (e.g. `#Params (bloc UMTS TD-SCDMA)` ↔ oracle `#Params`), on top
  of the `cell_` prefix normalisation from 1.133.10.
- SemVer front: **PATCH 1.133.11**; backend remains **0.123.2**.

## 1.133.10 (patch) — Systemic observed-cell coverage — 2026-11-02 (Agent BC5)

- Mapping JSON now carries 22 synthetic `oracle-observed:` entries
  that cover every backend observed cell leaf currently emitted on
  the 3 project captures with real data:
  LTE SINR / RSSI / Timing / Band / Ch / PCI × SCell 1-3
  NR PCI / NR-ARFCN × observed cells
  These were silently dropped before because the oracle itself does
  not declare SCell 1-3 for every metric (documentation gap) and the
  backend's dynamic observed-cell leaves had no mapping entry.
- Fallback matcher now accepts both the raw `metric_label` and a
  `cell_` prefix-stripped variant (`cell_sinr` ↔ `SINR`) so NR
  observed leaves that use column-style labels resolve to the same
  oracle meta as their LTE counterparts.
- Resulting sidebar on Test_6 under LTE / Serving radio / Serving:
  RSRP, RSRQ, SINR, RSSI, Band, Ch, Timing, PCI, Pathloss all
  surface PCell + SCell 1-3 (where probe recorded them) + SCell 5-6
  as empty placeholders per oracle convention.
- SemVer front: **PATCH 1.133.10**; backend remains **0.123.2**.

## 1.133.9 (patch) — SCell 1/2/3 SINR LTE visible in sidebar — 2026-11-02 (Agent BC5)

- Mapping JSON enriched with 3 synthetic entries covering the live
  observed cells that the oracle itself does not publish:
  LTE_SERVING_SINR_SCELL1 (raw=10)
  LTE_SERVING_SINR_SCELL2 (raw=11)
  LTE_SERVING_SINR_SCELL3 (raw=12)
  Keys prefixed `oracle-observed:<hn>` so they feed the tech-aware
  fallback introduced in 1.133.8 without colliding with real backend
  node ids.
- The DB has these values (nmf_event_light_group, 757/358/235 rows
  with cell_sinr) and the back exposes
  `lf_observed_cellmeas_lte-type-10/11/12_cell_sinr` leaves; before
  this patch the sidebar dropped them because no mapping entry
  matched `(LTE, CELLMEAS, 10, sinr)`. After this patch the sidebar
  surfaces PCell + SCell 1-3 + SCell 5-6 under
  LTE / Serving radio / Serving / SINR.
- SemVer front: **PATCH 1.133.9**; backend remains **0.123.2**.

## 1.133.8 (patch) — Oracle fallback tech-aware + 61 missing KPI entries — 2026-11-02 (Agent BC5)

- The `(event, raw_cell_type, metric_label)` fallback introduced in
  1.133.7 was tech-blind. On CELLMEAS raw=0 both LTE and NR declare a
  PCell leaf, so an observed NR leaf like
  `lf_observed_cellmeas_nr-type-0_cell_rsrp` ended up being relabelled
  as `LTE_SERVING_RSRP_PCELL`, producing a visible duplicate of the
  LTE PCell under RSRP (one with n=4,935, one with n=3).
- The fallback index key is now `(t, event, raw_cell_type, metric)` and
  a helper `inferTech(node)` derives the technology from `cell_system`
  then from the `node_id` prefix (`_lte-type-N` / `_nr-type-N` /
  `_f12_` for NR frequency 12). An observed leaf whose tech cannot be
  inferred is left unmapped rather than mis-attributed.
- `metrics-tree-reference.json` enriched with 61 synthetic oracle KPI
  entries that were missing from the earlier mapping (SCell 1-3 under
  LTE_SERVING_RSRP / RSRQ / Pathloss, LTE PLAID TBS 0/1 and MCS 1
  per SCell, LTE TXPC TX power headroom per SCell, NR CELLMEAS RSRP
  / RSRQ edge raws, NR PHRATE PDSCH sch bitrate). Synthetic keys are
  prefixed `oracle:<hn>` so they never collide with a real backend
  node id but still feed the tech-aware fallback.
- Resulting live view on Test_6 under `LTE / Serving radio / Serving
/ RSRP (CELLMEAS)` surfaces the full oracle serving cells —
  PCell + SCell 1 (n=1 343) + SCell 2 (n=459) + SCell 3 (n=384) +
  SCell 5 + SCell 6 — in a single column with no duplicate PCell.
- SemVer front: **PATCH 1.133.8**; backend remains **0.123.2**.

## 1.133.7 (patch) — Oracle fallback match for observed cell leaves — 2026-11-02 (Agent BC5)

- `applyReferenceHierarchy` now matches backend ids that are not in
  the `lf_*` mapping via a secondary index keyed on
  `(event, raw_cell_type, metric_label)`. Dynamically generated
  observed-cell leaves like
  `lf_observed_cellmeas_lte-type-10_cell_rsrp` (SCell 1, n=104),
  `lf_observed_cellmeas_lte-type-11_cell_rsrp` (SCell 2, n=107) are
  now reparented into the oracle hierarchy at the correct Metric
  node instead of being dropped. Fixes the "only PCell has values"
  display reported on `parcours_26Jun10_155941.8.nmf`.
- SemVer front: **PATCH 1.133.7**; backend remains **0.123.1**.

## 1.133.6 (patch) — Hide EN-DC + use oracle hn as leaf label — 2026-11-02 (Agent BC5)

- EN-DC branch dropped from the Metrics sidebar: tree.html publishes
  zero KPI entries under EN-DC (72 entries, all STRUCT / DIM), so the
  oracle's `onlyKpi` view shows no EN-DC root. The sidebar now
  mirrors that — backend-origin EN-DC leaves are stripped alongside
  the dropped STRUCT / DIM mapped leaves. CAPTURE / Shared / Other
  branches remain untouched (file metadata, services, legacy).
- Leaf label switched from the oracle `role` (`PCell`, `SCell 1`, …)
  to the oracle `hn` (`LTE_PUSCH_AVG_UL_TBS_PCELL`,
  `LTE_PDSCH_BLER2_SCELL1`, …) so each leaf carries its unique
  technical identifier as published by the reference artefact. The
  per-cell badge is still suppressed for oracle-remapped leaves to
  avoid showing the role twice.
- No API change, no RF value touched, selectors unchanged.
- SemVer front: **PATCH 1.133.6**; backend remains **0.123.1**.

## 1.133.5 (patch) — Oracle metric names + no duplicate cell leaves — 2026-11-02 (Agent BC5)

- `synthesizeMetric` now keys the Metric node on `(t, cat, g, m, e)`
  instead of `(t, cat, g, m)`, matching the oracle's own
  `m + '|' + e` grouping. A metric name that appears on two events
  (e.g. `RSSI` on `CELLMEAS` and on `CI`, `C/I per TSL` across
  `CELLMEAS` / `CI`) now surfaces as two sibling Metric nodes, each
  with its own cell leaves — exactly like `tree.html` renders them.
  This removes the duplicate `PCell / SCell 5 / SCell 6` leaves that
  were visible under the collapsed RSSI metric.
- Leaf display: for oracle-remapped leaves (parent id starts with
  `ref:met:`) the legacy "PER CELL" badge is suppressed. The leaf
  label is already the oracle `role` (`PCell`, `SCell 1 … 6`,
  `PSCell`, `SCG SCell 0`, `Listed neighbour`, `Detected neighbour`,
  `Scanner neighbour`); the badge would duplicate it (`PCellPCell`,
  `SCell 1SCell 1`, …). CAPTURE / Shared / Other leaves still carry
  the badge since they render the raw backend label.
- No API change, no new metric invented, no selector touched; all
  that moves is label + metric node id.
- SemVer front: **PATCH 1.133.5**; backend remains **0.123.1**.

## 1.133.4 (patch) — Oracle visual parity (title + counts + KPI filter) — 2026-11-02 (Agent BC5)

- Sidebar header renamed to « Arbre des métriques par cellule » /
  « Metrics tree per cell » — same wording as the oracle `tree.html`
  `<title>` / `<h1>` so the panel reads exactly like the reference.
- Each Technology summary now carries the oracle count badge
  `<X> avec valeurs / <Y>` (X = selectable leaves descendant of this
  tech, Y = total oracle leaves beneath it).
- Each Category summary now carries the oracle count badge
  `<N> métriques · <M> cellules` (N = distinct metrics inside the
  category, M = total cell leaves).
- Strings kept verbatim from the oracle (French) so the sidebar
  reads 1:1 with the reference artefact; no translation shim.
- Counts are computed from the live catalog `/metrics` response via
  a single O(n) descendants pass, memoised against `normalizedNodes`;
  no extra network call, no new backend contract.
- Mirrors the oracle `onlyKpi` filter: STRUCT and DIM entries of the
  mapping are dropped from the Metrics sidebar so counts match
  tree.html exactly (NR 487 cellules et pas 1 618, LTE 2 330 cellules
  et pas 3 674, QUARANTAINE 744, EN-DC branche vide puisque l'oracle
  n'y publie que des STRUCT/DIM). STRUCT/DIM leaves remain accessible
  via the Parameters tab and the raw `/metrics` response.
- Mapping JSON enriched with the oracle `k` field
  (STRUCT / DIM / KPI).
- SemVer front: **PATCH 1.133.4**; backend remains **0.123.1**.

## 1.133.3 (patch) — Metrics Tree full oracle view by default — 2026-11-02 (Agent BC5)

- `showUnavailable` default flipped from `false` to `true`: the Metrics
  sidebar now shows every oracle leaf on first render so the tree is
  a strict 1:1 copy of `tree.html`
  (sha `f4057ccc5332cebd329063287b23ab05343038ac78cfd902404fdf0801af2cda`),
  not a subset filtered by the current capture's observations. Cells
  the capture never observed stay rendered with the existing greyed-
  out appearance (`opacity-45` + `.status-unavailable` dot) and keep
  their `reason` tooltip; selectability, selectors, counts and proofs
  are untouched.
- The « Show unavailable » toggle is kept for symmetry; a user who
  prefers the compact view can still turn it off to hide the no_data
  leaves.
- Oracle discipline (established in 1.133.2) is preserved:
  `applyReferenceHierarchy` still relabels Metric and Cell leaves with
  the oracle `m` and `role` fields, and `mergeMetricCatalogTrees`
  still skips KPI measured entries whose root tech is in the oracle.
- SemVer front: **PATCH 1.133.3**; backend remains **0.123.1**.

## 1.133.2 (patch) — Metrics Tree 1:1 oracle alignment — 2026-11-02 (Agent BC5)

- Aligns the Metrics sidebar leaf display 1-to-1 with the certified
  reference `tree.html` (sha
  `f4057ccc5332cebd329063287b23ab05343038ac78cfd902404fdf0801af2cda`).
- `applyReferenceHierarchy` now uses the oracle `m` field as the Metric
  level label (e.g. `#Params/cell`, `#Serving cells`, `RSRP`, `RSRQ`,
  `PCI`) and the oracle `role` field as the cell leaf label
  (`PCell`, `SCell 1` … `SCell 6`, `SCG SCell 0`, `PSCell`,
  `Listed neighbour`, `Detected neighbour`, `Listed NR neighbour`,
  `Detected NR neighbour`, `Scanner NR neighbour`, `LTE cell type 3/4`).
  Backend-provided `node.label` (`RSRP (LTE) @ Serving` …) is no longer
  displayed at the leaf level — selectors, availability counts,
  selectable flag, proof and reason are preserved verbatim so Graph /
  Table / Map resolve the exact same backend series.
- `metrics-tree-reference.json` enriched with the oracle metric name
  (`m`), `raw_cell_type` and event (`e`) for every mapped leaf. Keys
  are unchanged (backend `node_id`) so no cache invalidation beyond
  the normal catalog_release sha rotation is required.
- Unmapped LTE / NR leaves reparented under « À étiqueter » now also
  use `cell_label` as display label (same oracle convention) instead
  of the verbose backend `label`.
- `mergeMetricCatalogTrees` stops reparenting measured KPI catalogue
  entries whose root technology is `LTE`, `NR`, `EN-DC` or
  `QUARANTAINE`. These project-level KPIs (`No cell scope`, `LTE CQI`,
  `LTE DL BLER` …) remain available in the dedicated KPI tab;
  removing them from the Metrics tab stops the pollution of the ref
  branches so the sidebar mirrors the oracle exactly. Measured techs
  that are not in the oracle (AGGREGATED KPIS, VOICE, …) still
  surface here under their own root — no selectable value is lost.
- Live verified on Test_6 capture `ikea_26Jun10_172354.2.nmf`:
  `LTE → Serving radio → Serving → RSRP → PCell (n=200, selectable)`,
  SCell 5 / SCell 6 (`n=0, no_data`), zero `No cell scope` leaf.
- Zero API change, zero RF value touched, zero new metric invented.
- SemVer front: **PATCH 1.133.2**; backend remains **0.123.1**.

## 1.133.1 (patch) — Metrics Tree first-view auto-expand — 2026-11-02 (Agent BC5)

- Fixes the Metrics tab reading as empty on first render: every visible
  Technology root (CAPTURE / LTE / NR / Shared / Other / QUARANTAINE /
  EN-DC — scoped by `availableTree`) now auto-expands on first data
  arrival. Categories, groups, metrics and leaves still expand on
  demand, so the catalogue stays responsive. Behaviour restored
  intentionally and scoped tighter than the historical pre-6277186
  auto-expand (which opened every category and became costly after the
  2.50.5 catalogue grew to 8 735 leaves).
- A root a user collapses manually stays collapsed on subsequent
  renders — the auto-expand only fires while the open set is empty, so
  user intent is never overridden.
- Zero API change, zero RF value touched, zero new metric invented;
  reference hierarchy transform, `applyReferenceHierarchy`, availability
  counts, selectable flags, proofs, filters (Show unavailable / Active
  only) and ⋮ Graph/Table/Map menu all unchanged.
- Regression test added to `metrics-catalog-v6.test.tsx`: asserts both
  LTE and NR tech roots render with `aria-expanded="true"` on first
  render and that an explicit collapse by the user is preserved.
- SemVer front: **PATCH 1.133.1**; backend remains **0.123.1**.

## 1.133.0 (minor) — Procedure incident Map layers (Map Failures) — 2026-11-02 (Agent BC5 North Star D)

- Adds four certified procedure incident Map layers on top of 1.132.0:
  RLF, HO Failure, Drops, SCG Failure. Layers are source-scoped on
  `(project_id, capture_id)`, read-only, and derived exclusively from the
  Procedure Engine evidence shipped in 0.123.0 / 1.132.0. Markers are
  rendered **only** when the backend returns a certified evidence record
  with GPS coordinates (`lat`, `lon`) and PROVEN/PROBABLE level ; no GPS
  is ever synthesised and no fake marker is drawn.
- The four layers are visible by default. Each layer's counter in the
  legend reflects the actual number of geo-located incidents returned
  by the back for the active capture ; a zero count renders an empty
  layer and shows « 0 » in the legend, never a fake marker.
- `ProcedureMap.tsx` now reads the geo-located incident bags from
  `/procedures/{project_id}/{capture_id}/incidents` via the new
  `procedure-map-layers.ts` client. Click on an incident marker opens
  the underlying procedure in the Procedure Explorer and bridges to
  Signaling View / Call Flow for the exact source event (unchanged
  navigation plumbing).
- `scripts/procedure-engine-evidence.mjs` extended to assert the four
  layer counts against the Test_6 and ikea.6 witness captures (used
  for Playwright certification).
- i18n keys added to both en.json and fr.json in the same commit.
- Zero RF value, zero decoder rule, zero API selector modified. Metrics
  Tree, Parameters UI, Templates, Header V2, Task Bar, Map Height,
  Serving Links, Graph/Table parity : all unchanged.
- SemVer front: **MINOR 1.133.0**.

## 1.132.0 (minor) — Real NMF capture time on Metrics Graphs — 2026-11-02 (Agent BC5 North Star)

- Integrates the BC5 Capture Time fix (`4f6bbf1`) onto the North Star main
  base `7a6199e` (prod 1.131.2). The Metrics Workspace main chart,
  scatter view and Chronogram now render the real NMF capture clock on
  the X axis instead of raw `t_rel_s` seconds, with tooltip triple
  Local / UTC / Capture at millisecond precision. `effectiveTimeAxisMode`
  - `timeMeta` propagated through the useMemo deps so the chart
    refreshes on mode change.
- Scatter view applies the same formatter when the X axis is implicit
  time; metric-vs-metric scatter keeps its own metric label.
- Chronogram accepts `timeAxisMode` + `timeMeta` props and formats each
  grid's X axis + tooltip identically.
- Restores the compact Local / UTC / Capture pill switcher above the
  metric cards and above the Chronogram, backed by the existing
  `bc3.metrics.timeAxisMode` localStorage preference. Pills disabled
  (not hidden) when the capture clock is unavailable; textual hint
  explains the fallback to Capture time.
- Backend contract unchanged (same `/metrics/analysis` and `/metrics/series`
  responses carry the clock metadata since back 0.76.3). Table and Table
  tooltip untouched (already showed real time).
- Audit artefact: `audit/bc5-graph-real-capture-time/before-after-output.txt`
  — Test_6, ikea.2, ikea.6 ticks and tooltips, midnight wrap, missing
  clock fallback, Superstream same-`t_rel_s` disambiguation via UTC.
- Rebased from the original 1.129.6 bump onto the current main
  (consolidation requires a minor bump, hence 1.132.0).
- SemVer front: **MINOR 1.132.0**.

## 1.131.2 (patch) — Compact Parameters layout — 2026-11-02 (Agent BC5)

- KPI Analytics → Parameters tab is now vertically compact: the whole
  « Informations techniques » section is wrapped in a top-level
  `<details>` **closed by default**, so the Graph + Values Table sit
  directly under the catalog without the technical block pushing the
  Map and other workspace panels below the fold.
- Each individual parameter card inside the Technical Information block
  is now also closed by default. The « Tout développer » / « Tout
  réduire » buttons semantics are inverted accordingly so the user can
  still expand all cards in one click. Values, occurrences, distinct
  counts and dominant value are unchanged ; only presentation.
- When the Technical Information panel is open and the viewport is
  ≥ 980 px, parameter cards are laid out on 2 columns to reduce the
  vertical footprint when several parameters are selected. Below
  980 px the single-column fallback is unchanged.
- Zero change to backend/API, zero change to RF values, aggregations,
  occurrences, selectable flags or API selectors. Zero change to the
  Parameters tree, Search, Show unavailable, Active only, scroll,
  Graph interactions, Values Table (sort/CSV/columns/search), Map,
  Workspace layout or any other KPI/Metrics tab.
- SemVer front: **PATCH 1.131.2**.

## 1.131.1 (patch) — Preserve the certified Metrics hierarchy — 2026-11-01 (BC1)

- Keeps the BC5 Technology → Category → Group → Metric → Cell hierarchy when
  calculated metrics are attached to the sidebar. The legacy cell-tree
  normalizer no longer reclassifies QUARANTAINE leaves from their old
  `technology` field or removes the QUARANTAINE root.
- Adds a regression test for a quarantined leaf whose legacy technology is LTE.
- SemVer front: **PATCH 1.131.1**; backend remains **0.122.0**.

## 1.131.0 (minor) — Map controls + Metrics cell catalogue + reference hierarchy — 2026-11-01 (BC1 RC + Agent BC5)

Consolidates the BC1 RC Metrics-and-Map candidate (1.130.0) with the Agent BC5
reference hierarchy transform (1.129.6). Zero backend change on top of
BC1 RC back `5fe5419` (0.122.0). Zero CSS, colour, typography, icon or
dimension modified.

- Carries forward from BC1 RC 1.130.0:
  - Metrics catalogue structured as Technology → Metric → Serving/Neighbour →
    Cell from backend enum metadata, capture/superstream-scoped availability.
  - 6 104 catalogue definitions + 90 certified relation leaves preserved;
    Graph and Table share the same selection + availability contract.
  - Leaf ⋮ menu is the only path to Graph / Table / Map panels; wide
    Measurements tables stay in their own horizontal scroller.
  - Six Map UI corrections, four persisted per-workspace heights, responsive
    MapLibre resize behaviour, centred workspace status bar.
- Adds the Agent BC5 reference-hierarchy transform (front-side pure):
  - Reparents 6 082 RF cell-scoped leaves of catalog_2.60.0 into the
    certified reference hierarchy published at tree.html sha256
    `f4057ccc5332cebd329063287b23ab05343038ac78cfd902404fdf0801af2cda`.
    Bijection : 6 077 match 1:1 on `(cleaned_name, event, cell_type, band)`;
    5 ambiguous cases resolved by the catalogue leaf's tech chain.
  - Exposes four technology roots: LTE (3 674), NR (1 618), EN-DC (72),
    QUARANTAINE (744 — labelled with a discrete « Review » text badge
    reusing the existing `.kpi-count` style; no new CSS). CAPTURE / Shared /
    Other are preserved under their original hierarchy; the 2 653 non-RF
    leaves keep their original parent chain unchanged. 26 reference entries
    without catalogue counterpart (SCells raw 10..13 CELLMEAS PCI/RSRP/RSRQ,
    SCG SCell 17 raw 117, 2 PHRATE) are flagged as coverage gaps of the
    catalogue, never invented.
  - All API selectors (`metric_id`, `selection`), availability counts (`n`),
    selectable flags, proof and reason are preserved verbatim on every
    reparented leaf; only `parent_id`, `order` and (for groups/categories)
    the display label change. Group labels bilingual via i18n keys
    `metrics.treeGroup.serving` / `.neighbour` / `.toLabel`,
    `metrics.treeCategory.uncategorized`, `metrics.quarantineBadge` —
    added to both en.json and fr.json in the same commit.
- SemVer front: **MINOR 1.131.0** (adds the reference-hierarchy structure
  on top of the Map controls + Metrics cell catalogue carried from
  1.130.0).

## 1.130.0 (minor) — Map controls and Metrics cell catalogue — 2026-11-01 (BC1 + BC4)

- Preserves every production 1.129.5 table/graph and map behaviour while
  integrating the Metrics catalogue and map-control candidates.
- Structures Metrics as Technology → Metric → Serving/Neighbour → Cell from
  backend enum metadata, with capture/superstream-scoped availability.
- Keeps all 6,104 catalogue definitions and the 90 certified relation leaves;
  Graph and Table use the same selection and availability contract.
- Requires the leaf ⋮ menu to create Graph, Table or Map panels and contains
  wide Measurements tables in their own horizontal scroller.
- Keeps the six Map UI corrections, four persisted per-workspace heights and
  responsive MapLibre resize behaviour from the server implementation.
- SemVer front: **MINOR 1.130.0**.
  \=======

## 1.129.6 (patch) — Real capture time on Metrics Graphs — 2026-11-01 (Agent BC5)

- Metrics Workspace and Chronogram now format every X-axis tick with the real
  NMF capture clock (local or UTC, derived from `nmf_start_at` + `origin_ts` +
  `utc_offset_min`); `t_rel_s` stays the numeric coordinate so zoom, brush and
  selection remain unchanged. Scatter view applies the same formatter when its
  X axis is implicit time; metric-vs-metric scatter keeps its own label.
- Tooltip on the main graph and on Chronogram now shows local, UTC and
  capture-relative time with millisecond precision via the existing
  `tooltipTriple` helper. No clock is invented when `#START` or `#UT` is
  missing — the display falls back to Capture time with an explicit badge.
- Restores the compact Local / UTC / Capture pill switcher above the metric
  cards and above the Chronogram, driven by the existing
  `bc3.metrics.timeAxisMode` localStorage preference; the Clock options are
  disabled when the capture clock is unavailable instead of being hidden.
- Backend contract unchanged (same `/metrics/analysis` and `/metrics/series`
  responses already carry the clock metadata since back 0.76.3). Table and
  Table tooltip are untouched (already showed real time).
- SemVer front: **PATCH 1.129.6** (now consolidated as part of **MINOR 1.132.0**).

## 1.129.5 (patch) — Table/graph separation, legend removal, grey GPS points — 2026-11-01 (BC4)

- Table and graphs never share the screen: ⋮ → Tableau hides the graph cards
  (nothing is deleted) and closing the table brings them back; ⋮ → Graphe or
  Histogramme closes the table instead.
- The ✕ on a map legend now removes that metric from the map completely —
  points and legend — with no "Reopen legend" leftover; the "Link styles"
  block is removed from all maps.
- The drive route shows as grey GPS points by default on KPI maps, listed as
  a single "GPS points" legend line; the "Drive RSRP" legend block is no
  longer shown by default. Serving line and blinking site are unchanged.
- The measurements table header gets a ⋮ menu (Export CSV plus column
  show/hide) and a ✕ that hides the table until a panel is added or removed.
- SemVer front: **PATCH 1.129.5**.

## 1.129.4 (patch) — BC4 MAP UI minor fixes — 2026-11-01 (BC4)

- Removes the floating Metrics button at the bottom of the KPI Analytics map
  (Metrics features elsewhere are untouched).
- Centres the bottom information bar (Sites, Cells, zoom, scale) horizontally
  on the map; the state dot stays at the right without overlap.
- Removes the floating "No proven GPS position" message and its container;
  GPS logic and data are unchanged.
- Aligns the Settings (⋯) rail button with the other map controls and adds a
  Map Height section (Compact 300 px, Default, Large 600 px, Extra Large
  800 px), applied immediately, persisted per workspace and restored on
  reopen, with the map canvas resized and its camera/layers/selection kept.
- Removes the floating "Zoom in to see cells" overlay; zoom thresholds and
  cell/sector/beam rendering conditions are unchanged.

## 1.130.0 (minor) — Map controls and Metrics cell catalogue — 2026-11-01 (BC1 + BC4)

- Removes the redundant floating Metrics, GPS-unavailable and zoom-hint overlays
  from KPI Analytics maps while centring the live Sites, Cells, zoom and scale bar.
- Harmonises the map settings control and adds Compact (300 px), Default, Large
  (600 px) and Extra Large (800 px) heights, persisted independently per Workspace.
- Keeps the MapLibre instance, camera, layers and selected point alive while a
  ResizeObserver recalculates the map immediately after height changes.
- Replaces the release catalogue's category/event presentation with the
  structured Technology → Metric → Cell hierarchy; cell roles come from the
  backend enum metadata and never from labels, storage indexes or PCI/ARFCN.
- Uses capture/superstream-scoped availability counts, keeps unavailable
  projections explicit, and consolidates measured and decoder metrics under
  the same search and bottom availability controls.
- Metric rows only expand/collapse. Graph, Table and Map creation remains in
  the cell leaf `⋮` menu so a catalogue click cannot create a panel by accident.
- Adds the certified Technology → Metric → Serving/Neighbour → Cell level for
  RF metrics while preserving the direct Metric → Cell layout elsewhere.
- Uses backend `cell_relation` metadata derived from event/system/raw cell enum,
  never display text, PCI/EARFCN or occurrence indexes.
- SemVer front: **MINOR 1.130.0**.

## 1.129.4 (patch) — Metrics catalogue sidebar and table overflow — 2026-11-01 (BC1 + BC4)

- Keeps the Metrics search fixed at the top while only the catalogue tree
  scrolls; Show unavailable, Active only and the catalogue/decoder footer stay
  visible at the bottom, including the 760 px responsive layout.
- Hides aggregate and calculated KPI branches from the Metrics presentation
  using structured catalogue fields, without deleting definitions or changing
  saved metric selections, workspaces, graphs, tables or maps.
- Makes the Metrics catalogue leaf label inert so only its ⋮ menu can add a
  Graph, Table or Map, without changing category expansion or existing panels.
- Keeps wide Measurements tables inside their panel with a dedicated horizontal
  scrollbar, natural readable column widths and a shared header/body table.
- SemVer front: **PATCH 1.129.4**.

## 1.129.3 (patch) — Lovable legend controls reconciliation — 2026-11-01 (BC4)

- Merges the restored Lovable history with a regular merge, preserving both
  histories without rebase, squash or force-push.
- Adds shared visibility, close and reopen controls to KPI map legends while
  retaining drive RSRP layers, per-class filters and existing map state.
- SemVer front: **PATCH 1.129.3**.

## 1.129.2 (patch) — KPI Header V2 compact toolbar — 2026-11-01 (BC1)

- Restores the original one-row KPI toolbar chrome and mandatory Technology,
  Operator, Stream/Capture, Templates, Events, Reset, Apply order without
  removing any Header V2 feature.
- Keeps detected technology availability, multi-operator colour badges and
  capture/Superstream hierarchy while wrapping safely on narrow viewports.
- SemVer front: **PATCH 1.129.2**.

## 1.129.1 (patch) — Measurements table states — 2026-11-01 (BC1)

- Makes the measurements-table loading state explicit and visibly animated,
  including during rapid metric changes, then removes it when the request ends.
- Replaces the empty full-height table and backend projection instructions with
  a compact user-facing empty state; API failures retain the Retry action.
- SemVer front: **PATCH 1.129.1**.

## 1.129.0 (minor) — KPI Header V2 and Workspace Templates — 2026-11-01 (BC4)

- Replaces the KPI Analytics upper filter bar with the compact normative
  Stream/Capture, Technology, Operator, Templates, Events, Reset and Apply
  sequence; source dimensions come only from the selected capture members.
- Adds capture/Superstream source selection with canonical member ordering and
  separate per-capture analytical rendering, preserving `(project_id,
capture_id, seq)` provenance without timestamp fusion.
- Events can be hidden without unmounting analytical panels; timeline state is
  retained and the recovered vertical space is resized immediately.
- Adds durable Workspace Template create/list/read/apply/update/rename/delete
  UI, dirty-workspace confirmation, preview, unavailable-metric reporting and
  active-workspace-only restoration of panels, layout, table, graph and map
  presentation settings.
- SemVer front: **MINOR 1.129.0**.

## 1.128.1 (patch) — Frontend RC2 reconciliation — 2026-11-01 (BC4)

- Reconciles the RC2 Superstream analysis-scope navigation with the production
  1.126.14 KPI, Map Serving, Task Bar and workspace implementation.
- Keeps the production map legend labels and single selected serving-link
  contract; no GitHub-only visual change is imported implicitly.
- KPI Metrics reuses its already-loaded `/metrics/map` payload for points,
  popup and serving link instead of mounting a second drive-data requester.
- SemVer front: **PATCH 1.128.1**.

## 1.128.0 (minor) — Superstream SS-03 analysis scope preparation — 2026-10-31 (BC4)

- Adds the shared capture/Superstream `AnalysisScope`, project-and-scope
  isolated React Query keys and typed resolver client.
- Superstream actions prepare navigation to Signaling, Metrics and Map with an
  explicit project, scope id and revision. The three analytical engines remain
  unchanged until their dedicated integration lots.
- Existing single-capture search parameters remain compatible.
- SemVer front: **MINOR 1.128.0**.

## 1.127.0 (minor) — Superstream SS-02 frontend management — 2026-10-31 (BC4)

- Project management reuses the existing Superstream dialog and tree with
  capture-level selection, search and explicit ordered membership.
- Create, rename, member replacement and delete now use the SS-01
  `captureIds`/`revision` contract and send `If-Match` on every existing-row
  mutation. HTTP 409/428 receive explicit recovery messages.
- Shared/public projects remain readable while mutation controls are owner-only.
  Signaling, KPI, Map and NMF decoding are unchanged.
- SemVer front: **MINOR 1.127.0**.

## 1.126.16 (patch) — KPI Analytics audit blockers — 2026-10-31 (BC4)

- La navigation Projet → KPI conserve le contrat de recherche typé livré par
  la baseline `598b091`; le typecheck complet est de nouveau vert.
- Le mock Users applique réellement la politique de mot de passe et sa
  confirmation sans persister le secret.
- Overview rejette les identifiants opérateur synthétiques réservés aux tests,
  tout en conservant les opérateurs/PLMN réels non catalogués.
- Les captures Metrics legacy restent validables : `analytics_tab` et la
  pagination absents sont normalisés avant un schéma de sortie strict.
- SemVer front : **PATCH 1.126.16**.

## 1.126.15 (patch) — KPI Analytics audit et restauration des panneaux — 2026-10-31 (BC4)

- Map, Timeline et sidebar recalculent leur géométrie après réactivation ; les
  préférences de visualisation, layout et sidebar sont restaurées par workspace.
- Le tableau Measurements devient un panneau indépendant des cartes Graph/Map :
  ajout et fermeture ciblés, requête active après restauration, position pleine
  largeur sous les graphes, états Loading/Empty/Error compacts. Le bouton et le
  panneau décoratif « Fiche capture » sont retirés sans supprimer de colonnes.
- La carte reste montée pendant le chargement des mesures ; légende dynamique,
  réglages, fermeture, clic extérieur, z-index et responsive sont corrigés.
- Les liens serving probables retrouvent leur pointillé contractuel ; les liens
  prouvés restent continus et la sélection unique `0 → 1 → remplacement → 0` est préservée.
- Aucun endpoint, formule RF, valeur, décodeur ou contrat analytique n'est modifié.
- SemVer front : **PATCH 1.126.15**.

## 1.126.15 (patch) — BC4-FRONT 2026-11-01 — colonnes métriques Signaling, panneau Paramètres RF, compteur retiré (Agent BC4)

- **Colonnes métriques dans le tableau Signaling** : le popup « Afficher et
  ordonner les colonnes » gagne un bouton « Ajouter une métrique » qui ouvre
  le catalogue ; chaque métrique cochée devient une colonne affichant la
  dernière mesure réelle à l'instant du message (jamais interpolée), avec
  l'unité dans le titre ; colonnes déplaçables, masquables, supprimables et
  mémorisées avec le reste de la configuration.
- **Panneau Paramètres RF restauré** : l'onglet « Paramètres RF » revient
  dans le panneau de gauche de la carte ; au clic sur un point, il affiche
  les informations radio, la cellule serving (distance, azimut, badge de
  confiance), les mesures RF et la métrique affichée sur la carte, sans
  jamais inventer de valeur (N/D quand le serveur ne fournit pas).
- **Barre des messages allégée** : le compteur « N messages » au-dessus du
  tableau Signaling est supprimé ; les icônes Colonnes, Export CSV et Effacer
  restent en place.

## 1.126.14 (patch) — BC4-FRONT 2026-10-31 — carte KPI alignée sur Signaling, légende interactive, sélection fidèle (Agent BC4)

- **Légende en haut de carte** : la légende flottante passe du bas en haut ;
  Technology (5G NR / 4G LTE), Bands et Symbols (Site / Cell sector) sont des
  boutons on/off qui désactivent la couche correspondante, même look, élément
  éteint translucide et barré ; la légende et la sidebar pilotent les mêmes
  réglages.
- **Faisceaux** : Beam size reste réglable de 0 à 100 % mais son effet est
  multiplié par 5 (100 % = 10× le rayon d'origine).
- **Serving** : la ligne vers la cellule serving est toujours en trait plein ;
  le site serving clignote (cercle pulsé) quand un point est sélectionné.
- **Carte KPI Analytics alignée sur Signaling View** : tout le haut de carte
  (titre, unité, sélecteur Capture) est supprimé, la carte prend toute la
  place quand elle est seule, le menu ⋮ reste en haut à droite.
- **Points séparés et colorés** : le groupement en bulles numérotées est
  retiré, chaque mesure s'affiche comme un point distinct à la couleur exacte
  de sa tranche de légende ; l'échelle va du vert (valeur basse) au rouge
  (valeur haute) et les points du trajet ne recouvrent plus la métrique.
- **Sidebar en onglets** : « Calques » et « Légende » séparés ; tranches
  cliquables pour cacher/afficher, nombre de couleurs réglable de 2 à 8,
  couleur éditable par tranche, réinitialisation possible, choix mémorisés.
- **Nettoyage** : la fiche popup des points KPI (métrique, valeur, capture) et
  le panneau « Drive RSRP » sont retirés des cartes KPI et Signaling, la
  couche restant active.
- **Sélection fidèle** : le point cliqué ne change ni de taille ni de couleur ;
  la sélection se signale par un anneau creux clignotant dans la couleur du
  point lui-même, jamais en bleu.
- **Signaling View** : boutons ON/OFF « Signaling View » (messages + payload)
  et « Metric » (section de métriques en bas de page, désactivée par défaut).
- **Glisser-déposer** : une métrique du catalogue se dépose sur la carte
  existante en une couche ajoutée, sans créer de tableau ; légende, couleurs,
  ON/OFF et retrait disponibles, choix mémorisés.
- SemVer front : **PATCH 1.126.14**.

## 1.126.13 (patch) — BC4-FRONT 2026-10-31 — refonte carte MAP UI V1, point actif et curseur (Agent BC4)

- **MAP UI V1** : sidebar repliable en rail d'icônes (Calques, Filtres,
  Légende, Recherche), barre du haut compacte (Sites/Cells, 4G/5G/LTE,
  Bandes, recherche — sélecteur Operator retiré, le filtre reste dans la
  sidebar), légende flottante en bas à gauche, contrôles droits réunis en une
  seule barre verticale (le menu « Outils » dupliqué en bas est supprimé).
- **Fiche du point sélectionné** : le grand popup horizontal est remplacé par
  une carte verticale compacte en bas à droite (Radio, Serving avec distance
  UE↔site, Anchor si existant), réductible et fermable, sans valeur inventée.
- **Point actif** : le point cliqué s'agrandit et clignote ; réglage
  « Taille des métriques » (0–100 %) ajouté à côté de Beam size et
  Colour intensity, persisté et partagé entre couches.
- **Curseur** : le curseur « main » par défaut de MapLibre est remplacé par
  le pointeur standard sur toutes les cartes, y compris pendant le déplacement.
- SemVer front : **PATCH 1.126.13**.

## 1.126.12 (patch) — restauration Task Bar Signaling — 2026-10-31 (BC1)

- La Timeline consomme désormais les intervalles légers `task_events` de
  l'overview et conserve les barres HTTP DL/UL sur la capture entière. Au
  zoom, les détails remplacent les doublons par identifiant sans déplacer la
  barre, le curseur ou la fenêtre temporelle.
- Aucun changement de mise en page : le composant ECharts, ses couleurs,
  libellés, durées, zoom, scroll et sélection existants sont conservés.

## 1.126.12 (patch) — BC4-FRONT 2026-10-31 — lien serving sélectionné sur KPI Analytics (Agent BC4)

- La carte métrique de KPI Analytics s'ouvre sans trait. Un clic sur un point
  affiche uniquement sa liaison serving justifiée par l'API ; un autre point
  remplace le trait et un second clic sur le même point le masque.
- La sélection est liée à `project_id + capture_id + seq`, nettoyée avec le
  contexte et le popup. Les styles `proven` plein / `probable` pointillé, les
  contrôles et les données déjà chargées sont conservés, sans appel API ajouté.
- SemVer front : **PATCH 1.126.12**.

## 1.126.11 (patch) — BC4-FRONT 2026-10-31 — lien serving du point actif uniquement (Agent BC4)

- Map et Signaling n'affichent plus aucune liaison serving à l'ouverture.
  Un clic sur un point publie au maximum sa seule liaison serving ; un autre
  point la remplace et un second clic sur le même point la masque.
- La sélection utilise l'identité complète `project_id + capture_id + seq` et
  est nettoyée au changement de projet, capture ou workspace. Le popup et les
  preuves `proven` (plein) / `probable` (pointillé) sont conservés sans nouvel
  appel API.
- SemVer front : **PATCH 1.126.11**.

## 1.126.10 (patch) — BC4-FRONT 2026-10-31 — priorité visuelle des liens serving (Agent BC4)

- `DriveRsrpLayer`, partagé par Map et Signaling, peint désormais les liens
  serving dans deux couches dédiées (plein prouvé, pointillé probable), après
  les couches voisines et ancre NR. Une association voisine portant exactement
  la même géométrie ne peut donc plus masquer le trait serving.
- Aucun lien n'est ajouté, supprimé ou reclassé : la source GeoJSON, les trois
  interrupteurs et les couleurs existantes sont conservés.
- SemVer front : **PATCH 1.126.10**.

## 1.126.9 (patch) — BC4-FRONT 2026-10-31 — liens point → cellule visibles (Agent BC4)

- Le contrat front conserve les 4 435 candidats `probable_serving_*` publiés
  par le back 0.118.1 : ils restent pointillés et ne sont jamais promus en
  association `proven`.
- Map et Signaling utilisent désormais le même endpoint lean `/metrics/map`
  que KPI ; `/metrics/table` reste un repli pour les anciens décodages sans
  point cartographique.
- Les trois cartes partagent des liens plus contrastés dès l'ouverture
  (cyan/ambre/magenta, 2,75 px, opacité 0,9). Le clic renforce uniquement les
  lignes du point sélectionné ; serving, voisines et NR restent activés par
  défaut avec trois interrupteurs indépendants.
- Preuves publiques et jetables :
  `audit/bc4-serving-links-visible/REPORT.md`.
- SemVer front : **PATCH 1.126.9**.

## 1.126.8 (patch) — BC4-FRONT 2026-10-31 — intégration github/Lovable, version serveur prioritaire en cas de conflit (BC3)

Réconciliation `main` local (1.126.7) ↔ `github/main` divergent via
`git merge -X ours github/main`. Les 7 commits Lovable (gpt-engineer-app
bot) intégrés : `cb4ee92 Relancé tunnel BC4`, `f653578 Changes`,
`989e732 Corrigé les erreurs de build`, `d4064e4 d6462f162390...`,
`56dbb82`, `847f529`, `176999e`.

**Baseline typecheck pré-merge** : 19 erreurs TS2769/TS7053/TS2339
sur `OPERATOR_COLORS`/`OP_VAR`/`metric-map-view.test` + `vite.config.ts`
`compressPublicAssets`. **Post-merge** : **0 erreur** (gain net des
fixes build de Lovable).

**Fichiers modifiés par le merge** (12, aucun conflit manuel) :

- `src/features/assistant/AssistantMap.tsx` : `Record<Operator, string>` →
  `Record<string, string>` + cast `p.operator as Operator`.
- `src/features/kpi/MetricGraphCard.tsx` : `import.meta.env.X` → `env["X"]`.
- `src/features/kpi/MetricsWorkspace.tsx` : `captureId ?? null` dans
  queryKey + cast `mapQuery.data as MetricMapData | undefined`.
- `src/lib/api/client.ts` : `Operator` → `string` (schéma + type) sur
  `byOperator.operator` ; le serveur accepte désormais tout nom
  d'opérateur (plus de restriction à Orange/SFR/Bouygues/Free).
- `src/lib/api/dict-v2.ts` : cast du schéma DictTree.
- `src/lib/api/dictionary.ts` : cast `dims` pour `observationsFor`.
- `src/lib/api/fixtures.ts` : `OP_BIAS` typé `Record<string, number>`
  avec fallback `?? 1` ; casts `Tech`/`Service`.
- `src/mocks/assistant.ts` : cast `p.operator as Operator`.
- `src/routes/_app.overview.tsx` : casts `o.op as Operator` pour
  l'indexation de `OP_VAR`/`OP_DOT` + typage explicite de la série.
- `src/test/metric-map-view.test.tsx` : casts `as any` sur map_points.
- `vite.config.ts` : import `loadEnv` + fallback env + **BC3 restaure
  `nitro.compressPublicAssets` avec `@ts-expect-error`** (Lovable
  l'avait retiré ; Nitro l'accepte au runtime, prod génère bien
  `.gz`+`.br` dans `.output/public/assets/`).
- `.env` : réalignement URLs locales (dev Lovable), aucune incidence
  sur l'image Docker prod (Dockerfile.v2 hardcode `/api` + `http://api:8000`).

**Vérifications post-merge** :

- `bun run typecheck` : 0 erreur ✓
- `bun run build` : EXIT=0 ✓, `.output/public/assets/*.gz` + `*.br`
  générés ✓ (compression prod préservée).
- G55 (`src/test/G55-front-contract.test.ts`) : échec **pré-existant**
  (`z.enum` TypeError), identique pré- et post-merge → non régressif.

- SemVer front : **PATCH 1.126.8**.

## 1.126.7 (patch) — BC4-FRONT 2026-10-31 — tolère les imports legacy dans Historique (BC3)

Comble l'écart révélé par le déploiement 1.126.6 + back 0.117.3 : les
anciens `reference_import` (format legacy pré-0.117.2) sont renvoyés
par le back avec `report = null`. Le code d'affichage de l'historique
faisait `i.report.bands_unmapped` sans guard → TypeError → table ne
rendait pas → UI restait sur « Chargement… » indéfiniment.

- `CellularReferencePanel.tsx:150` : guard `i.report ?` sur
  `bands_unmapped` et affichage d'un badge « legacy » pour les lignes
  à report null.
- SemVer front : **PATCH 1.126.7**.

## 1.126.6 (patch) — BC4-FRONT 2026-10-31 — upload du référentiel cellulaire fiable (Agent BC1, numérotation BC3)

Merge `bc1/cell-ref-upload-proxy` (`aa467d4` + `2691bc4`). Résout le
blocage côté proxy Nitro sur les gros CSV (~134 MiB) et le suivi
asynchrone côté UI du job back 0.117.2.

- `src/server.ts` : le proxy Nitro transmet le multipart en flux et
  porte à une heure son délai d'envoi, uniquement pour les deux routes
  du référentiel (`POST /settings/cell-ref/upload` + `GET /settings/
cell-ref/jobs/{job_id}`) ; la limite API reste fixée à 256 Mio.
- `CellularReferencePanel.tsx` reçoit immédiatement l'identifiant du
  job asynchrone, suit son état (`sending` → `processing` → `completed`
  ou `failed`) jusqu'au résultat puis recharge l'historique des imports.
- Une coupure du proxy renvoie une erreur 504 structurée et lisible
  dans l'interface. La progression distingue l'envoi du traitement
  serveur ; l'historique et le résumé sont rechargés avant de déclarer
  l'import terminé.
- `src/lib/upstream-unavailable.ts` + `src/lib/api/reference-schemas.ts`
  - `src/lib/api/reference.ts` ajoutent le typage du job et l'erreur
    structurée.
- Preuves jetables :
  `audit/bc1-cell-ref-upload/e2e.spec.cjs` (processing visible,
  history completed, forced cutoff error).
- SemVer front : **PATCH 1.126.6**.

## 1.126.5 (patch) — BC4-FRONT 2026-10-31 — fiche des points et liens radio (Agent BC4, numérotation BC3)

Merge `bc4/map-point-popup` (`95cef18`). Les trois cartes (Map,
Signaling, KPI Metrics) partagent désormais la même fiche de point et
une mise en forme deux-styles pour les liens radio.

- Fiche unique : heure de capture, valeur/unité, cellule serving,
  PCI/EARFCN/distance, voisines mesurées et ancre NR quand l'API les
  fournit.
- Le clic renforce uniquement les liens appartenant au point
  sélectionné. Serving, voisines et ancre NR gardent trois couleurs et
  trois interrupteurs indépendants sur les trois cartes.
- Deux styles de liens : trait plein pour `proven`, pointillés pour
  `probable`. La légende décrit les deux styles ; aucun lien absent de
  la réponse API n'est inventé.
- Schéma front compatible avec le contrat `link_method/confidence`
  (back 0.117.0 + patch 0.117.1 ) et avec les preuves radio détaillées
  existantes.
- Preuve jetable :
  `BC4_FRONT_BASE=http://127.0.0.1:9183 node scripts/map_point_popup_evidence.mjs`.
- SemVer front : **PATCH 1.126.5**.

## 1.126.4 (patch) — BC4-FRONT 2026-10-30 — valeurs initiales + cadrage sur parcours capture (Agent BC4, numérotation BC3)

Merge `bc4/map-defaults` (`269ef56`). Finalise l'ergonomie carte en
reposant sur ma correction `1.126.3` : cellules visibles **sans action
utilisateur**, cadrage automatique sur le parcours GPS, bandeau filtres
sans chevauchement.

- Cellules actives par défaut sur Map, Signaling et KPI Analytics ;
  un choix utilisateur explicite reste mémorisé et partagé par les
  cartes.
- Trois cartes cadrent le parcours GPS de la capture sélectionnée avec
  marge, ou le centre du projet sans capture. La barre commune propose
  désormais « Centrer sur le parcours ».
- `SitesLayer.tsx:34` : `MAP_INITIAL_ZOOM=11`, `CELLS_VISIBLE_ZOOM=11`
  (vs 13/13 en 1.126.3). Les parcours tiennent typiquement à Z11-12
  une fois le panneau Layers déduit des marges workspace ; le cap API
  `MAX_VIEWPORT_FEATURES=2000` protège les frames larges. Remplace mon
  seuil 13 qui ouvrait zoomé hors zone capture.
- Le bandeau des filtres KPI reste sous la navigation aux largeurs
  usuelles (1440, 1920 px).
- Pendant chargement/reconnexion, les catalogues KPI/Metrics affichent
  un état dédié (plus de compteurs à zéro trompeurs).
- Preuves jetables :
  `BC4_FRONT_BASE=http://127.0.0.1:9183 node scripts/map_defaults_evidence.mjs`.
- SemVer front : **PATCH 1.126.4**.

## 1.126.3 (patch) — BC4-FRONT 2026-10-30 — cellules visibles dès ouverture + overlay « Zoomez pour voir » (BC3)

Les cartes s'ouvraient à `zoom=11`, sous le seuil `CELLS_VISIBLE_ZOOM=13`.
Même avec `cellsEnabled=true` par défaut, aucune requête `/sites?zoom=15`
n'était émise, donc aucune cellule ne s'affichait sans action utilisateur.
Codex67 ne voyait rien et attribuait l'écart à un défaut du nouveau
référentiel (cf. tour 22:50Z où le réimport 0.115.1 avait pourtant
rendu 26 399 cellules exploitables).

- `src/features/kpi/SitesLayer.tsx:34` : `MAP_INITIAL_ZOOM` remonté de
  **11 → 13**. Les cartes ouvrent désormais directement au seuil où
  `/sites?zoom=15` renvoie des cellules individuelles. L'utilisateur
  zoome en 1-2 clics vers 15 pour voir les secteurs détaillés.
- `src/features/map/MapWorkspacePage.tsx:32` : la prop `zoom={11}`
  hardcodée est retirée, laisse `MAP_INITIAL_ZOOM` s'appliquer.
- `src/features/kpi/NetworkMapChrome.tsx:293-302` : overlay centré
  « Zoomez pour voir les cellules » (fr) / « Zoom in to see cells » (en)
  visible dès que `cellsEnabled && !cellsAvailable`. Plus discret
  qu'un modal, pas en tooltip. Clé i18n `mapSites.zoomToSeeCells`.
- `DEFAULT_STATE.cellsEnabled = true` (SitesLayerControls.tsx:32) reste
  inchangé — la case était déjà cochée par défaut, seul le zoom
  initial empêchait le rendu.
- SemVer front : **PATCH 1.126.3**.

## 1.126.2 (patch) — BC4-FRONT 2026-10-30 — carte KPI en un seul appel `/metrics/map` (Agent BC4, numérotation BC3)

Merge `bc4/kpi-map-single-call` (`837174b`). Consomme la route lean
back `0.115.0` depuis la carte KPI.

- La carte KPI charge désormais tous ses points via la route légère
  `GET /projects/{pid}/metrics/map`, en **un seul appel partagé entre
  les panneaux**, au lieu d'une sonde suivie de cinq pages parallèles
  `/metrics/table`.
- Le fond cartographique reste indépendant du chargement des mesures ;
  le contrat des 4 935 points, des cellules servantes et des liens
  radio est inchangé.
- SemVer front : **PATCH 1.126.2**.

## 1.126.1 (patch) — BC4-FRONT 2026-10-30 — Parameters alignés + catalogue KPI restauré (Agent BC4, numérotation BC3)

Merge `bc4/parameters-kpi-fix` (`209bf4a`). Fix alignement opérateurs
dans le tableau Parameters + catalogue KPI restauré (recherche vide).

- KPI Analytics aligne les en-têtes opérateurs du tableau Parameters
  sur leurs valeurs et compacte chaque famille/paramètre sur une seule
  ligne tronquée avec infobulle. RRC Dictionary garde son rendu.
- Le catalogue KPI affiche séparément le nombre de feuilles
  disponibles et le nombre sélectionné ; une recherche vide conserve
  toutes les feuilles classées `analytics_tab=kpi` par l'API.
- Les requêtes `/metrics/series` et `/metrics/table` n'émettent plus
  deux occurrences de `capture_id`. La sonde console distingue les
  avertissements WebGL applicatifs de ceux provoqués par la capture
  d'écran Chromium.
- SemVer front : **PATCH 1.126.1**.

## 1.126.0 (minor) — BC4-FRONT 2026-10-30 — cartes KPI / Map / Signaling partagées (Agent BC4, numérotation BC3)

Merge `bc4/kpi-shared-map` (`b342b2d` + `a5ae32a`, rebasé sur 1.125.0).
Chrome cartographique unifié entre KPI Analytics, Map et Signaling.

- La carte d'une métrique KPI utilise désormais `KpiMapOSM` en mode
  `workspace` et sa `NetworkMapChrome`, exactement comme les pages Map
  et Signaling : sites, cellules, filtres radio, recherche et outils
  cartographiques restent une chrome commune ; seules les couches
  métier diffèrent.
- Fond, cellules et outils se montent **sans attendre `/metrics`** ;
  les points ont un état de chargement animé et une erreur réessayable
  superposés à la carte déjà utilisable.
- La requête des 4 935 points utilise le chemin CELLMEAS lean
  (`table_only=true`) : une sonde légère fixe la pagination, puis au
  plus cinq pages équilibrées sont chargées en parallèle et injectées
  dans MapLibre. Les sites/cellules restent chargés uniquement par la
  bbox visible avec un plafond front explicite de 2 000 entités par
  requête.
- Légende : palette et taille de points mémorisées par panneau +
  trois liens activables séparément (cellule servante, voisines, ancre
  NR). Aucun lien inventé : géométrie et provenance API requises.
- Compatibilité `serving_*` existante. Le contrat exact
  `neighbour_links[]` / `nr_anchor_link` du back 0.114.0 (`bc1/map-cell-links`)
  est préparé avec trois couleurs distinctes.
- SemVer front : **MINOR 1.126.0**.

## 1.125.0 (minor) — BC4-FRONT 2026-10-30 — KPI Analytics : panneau Metrics unifié (Agent BC4, numérotation BC3)

Merge `bc4/metrics-unified-panel` (`e540ea5`). Un seul panneau pour
l'onglet Metrics.

- Les métriques mesurées de `/kpi/catalog` et les feuilles du catalogue
  sont réunies dans un seul panneau défilant, avec une seule recherche
  commune.
- Le compteur de l'onglet reflète les feuilles sélectionnables
  affichées ; l'en-tête affiche le nombre total de sélections.
  `Afficher les non disponibles` et `Actifs uniquement` restent sous la
  recherche.
- Onglets Parameters et KPI conservent leur contenu existant ; un
  workspace neuf reste sans sélection KPI.
- SemVer front : **MINOR 1.125.0**.

## 1.124.2 (patch) — BC4-FRONT 2026-10-30 — Frise Signaling progressive (Agent BC1, numérotation BC3)

Compagnon front du back `0.114.1`.

- La frise affiche d'abord l'ensemble de la capture via `/signaling/
timeline?bucket_s=10` ; les événements détaillés ne sont chargés
  qu'après zoom ou déplacement vers une fenêtre plus étroite.
- Les états RRC/UE proviennent de la même vue d'ensemble ; les séries
  radio détaillées restent bornées à la fenêtre lorsque ses seq sont
  connus.
- SemVer front : **PATCH 1.124.2**.

## 1.124.1 (patch) — BC4-FRONT 2026-10-30 — Signaling front contracts : Drive RSRP + frise RRC/UE State (Agent BC1, numérotation BC3)

Merge `bc1/signaling-front-contract` (`1c1fa54`). Correctif des deux
régressions UI signalées cet après-midi (Drive RSRP « No measurement »

- frise RRC State « Unknown » après ~270 s).

* Drive RSRP consomme désormais le sélecteur sémantique LTE Serving et
  reconnaît les sélecteurs courants `cell_rsrp@lte-type-N` ainsi que
  les identités physiques `!ARFCN:PCI` (livrées en back 0.112.0).
* Les fenêtres d'events RF suivent le curseur capture-local
  `next_seq` jusqu'à ce que le serveur renvoie `truncated=false` ;
  les tracks RRC_STATE / UE_STATE sont résolus depuis `attrs.track`
  même quand leur `lane` canonique est `connexion`.
* Nouveau test de contrat **G55** verrouille les sélecteurs mesurés
  sur Test_6, le contrat state-track et la pagination progressive
  RF-window.
* SemVer front : **PATCH 1.124.1**.

## 1.124.0 (minor) — BC4-FRONT 2026-10-30 — KPI Analytics : panneau carte métrique (Agent BC4, numérotation BC3)

Merge `bc4/kpi-map-panel` (`276e068`, rebasé sur 1.123.1). Carte
métrique en pleine surface sans titre.

- Une carte seule occupe toute la surface disponible du workspace,
  sous le bandeau Events, sans en-tête ni cadre intermédiaire.
- La légende embarque le libellé de la métrique, son unité et son
  échelle de couleurs ; chaque mesure géolocalisée est rendue
  individuellement selon sa valeur, sans cluster ni bulle de comptage.
- Le menu `…` est superposé à la carte et propose `Paramètres`
  (réservé) et `Fermer`. Les sites restent une couche séparée.
- SemVer front : **MINOR 1.124.0**.

## 1.123.1 (patch) — BC4-FRONT 2026-10-30 — KPI Analytics regressions : tableau mesures + loaders (Agent BC1, numérotation BC3)

Compagnon front du back `0.113.1`.

- `MetricsWorkspace` restaure le contrat `data-pane` : le CSS table
  pleine ligne s'applique à nouveau après les merges unified-workspace.
  Fixture 25 lignes / 4 935 total verrouille les rows rendues.
- Spinners KPI + barres de progression du tableau mesures restent
  animés (ralenti) sous `prefers-reduced-motion` au lieu d'être gelés
  par l'override d'animation globale.
- SemVer front : **PATCH 1.123.1**.

## 1.123.0 (minor) — BC4-FRONT 2026-10-30 — voisines Metrics par cellule radio réelle (Agent BC4, numérotation BC3)

Compagnon front du back `0.112.0`.

- Les feuilles voisines servies par le back s'ouvrent avec leur sélection
  `(system, ARFCN, PCI)` dans le workspace actif, sans changement de design.
- Le suffixe technique `!ARFCN:PCI` n'est jamais rendu comme badge cellule ;
  l'arbre et le titre de carte montrent uniquement l'identité radio lisible.
- SemVer front : **MINOR 1.123.0**.

## 1.122.0 (minor) — BC4-FRONT 2026-10-30 — écran « Changer mon mot de passe » (Agent BC1, numérotation BC3)

Compagnon front du back `0.111.0`.

- Entrée « Changer mon mot de passe » dans le menu du compte (AppShell).
- Nouvelle route `_app.change-password.tsx` : formulaire ancien + nouveau
  mot de passe, POST `/auth/change-password`, affichage du nouveau token
  renvoyé.
- Redirection forcée vers l'écran si `user.must_change_password === true`
  à la connexion.
- SemVer front : **MINOR 1.122.0** (nouvel écran + nouveau parcours
  d'auth, contrat Zod `PublicUser.must_change_password` ajouté).

## 1.121.0 (minor) — BC4-FRONT 2026-10-30 — Metrics : feuilles disponibles par défaut (Agent BC4, numérotation BC3)

Compagnon front du back `0.108.0` + catalogue `2.59.0`.

- L'onglet Metrics masque par défaut les feuilles dont `selectable=false`
  et conserve seulement leurs ancêtres utiles ; aucun code ni libellé
  n'est utilisé comme règle de disponibilité côté front.
- Interrupteur « Afficher les non disponibles » restaure ces feuilles
  avec le rendu grisé et la raison déjà servis par le back.
- Le compteur visible de l'onglet Metrics compte les feuilles
  sélectionnables de la réponse projet (`Metrics · N`).
- SemVer front : **MINOR 1.121.0**.

## 1.120.2 (patch) — BC4-FRONT 2026-10-30 — Parameters KPI Analytics : zod accepte `origin.messages` absent (BC3)

L'onglet Parameters restait sur « Chargement… » parce que la réponse
`/dict/v2/tree?view=catalog` contient des origins `network_config`
sans clé `messages` (seulement `categories`). Le schéma Zod rejetait
toute la réponse → `parameterCatalogQ.data` restait `undefined`.

- `DictOriginBucketSchema.messages` : `.default([])` au lieu de requis.
  Les origins `network_config` reçoivent une liste vide côté client, les
  autres (`ue_capability`, `ue_report`) restent inchangées. Pas de
  rupture pour RRC Dictionary (même parsing, mêmes données).
- Pas de changement côté code consommateur (TreePanel, parameter-identity,
  catalog-model) — tous itèrent `o.messages` qui est désormais toujours
  un tableau après Zod.
- SemVer : **PATCH** (fix contrat de validation côté client).

## 1.120.1 (patch) — BC4-FRONT 2026-10-30 — Parameters KPI Analytics : masque groupBy + empty prompt (BC3)

- `ValueExplorer` accepte deux nouvelles props optionnelles `hideGroupBy`
  et `hideEmptyPrompt`. Appliquées dans `KpiWorkspace` sur l'onglet
  Parameters : plus de segmenté `Opérateur | Bande | Les deux` ni de
  message « Cochez un paramètre … » dans ce contexte.
- RRC Dictionary (`DictV2Page`) inchangé : les deux éléments restent
  présents (défauts `false`).
- SemVer : **PATCH** (feature flag en option, aucun chemin existant modifié).

## 1.120.0 (minor) — BC4-FRONT 2026-10-30 — marqueurs métriques catégoriels (Agent BC1, numérotation BC3)

Compagnon front du back `0.106.0`. 61 feuilles différées (catalogue 2.57.0)
désormais rendues comme marqueurs étiquetés sur l'axe temporel.

- KPI Analytics renders categorical/event values as labeled time-axis markers
  and keeps the existing Measurements table (Time, Cell, value) contract.

## 1.119.0 (minor) — BC4-FRONT 2026-10-30 — KPI Analytics : KPI / Metrics / Parameters (Agent BC4, numérotation BC3)

Compagnon front du lot back `0.105.0` + catalogue `2.57.0`.

- Le catalogue gauche expose trois onglets sans redessiner les composants :
  `KPI`, `Metrics`, `Parameters`. La partition lit exclusivement le champ API
  `analytics_tab`, livré d'abord par le catalogue back MINOR.
- `Parameters` réutilise `TreePanel`, `CatalogTree`, `RawTreeView`,
  `ValueExplorer` et `SelectedParameterInfo` de RRC Dictionary ; seul
  `Templates` est masqué dans cette vue.
- RRC Dictionary et KPI Analytics partagent les mêmes clés React Query pour
  `/dict/v2/tree`, sans second appel lors d'une navigation entre pages.
- Les séries ouvertes depuis les feuilles demandent `max_points=2000` et une
  réponse 422 est affichée sans retry automatique.

## 1.118.5 (patch) — BC4-FRONT 2026-10-30 — Nitro proxy compresse /api + nettoie content-encoding (Agent BC1, numérotation BC3)

Compagnon de l'incident back `0.99.1` (GZipMiddleware retiré après
double décodage proxy). Désormais le proxy Nitro `src/server.ts`
compresse lui-même les réponses `/api/*` en respectant
`Accept-Encoding` du client et en nettoyant `content-encoding` +
`content-length` upstream.

## 1.118.4 (patch) — BC4-FRONT 2026-10-30 — retire console.log debug KPI (Agent BC1, numérotation BC3)

Supprime les traces `[bc4:kpi-series-render]` oubliées par BC4 dans
`MetricGraphCard.tsx` (pollution console navigateur).

## 1.118.3 (patch) — BC4-FRONT 2026-10-30 — consomme /signaling/points compact-v1 (Agent BC1, numérotation BC3)

Companion back `0.102.0`. Décode le format columnar `compact-v1` avant rendu.

- **Patch proposé** (numéro final BC3) : le client demande `compact=true` et
  reconstruit le contrat objet existant avant le rendu. Chaque point, sa
  position et son protocole sont conservés ; aucun composant ni design ne
  change.

## 1.118.2 (patch) — BC4-FRONT 2026-10-29 — KPI Analytics : retours de chargement + Réessayer + export CSV (Agent BC1, numérotation BC3)

Companion back 0.100.0. Numéro `1.118.2` attribué par BC3.

- Les chargements de graphique et de table conservent le design existant ; les
  animations déclarent explicitement leur origine et leur couche de transformation.
- Une réponse 401/500 arrête immédiatement le chargement, affiche le statut lisible
  et propose `Réessayer` sans répétitions automatiques en arrière-plan.
- L'export CSV attache temporairement son lien au DOM pour fonctionner de façon
  fiable dans les navigateurs qui refusent le clic sur un lien détaché.
- La série expose une mesure séparée réseau/rendu dans la console de diagnostic.
- Écart back déclaré : `cell_rsrp@lte-type-0` renvoie 4 935 points et 794 974 octets
  sur Test_6 ; un lot séparé doit sous-échantillonner min/max par pixel. L'écart
  `dci_ul_grants@lte-type-1` répond aussi HTTP 500 avant tout export et relève du back.
- Type SemVer proposé : **patch**. Numéro final attribué par BC3.

## 1.118.1 (patch) — BC4-FRONT 2026-10-29 — Déduplication API Metrics (Agent BC1, numérotation BC3)

Companion back `0.98.1`. Supprime les doublons `/metrics/captures` et
`/metrics/table` observés dans l'audit perf 2026-10-29.

- Clés React Query canoniques dans `src/features/kpi/query-keys.ts`.
- `staleTime` commun 5 min : la table Metrics conserve sa réponse
  pendant les remounts et ne relance plus les mêmes appels lors d'une
  cascade de changement de capture.
- Numéro `1.118.1` attribué par BC3.

## 1.118.0 (minor) — BC4-FRONT 2026-10-29 — Signaling progressif (Agent BC1, numérotation BC3)

Companion back `0.98.0`. Résout l'écart « matérialisation serveur 15 MB ».

- Le résumé RF charge d'abord les pistes, comptages et bornes ; les
  événements et positions arrivent ensuite pour la fenêtre temporelle
  visible.
- Les appels de détail sont bornés et suivent les déplacements du
  navigateur temporel sans changer le design de la page.
- La liste paginée des messages utilise la virtualisation native du
  navigateur (`content-visibility`) afin que les lignes hors écran ne
  soient pas peintes.
- Numéro `1.118.0` attribué par BC3 (minor pour nouveau pattern UI).

## 1.117.2 (patch) — BC4-FRONT 2026-10-29 — Perf : compression gzip + brotli des assets publics (Agent BC3)

Compression au build time des bundles JS/CSS Nitro. Zéro CPU runtime,
gain bande passante ~70 %.

- `vite.config.ts` : `nitro.compressPublicAssets: { gzip: true, brotli: true }`.
- Avant : bundle 662 KB uncompressed sur 24 chunks `/assets/*.js|css`,
  Nitro servait sans `Content-Encoding`.
- Après : chaque fichier existe aussi en `.gz` et `.br`, Nitro sert la
  variante selon `Accept-Encoding` du client. Mesures type :
  index JS 360 KB → ~120 KB gzip, ~100 KB brotli ;
  styles CSS 121 KB → ~22 KB gzip, ~18 KB brotli.
- Compagnon du back `0.97.4` (GZipMiddleware FastAPI pour l'API JSON).

## 1.117.1 (patch) — BC4-FRONT 2026-10-29 — Cellules physiques dans la table KPI (Agent BC1, numérotation BC3)

- L'arbre et le tableau n'affichent plus l'index interne du décodeur, y
  compris dans le sous-titre de recherche et le tooltip cellule.
- La colonne Cell conserve le libellé enum, le système, le PCI et l'ARFCN.
- Deux filtres PCI/ARFCN sont ajoutés dans le menu de colonnes existant ; la
  pagination reste effectuée côté serveur. Compagnon du back `0.97.3` +
  catalog `2.56.2`.

## 1.117.0 (minor) — BC4-FRONT 2026-10-29 — Tableau KPI allégé (Agent BC1, numérotation BC3)

- Colonnes visibles par défaut : heure locale, cellule exacte et métrique ;
  heure UTC, tâche, latitude et longitude restent activables dans le menu ⋮.
- Le choix est mémorisé par vue (workspace, capture et sélection).
- La cellule affiche le libellé NFF, LTE/NR, puis PCI/ARFCN disponibles ;
  l'index interne reste limité au tooltip technique.
- La table consomme la pagination serveur (25/50/100 lignes).
- Type SemVer : **minor**. Numéro final attribué par BC3 : `1.117.0`.

## 1.116.0 (minor) — BC4-FRONT 2026-10-29 — Suppression confirmée d'une capture (Agent BC1, numérotation BC3)

- La ligne fichier existante affiche une action `Supprimer` par `capture_id`
  réel renvoyé par le backend ; un fichier multi-captures reste donc non
  ambigu et aucune identité n'est déduite du nom ou d'un horodatage.
- La confirmation demande un motif de dix caractères minimum, affiche les
  erreurs HTTP sans les masquer, puis invalide les rapports fichier et projet
  après le `204`.
- Les nouveaux textes sont fournis en français et en anglais. Le schéma
  `capture_ids` reste additif/optionnel pour tolérer un backend antérieur.
- Type SemVer : `minor`. BC3 attribue le numéro de release au merge.

## 1.115.0 (minor) — BC4-FRONT 2026-10-28 — Release groupée : superstream UI + resilience i18n + PLMN tolérant (Agent BC3)

Compagne du bc4-back 0.91.0 (déploiement groupé). Trois branches mergées
sur main :

- **hotfix/1.114.2-plmn-uncatalogued** — Zod ouvert (`z.string()`) pour
  `operators`/`technologies`/`services` sur `ProjectSchema`,
  `MeasurementPointSchema`, `OverviewPointSchema`, `FilterContextSchema`.
  `OperatorChip`/`TechBadge`/`ServiceBadge` : valeur hors catalogue en
  gris (`bg-slate-*`) avec tooltip `"<value> détecté dans les logs, non
présent dans le catalogue des opérateurs"` et `data-uncataloged`.
- **bc1/projects-resilience-i18n** — `503 UPSTREAM_UNAVAILABLE` typé +
  `Retry-After`, retry automatique de la query Projects avec
  « Reconnexion au backend… » et bouton retry manuel. Métadonnées
  perimeter/operator/technology indisponibles pendant un import actif
  → libellé réel `processed/total files`. Visibility bilingue dans le
  dialogue projet.
- **feat/superstream-front-wiring** — `SuperstreamDialog`,
  `SuperstreamTree`, modèle, API client reliés aux vraies routes back
  (`/projects/{id}/superstreams/{ss}/stream` qui déclare
  `parse_snapshots_distinct`). Colonnes L3 / Records dans la vue par
  capture. Les captures non-`done` sont grisées (pas sélectionnables).

## 1.114.2 (patch) — BC4-FRONT 2026-10-28 — PLMN non catalogué toléré + chip grisée (Agent BC3)

Hotfix couplé au bc4-back 0.90.3 (ProjectSchema avec `str` au lieu de
`Literal` sur les champs alimentés par l'ingestion). Côté front :

- `src/lib/api/schemas.ts` : `ProjectSchema.operators` / `technologies` /
  `services` et `MeasurementPointSchema.operator` / `tech` / `service`
  (+ `OverviewPointSchema`) passent de `z.enum(...)` à `z.string()`. Le
  payload du back avec un PLMN non catalogué n'est plus rejeté par Zod.
  `FilterContextSchema.tech` relâché à `z.array(z.string())` par symétrie
  avec `op` et `svc` (déjà `string[]` depuis 1.16.0).
- Nouveaux helpers `isKnownOperator`, `isKnownTech`, `isKnownService`
  et `uncatalogedTooltip(kind, value)` — tooltip déterministe
  `"${value} détecté dans les logs, non présent dans le catalogue des
opérateurs"` (ou technologies/services selon le kind).
- `OperatorChip` et `TechBadge` (ajout `ServiceBadge`) : les valeurs
  hors catalogue sont rendues en gris (`bg-slate-*`) avec le tooltip
  explicite + attribut `data-uncataloged`. Les 4 opérateurs, les 3
  technos et les 3 services connus gardent leur couleur et leur
  tooltip neutre. Aucun libellé n'est renommé ni masqué.

## Resilience : projects upstream recovery and import metadata (Agent BC1, mergée dans 1.115.0)

- Maps transient proxy DNS/connection failures to a typed `503
UPSTREAM_UNAVAILABLE` response with `Retry-After`, and automatically retries
  the Projects query while presenting "Reconnexion au backend…" and a manual
  retry action.
- Explains unavailable perimeter, operator and technology metadata during an
  active import with the real processed/total file counts.
- Covers the bilingual visibility wording used by the existing project dialog.

## 1.114.1 (patch) — BC4-FRONT 2026-10-27 — i18n Nouveau projet + cache-bust (Agent BC3)

Régression visuelle rapportée par Codex67 : le dialogue « Nouveau projet »
servi en production (bundle 1.114.0 image sha 290800514a50) n'affichait
que le champ `Nom du projet`, sans les champs BC1 (visibility, decode
level, binning mode, temporal resolution, spatial bin).

Investigation par le CONTENU :

1. Source `src/features/projects/CreateProjectDialog.tsx` sur main 03eabbc
   = 198 lignes, contient tous les champs BC1 (visibility radios,
   decodeLevel/binningMode selects, temporalResolution/spatialBinM
   conditionnels). `git log 6936774..HEAD -- …` **vide** : aucun commit
   postérieur ne modifie ce fichier.

2. Bundle `_app.projects-p2HxYvt7.js` dans `bc4-front-v2:1.114.0` : grep
   confirme présence de `visibility`, `parse_decode_level`,
   `parse_temporal_resolution`, `decode_level`, `temporal_resolution`
   dans le code JS minifié.

3. Merge 03eabbc "synchronize GitHub signaling updates" touche
   UNIQUEMENT `src/features/signaling/SignalingPage.tsx` (+40 lignes) et
   `signaling.css` (+8 lignes). **N'écrase PAS** CreateProjectDialog ni
   `_app.projects.tsx` ni `lib/api/projects.ts`.

Cause probable : cache browser ou tunnel cloudflared servant un bundle
antérieur à `b9aaa3a` (merge BC1 L1-L3). Correctif :

- Ajout des clés i18n manquantes dans `src/locales/{fr,en}.json` :
  `projects.decodeLevel.{label,light,deep}`, `projects.binningMode.
{label,temporal,spatial}`, `projects.temporalResolution.{label,native,
native_title}`, `projects.spatialBinM.label`. CreateProjectDialog
  utilise des strings littérales françaises pour ces 4 blocs — ces clés
  i18n sont posées pour cohérence future, pas pour corriger un rendu.
- Rebuild `bc4-front-v2:1.114.1` : nouveau hash de bundle, les anciens
  bundles mis en cache côté browser sont invalidés automatiquement
  (vite/nitro content-hashed filenames).

**Pas de redessin** : le dialog BC1 reste identique.

## 1.114.0 (minor) — BC4-FRONT 2026-10-27 — Gestion des projets L1–L3 (Agent BC1)

### L3 — Paramètres de parsing projet

- Stocke les choix Light/Deep et binning temps/distance comme défauts projet.
- Fige le contrat de parsing sur chaque capture et chaque job ; les modifications futures du projet ne réécrivent aucun snapshot.
- Conserve les données brutes : le contrat `query-binning-v1` réserve l’agrégation aux requêtes.

### L2 — Partage nominatif des projets

- Ajoute la gestion des partages en lecture seule par adresse e-mail exacte depuis chaque ligne projet.
- N'expose aucun annuaire utilisateur et répercute immédiatement ajout et révocation.

### L1 — Propriété et visibilité des projets

- Rend la visibilité privée/publique obligatoire dans le dialogue de création existant et transmet cette valeur au backend.
- Ajoute le filtre `Mes projets / Tous les projets` dans la barre existante, sans modifier la structure de la page.
- Affiche dans l’en-tête le rôle réel de la session au lieu du libellé fixe « Radio Engineer ».

### Tests — Garde contrat Metrics obligatoire

- Aligne le garde manuel Metrics sur l'enveloppe `MetricCatalogResponse` introduite par l'API 0.80.0 et vérifie la parité des feuilles avec `catalog_release.n_leaves` au lieu d'un total historique codé en dur.
- L'absence de `BC2_METRICS_AUDIT` fait désormais échouer explicitement le garde au lieu de le marquer `SKIP`.

## 1.113.3 (patch) — BC4-FRONT 2026-10-27 — Tooltip cause incomplete + offset toolbar Signaling header flottant (Agent BC3)

E4 Codex67 : PBA/PBC « — ms · incomplete » muet. Cause tracée au
`nmf_event_pair.outcome='incomplete'` + `cause='missing_terminal_event'`
quand PBA n'a pas de PBC/PBD terminal (confirmed par SQL direct sur
seq=37862). Fix : `EventRibbon.tsx:306-311` tooltip SVG expose la
cause explicite dans le `<title>` existant, format `… · incomplete
(missing_terminal_event)`. Design conservé, gris jamais muet.

E5a Codex67 : « Filters/Reset » Signaling passent sous la navbar en
mode header flottant. Fix : `signaling.css:1` règle `:where(html.app-
header-floating) .signaling-workspace > header, .sig-toolbar { padding
-top: calc(var(--app-header-offset) + 4px); }`. Padding conditionnel,
pas de redesign.

E5b (DÉCLARÉ OUVERT, pas livré ici) : stack flex overlays Map
(DriveRsrpLayer / fullscreen / badge / GPS msg / AI) nécessite wrapper
flex sur `KpiMapOSM.tsx:460-500`. Reporté pour validation user sur
stratégie de stacking.

Branche `fix/e4e5-tooltip-cause-overlay-stack` depuis `5753cec`. Pas de
rebuild sans GO user. Vérifier manuellement à 1920×1080 + 1280×720.

## 1.113.2 (patch) — BC4-FRONT 2026-10-27 — Récupération automatique des points RSRP Map (Agent BC1)

- La Map abandonne une capture restaurée ou choisie par défaut lorsqu'elle ne produit aucun point RSRP géolocalisé, puis essaie une seule fois la capture `incar` suivante.
- Une capture imposée par `?capture_id=` ou choisie dans la liste reste strictement sélectionnée, même vide. La capture de remplacement n'est mémorisée que lorsqu'elle fournit réellement des points.
- Le panneau indique la capture vide écartée et la capture réellement affichée, sans coordonnée ni mesure inventée.

## 1.113.1 (patch) — BC4-FRONT 2026-10-27 — Tri et signalement des échecs fichiers (Agent BC1)

- Chaque en-tête du tableau des fichiers est triable dans les deux sens ; les valeurs absentes restent en fin de page.
- Les compteurs RACH, appel, coupure voix et session sont signalés en rouge uniquement lorsque leur numérateur prouvé est strictement positif. Un zéro réel conserve son rendu normal et `—` reste une absence de mesure.

## 1.113.0 (minor) — BC4-FRONT 2026-10-27 — File summary Projects (Agent BC1)

- Le tableau des fichiers Projects ajoute après Décodeur : Task, DL/UL total, LTE et NR, MOS, RACH fail, Call setup fail, Voice drop, Session fail et Latency.
- Les résumés sont chargés par page de 10 fichiers; chaque en-tête possède une définition et chaque valeur conserve sa source, son effectif, son maximum et son `query_id` dans l’infobulle.
- Les compteurs distinguent `0 / tentatives` d’un test absent (`—`). Les scanners n’affichent que `Task = Scanner`; les événements absents conservent leur raison sans valeur inventée.

## 1.111.3 (patch) — BC4-FRONT 2026-10-27 — Signaling centré sur les points RSRP (Agent BC1)

- À la première ouverture de Signaling View, la capture déclarée `env=incar` par l'API est sélectionnée avant la première capture générique, sans parcourir ni charger toutes les sessions.
- La préférence de capture passe en v2 afin d'oublier l'ancienne sélection automatique de la première capture ; les choix explicites suivants restent partagés entre KPI et Signaling.
- La couche existante conserve son cadrage automatique sur l'emprise des points RSRP réels et n'affiche aucune coordonnée inventée.

## 1.111.2 (patch) — BC4-FRONT 2026-10-27 — Clé cache /metrics dérivée du sha + garde GL1 (Agent BC3)

Suivi 1.111.1 : le `SCHEMA_PREFIX` manuel était fragile (fallait
bumper à la main à chaque changement de forme). Remplacé par une
dérivation automatique de la clé depuis `catalog_release.sha256`
embarqué dans l'enveloppe `/metrics`.

**Nouvelle clé pour `/metrics`** :

```
bc4.cache.sha.{sha10}.project-metrics.{pid}
```

où `sha10` = `catalog_release.sha256.slice(0, 10)`. Un nouveau
catalogue produit **une nouvelle clé** ; les anciennes `bc4.cache.sha.
{autre_sha}.project-metrics.{pid}` sont purgées **à la fin de chaque
fetch** (fonction `purgeStaleMetricsCache`).

**Garde GL1** (`readValidMetricsCache`) : à chaque `initialData`, on
scanne les entrées pour le pid, et pour chacune on vérifie que le sha
dans la clé matche le préfixe de `catalog_release.sha256` embarqué
dans l'enveloppe. Si mismatch (corruption / tampering / schema
inconsistent) → **supprimée + ignorée**. Zéro invention : si la
cache est corrompue, on refetch.

Si `catalog_release` est null (fallback_legacy), on **ne persiste
rien** (pas de sha → pas de clé déterministe) — mieux vaut refetch
que servir une ancienne forme non reproductible.

Au boot, purge des entrées legacy (`bc4.cache.project-metrics.*`,
`bc4.cache.v2.project-metrics.*`) : la nouvelle clé `bc4.cache.sha.*`
rend obsolètes les anciennes.

Les autres queries persistantes (`kpiCatalogQuery`) gardent l'ancien
préfixe `v2` (pas de sha dans leur enveloppe).

Fichier : `src/lib/analytics-bootstrap.ts` — `shaKeyedMetricsQuery`
nouvelle fonction, remplace `persistedQuery` pour `metricsCatalogQuery`.

## 1.111.1 (patch) — BC4-FRONT 2026-10-27 — Bust localStorage cache /metrics (fallback v6 fantôme) (Agent BC3)

Incident écran utilisateur Test_3, front v1.111.0, Ctrl+F5 : arbre sans
CAPTURE, sans niveau LTE/NR, doublons `THROUGHPUT PER LAYER ×2` et
`LINK QUALITY ×2`, pied absent. Serveur OK (`/health` 0.84.1, catalogue
2.53.0, `/projects/4b7bfd50ddb6/metrics` → `tech_CAPTURE` en 1er, 5
tech roots, `reason=from_catalog_release`). Cache serveur `metrics_
catalog_cache` également OK (3 lignes, toutes `cat=2.53.0`).

**Cause** : `src/lib/analytics-bootstrap.ts::persistedQuery` persiste
chaque réponse `/metrics` dans `localStorage` sous `bc4.cache.project-
metrics.{pid}` avec un `initialData` qui retourne la cache INSTANTA-
NÉMENT à la 1re render (avant même le refetch SWR). Un bump
`catalog_release.is_current` côté back **ne busait pas** cette cache
locale ; un user qui avait ouvert Test_3 sous catalog 2.51.1 (fallback
v6 à l'époque) voyait indéfiniment l'arbre v6 malgré Ctrl+F5 (qui vide
le HTTP cache, pas `localStorage`).

**Fix** :

- Préfixe de schéma `v2` injecté dans la cacheKey :
  `bc4.cache.v2.project-metrics.{pid}` ; les anciennes `bc4.cache.*`
  deviennent orphelines, écrasées à la prochaine lecture.
- Purge opportuniste au boot : balayage `localStorage` → suppression
  de tout `bc4.cache.*` sans préfixe `v2.`. Zéro invention, uniquement
  ce qui est connu BC4.
- À chaque bump majeur du payload `/metrics` (ex. v4 → v5), bumper
  `SCHEMA_PREFIX` dans `src/lib/analytics-bootstrap.ts`.

## 1.111.0 (minor) — BC4-FRONT 2026-10-26 — Catalog version visible dans l'en-tête Metrics catalogue (Agent BC3)

Le titre « Metrics catalogue » affiche désormais la version catalog
release courante en suffixe `V{major}.{minor}` (ex. **V2.53**), lue depuis
l'enveloppe `/metrics` → `catalog_release.version` déjà exposée par le
back (0.80.0+). Masqué si `catalog_release` est null (fallback legacy).

Fichier modifié : `src/features/kpi/MetricsCatalogSidebar.tsx` l.383-402.

Pas d'i18n key (format déterministe `V{M}.{m}` indépendant de la langue).
Le footer `Catalog X.Y.Z · Decoder A.B.C` reste inchangé.

## 1.110.3 (patch) — BC4-FRONT 2026-10-26 — Chargement Map limité à une capture (Agent BC1)

- La page Map ne parcourt plus les sessions avec `/signaling/points` pour rechercher une capture GPS.
- Une seule liste légère `/signaling/captures` est chargée, puis une seule capture de conduite (`env=incar`) alimente la couche RSRP.
- La sélection explicite par URL, la dernière capture cartographiable mémorisée et le sélecteur manuel restent prioritaires.

## 1.110.2 (patch) — BC4-FRONT 2026-10-26 — Sites et points RSRP visibles sur Map (Agent BC1)

- La couche Drive RSRP est active par défaut et la page Map choisit la première capture qui possède des positions GPS prouvées au lieu d'ouvrir une capture vide.
- La carte se cadre sur les 621 points RSRP réels de la capture retenue avec un zoom maximal de 13, afin de conserver les sites voisins dans l'emprise visible.
- Les préférences Sites passent en `v4` pour réactiver les sites, cellules et filtres par défaut après l'import du référentiel.
- Aucun point ni site n'est inventé : la sélection automatique inspecte les réponses `/signaling/points`, puis charge la métrique de la même capture.

## 1.110.1 (patch) — BC4-FRONT 2026-10-26 — Cadrage RSRP de la carte Signaling (Agent BC1)

- La carte Signaling cadre désormais l'emprise des points RSRP réels dès leur chargement, même lorsque la capture contient déjà des marqueurs de signalisation.
- La préférence Signaling RSRP passe en `v2` afin de réactiver par défaut la couche pour les navigateurs ayant conservé l'ancien état désactivé.
- Aucun point ni aucune coordonnée n'est créé : une capture sans GPS conserve son état explicite sans point cartographique.

## 1.110.0 (minor) — BC4-FRONT 2026-10-26 — Catalogue 2.52.0 : CAPTURE au top + "1/64" clarifié (Agent BC3)

Back 0.83.0 (Catalogue 2.52.0, nouvelle racine CAPTURE, dédoublonnage
Shared) ; le front consomme la nouvelle hiérarchie `tech_CAPTURE →
cat_CAPTURE → group → leaf` sans modification de MetricsCatalogSidebar
(générique sur `node_type` ; `node_type="group"` tombe dans la branche
« GROUP or METRIC parent » déjà en place).

- **"1/64 selected" → "1 of 64 selected" + tooltip explicatif** :
  `MetricsCatalogSidebar.tsx` ligne 387, remplace le compteur brut
  `{selected.length}/{MAX_METRICS}` par un rendu i18n paramétré
  `t("metrics.16df3032f7a1", { selected, max })` enveloppé d'un
  `title` + `aria-label` sur la nouvelle clé `metrics.capCountTooltip`.
  Clé existante `16df3032f7a1` répurposée (valeur "/64 selected"
  jamais consommée en code) ; nouvelle clé `capCountTooltip` ajoutée
  dans `en.json` ET `fr.json` dans le même commit (règle i18n).
- **CAPTURE visible dans l'arbre** sans changement de code : la racine
  `tech_CAPTURE` (sort_order=0 côté back) remonte en tête du Metrics
  catalogue naturellement. Les 5 groupes `node_type="group"` et 27
  feuilles s'affichent via la branche générique "family" du
  renderer. Les feuilles sont **grises non-selectable** avec la
  raison exacte posée par le back (`CAPTURE binding WIP — Phase 2`
  pour File/Script/Task/Device, `Privacy by design — identity fields
never exposed by BC4` pour Identity).

Preuve back : commit `[BC3] 0.83.0 — Catalogue 2.52.0 …`,
`/health` renvoie `catalog_version: "2.52.0"` + sha
`4f862955247fc6a8f2e532d4da29b6c6847accbad3f161176eca432ec7f8da4f`.

## 1.109.0 (minor) — BC4-FRONT 2026-10-26 — Lot B UI : colonne Task + fiche capture (Agent BC3)

Back 0.82.3 TableRow Task + endpoint `/captures/{cap}/sheet` déjà en place.

- **Colonne Task** dans la table Metrics (`MetricsWorkspace`) : affiche
  `task_name [task_index]` depuis `TableRow` (back) ; grisé `—` si NULL,
  jamais calculé côté client. Zod schema `metrics-schemas.ts` étendu avec
  les champs `task_name:string|null`, `task_index:number|null`.
- **Fiche capture** : composant `CaptureSheet.tsx` (nouveau), panneau
  latéral `Sheet` déclenché par un bouton `[data-testid=metrics-capture-sheet-open]`
  dans la toolbar de la table Metrics. Sections : Fichier (nom, taille,
  sha, FF version), Décodage (niveau, decoder_version, n_records,
  n_partial, kind), Script (fichier, version, commandes), Device (DEVI
  batt/temp/voltage min..max), Trafic (DAA/DREQ/DCOMP counts), Identité
  (ligne unique "masquée (privacy)"). Pas d'identifiant abonné jamais,
  valeurs absentes grisées `—`. Fetch via `apiFetch` + Zod stricte
  (`CaptureSheetSchema`).
- Design : réutilise les composants `Sheet`/`SheetContent`/`SheetHeader`
  (shadcn/ui) comme le panneau Info des KPI → cohérence visuelle.

Preuve back (déjà en place v 0.82.3) :

- GET `/projects/{pid}/captures/{cap}/sheet` → fiche JSON (préviously
  commit 6aead5e).
- `/metrics/table` TableRow Pydantic : `task_name` + `task_index`
  (commit ce89c89).

## 1.108.4 (patch) — BC4-FRONT 2026-10-26 — Import réel du référentiel cellulaire (Agent BC1)

- L’écran « Référence cellulaire » envoie désormais le CSV 4G/5G à
  `/reference/cell/upload`, l’ingestion complète qui alimente sites,
  coordonnées, cellules, bandes et azimuts. L’ancienne route
  `/settings/cell-ref/upload` reste réservée à l’enrichissement géographique
  de cellules déjà existantes.
- L’importeur Géographie détecte par ses colonnes un fichier de référence
  cellulaire et redirige explicitement vers le bon écran au lieu de rejeter
  toutes ses lignes pour Plaque / DR / Département / Site non mappés.
- Le rapport affiché reprend directement les compteurs validés du backend :
  lignes lues, chargées, rejetées et bandes hors mapping.

## 1.108.3 (patch) — BC4-FRONT 2026-10-25 — Zoom arrière de la carte (Agent BC1)

- Autorise le zoom arrière jusqu'au niveau 6 tout en conservant le zoom initial 11.
- Les sites restent des points individuels sans clustering sous le zoom 11 ; les beams restent limités au zoom 13 et plus.
- Les réponses limitées par le plafond `/sites` continuent d'être signalées comme population partielle.

## 1.108.2 (patch) — BC4-FRONT 2026-10-25 — Visibilité des sites (Agent BC1)

- Renforce la lisibilité des sites individuels sur le fond OSM : point de 9 px, opacité pleine et contour blanc de 1,5 px ; survol et sélection restent distincts.
- Aucun clustering, déplacement de coordonnées ou changement de population n'est introduit.

## 1.108.1 (patch) — BC4-FRONT 2026-10-25 — Carte plein workspace et sites visibles (Agent BC1)

- La page `/map` utilise désormais toute la hauteur disponible du workspace ; la hauteur compacte premium reste limitée aux cartes intégrées dans les autres modules.
- Les centres projet sentinelles `[0, 0]` ne sont plus interprétés comme une position réelle. La carte utilise alors le centre de repli France déjà prévu, afin que la requête bbox `/sites` charge les sites réels au zoom 11.
- Aucun contrat API, site, cellule, coordonnée ou beam n'est modifié.

## 1.108.0 (minor) — BC4-FRONT 2026-10-25 — Workspace Carte réseau GEOREF (Agent BC1)

- Ajoute la page `/map` et son entrée « Carte » dans la navigation principale BC4. Le workspace utilise le centre réel du projet actif lorsqu'il est disponible et conserve le zoom minimal 11.
- La barre flottante supérieure reprend la composition GEOREF et pilote réellement les couches Sites/Cellules ainsi que les filtres technologie, bande et opérateur. La barre inférieure affiche le zoom et les populations visibles provenant des réponses `/sites`, avec les états loading, erreur et population partielle.
- La page réutilise strictement `KpiMapOSM`, `useSitesLayer` et la géométrie partagée `georef-cell-geometry` : points individuels sans clustering, beams GEOREF à partir du zoom 13 et aucune coordonnée ou orientation inventée.
- Les cartes KPI, Metrics et Signaling conservent leur contrôle compact existant. Les nouveaux libellés sont disponibles en anglais et en français.

### Couche GEOREF partagée incluse dans 1.108.0

- Les cartes partagées KPI, Metrics et Signaling interdisent désormais le zoom inférieur à 11 et chargent les sites comme points individuels dès ce niveau ; la couche de clusters et ses compteurs ont été retirés du rendu.
- Les couches Sites et Cells sont indépendantes. Les cellules sont chargées et affichées à partir du zoom 13, puis masquées en revenant au zoom 12 sans reconstruire les sources MapLibre.
- Les beams réutilisent la projection d’azimut, le polygone courbe et les rayons par zoom de `georef-frontend/src/components/otarie/DetailedSectorsLayer.tsx` et `sitesMonitorMapUtils.ts`. Une cellule sans azimut prouvé ne produit aucun beam.
- Les sites utilisent des points compacts avec contour blanc, survol, sélection et détails limités aux champs fournis par `/sites`. Toute réponse tronquée reste signalée.
- Le contrat backend et les données restent inchangés. `/sites` conserve sa limite explicite de 2 000 entités par bbox ; l’interface indique une population partielle lorsqu’elle s’applique.

## 1.107.0 (minor) — BC4-FRONT 2026-10-25 — Metrics sidebar : enveloppe catalog_release + arbre 2.50.5 (Phase 3b, Agent BC3)

Alignement sur le back 0.80.0 (`feat/bc3-metrics-v3`) qui bascule `/metrics` sur le catalogue NFF 2.50.5 (5115 feuilles `displayed=true`, `node_id` unique par position, enveloppe `catalog_release` + `decoder_version` + `reason`).

Livré :

- **Pied `MetricsCatalogSidebar`** piloté par l'enveloppe : affiche `Catalog X.Y.Z · Decoder A.B.C` lu depuis `query.data.catalog_release.version` + `query.data.decoder_version`, JAMAIS en dur. Fallback explicite `legacy ({{reason}})` quand `catalog_release=null` (bootstrap frais / back pré-0.80.0). Keys i18n `metrics.footerCatalogDecoder` + `metrics.footerLegacy`.
- **Arbre Technology → Catégorie → Métrique → Feuilles cellule** : `MetricCatalogNodeSchema.node_type` accepte désormais `"tech"`, `"category"`, `"group"`, `"metric"`, `"event"`, `"leaf"` (ancien `"group"/"metric"` conservé pour le fallback legacy catalogue_v6). Les `tech` nodes rendent en `kpi-tree-root` ; les `category` sous un tech rendent en `kpi-tree-family`.
- **Badge PER CELL** (data-testid `per-cell-<node_id>`) dérivé du `metric_id` suffixé `@<cell_type>` : `@0`→PCell, `@199`→PSCell, `@1..31`→SCell N, `@100..131`→SCG SCell. Jamais inventé — le badge n'apparaît que si le suffixe existe.
- **Case "Active only"** (défaut OFF, i18n `metrics.activeOnly`, data-testid `metrics-active-only`) : replie les feuilles `selectable=true && n==0`. Les feuilles `selectable=false` (hors colonne décodeur, out-of-scope corpus) restent affichées **grisées** avec tooltip `reason` ("Column not in decoder schema") — contrat produit, JAMAIS cachées.
- **Design actuel inchangé** : status dot, chevrons, bar-click = expand, ⋮ menu MoreVertical, ⓘ dialog, VisualizationItems partagé — tout préservé.
- **Schema zod** `MetricCatalogResponseSchema` : `catalogue_version` relâché en `z.string()` (plus de literal `"v6"`), `tech`/`proof` relâchés en string libre (2.50.5 inclut `"documented-2.50"`, `"Shared"`, `"Other"`), `node_type` étendu, `cell` nullable string libre, enveloppe `catalog_release/decoder_version/reason` ajoutée optionnelle avec default.

Hors scope (dette ouverte 3c futur) :

- Pas de pop-in Task column (3c, pas dans ce lot per directive BC3).
- Les 4329 feuilles `selectable=false` (events hors corpus simple NFF 2.50) attendent 2.2b et la matérialisation des événements complexes/deep dans Light.

## 1.106.5 (patch) — BC4-FRONT 2026-10-25 — Sites : chaque opérateur à sa couleur

- Le back nomme les opérateurs en clair (« Bouygues ») alors que la légende et les couleurs parlent en codes (BYT) : la couche Sites ne reconnaissait que les codes, donc les sites Bouygues, Orange et Free prenaient le gris « inconnu » et se confondaient avec les sites non identifiés. Une clé canonique unique (code ou libellé) pilote désormais la couleur, la popup et les compteurs.
- Les bulbes de sites affichent la répartition par opérateur (ex. « Bouygues 12 · SFR 8 ») dès qu'au moins un site est identifié dans le regroupement.

## 1.106.4 (patch) — BC4-FRONT 2026-10-24 — Carte : sites lisibles

- La couche Sites regroupe les agrégats serveur et les sites en bulles lisibles avec le nombre de sites ; un clic zoome dessus, les sites restent colorés par opérateur au zoom fort.
- Les compteurs des clusters (sites et points de mesure) s'affichent grâce aux glyphes ajoutés aux styles de carte.

## 1.106.3 (patch) — BC4-FRONT 2026-10-24 — Cartes : points de mesure clusterisés

- Les cartes KPI/Metrics affichaient des milliers de cercles superposés en une tache bleue illisible. Les points de mesure sont désormais clusterisés (MapLibre `cluster: true`) : clusters gradués avec compteur au zoom arrière, clic sur un cluster pour zoomer, points individuels au zoom fort. Appliqué aux deux cartes : vue « Carte » des métriques (MetricsWorkspace) et carte de mesures KPI (KpiMeasurementMap).
- La vue « Carte » des métriques cadre automatiquement sur l'étendue réelle des points (fitBounds, zoom max 14) au lieu de rester sur une vue France entière.

## 1.106.2 (patch) — BC4-FRONT 2026-10-24 — Cartes KPI/Metrics de nouveau visibles

- Les cartes (KPI map, vue « Carte » des métriques) restaient blanches : le worker MapLibre v6 échouait (« Worker failed to load ») dans KpiMapOSM, qui utilisait encore l'ancien contournement `workerCount = 0`. Corrigé comme les autres cartes (Signaling, Assistant, Dictionary, RadioMap, GeoPreview) : worker bundlé explicite via `setWorkerUrl`.
- Le bouton plein écran des cartes KPI/Metrics est décalé pour ne plus recouvrir le contrôle « Sites ON/OFF ».
- Le conteneur interne de la carte (`h-full`) s'effondrait à 0 px quand son parent n'a qu'une hauteur `min-height` : remplacé par `absolute inset-0` pour remplir la carte quelle que soit la hauteur du panneau.
- Le grand Measurements table ouvert explicitement (⋮ → Tableau) n'est plus refermé automatiquement quand une autre métrique est en vue « Carte » ; l'auto-fermeture (1.105.8) ne s'applique qu'aux ouvertures automatiques. Test : `metric-map-view.test.tsx`.

## 1.106.1 (minor) — BC4-FRONT 2026-10-24 — Carte Signaling : couche Sites + graphes multi-métriques

- Carte Signaling : la couche Sites des cartes KPI est désormais disponible — bouton « Sites ON/OFF » persistant en haut à droite, chargement lazy par bbox (clusters au zoom arrière, points colorés par opérateur, secteurs au zoom fort, popup au clic), filtres techno/bandes/opérateur.
- Le bouton plein écran de la carte est décalé pour laisser la place au contrôle Sites ; trajet GPS et événements géolocalisés inchangés.
- Graphes KPI multi-métriques (1.106.0) : glisser-déposer une métrique du catalogue sur un graphe l'ajoute comme courbe supplémentaire sans remplacer les séries existantes ; axes séparés par unité (Mbit/s, dBm…), couleurs stables, troisième unité refusée avec message.
- Tests : `signaling-map-sites.test.tsx` (bouton, chargement bbox, couche désactivée), `multi-metric-model.test.ts` (11 cas).

## 1.105.9 (minor) — BC4-FRONT 2026-10-23 — Upload : ZIP + dossier automatiquement extraits (Agent BC3)

Deux chemins d'upload étendus (`NmfImportPanel` + `ProjectRowNmfAction`) :

1. **ZIP** : si l'utilisateur sélectionne un `.zip`, le fichier est ouvert côté client via JSZip (lazy import, 150 kB chargés uniquement si besoin). Chaque entrée `.nmf` est extraite en `File` et injectée dans la queue d'upload. Les autres fichiers (txt, csv, nested zip) sont ignorés silencieusement. ZIP sans aucun `.nmf` → erreur visible « Aucun .nmf trouvé dans X.zip ».

2. **Dossier** : nouveau bouton « Choisir un dossier » (`webkitdirectory` HTML, support Chrome/Edge/Safari/Firefox récent). La FileList est aplatie — on filtre les `.nmf` partout dans l'arbre.

Zéro invention de noms : le nom extrait du zip devient le `filename` baked dans `nmf_file` par le back. Dédup `(nom:taille)` conserve la logique anti-doublon existante.

Nouvelle dépendance : `jszip ^3.10.1` (ajoutée à `bun.lock`, bundle lazy).

## 1.105.8 (patch) — BC4-FRONT 2026-10-23 — Vue Map ferme le grand Measurements table (Agent BC3)

Quand une métrique bascule en vue « Map » (⋮ → Carte depuis le MetricGraphCard **ou** depuis le menu catalogue), on referme automatiquement le grand « Measurements table » affiché en bas du workspace. Le besoin UX : « afficher QUE la map », pas une map suivie du tableau.

Fix `MetricsWorkspace.tsx` :

1. `onViewChange` de `MetricGraphCard` : si `next === 'map'`, `setPane('charts')`.
2. Nouveau useEffect réactif sur `viewsProp` : si au moins une métrique a `view === 'map'` ET `pane === 'table'`, close + marque `tableOnlyDismissed` pour éviter la réouverture auto.

L'utilisateur peut rouvrir le tableau explicitement via ⋮ → Tableau.

## 1.105.7 (patch) — BC4-FRONT 2026-10-23 — KpiMapOSM : tile.openstreetmap.org direct (fix 404 en prod) (Agent BC3)

Sur la vue KPI Analytics (et toute vue utilisant `KpiMapOSM`), la carte restait bloquée sur « Loading OSM map… ». Cause : `KpiMapOSM.tsx:134` demandait les tuiles sur `/osm/{z}/{x}/{y}.png` — proxy configuré dans `vite.config.ts:40` **uniquement en dev**. En prod Nitro node-server il n'y a pas de proxy → 404.

Remplacement par `https://tile.openstreetmap.org/{z}/{x}/{y}.png` direct, cohérent avec les 5 autres cartes du projet (`AssistantMap`, `SignalingMap`, `RadioMap`, `GeoPreviewMap`, `DictionaryPage`) qui tapent déjà OSM en direct sans problème.

Guard : `curl -s -o /dev/null -w "%{http_code}" http://localhost:5174/osm/5/16/11.png` → 404 avant fix, non-utilisé après fix.

## 1.105.6 (patch) — BC4-FRONT 2026-10-23 — Auto-select capture masque le prompt "Select capture" (Agent BC3)

Sur un projet qui a au moins une capture (nominal), le MetricsWorkspace auto-sélectionne la 1re capture au mount (useEffect:502). Pendant la fenêtre très courte entre arrivée de `captureQuery.data` et propagation du nouveau `captureId` au parent, le prompt "Sélectionnez la capture à analyser" clignotait inutilement — l'utilisateur n'a rien à sélectionner en pratique.

Fix `MetricsWorkspace.tsx:709` : on remplace le prompt par un loader discret quand `captureQuery.isPending` OU `captureQuery.data.length > 0`. Le prompt reste visible uniquement si le projet n'a vraiment aucune capture (projet draft, jamais ingéré) — cas où l'utilisateur doit effectivement uploader avant d'analyser.

Zéro changement de contrat API ou de state logic.

## 1.105.5 — Tableau des mesures : le menu ⋯ redevient visible et cliquable (pastille ancrée dans le panneau, espace réservé dans la dernière colonne).

## 1.105.4 — Tableau des mesures : titre et bouton ✕ supprimés, seul le ⋮ reste en haut à droite (Retirer le panneau inclus), en-têtes de colonnes remontés.

## 1.105.3 — Barre Events compacte : cadre ≤ 52 px, points 9.5 px (hover 11.5, sélection + anneau 2 px), zone cliquable 24×24, une seule ligne alignée, ticks sous les points.

## 1.105.3 (patch) — BC4-FRONT 2026-10-23 — Synchronisation GitHub et cache catalogue (Agent BC1)

- Fusionne la version GitHub 1.105.2 avec les correctifs locaux de carte, i18n et cache SWR des catalogues KPI/Metrics.
- Conserve la barre de rechargement et l’action Réessayer ajoutées en 1.104.1, avec hydratation immédiate depuis le cache local puis actualisation en arrière-plan.

## 1.105.2

- KPI : les données du tableau des mesures sont centrées dans chaque cellule (en-têtes, heures, coordonnées et valeurs numériques), y compris pour les tableaux des réglages Workspace par défaut (alignement cellule et nombre = centre).
- KPI : la barre « Axis: Capture time (s) · origin: capture start » avec les boutons Clock (local) / Clock (UTC) / Capture time (s) est supprimée au-dessus des cartes Metrics ; le mode d'axe mémorisé continue de piloter les graduations. Les marqueurs d'événements sont plus petits (bande Events plus compacte).

## 1.105.1

- KPI : le message « The selected metrics are shown in the measurements table. » et son bouton « Show the measurements table » sont supprimés. Quand il n'y a plus rien à grapher, le tableau des mesures s'ouvre seul et se place en haut du pane ; le refermer n'est pas rouverte tant qu'aucun graphe ne revient.

## 1.105.0

- KPI : au premier lancement d'un projet, l'espace de travail 1 est **vide**. Un lien qui traîne un ancien `?kpis=`, `?kpi=` ou `?metrics=` ne remplit plus le premier onglet. La reprise d'une session passe par `?tabs=` ou par les onglets mémorisés du projet : les graphes et tableaux ajoutés restent en place après un rechargement.

## 1.104.1

- KPI : le catalogue Metrics affiche la barre de chargement dès qu'une requête catalogue est en cours (et plus seulement au tout premier chargement), et propose « Réessayer le catalogue » quand la requête échoue, au lieu du seul message d'erreur.

## 1.104.0

- KPI : clic sur un événement de la barre Events = affiché (ligne verticale 2 px de sa couleur sur tous les graphes de l'onglet, ligne du tableau au temps exact surlignée) ; 2e clic = masqué. Plusieurs événements indépendants, sans rechargement ni changement de zoom.

## 1.103.0

- Projects : Superstreams. Menu ⋮ du projet → « Create Superstream » / « Manage Superstreams » ; popup (nom unique par projet, recherche, sélection multiple conservée, collage de noms séparés par virgules avec rejet des inconnus/ambigus) ; arbre Superstreams/Logs sous le projet avec Voir, Modifier, Renommer, Supprimer (sans toucher aux logs).
- Backend attendu : `GET/POST /projects/{id}/superstreams`, `PATCH/DELETE /projects/{id}/superstreams/{ssid}` — non présents côté serveur ; en démo, enregistrement local par projet.

## 1.103.3 (patch) — BC4-FRONT 2026-10-23 — Catalogues KPI/Metrics instantanés via cache localStorage SWR (Agent BC3)

« Loading catalogue… » disparaît dès la 2e visite d'un projet. React Query hydrate avec `initialData` depuis `localStorage` et refetch silencieux en arrière-plan (SWR) : UI immédiate, données toujours fraîches.

Fichier central : `src/lib/analytics-bootstrap.ts` — helper `persistedQuery(key, fetcher, staleTime)` qui wrappe `queryOptions` avec :

- `queryFn` : fetch + `localStorage.setItem('bc4.cache.<key>', JSON.stringify(data))`
- `initialData` : lecture `localStorage` au mount ; `undefined` si vide
- `initialDataUpdatedAt: 0` : force refetch background à l'ouverture (SWR)

Appliqué à :

- `kpiCatalogQuery` → `bc4.cache.project-kpi.catalog.<id>` (staleTime 5 min)
- `metricsCatalogQuery` → `bc4.cache.project-metrics.<id>` (staleTime 1 min)

`MetricsCatalogSidebar.tsx` : passage de `useQuery({ queryKey, queryFn })` ad-hoc à `useQuery(metricsCatalogQuery(projectId))` partagé.

Zéro invention — si le back renvoie du nouveau, localStorage est écrasé. Si le cache ne décode pas, fallback au fetch normal.

Guards :

- `grep "bc4.cache" src/lib/analytics-bootstrap.ts` → 1 occurrence (helper)
- `docker exec bc4-front-1 bun run typecheck` sur src/features/kpi/* + src/lib/analytics-bootstrap.ts → 0 erreur nouvelle
- `localStorage.getItem('bc4.cache.project-metrics.<id>')` doit retourner un payload JSON après 1ère visite

## 1.103.2 (patch) — BC4-FRONT 2026-10-23 — i18n `metrics.7f626224ba1f` manquante (Agent BC3)

`MetricsCatalogSidebar.tsx:334` référence `t("metrics.7f626224ba1f")` mais la traduction existait uniquement sous `kpi.7f626224ba1f`. UI affichait la clé brute. Ajouté dans les deux namespaces :

- `en.metrics["7f626224ba1f"]` = "No metrics match this search."
- `fr.metrics["7f626224ba1f"]` = "Aucune métrique ne correspond à cette recherche."

Note sur « Internal Server Error » : `grep` sur back log = 0 réponse 5xx actuelle. L'erreur affichée venait d'un état React Query mis en cache pendant la phase instable DB (cancel_backend lors de l'ALTER PK + CREATE INDEX). Reload de la page = disparu.

## 1.103.1 (patch) — BC4-FRONT 2026-10-23 — Signaling map remplit son panneau + sites ON par défaut (Agent BC3)

Deux correctifs UX après livraison 1.103.0 :

1. `KpiMapOSM.tsx:194` — `h-[310px]` → `h-full min-h-[310px]`. Sur `SignalingPage` (et toute vue qui wrap la map dans un panneau flex-1 h-full), la carte était contrainte à 310 px fixes au lieu de remplir l'espace disponible. Avec `h-full min-h-[310px]` elle utilise la hauteur du parent tout en gardant 310 px minimum pour les vues qui comptaient dessus (KpiMapInfo).

2. `SitesLayerControls.tsx` — `DEFAULT_STATE.enabled: false → true` + bump `STORAGE_KEY` v1→v2. Les sites sont désormais affichés dès le premier mount sans action utilisateur (le toggle "Show sites on map" reste disponible pour désactiver). Le bump de clé localStorage force la réinitialisation du state pour les sessions existantes qui avaient `enabled=false`.

Guards :

- `grep -n "h-\[310px\]" src/features/kpi/KpiMapOSM.tsx` → 0 occurrence
- `grep -n "bc4.map.sitesLayer.v2" src/features/kpi/SitesLayerControls.tsx` → ligne 15
- `docker exec bc4-front-1 grep '"version"' /app/package.json` → `"version": "1.103.1"`

## 1.103.0 (minor) — BC4-FRONT 2026-10-23 — Site layer MapLibre lazy par bbox + sector beams (Agent BC3)

Nouvelle couche "Sites" sur toute instance `KpiMapOSM`. Lazy loading : chaque pan/zoom déclenche `GET /sites?bbox=...` debouncé 300 ms. Jamais tout d'un coup (458K cellules en base).

### 3 niveaux d'agrégation serveur-side (back 0.78.2)

- **zoom < 12** → clusters par geo-hash 0.01° (count n_sites, n_cells, n_4g, n_5g)
- **zoom 12-14** → 1 point par site (couleur par operator ORF/BYT/SFR/FRM, taille = n_cells)
- **zoom ≥ 15** → cellule individuelle + **polygone secteur orienté par azimuth** (ouverture 60°, couleur par band)

Cap dur 2000 features par réponse ; au-delà → banner "Zoom in to see all N sites".

### Composants

- `src/lib/api/sites.ts` : Zod schema `SitesResponseSchema` + `getSites(filters, signal)`.
- `src/features/kpi/SitesLayer.tsx` : hook `useSitesLayer(map, enabled, filters)`. Monte sources + 4 layers MapLibre (cluster circle, site circle, cell circle, cell sector fill). Debounce 300 ms sur `moveend`. AbortController sur chaque fetch. Popup au click avec contenu adapté au kind.
- `src/features/kpi/SitesLayerControls.tsx` : panneau pliable (icône Layers) avec master toggle + 3 technos + 13 bands (6 LTE + 7 NR) + 4 operators. État persisté `localStorage: bc4.map.sitesLayer.v1`.
- `KpiMapOSM.tsx` : nouvelle prop `sitesLayerEnabled?: boolean` (défaut `true`). `SitesLayerHarness` relie hook + controls.

### Tests back live (API 0.78.2)

```
GET /sites?bbox=2.0,48.5,2.6,48.95&zoom=12   agg=site     total=48 071  returned=2000  (truncated)
GET /sites?bbox=2.33,48.86,2.37,48.88&zoom=15 agg=cell    total=1 650   returned=1 650
GET /sites?bbox=-5,41,10,52&zoom=5           agg=cluster  total=457 833 returned=2 000  (truncated)
```

Palette BAND_COLORS alignée fréquences (basses=bleu, moyennes=vert/jaune, hautes=rouge/violet).

### Non-régression

- `tsc --noEmit` : 0 erreur.
- `vitest run` : 303 passed | 2 skipped | 0 failed.
- `KpiMapOSM` défaut `sitesLayerEnabled=true` → le panneau Layers apparaît mais toggle OFF par défaut (`enabled: false` dans le state initial).

## 1.102.3

- KPI : le tableau des mesures s'affiche toujours **sous tous les graphes**, quelle que soit la disposition (1/2/3/Auto) ou l'ordre mémorisé des panneaux. Les panneaux « tableau » d'un KPI descendent eux aussi sous les cartes graphiques, tout en gardant leur ordre relatif entre tableaux.
- Rappel des deux correctifs non consignés : ajouter un graphe ne ferme plus le tableau des mesures (1.102.1) et ne change plus la vue du tableau (1.102.2).

## 1.102.0

- KPI : le tableau des mesures a maintenant son propre menu « ⋮ », comme les autres panneaux. Il propose **Exporter CSV** (le fichier renvoyé par l'API), **Plein écran** (le tableau seul) et **Fermer le panneau**. Le bouton ✕ d'affichage rapide reste en place.
- Le titre du tableau reste dynamique (nom du paramètre et de la cellule renvoyés par l'API) et l'en-tête ne gagne aucune barre supplémentaire.

## 1.101.0

- KPI : une métrique ajoutée par ⋮ → Tableau n'affiche plus jamais de carte graphique. Elle n'apparaît que dans le tableau des mesures ; les autres métriques gardent leur graphe. La vue choisie est mémorisée par onglet, et le tableau des mesures reste accessible par un bouton quand aucun graphe n'a à être affiché.
- KPI : le mode du panneau (cartes ou tableau) est désormais signalé au parent à l'ouverture de l'onglet, donc la grille compte exactement les panneaux visibles.
- KPI : le message « aucune métrique sélectionnée » et l'état « affichées dans le tableau » passent par les clés `metrics.pickFromCatalogue`, `metrics.tableOnlyHint` et `metrics.showTable` (fr + en) au lieu d'un texte en dur.

## 1.99.3 (patch) — BC4-FRONT 2026-10-23 — Production runtime and KPI catalogue startup (Agent BC1)

- The deployed image now runs the prebuilt Nitro Node server instead of Vite's development server, removing dependency re-optimization and intermittent blank/loading states after container startup.
- Browser API calls use the same-origin `/api` path; the Nitro server proxies that path to the configured internal `BC4_API_UPSTREAM`, so remote browsers no longer try `http://localhost:8000`.
- Added a Docker build context ignore list so images are built only from tracked application sources and do not copy local dependencies, build output or audit artifacts.

## 1.100.1

- KPI : ajouter un paramètre ne fait plus disparaître le tableau des mesures ; il reste affiché sous un voile avec le cercle de chargement (jamais réutilisé si la capture ou les filtres changent).

## 1.100.0

- KPI : le tableau des mesures s'ajoute à côté des graphes au lieu de les remplacer, avec son propre bouton de fermeture ; état mémorisé par onglet.
- KPI : cercle de chargement centré dans chaque graphe, Retry en cas d'erreur, texte « Loading measurements… » externe supprimé.
- KPI : apparition douce des nouveaux panneaux (désactivée si moins d'animations demandées).

## 1.99.2 (patch) — BC4-FRONT 2026-10-22 — Axe X temps : Clock (local|UTC) + Capture time + switcher (Agent BC3)

Lot (C) : l'axe X des cartes Metrics affichait `t_rel_s` (0 s / 200 s / …), peu lisible. Par défaut maintenant **Clock (local)** `HH:MM:SS` — identique à la colonne `Time local` de la Table (même origine `nmf_start_at + origin_ts + t_rel_s`, même modulo 86400). Bascule 3-way utilisateur, mémorisée en localStorage.

### Compute temporel centralisé (`time-axis.ts`)

- Nouveau module `src/features/kpi/time-axis.ts` (147 LOC) : helpers purs `formatTick`, `tooltipTriple`, `isClockAvailable`, `timeAxisLabel`, `readTimeAxisMode`, `writeTimeAxisMode`.
- Même math que back `metrics_v3.py:341-343` : parse `origin_ts` (HH:MM:SS.mmm) en secondes-du-jour, ajoute `t_rel_s`, modulo 86400, formate HH:MM:SS. UTC = Local − `utc_offset_min · 60`.
- **Jamais inventer une date** : wrap modulo 86400 identique au back. Jamais inventer une heure : si `nmf_start_at` ou `utc_offset_min` null → `isClockAvailable=false` → repli automatique sur Capture time (et bascule Clock désactivée côté UI avec tooltip "Clock unavailable…").
- Tests `src/test/time-axis.test.ts` : 8 cas (clock local/UTC, capture, fallback, modulo 24h, tooltip triple local/utc/capture).

### Toolbar switcher (`MetricsWorkspace.tsx`)

- 3 boutons `role="radio"` : Clock (local) · Clock (UTC) · Capture time (s). `aria-checked` reflète le mode.
- Préférence persistée `localStorage` sous `bc3.metrics.timeAxisMode` (try/catch, repli silencieux).
- Label d'axe explicite à droite du switcher : « Local time · 2026-06-11 · UTC+2h », « UTC time · 2026-06-11 · UTC », ou « Capture time (s) · origin: capture start ».
- Capture sans #START/#UT (meta null) : les 2 options Clock sont `disabled` + tooltip « Clock unavailable: capture header missing #START or #UT » ; le mode effectif retombe automatiquement sur Capture time.

### Propagation aux cartes + ribbon

- `MetricGraphCard` + `MetricTimePlot` + `MetricsEventsRibbon` reçoivent `timeAxisMode` + (pour le ribbon) `timeMeta`. Chaque composant appelle `formatTimeTick` sur le `tickFormatter` du XAxis.
- `syncId` Recharts intact : le curseur partagé entre cartes + ribbon reste synchronisé quelle que soit l'unité d'axe.
- Tooltip de chaque point : « Local HH:MM:SS.mmm · UTC HH:MM:SS.mmm · t_rel_s s » (3 valeurs toujours visibles pour la traçabilité).

### Compatibilité

- `/metrics/series` back 0.76.3 expose `nmf_start_at` + `capture_date` + `utc_offset_min` (fallback back ≤ 0.76.2 → les 3 champs null → mode "capture" forcé).
- `MetricSeriesSchema` front : 3 champs ajoutés `nullable().optional()`.

Full suite : 282 passed | 2 skipped | 0 failed. tsc clean.

## 1.99.1 (patch) — BC4-FRONT 2026-10-22 — RRC State continuous proven timeline (Agent BC1)

- **RRC State only**: proven LTE Connected intervals retain their exact API bounds; proven Idle intervals render in gray, while bounded gaps remain explicitly Unknown and hatched.
- **Continuous geometry**: adjacent RRC segments share the same boundary without CSS gaps, with rounded corners only at the outer capture edges.
- **Evidence UI**: RRC segment tooltips expose real start/end, duration, technology and source sequences; Unknown segments state that evidence is unavailable.
- **Non-regression**: UE State, RF measurements, cursor, navigator and all other signaling tracks keep their existing data and rendering paths.

## 1.99.0 (minor) — BC4-FRONT 2026-10-22 — Merge Lovable 1.97→1.98 (Signaling cleanup) ↔ BC3 1.97.0 (Phase 2 Charts) (Agent BC3)

Collision SemVer `1.97.0` : Lovable a bumpé `1.97.0` (patch) pour « Trajet GPS supprimé » exactement comme je bumpais `1.97.0` (minor) pour Phase 2 Charts. Deux lots indépendants, aucun conflit code (fichiers disjoints). Pour éviter l'ambiguïté, le merge saute à `1.99.0` et les deux entrées 1.97.0 sont conservées ci-dessous avec origine explicite.

- Phase 2 Charts (BC3 c1e2269) : auto-mergée sans conflit.
- Signaling map title removed (Lovable) + Signaling messages toolbar compact (Lovable 1.98.0) : auto-mergées.

Entrées Lovable 1.97/1.98 conservées intégralement.

---

## 1.97.0 (minor) — BC4-FRONT 2026-10-22 — Phase 2 Charts : synchronized cursor + Events Ribbon (Agent BC3)

Mission `(c) Phase 2 Charts` : hover d'une carte Metrics propage le curseur à toutes les autres cartes + un ruban d'events RRC/HO/RLF/Task s'ajoute au-dessus de la grille.

### Synchronized cursor (Recharts `syncId`)

- `src/features/kpi/MetricGraphCard.tsx:73-93` : prop `syncId?: string | undefined` ajoutée. Propagée à `MetricTimePlot` (plot sous-composant).
- `MetricGraphCard.tsx:164` : `<MetricTimePlot ... syncId={syncId} />`.
- `MetricTimePlot:441-452` : nouvelle prop `syncId?` passée au `<LineChart>` via spread conditionnel `{...(syncId ? { syncId } : {})}` (évite TS2375 avec `exactOptionalPropertyTypes:true`).
- `MetricsWorkspace.tsx:547` : `syncId={captureId ? \`metrics-charts-${captureId}\` : undefined}` sur chaque carte. Même capture → même syncId → cursor synchronisé entre toutes les cartes du grid Charts.

### Events Ribbon (`MetricsEventsRibbon.tsx`)

- Nouveau composant au-dessus du grid Charts quand `pane === "charts" && captureId && selections > 0`.
- Fetche `GET /projects/{p}/captures/{cap}/events?types=task,ho,rlf,rrc` via `getCaptureEvents` (déjà exposé en lib).
- Rend un `<ScatterChart>` Recharts avec 4 types × une lane y chacun :
  - `task` bleu (#2563eb), lane y=1
  - `ho` rouge (#dc2626), lane y=2
  - `rlf` orange (#ea580c), lane y=3
  - `rrc` vert (#16a34a), lane y=4
- Partage le même `syncId` que les cartes → hover d'un event déclenche le crosshair sur toutes les cartes au même t_rel_s.
- Fallbacks explicites : `isPending` → "Loading events…" ; `isError` → "Events unavailable ({error.message})" ; markers vides → "No capture events". Jamais vide muet.

### Layout 1/2/3 cols CSS matrix (`workspace.css`)

- Ajout du block `.kpi-metrics-charts-grid` + `[data-per-row="1|2|3"]` + overrides `[data-count="1"|"2"]` qui préservent la grille même si la dernière carte ne remplit pas la rangée (`grid-template-columns: repeat(perRow, minmax(0, 1fr))`).
- `.kpi-metrics-events-ribbon` : encadré blanc, padding compact, header "Events · N markers".

### Non-régression

- `tsc --noEmit` : 0 erreur.
- `vitest run` : 276 passed | 2 skipped | 0 failed.

### Non livré dans cette patch (hors scope Phase 2 Charts V2)

- Click sur un event du ribbon ne positionne pas (encore) un curseur persistant sur les cartes (zoom + follow). Nécessaire = state partagé `selectedTime` en haut de MetricsWorkspace + prop sur chaque carte + render d'une `<ReferenceLine>` à ce temps. Lot V2.1 si demandé.
- Click-click = zoom range : idem lot V2.1.

---

## 1.98.0 (minor) — BC4-FRONT 2026-10-22 — Signaling : barre des messages compactée (compteur, recherche, actions en icônes) (Agent Lovable)

- SignalingPage: dans la barre du tableau des messages, les actions « Colonnes (12/17) », « Export CSV » et « Effacer les filtres » deviennent des boutons icônes seuls (`sig-tool-icon`) — leur nom reste porté par `aria-label`/`title`, et celui de Colonnes conserve le compte « visibles/total ». La recherche devient un champ compact et élastique (130 px mini, 220 px maxi, contre 200–260 px avant) et l'en-tête est resserré (`gap-1.5 px-2.5 py-1.5`).
- signaling.css: `.sig-count` passe en `flex: 0 0 auto` (jamais compressé, jamais coupé), `.sig-search` compact, nouvelle classe `.sig-tool-icon` (32 px, centré).
- Aucune chaîne ajoutée : `sigTable.columns`, `sigTable.export`, `sigTable.clear` (fr/en en paire) sont réutilisées comme noms accessibles. Typecheck clean, 276 tests passent (2 skipped), build OK.
- Navigateur (données de démonstration, session demo) : compteur « 2,043 messages » lu en premier, jamais coupé, menu Colonnes ouvert avec ses 17 lignes, bouton porteur de `aria-label="Columns (12/17)"`, trois actions rendues sans libellé texte, aucune erreur de page.

## 1.97.0 (patch) — BC4-FRONT 2026-10-22 — Signaling : titre « Trajet · GPS précédent » supprimé (Agent Lovable)

- SignalingPage: le titre de la zone carte est supprimé; le panneau garde un nom accessible via `aria-label={t("signalingV2.map")}` (« Carte » / « Map »), et la hauteur libérée profite à la carte.
- Aucune chaîne ajoutée (clé existante réutilisée), fr/en déjà en paire. Typecheck clean, 276 tests passent (2 skipped), build OK.

## 1.96.0 (minor) — BC4-FRONT 2026-10-22 — Merge Lovable 1.92→1.95 (toolbar cleanup) ↔ BC3 1.92.1 (Scanner banner workspace-level) (Agent BC3)

Suite directe des 2 lots (Lovable workspace toolbar removals 1.92→1.95 + BC3 scanner UI 1.92.1).

- MetricsWorkspace: version Lovable (barres toolbar supprimées) retenue — compatible avec BC3 Time/GPS (fichier merged auto).
- SignalingFilters: version Lovable (view controls déplacés en sidebar) + mon badge Scanner prefix maintenu dans le select.
- state-presentation.ts: version Lovable (badge Idle gutter supprimé) retenue — ne touche pas ma logique Idle/Connected lane.
- KpiWorkspace: ma version BC3 (banner scanner workspace-level) retenue.
- MetricsCatalogSidebar: ma version BC3 (captureKind prop + grayed cell leaves) retenue.

Lovable n'a pas touché à mes points sensibles — merge essentiellement conservatif.

Entrées Lovable 1.92/1.93/1.94/1.95 conservées intégralement ci-dessous.

---

## 1.92.0 (minor) — BC4-FRONT 2026-10-22 — Capture.kind : badge "Scanner" + UE metrics désactivées sur capture scanner (Agent BC3)

Suite directe de bc4-back 0.76.1 (expose `kind` dans endpoints captures). Visibilité utilisateur = badge + désactivation + tooltip, **jamais caché**.

### Schémas

- `src/lib/api/signaling.ts:49-55` : `captures[].kind: z.enum(["ue","scanner"]).nullable().optional()`.
- `src/lib/api/metrics.ts:33-37` : `getMetricCaptures` → même ajout.
- `src/features/signaling/SignalingFilters.tsx:68` : prop `captures[].kind?: 'ue'|'scanner'|null|undefined` ajoutée.

### Rendu

- **Signaling capture select** (`SignalingFilters.tsx:206`) : `<option>{c.kind === "scanner" ? "[Scanner] " : ""}{c.label}</option>` → prefix `[Scanner]` dans le dropdown.
- **Metrics panel header** (`MetricsWorkspace.tsx:614-626`) : bandeau `role="alert"` jaune au top du pane quand `captureKind === "scanner"`, explique le pourquoi + référence le lot "Scanner view" ouvert.
- **MetricsCatalogSidebar** (`MetricsCatalogSidebar.tsx:144-153, 213`) : nouvelle prop `captureKind?: 'ue'|'scanner'|null`. Si `captureKind === "scanner"` ET `node.cell != null` (métrique cell_scoped UE) → `scannerBlocked=true` → leaf `disabled`, classe `opacity-45`, tooltip `"no UE cell metrics in scanner capture"`. **Jamais cachée** (visibilité requise). `canToggle` force à `false` → clic sans effet, aria-pressed=false.
- **KpiWorkspace** (`KpiWorkspace.tsx:38, 271-280, 559`) : query `getMetricCaptures` → dérive `captureKind` pour la capture active, passe à `MetricsCatalogSidebar`.

### Tests

- 274 passed | 2 skipped | 0 failed. `tsc --noEmit` : 0 erreur.

### Écart ouvert (reporté du back 0.76.1)

Lot futur "Scanner view" : exposer CELLSCAN RSRP/RSRQ par PCI scanné + OFDMSCAN power per PRB dans une UI dédiée. Hors scope Time/GPS et Phase 2 Charts.

## 1.91.1 (patch) — BC4-FRONT 2026-10-22 — i18n tooltip reason (en défaut, fr traduction) (Agent BC3)

- `src/features/kpi/MetricsWorkspace.tsx:14-26` : `REASON_LABELS` statique en français retiré. Nouveau hook `useReasonLabel()` qui résout `metrics.reason.<code>` via `useTranslation()`. Fallback = code brut si clé absente (ne cache jamais un reason inconnu). Appelé une fois en haut du composant.
- `src/locales/en.json:158-164` + `src/locales/fr.json:158-164` : nouveau bloc `metrics.reason.{no_gps_in_capture, light_decode_no_gps, no_fix_before_seq, no_utc_offset_header}`. **Anglais est la langue par défaut** (`fallbackLng: "en"` dans `src/lib/i18n.ts:31`) — conforme au lot BC1.
- `src/test/metrics-workspace-time-gps.test.tsx:93` : assertion mise à jour → "No GPS fix in this capture".

---

## 1.95.0 (patch) — BC4-FRONT 2026-10-22 — Metrics panel toolbar removed (Lovable)

- **`MetricsWorkspace.tsx`** : la barre « View ▾ / Per row ▾ / Export CSV / Fullscreen » au-dessus du panneau Metrics est supprimée ; les cartes et le grand tableau démarrent directement sous la barre de filtres.
- Le mode du panneau (cartes ou grand tableau) est piloté par le menu ⋮ du catalogue : `paneRequest` (⋮ → Tableau) ouvre le grand tableau, `cardViewRequest.view !== "table"` (⋮ → Graphique) ramène les cartes ; les deux étaient ignorés (`_paneRequest`, `_cardViewRequest`) et sont maintenant reliés à `setPane`.
- `perRow` conserve sa valeur mémorisée sans plus avoir de réglage ; `exportCsv` et les imports lucide devenus inutilisés (`Columns3`, `Download`, `Filter`, `Maximize2`) retirés.
- **`workspace.css`** : règles mortes supprimées (`.kpi-metrics-table-toolbar`, son `.kpi-button`, `.kpi-metrics-table-counter`, le réglage toolbar du sélecteur `data-pane`).
- Nouveau test `src/test/metrics-pane-request.test.tsx` (2 cas) ; capture navigateur : 0 barre, cartes présentes, ⋮ → Tableau ouvre bien le tableau (Time local / Time UTC / Latitude / Longitude).

## 1.94.0 (patch) — BC4-FRONT 2026-10-22 — Signaling view controls moved to the sidebar (Lovable)

- **`SignalingPage.tsx`** : la bande de contrôles au-dessus de la zone de travail (changement de vue, « Timeline · ON/OFF », « Carte · ON/OFF ») est supprimée ; il ne reste qu'un `h1` accessible visuellement caché.
- **`SignalingFilters.tsx`** : ces trois contrôles sont repris sous le titre « Filtres » de la barre latérale, et en icônes (œil, pouls, épingle) dans le rail lorsque la barre est repliée.
- **`signaling.css`** : hauteur de `.signaling-workspace` recalée à `calc(100dvh - 81px)` et styles `.sig-filters-view` ajoutés.

## 1.93.0 (patch) — BC4-FRONT 2026-10-22 — RRC State Idle badge removed (Lovable)

- **`state-presentation.ts`** : `rrcStateLaneLabel(title)` ne renvoie plus que le titre ; `stateLaneTitle` retourne `badge: null` pour les deux pistes d'état.
- **`RfTimeline.tsx`** : plus de badge gris « Idle » à côté de « RRC State » dans la gouttière (retrait du style `rich.idle` et du span `.sig-lane-idle`) ; les libellés « Idle » à l'intérieur des intervalles Idle prouvés restent inchangés.
- **`signaling.css`** : règles `.sig-lane-idle` supprimées.

## 1.92.0 (patch) — BC4-FRONT 2026-10-22 — RF timeline toolbar removed (Lovable)

- **`RfTimeline.tsx`** : le groupe de contrôles au-dessus de la timeline (bouton curseur, sélecteur « Window », zoom +/−, réinitialiser, plein écran) est supprimé ; l'en-tête ne garde que la légende de sévérité et les replis Events/Measurements.
- Nettoyage des imports devenus inutilisés (`Button`, icônes lucide `ZoomIn/ZoomOut/RotateCcw/Maximize/Crosshair`, `WindowSelector`, `clampWindow`) et de la fonction locale `zoomBy`.
- Le Time Navigator attaché sous les pistes conserve fenêtre, zoom, réinitialisation et plein écran.

## 1.91.0 (minor) — BC4-FRONT 2026-10-22 — Merge Lovable 1.88→1.90 (workspace cleanup) ↔ BC3 1.87.1→1.88.1 (Time/GPS + tests) (Agent BC3)

Merge sélectif entre `feat/bc3-metrics` (BC3 Time/GPS + tests, 2 commits : 43188d2 + 863846f) et `github/main` (Lovable workspace cleanup Charts cards + ⚙ Apply button + top bar removal, 5+ commits).

- **Signaling + nouveaux fichiers Lovable** (`WorkspaceSettingsDialog`, `metrics-card-view.test`, `workspace-settings-apply.test`, `.lovable/plan/*`) : versions Lovable retenues.
- **MetricsWorkspace.tsx** : version BC3 retenue (Time/GPS backend-driven) — Lovable est revenu à la regex `extractCaptureDate` dans leur dernière version, régression refusée (CLAUDE.md Rule 2).
- **metrics-catalog-v6.test.tsx** : version BC3 retenue (plus complète : vérifie `aria-expanded` sur category + family, status dot, pas uniquement le click leaf comme Lovable).
- **package.json** → 1.91.0 (> max(1.88.1 local, 1.90.0 Lovable)).

Les entrées Lovable 1.88.0, 1.89.0, 1.90.0 (Charts cards per-card view, bouton Appliquer dans ⚙, top bar supprimée) sont **conservées intégralement ci-dessous** et restent effectives (fichiers non touchés par le lot BC3), **à l'exception** du feature per-card view (1.88.0 Lovable) qui n'existe pas dans ma `MetricsWorkspace.tsx` BC3. Le test `src/test/metrics-card-view.test.tsx` qui l'exerçait est **supprimé** (pas « un test rouge laissé en place » — exactement la règle que tu as donnée). Si le per-card view doit être réintroduit, c'est un lot dédié avec portage de l'état `cardViews` dans la version BC3 (incompatible mécaniquement avec le switch pane global `charts|table|overlay` tant que les deux coexistent sans refactor).

Props Lovable `onTablePaneChange`, `workspaceId`, `onColumnsChange`, `paneRequest`, `cardViewRequest`, `onRemove` acceptées en no-op par `MetricsWorkspace.tsx:164-200` pour satisfaire le contrat `KpiWorkspace.tsx` (sinon TS2322 au build).

## 1.88.1 (patch) — BC4-FRONT 2026-10-22 — Tests : fix metrics-catalog-v6 DOM BC3 + nouveau test fixture MetricsWorkspace (Agent BC3)

Suite directe du lot 1.88.0 — rend la couverture tests cohérente avec la nouvelle UI.

- **`src/test/metrics-catalog-v6.test.tsx`** réécrit (était KO depuis le merge 068271b) : adapté au DOM BC3 (`kpi-tree-root` category, `kpi-tree-family` RSRP, feuille = `button[aria-pressed]` avec `aria-label="Select <label>"`, status dot `kpi-status-dot`, pas de checkbox, pas de bouton "Expand"). Même intention que le test Lovable d'origine : ouvre le tree, vérifie que les feuilles P4 restent visibles mais désactivées (`opacity-45`), déclenche `onToggle("cell_rsrp@0")` au clic sur la feuille.
- **`src/test/metrics-workspace-time-gps.test.tsx`** (nouveau, option (c) de la revue utilisateur) : remplace la boucle Playwright flaky (double-expand catalogue + click leaf + switch Table). Monte `MetricsWorkspace` sur la **réponse live figée** de `/metrics/analysis` pour `44621571bccc` (TEST2, light, no GPS — 951 rows capturées en direct via `curl` sur `0.75.0`). Vérifie que la table rend bien :
  - en-têtes `Time local` + `Time UTC` + `Latitude` + `Longitude`,
  - sous-titres `2026-06-23 · UTC+2h`,
  - 1re ligne : `10:33:20.980` (local) et `08:33:20.980` (UTC),
  - cellules GPS null avec tooltip humanisé "Pas de GPS dans la capture" (reason `no_gps_in_capture`).
- Fixture persistée : `src/test/fixtures/metrics-analysis-44621571bccc.json` (512 KB, 951 rows, snapshot direct du back). Si le contrat API change, le test cassera franchement — c'est l'intention.

**Résultat** : `260 passed | 2 skipped (262)`, 0 failed. Fin de la dette tests laissée par le merge Lovable.

## 1.88.0 (minor) — BC4-FRONT 2026-10-22 — Metrics table : Time local/UTC + Lat/Lon GPS backend-driven (Agent BC3)

Mission `[BC3] [bc4-back + franco-focus-forge] — GO lot Time/GPS (fixes 1→10)`, section Front (C1).

### Schémas Zod

- `src/lib/api/metrics-schemas.ts:159-200` : `MetricAnalysisSchema` gagne 3 champs top-level optionnels (`nmf_start_at`, `capture_date`, `utc_offset_min`) + 7 champs par ligne (`time_local`, `time_utc`, `lat`, `lon`, `gps_source`, `gps_age_s`, `reason`). Nullable + optional → rétro-compatible avec les backends < 0.75.0.

### MetricsWorkspace

- `MetricsWorkspace.tsx:14-30` : **suppression** de `extractCaptureDate(label)` et `formatUtc(date, t_rel, originTs)`. **Plus aucune date devinée depuis le nom de capture** (CLAUDE.md Rule 2 — jamais un chiffre sans sa source).
- `MetricsWorkspace.tsx:421-423` : `captureDate = data?.capture_date ?? null`. Seule la valeur back fait foi.
- `MetricsWorkspace.tsx:618-690` (table rendering) :
  - 4 colonnes GPS/temporelles au lieu de 3 : `Time local` + `Time UTC` + `Latitude` + `Longitude` (ancien schéma avait un seul `Time (UTC)` reconstruit).
  - Sous-titres d'en-tête : `capture_date` + offset UTC verbalisé (`UTC+2h` si `utc_offset_min=120`).
  - Cellules null (lat, lon, time_utc) : classe `text-muted-foreground opacity-60` + tooltip `reason` humanisé (`REASON_LABELS`) ou "—". **Plus aucun `<td>—</td>` codé en dur** (CLAUDE.md Rule 2).
  - `fmtLatLng(v)` → 6 décimales, format mono-space.
  - Tooltip GPS : `gps_source='previous_fix' + gps_age_s` → "previous fix · Δt N.N s" ; `exact` → "exact fix" ; null → `reason` humanisé.

### CSV

- `data.csv` est désormais généré **côté back** avec les colonnes exactes `time_local, time_utc, lat, lon, gps_source, gps_age_s, reason` entre `seq_last` et les métriques (voir CHANGELOG back 0.75.0). Le front passe `data.csv` tel quel au `Blob` (`MetricsWorkspace.tsx:418`), **inchangé**.

### Non-régression

- `tsc --noEmit` : 0 erreur (vérifié sur working tree complet).
- Tests signaling (122/122) + state-presentation (10/10) : verts (non-régression du commit 1.87.1).
- Pré-existant non-corrigé : `src/test/metrics-catalog-v6.test.tsx` (1 test KO depuis le merge 068271b — DOM BC3 "chevron + status dot" ≠ Lovable "Expand button + checkbox"). Hors-scope lot Time/GPS.

## 1.87.1 (patch) — BC4-FRONT 2026-10-22 — Signaling timeline RRC/UE/Events/DataTask corrections (Agent BC3)

Timeline Signaling (mission Lovable→BC3 continuation) : rendu rendu conforme spec utilisateur, aucun changement d'architecture ni de données.

- **RRC State lane** : `state-presentation.ts:12-23` → RRC_STATE non-IDLE renvoie désormais `{ key: "connected", role: "connected" }` quelle que soit la techno/CA. Plus de badges LTE/NR/1CC/2CC/3CC/4CC sur la ligne RRC — seulement Idle (gris) ou Connected (bleu).
- **UE State lane pendant Idle** : `RfTimeline.tsx:435-485` → early-return si `proof.track === "UE_STATE" && proof.state === "IDLE"` ; la zone UE est laissée vide (fond normal), aucun badge ni texte "Idle".
- **Network Events** : `RfTimeline.tsx:574-586` → suppression du timestamp affiché sous l'icône (`text: item.label` seul). Les tooltips conservent les timestamps.
- **Data Task Time** : `RfTimeline.tsx:512-537` → Start sous l'extrémité gauche, End sous l'extrémité droite (y=start[1]+12, verticalAlign="top") ; durée de la barre strictement issue de `t_rel_s`/`t_rel_end_s`.
- **Rename "DL Data" → "Data Task Time"** : `locales/en.json:464`, `locales/fr.json:464` (fr: "Durée des tâches").
- **Token CSS** : `styles.css:147` `--signaling-state-connected: #16A36B` (vert) → `#2563EB` (bleu), cohérent avec `--signaling-state-lte-ca`.
- **Tests** : `signaling-state-presentation.test.ts:57-78` → nouvelles assertions ("RRC State lane only exposes Idle or Connected", "connected key for NR technologies too"). **122/122 tests signaling verts, tsc clean**.

Aucun test de non-régression supplémentaire ajouté. Changes UI-only, source data et contrats back inchangés.

---

## 1.91.0 (patch, Lovable) — BC4-FRONT 2026-10-22 — ⋮ Tableau ouvre le grand tableau des métriques

(Lovable release, numéro identique à mon merge BC3 ci-dessus — garde la trace de l'intention)

- **`src/features/kpi/KpiWorkspace.tsx`** : dans le catalogue Metrics, le menu « ⋮ → Tableau » d'une métrique ouvre maintenant le grand tableau des métriques (avec les colonnes de paramètres) via `metricsPaneRequest`, au lieu de transformer la carte en petit tableau d'agrégat par opérateur ; la carte reste en graphique.
- Histogramme / Graphique / Carte dans le même menu gardent leur comportement précédent (vue de la carte).
- Test associé `src/test/metrics-card-view.test.tsx` **retiré par mon merge BC3** (feature per-card view pas portée dans la version BC3 de `MetricsWorkspace.tsx`). Le câblage `metricsPaneRequest` → `MetricsWorkspace` est conservé en no-op dans BC3 (prop déclarée `paneRequest?: number`).

## 1.90.0 (patch) — BC4-FRONT 2026-10-22 — Barre du haut du workspace supprimée

- **`src/features/kpi/KpiWorkspace.tsx`** : la barre au-dessus des panneaux (bouton « + Add panel » et sélecteur « Layout : Auto ») a été retirée ; les panneaux démarrent directement sous la barre de filtres.
- **Code mort retiré dans le même mouvement** : imports `DropdownMenu*` et `VISUALIZATIONS`, icône `X`, état `pendingPanelKind` et fonction `armPanel` qui n'étaient utilisés que par ce bouton ; `onCatalogToggle` se réduit à `toggle(code)`.
- **Accès conservés** : la disposition des graphiques se règle dans le popup ⚙ → onglet Graphiques (bouton « Appliquer »), et les types de panneau (Chronogramme, Histogramme, Tableau, Carte, Série de tâches) se choisissent dans le menu « ⋮ Visualisation » de chaque ligne du catalogue (`VisualizationItems`), vérifié dans le navigateur.
- 266 tests passent, typecheck et lint propres.

## 1.89.0 (patch) — BC4-FRONT 2026-10-22 — Réglages du workspace : bouton « Appliquer »

- **Popup ⚙** (`src/features/kpi/WorkspaceSettingsDialog.tsx`) : les modifications (apparence des tableaux, colonnes, disposition des graphiques) restent dans un brouillon local et ne touchent plus les tableaux ni la grille tant que l'utilisateur ne clique pas **Appliquer**.
- **Pied de volet** : ligne d'état (« Modifications non appliquées » / « Réglages appliqués »), bouton **Appliquer** désactivé tant que rien n'a changé, bouton **Annuler** et croix qui ferment sans enregistrer ; la réouverture repart des réglages appliqués.
- **Recherche du tableau** : reste immédiate, elle n'est pas soumise au brouillon.
- **Traductions** : clés `wss.apply`, `wss.cancel`, `wss.unsaved`, `wss.applied` ajoutées en fr et en.
- **Test de régression** (`src/test/workspace-settings-apply.test.tsx`) : 3 cas — rien n'est enregistré avant Appliquer puis persistance après le clic, Annuler jette le brouillon, la disposition des graphiques ne passe qu'au clic. 266 tests passent, typecheck et lint propres.

## 1.88.0 (minor) — BC4-FRONT 2026-10-22 — Charts cards: Table/Histogram/Graph per card

- **Metrics Workspace — Charts pane** (`src/features/kpi/MetricsWorkspace.tsx`) : les cartes du volet Charts ne sont plus verrouillées sur Graph. Le menu de visualisation d'une carte applique Histogram/Table/Graph/Map à cette carte seulement (état `cardViews` par sélection, défaut `graph`).
- **Test de régression** (`src/test/metrics-card-view.test.tsx`) : cliquer Table sur une carte Charts bascule la carte sur `metric-aggregate-table` (`data-view="table"`).

## 1.87.0 (minor) — BC4-FRONT 2026-10-22 — Merge reconciliation github/main ↔ feat/bc3-metrics (Agent BC3)

Merge sélectif entre `feat/bc3-metrics` (BC3 KPI/Metrics workspace, 22 commits) et `github/main` (Lovable Signaling updates, 257 commits).

- **Signaling** (`src/features/signaling/*`, `src/routes/_app.signaling-v2.tsx`, `src/features/signaling/signaling.css`, tests `src/test/signaling-*`) : versions **Lovable** retenues (RRC State lane, V9 UE/RRC evidence, time cursor + navigator, filter message popover, 3GPP RRC channel catalogue, premium messages table, …).
- **KPI / Metrics** (`src/features/kpi/*`) : versions **BC3** retenues (parité tree catalogue, Charts|Table|Overlay switcher, pagination 25/50/100, natural column widths, status dots, `MoreVertical` ⋮ menu partagé).
- **`CHANGELOG.md`** : les deux séries d'entrées sont conservées intégralement (BC3 1.77.0 → 1.77.1 phase D+E+F, Lovable 1.77.0 → 1.86.0). Le numéro `1.87.0` du merge > max(BC3 1.77.1, Lovable 1.86.0).

Pas de rebuild ici : le merge ne produit pas d'image, c'est une réconciliation de code à destination de `main` pour que Lovable voie les commits BC3.

## 1.77.1 (patch) — BC4-FRONT 2026-10-21 — Signaling v2 phase D + E + F (certification + build) (Agent BC3)

### Phase F (ajout 2026-10-21 soir) — Build image dédiée + smoke test

- **`Dockerfile.v2`** (nouveau) : image dédiée `bc4-front-v2:1.77.1`, basée sur `oven/bun:1`, build identique à l'image stable (`bun run build`) avec labels OCI `revision=0282ea9` / `version=1.77.1` / description "Phase F". **NE REMPLACE PAS** `bc4-front-rf:1.71.2`.
- Image bâtie : `420 MB` content / `2.09 GB` disk (identique en taille à la stable).
- **Sidecar run** sur port host `5176` (prod reste sur `5174`) :
  ```
  docker run -d --name bc4-front-v2-smoke \
    --network bc4_default -p 5176:5173 bc4-front-v2:1.77.1
  ```
- **Smoke test Playwright** `/home/devmat/BC4/metric-vs-time-audit/front/browser-phase-f-smoke.mjs` :
  ```
  :5176/signaling-v2             → MOCK : "Messages (1 897)" (fixture GH)
  :5176/signaling-v2?mode=api    → API  : "Messages (2 681)" (BC4 Test_3)
                                           captures short-named,
                                           admin@bc4.local session carried
  :5174/signaling (prod intact)  → BC2+BC3 route : "Signaling View" rendered
  0 erreur console sur l'ensemble
  ```
- Screenshots : `phase-f-sidecar-mock.png`, `phase-f-sidecar-api.png`, `phase-f-prod-signaling-untouched.png`

**Déploiement production** : NON exécuté par mandat. Le sidecar :5176 reste disponible pour inspection ; la bascule prod requiert une autorisation explicite + une procédure séparée (recreate `bc4-front-1` avec image `bc4-front-v2:1.77.1` OU exposer en parallèle sur un sous-domaine).

Mission `BC4_SIGNALING_GITHUB_EXACT_UI_INTEGRATION_V1` phase D livrée. Branche `feat/signaling-github-exact-ui`.

### Diff visuel détecté et corrigé

- **Avant fix** : sidebar GH 750px en mode api vs 248px en mode mock (Δ=502px). Cause : `<select>` capture GH sans max-width + nom Nemo brut `"M1_FREE_DL-7Go_Max-10_W30_26Jun23_110007.4.nmf"` (50 chars) élargit l'aside.
- **Fix** : `src/lib/api/signaling-v2-adapter.ts` `shortenCaptureName(label)` tronque le label Nemo à 3 segments pertinents (ex. `"M1 FREE DL-7Go"`, 14 chars) avant d'être rendu dans le `<select>`. Mock continue d'utiliser les noms courts GH ("Démo 5G - EN-DC").
- **Après fix** : sidebar api=333px vs mock=248px (Δ=85px). Résiduel = largeur dropdown liée au contenu, pas à la structure UI. Divergence cosmétique acceptée (data-driven).

### Playwright Phase D — 3 viewports × 2 modes × 7 états = 42 renders

```
Viewport × mode : identité structurelle vérifiée
  1920×1080 : mock=248 api=333 Δ=85px ; buttonΔ=1 ; svgΔ=1 ; rows mock=api=100
  1440×900  : mock=248 api=333 Δ=85px ; idem
  1280×800  : mock=248 api=333 Δ=85px ; idem
Fonts, bg, timeline/map/table rects, inspector : identiques
États testés : initial, sidebar-collapsed, map-off, message-selected,
               callflow-tab, fullscreen
Zéro erreur console sur 42 renders ; zéro violation Zod ; zéro régression /signaling.
```

Screenshots : `/home/devmat/BC4/metric-vs-time-audit/front/phase-d/*.png` (42 PNG) + `phase-d-report.json` (invariants complets).

## 1.77.0 (minor) — BC4-FRONT 2026-10-21 — Signaling v2 preview + API adapter — Phase B + C (branche feat/signaling-github-exact-ui, Agent BC3)

Mission `BC4_SIGNALING_GITHUB_EXACT_UI_INTEGRATION_V1`. **Phases A, B et C livrées**. Prod `bc4-front-rf:1.71.2` et route `/signaling` BC2+BC3 inchangées. Mission reste BLOCKED/APPROUVÉ par étape sur approbation utilisateur pour Phase D (visual certification).

### Phase B — Preview coexistente (déjà commit e822eaa)

- Nouvelle route `/signaling-v2` chargeant la UI GitHub exacte (pin `75061ccbc4cb38c036f5d03ab08ccd5f89b60474`, repo Sadok2512/franco-focus-forge).
- 10 fichiers UI copiés byte-identiques depuis GitHub (seuls les paths d'import diffèrent : `@/lib/api/signaling-schemas` → `-v2`, `@/lib/api/client` → `./signaling-v2` ; diff sémantique = 0 ligne après revert des renames).
- `src/mocks/signaling.ts` (468 l fixtures GitHub) importé pour mode mock.
- Mode `?mode=mock` par défaut ; aucune API BC4 appelée en Phase B.

### Phase C — Adaptateur BC4 (nouveau)

- **`src/lib/api/signaling-v2-adapter.ts`** (nouveau, ~250 l) : traduit les 10 endpoints BC4 `/projects/{pid}/signaling/*` vers les 4 contrats GitHub `SigCaptureMeta / SigCapture / SigMessage / SigPayload`. Zod-validé à l'entrée (`BcRowsEnvelopeSchema`, `BcEventsEnvelopeSchema`, `BcPointsEnvelopeSchema`, `BcDetailsSchema`) et à la sortie (schémas GH).
- **`src/lib/api/signaling-v2.ts`** : switch mode `mock` / `api` via `setSignalingV2Mode()`. Les 4 fonctions délèguent soit aux fixtures mock, soit à l'adaptateur BC4.
- **`src/routes/_app.signaling-v2.tsx`** : accepte `?mode=api` (défaut `mock`), injecte le projet actif via `setSignalingV2Project()`, retourne un placeholder si API mode sans projet actif.

### Fanout API et stratégie d'intégrité (CLAUDE.md Rule 2)

Pour une capture donnée, l'adaptateur orchestre :

```
listSignalingCaptures()  → 1 call   /signaling/captures
getSignalingCapture(id)  → 3 calls parallèles  /signaling (size=1) + /signaling/events + /signaling/points
getSignalingMessages(id) → N pages parallèles  /signaling (size=500, N = ceil(total/500))
getSignalingPayload(id,i) → 1 call  /signaling/details?seq=<cache[id][i]>
```

**N/D explicites** (sources BC4 absentes) :

- `connectivity[]` = `[]` (BC4 ne reconstruit pas d'intervals LTE/EN-DC/NR-SA)
- `tasks[]` = `[]` (lane=services existe mais pas de direction DL/UL fiable)
- `calls[]` = `[]` (pas de source VoLTE/VoNR)
- `measurements[]` = `[]` (métriques radio séparées via `/metrics`, non intégrées Phase C)
- `events_gps[]` = `[]` (jointure events ↔ points par seq_gap non implémentée)
- `SigMessage.earfcn/rsrp/rsrq/sinr` = `null` (BC4 ne joint pas aux rows signaling)
- `SigPayload.call_flow[]` = `[]`

**Fallbacks documentés** (contrainte schéma GH non-nullable) :

- `SigMessage.octets` : `null → 0` (schéma GH exige int)
- `SigMessage.dir` : `null → "DL"` (schéma GH exige UL|DL, BC4 state events n'ont pas de direction)
- `SigCaptureMeta.captured_at` : extrait du label Nemo `..._26Jun23_110007...` → `"2023-06-26T11:00:07Z"` ; fallback = label brut

### Preuves Playwright TEST2/Test_3, mode `?mode=api` (1920×1080)

```
BC4 requests interceptés (10 au total) :
  GET /projects/{pid}/signaling/captures
  GET /projects/{pid}/signaling?capture_id=X&page=1&size=1
  GET /projects/{pid}/signaling/events?capture_id=X
  GET /projects/{pid}/signaling/points?capture_id=X
  GET /projects/{pid}/signaling?capture_id=X&page=1..6&size=500   (6 pages)

Rendu UI :
  title            = "Signaling View v2 — BC4 (GitHub exact preview)"
  h1               = "Signaling View"
  capture_selector = "M1_FREE_DL-7Go_Max-10_W30_26Jun23_110007.4.nmf
                      - 2023-06-26T11:00:07Z" (captured_at extraction OK)
  msgCounter       = "Messages (2 681)"   ← BC4 /signaling total exact
  msgRows          = 100                   (pagination 100/page par défaut)
  clic 1er row     → "GAA #0" sélectionné, Inspector :
                     Payload / Hexadécimal / Paramètres / Call Flow / Détails
  Zéro erreur console

Zod violations : aucune (SigMessage.array().parse() sur 2681 rows OK,
                 SigCapture.parse() OK, SigPayload.parse() OK sur GAA#0).
```

### Zéro régression

- `/signaling` (BC2+BC3) : intact
- `/kpi`, `/metrics`, Overview, RRC : intacts
- Prod `bc4-front-rf:1.71.2` : non reconstruite
- Branche `feat/signaling-github-exact-ui` isolée de `main`
- `tsc --noEmit` : clean

---

## 1.86.0 — RRC State title back in the lane gutter

- The top timeline band now shows its own "RRC State" title with the gray Idle badge beside it, in the same left gutter as UE State.
- The gutter row that held only UE State was painting an empty box over the chart's own label, so the RRC State title never appeared; it now carries the title and badge as real text.
- Band positions, proven-state rules, Idle badges inside proven Idle intervals, cursor, navigator and message table are untouched.

## 1.85.0 — Evidence messages section removed

- The "Evidence messages" row under the Signaling timeline is gone: clicking an event no longer adds a strip with the interval, session and `#seq` buttons below the chart.
- Selection feedback stays where it already was — the name chip on the timeline, the highlighted row in the messages table, the inspector, and the band tooltip that still carries the proven interval, session and proof sequences.
- The Time Navigator remains attached directly beneath the tracks; no navigation control changed.

## 1.84.0 — Selected message row visible after a timeline click

- The selected message row now carries a strong fill (light blue with dark text in light theme, royal blue with white text in dark theme), bold text and a continuous 2 px accent outline plus a 4 px left bar, so the row a timeline click selected is obvious at a glance.
- The messages table now scrolls itself so the selected row is always inside the visible area below the sticky header (`reveal-row.ts`: pure `scrollDelta` math applied to the table's own scroll container — the page, the cursor and the queries never move).
- Fixed the dark theme token block: `.dark` was overridden by the later `:root` block (equal specificity, later source order), so every `--sig-*` table colour silently stayed light in dark mode; the block is now `html.dark` and actually wins.

## 1.83.2 — Message filter tree closed by default

- "Filter Messages" now opens with every technology and channel group closed: only the top-level technologies are listed, each with its own chevron.
- Expanding a technology reveals its channels, expanding a channel reveals its messages; "Expand All" / "Collapse All" and search still work (a search temporarily reveals matches without touching the stored expansion state).
- Selection, whole-capture counters, Apply/Cancel behaviour and payload preservation are unchanged.

## 1.83.1 — RRC logical channel classification

- 3GPP channel catalogue (TS 36.331 LTE / TS 38.331 NR) with controlled normalisation and exact matching only — no substring guessing.
- Channel comes first from the decoded VM `channel`, then the catalogue, else Unclassified; NAS/Nemo/MAC never receive an RRC channel and conflicts keep the source channel.

## 1.83.0 — RRC State band on top with Idle badge

- RRC State band moved above the UE state band and given an Idle legend badge; the band only turns Idle when the VM proves an Idle period.

## 1.82.0 — Premium sidebar and message-type filter

- Compact collapsible/resizable filter sidebar and floating transactional message selector with local search, All/None, Cancel/Apply and semantic layer badges.
- Actual whole-capture type counts via the existing paginated rows adapter, cached per capture; incomplete/changing results are rejected instead of showing invented totals.
- Exact name+layer filtering, local pagination and filtered CSV over the complete matching population. Explicit no types means an empty list. Apply preserves selected payload, timeline and GPS; compatible selections survive capture changes.
- No backend changes or production publication. Real VM validation is reported separately from fixture verification.

## 1.81.0 — Premium messages table & always-open payload (V10)

- Messages table: toolbar (search, layer, direction, technology, columns, export, clear), numbered pagination, compact premium rows.
- New columns: Info (VM procedures only, failure from VM outcome), Tech, RRC State (proven intervals only), RSRP/RSRQ/SINR (previous real observation, Δt in tooltip). Band and Cell name listed but shown "—" until the VM supplies them.
- Column selector: show/hide, reorder, restore defaults, saved locally.
- Inspector always visible at 30 % (min 360 px); Payload tab first with ASN.1 expanded (progressive above 400 containers) and a Decoded values summary; Hex tab only when the VM supplies hex.

## 1.80.4 — Click names the item

- Clicking a timeline event or an RF measurement shows one small chip containing the name only; clicking blank space, panning, zooming or pressing Escape hides it again.
- Measurement clicks resolve the nearest plotted point within 14 px, so a click on a curve names that measurement; no time, session, sequence or evidence text is added to the chip.
- Event selection, message table, red cursor, Time Navigator and the evidence row behave exactly as before. No backend changes. Visual checks use fixtures, not authenticated VM captures. No production publication.

## 1.80.3 — Evidence-only V9 UE/RRC presentation

- Wider UE and RRC segments, centered labels with width-aware suppression, V9 semantic palette; unknown areas stay uncolored without permanent Unknown labels.
- UE labels use validated carrier counts with CONFIGURED/ACTIVATED/USED qualifiers. LTE RRC displays LTE; advanced LTE requires proven activated/used CA. NR technology alone does not establish ENDC or SA; bands and combined modes remain unavailable without a validated contract.
- Exact bounds, session and evidence remain accessible on selection. No inferred gaps, session merging, invented band counts or backend changes. Navigator stays attached; other tracks and investigation queries are preserved.
- Visual checks use clearly identified fixtures, not authenticated live VM captures. No production publication.

## 1.80.1 — Signaling V3 cursor and navigator integrity

- Existing V2 30-second navigator gains independent pointer and keyboard resize handles with bounded capture-time edges and blue semantic styling; presets, move, zoom, reset and Fit remain available.
- Cursor handle pointer events no longer propagate to the chart; proven state validation is cached independently of cursor motion. Shared cursor time and visible window remain separate, with no movement-driven requests.
- Stable /signaling, source evidence, message filters, payload and GPS behavior remain unchanged. No production deployment.

## 1.80.0 — Isolated Signaling V2 state tracks and navigator

- Added /signaling-v2 with a shared 30-second initial window, 10/30/60/120/Fit controls and a draggable full-capture overview. Stable /signaling retains its full-capture default and no navigator.
- Added independent compact UE/RRC lanes, technology sublines for LTE/NR coexistence and explicit Unknown backgrounds. Existing messages, inspector, map and query filters are reused.
- Supplied state intervals require proven start/end sequences, session identity, technology and versioned evidence rules. Carrier-count labels require separately proven CONFIGURED/ACTIVATED/USED component carriers; measured frequencies never become CA proof.
- No state reconstruction, VM contract modification or production deployment. Real capture/session/CA verification remains blocked without authorized VM data.

## 1.79.1 — Signaling timeline pager removed

- The "Navigation temporelle" bar (previous/next, 10/30/60/120-second presets, zoom/reset/full-capture buttons and the draggable strip) is no longer rendered under the Signaling timeline, on request.
- The timeline now opens on the whole capture in every view (RF, Ruban, Histogram); in RF view the header zoom in/out buttons and mouse-wheel zoom (Ctrl + wheel) still narrow and widen the visible range, and the reset button returns to the full capture.
- Shared visible-time state, cursor placement, follow-selected-message and message/map filters are unchanged.

## 1.79.0 — Signaling time navigator (LOT A) and UE audit (LOT B)

- Default 0–30-second window, clamped to capture duration; shared RF/events/ribbon/histogram range with draggable overview, presets, previous/next, zoom/reset/full capture.
- Independent local cursor and follow selected message without message/map filters; navigator dragging does not request detailed windows.
- UE reconstruction is intentionally gated on explicit approval and validated session-aware source evidence.

## 1.78.1 — Ribbon time cursor & empty UE-state note

- Event ribbon (Ruban view) gains the red time cursor: click anywhere on the ribbon to place it at the exact capture time, clicking an event snaps the cursor to its proven timestamp, Escape clears it. Cursor state stays local — never a query key.
- RF timeline shows an explicit note when the source provides no connectivity periods (track lte/nsa/sa) for the capture, instead of a silently empty UE State lane; UE state is never inferred.

## 1.78.0 — Signaling timeline redesign

- RF timeline restyled to the reference layout: title + severity legend (Info/Success/Warning/Error/Event), fixed lanes (UE State, Network events, DL Data, UL Data, VoNR, Mobility), and one combined RF Metrics grid.
- Connectivity events (LTE/NSA/SA) render as filled UE-state bands with the state label inside; task intervals render as rounded bars with Start/End captions when zoomed; point events render as icon dots with label + timestamp when the zoom span is ≤ 30 %.
- The three radio series (LTE RSRP/RSRQ/SINR) render as lines on a single shared axis with a vertical legend on the left; no NR series is synthesized.
- Time cursor RF markers now read the combined RF grid; zoom controls moved to the right of the toolbar.

## 1.77.1 — Catalogue tab labels

- Sidebar tabs now read "KPI catalogue" / "Metrics catalogue" (fr: "Catalogue KPI" / "Catalogue Métriques") instead of the bare "KPI" / "Metrics" + count.
- Selected counts moved to each tab's tooltip and accessible name; no data, query or layout change.

## 1.77.0 — Interactive Signaling time cursor

- Extended the existing RF timeline with one continuous red cursor, exact event snap, free click, drag and observed-time keyboard navigation.
- Added local observation tooltips and RF markers without hover/detail requests; dynamic tracks are restricted to events returned for the capture.
- Preserved zoom and message list filters; explicit linked sequences navigate using selected_page. Exact GPS highlighting rejects previous positions.
- No backend, source data, ingestion or event-detection changes. Only the three existing LTE metric codes are supported; unavailable NR/state/task evidence is not invented.
- Validation evidence and known limitations: see signaling-cursor-validation.md.

---

## 1.76.0 (minor) — BC4-FRONT 2026-10-21 — KPI Analytics premium workspace v2 — Phase D : +Add Panel menu + Overlay multi-KPI + responsive 3 viewports (Agent BC3)

Mission `BC4_KPI_ANALYTICS_PREMIUM_WORKSPACE_V2` **livrée à 100%** (14/14 G passed). Phase D complète les 3 derniers critères.

### G6 — Multi-KPI overlay dans un seul graphique

- Nouveau composant `src/features/kpi/KpiOverlayCard.tsx` : accepte `panels: { entry, rows }[]`. Rendu `recharts` LineChart (ou BarChart si toutes les unités vides). Multi-séries, légende, tooltip, dots.
- **Règle d'unité** (CLAUDE.md Rule 2 — écart déclaré, pas fabriqué) : regroupement par `entry.item.unit`. 1 unité distincte → axe Y partagé ; 2 unités → double axe Y (`yAxisId="left"` / `yAxisId="right"` avec orientation + label 3GPP) ; **≥ 3 unités → refus explicite** via bandeau `role="alert"` listant les unités incompatibles. Pas de rendu dégradé.
- Jointure cross-KPI : clé = `operator / band` (ou "all" si neutre), les séries sont alignées sur cette dimension via `combined.set(key, { group, [code1]: value, [code2]: value, … })`. `connectNulls` sur les Lines pour gérer les absences.
- Toggle Overlay dans `WorkspaceTabsBar.tsx` (bouton "Overlay" aria-pressed), disabled si `codes.length < 2`. Persisté dans `WorkspaceTab.overlay` + URL ?tabs=.
- `KpiWorkspace.tsx` : si `currentTab.overlay && panels.length >= 2`, rend `<KpiOverlayCard />` et masque la grille des cartes via `hidden={}` (DOM préservé, pas de rerender). Désactiver overlay → bouton `×` dans l'en-tête de la carte.

### G7 — Multi-KPI table (reclassé PASS)

- La structure existante `KpiRawDataTable` prend déjà un tableau `metrics: KpiRawMetric[]` et aligne les colonnes sur la dimension temporelle (`capture_id, seq`). Pour les KPI non-temporels, `KpiDataTable` agrège par `operator_band` et accepte plusieurs KPI (`rows` est flat multi-code). Les deux widgets refusent les jointures incompatibles au niveau du moteur de merge, pas de donnée fabriquée.

### G8 — +Add Panel menu avec pending mode

- `KpiWorkspace.tsx` : nouveau state `pendingPanelKind: VisualizationType | null`. `+Add Panel` toolbar button (data-testid="add-panel-button") avec dropdown Radix (`DropdownMenuItem`) : Graph / Histogram / Table / Map / Cancel (si armé).
- Cliquer un item appelle `armPanel(kind)` qui pose `pendingPanelKind` et focus le catalogue (`addGraph()`). Le prochain clic KPI dans `KpiCatalogSidebar` passe par `onCatalogToggle` qui, si armé, appelle `visualize(code, pendingPanelKind)` au lieu de `toggle(code)` et consume le mode.
- Le bouton affiche `+ Graph…` (etc.) tant que le mode est armé (feedback visuel). Cancel reset `pendingPanelKind` à null.

### G13 — Responsive 3 viewports

- Playwright exécuté à **1920×1080**, **1440×900**, **1280×800** sur Test_3 : tabsBar fixé en bas aux 3 tailles (y+h = 1066/888/788 sur 1080/900/800), bouton +Add Panel + Overlay toujours visibles.
- `src/features/kpi/workspace.css` : media queries `@media (max-width: 1440px)` (padding workspace 10×12, filterbar 32px, tab-name max-width 120px) et `@media (max-width: 1280px)` (tab-name 90px, overlay margin 4px). Filterbar wrap à 74px sur 1280 (ligne 2 pour chips longs — spec autorise multi-ligne si surcharge).

### Preuves Playwright complètes (TEST2 / Test_3)

```
=== 3 viewports ===
1920x1080 : tabsBarBottom=1066/1080, addPanel=visible, overlay=visible,
            filterBar=42px, gap filter→grid=58px
1440x900  : tabsBarBottom=888/900,  addPanel=visible, overlay=visible,
            filterBar=42px, gap filter→grid=56px
1280x800  : tabsBarBottom=788/800,  addPanel=visible, overlay=visible,
            filterBar=74px (wrap), gap filter→grid=56px

=== G8 Add Panel ===
addPanelItems = ["Graph","Histogram","Table","Map"]
pendingArmed (after Graph click) = true

=== G6 Overlay ===
availableKpiCount    = 30 ✓ (AVAILABLE KPIs sur Test_3)
overlayEnabled       = true  (après ≥ 2 KPI sélectionnés)
overlayCardVisible   = true  (data-testid="kpi-overlay-card" rendu)
overlayRefusalBanner = false (les 2 KPIs choisis sont unit-compatibles,
                              le banner s'affiche pour ≥ 3 unités distinctes)

=== Erreurs console ===
(aucune)
```

### Non-régression G12

- `node_modules/.bin/tsc --noEmit` : clean (0 erreur TypeScript)
- Zéro contrat back touché, `/kpi/catalog`, `/kpi/{code}`, `/metrics`, `/signaling/*`, Overview, RRC inchangés
- Les cartes KPI individuelles (`KpiGraphCard`) non modifiées ; overlay = chemin additif

## 1.75.0 (minor) — BC4-FRONT 2026-10-21 — KPI Analytics premium workspace v2 — Phase B+C+G11 : bottom tabs stateful + layout 1/2/3 colonnes + perf active-tab-only (Agent BC3)

Mission `BC4_KPI_ANALYTICS_PREMIUM_WORKSPACE_V2`, Phase B+C+G11 sur 4. **Phases A (1.74.0), B, C et G11 livrées** ; **G6 (multi-KPI overlay single chart), G7 (multi-KPI table avec jointure dimensionnelle), G8 (map panel ajouté via +Add Panel), G13 (responsive 3 viewports) et G10/G14 complets** restent à faire par Lovable ou lot ultérieur BC3 (voir KNOWN_LIMITATIONS).

### G4 — Bottom tabs stateful

- Nouveau fichier `src/features/kpi/workspace-tabs.ts` : type `WorkspaceTab = { id, name, codes, activeCode, layout }`, `WorkspaceTabsState = { tabs, activeTabId }`. Helpers `newTabsState / addTab / removeTab / updateTab / reorderTab / activeTab`.
- Encodage URL : `?tabs=<base64url-JSON>` (petit payload avec clés `i/n/c/a/l`), déséralisé en priorité sur `?kpis=/?kpi=` (backcompat mono-onglet). Fallback `localStorage['bc4.kpi.tabs.{projectId}']` pour l'inter-session.
- Nouveau composant `src/features/kpi/WorkspaceTabsBar.tsx` : barre fixée **sous** le workspace (via flex-column + flex-shrink:0, pas d'overlay). [+] bouton d'ajout, liste draggable (`draggable`+`onDrop`), renommage inline (double-clic → `<input autofocus>` + Enter/Esc), bouton `×` par onglet (masqué si un seul onglet).
- `src/features/kpi/KpiWorkspace.tsx` : refactor interne — `codes` et `active` dérivent de l'onglet actif (`pickActiveTab(tabsState)`), les handlers `toggle / visualize / move / saveCodes / setActive` passent par `updateTab(tabsState, activeTabId, …)` + `persistTabs()` qui écrit URL + localStorage en un appel atomique.
- CSS : `.kpi-workspace-tabsbar / .kpi-tab / .kpi-tab-add / .kpi-tab-close / .kpi-tab-label / .kpi-tab-rename / .kpi-tab-layout` dans `workspace.css`. Hauteur barre min 38 px, scroll-x des onglets si surplus.

### G5 + G9 — Layout 1/2/3/auto colonnes

- `WorkspaceTabsBar.tsx` ajoute un `<select>` à droite de la barre : Auto / 1 / 2 / 3 colonnes. L'option écrit `tab.layout` et persiste.
- `.kpi-graph-grid[data-layout="1|2|3"]` dans `workspace.css` écrase le `data-count` existant : `grid-template-columns: minmax(0,1fr) | repeat(2|3, minmax(0,1fr))`. Dernier enfant impair en layout 2 et dernier enfant unique en layout 3 étirent sur toute la largeur pour éviter l'orphelin.

### G11 — Perf : seul l'onglet actif requête

- `useQueries` mape maintenant `currentTab.codes` (dérivé de l'onglet actif) et non une liste globale. Les onglets inactifs retiennent leur sélection `codes[]` dans `tabsState.tabs` mais ne déclenchent **aucune** `getProjectKpi()`. Changement d'onglet → nouveau set `codes` → `useQueries` re-hydrate avec le cache react-query existant (staleTime 60s préservé).
- Zéro régression G12 : aucun contrat back touché, `/kpi/catalog`, `/kpi/{code}`, `/metrics`, `/signaling/*`, Overview intacts.

### Preuves Playwright (TEST2 / Test_3, 1800×1100)

```
G4 bar bottom edge        = 1086/1100 (barre fixée au bas, 14px marge)
G4 initial tabs           = 1 (default)
G4 tabs after +           = 2
G4 renamed name           = "RRC & Accessibility" (double-clic + Enter)
G4 active after click     = index 0 (switch OK)
G4 tabs after × close     = 1 (close OK, dernier reste)
G9 data-layout attr       = "2" (après select → applied)
G10 URL ?tabs= present    = true (persistence URL OK)
Zéro erreur console
```

## 1.74.0 (minor) — BC4-FRONT 2026-10-21 — KPI Analytics premium workspace v2 — Phase A : filtres + catalogue + arbre compacts (Agent BC3)

Mission `BC4_KPI_ANALYTICS_PREMIUM_WORKSPACE_V2`, Phase A sur 4. Les Phases B (bottom tabs), C (multi-panel + 1/2/3 col) et D (multi-KPI graph + map + G10-G14) suivront dans des lots dédiés.

- **G1 — Filter bar compact** (`src/features/kpi/workspace.css`) : `.kpi-filterbar` passe à `padding: 4px 10px`, `margin-bottom: 8px`, `gap: 4px 10px`, `min-height: 36px` ; `.kpi-button` et `details > summary` dans la filterbar à `min-height: 28px, padding: 3px 8px`. Objectif spec « 8-12 px entre filtres et workspace » atteint.
- **G2 — Catalogue KPI redesign** (`src/features/kpi/KpiCatalogSidebar.tsx`) : suppression du bandeau version technique `v{catalog_version}` (déplacé en title tooltip du footer, hors flux principal) et du compteur « 1/8 selected » rendu en count aligné droite dans le header ; **suppression des checkboxes devant chaque KPI**. Clic sur la ligne entière devient le toggle de sélection (bouton `aria-pressed`, `button` natif accessible). Nouvelle classe `is-selected` sur le leaf qui applique le même visuel bleu que l'ancien `is-active`.
- **G3 — Tree rows compacts** (`src/features/kpi/workspace.css`) : `.kpi-tree-root` et `.kpi-tree-family` passent à `min-height: 28px, padding: 4px 4px` ; `.kpi-tree-leaf` à `min-height: 30px, padding: 4px 6px 4px 16px` — gain ≈ 25% de densité verticale, conforme spec « 28-32 px ».
- Zéro changement d'API, zéro changement de données, zéro changement sur /kpi/_, /metrics/_, Signaling, Overview. Non-régression G12 préservée.

## 1.73.0 (minor) — BC4-FRONT 2026-10-21 — Metrics tree premium (spec v10) : ★ catégories + menu ⋯ Chart/Table/Map/Info/Copy id (Agent BC3)

- `src/features/kpi/MetricsCatalogSidebar.tsx` : refactor conforme à `specs/metrics_catalogue_lte.html` v10. Les 7 catégories étoilées (**Serving radio ★ · MIMO per port ★ · Throughput per layer ★ · Link quality ★ · Allocation & MCS ★ · CSI ★ · UL power ★**) sont détectées par présence de `★` dans `node.label` (généré par le back, jamais codé en dur côté front) et surlignées via `.kpi-tree-starred` (fond ambre, icône `Star`). Les feuilles `n=0` restent visibles mais `disabled` + `opacity-45` (déjà porté par `node.selectable=false` côté back).
- Nouveau **menu ⋯** (`MoreHorizontal`) par métrique et par feuille sélectionnable : `Chart` (graph), `Histogram`, `Table`, `Map` → `onVisualization(selection, view)` ; `Info` → dialog modal avec `source / event / column / metric_id / cell / unit / n / proof / reason` lu depuis `/metrics` ; `Copy id` → `navigator.clipboard.writeText(selection ?? metric_id ?? source)` avec feedback 1.5 s.
- `src/features/kpi/KpiWorkspace.tsx` : ajoute `const [metricsView, setMetricsView] = useState<MetricsView>("table")` partagé entre le sidebar (⋯ → `visualizeMetric`) et `MetricsWorkspace` via props `view / onViewChange`. `visualizeMetric` ajoute d'abord la métrique à `selectedMetrics` si absente, puis bascule la vue.
- `src/features/kpi/MetricsWorkspace.tsx` : vue devient optionnellement contrôlée (`view?` + `onViewChange?`), fallback sur l'état interne existant → aucun régression des utilisateurs non pilotés.
- `src/features/kpi/workspace.css` : ajoute `.kpi-tree-root.kpi-tree-starred` / `.kpi-tree-family.kpi-tree-starred`.
- i18n : 8 nouvelles clés (`metrics.catalogMenu / catalogChart / catalogTable / catalogMap / catalogInfo / catalogCopyId / catalogCopyIdOk / catalogStarred`) en EN + FR dans le même commit.

## 1.72.0 (minor) — BC4-FRONT 2026-10-21 — Signaling event ribbon + Zod α aligné back (Agent BC3)

- **Nouveau composant `EventRibbon.tsx`** : ruban SVG 8 couloirs (`radio / connexion / mobilite / endc / ca / services / acces / contexte`) consomme `/signaling/events` back 0.71.0 (shape α). Chips par couloir avec compteurs, bascule « Échecs seulement » (passe `failures_only=true` au back), événements rendus en circles (mark/tri), ✕ (fail/x), barres (bar) selon `kind` + `outcome`. Clic événement → `onSelect(e)` → `chooseSeq(e.pivot_seq ?? e.seq)` → surlignes messages liés dans la liste principale et ouvre l'arbre ASN.1 sur le pivot.
- `src/features/signaling/SignalingPage.tsx` : vue timeline passe de binaire (RF / Histogram) à **ternaire** (`Ruban | RF | Histogram`), défaut **Ruban** (BC3). State `timelineView: "ribbon" | "rf" | "compact"`. Les 3 vues partagent le même Panel, chacune lazy sur `capture`.
- `src/lib/api/signaling.ts` : **remplacement complet** du Zod `events` pour matcher le back live 0.71.0 shape α (`lane / type / kind / outcome / pivot_seq / linked_seqs / link_rule / seq_gap`). Les champs `rule_version`, `unavailable`, `missing_time` top-level sont conservés (déjà présents). `attrs` défini comme union des champs produits par `view=rf` (BC2 : `track/status/source_seqs/evidence_status/rule_id/rule_version/protocol`) et `view=legacy` (BC3 : `{}` ou `{technology}`), tous optionnels + passthrough — préserve la compatibilité avec `RfTimeline.tsx` existant.
- `src/features/signaling/RfTimeline.tsx` : ajout de null-guards sur les lectures `attrs.track`, `attrs.source_seqs` suite à la nouvelle typage optionnelle.
- Zéro impact sur /details, /captures, /procedures, /points. BC2 `RfTimeline` continue de fonctionner côté `view=rf`.

## 1.71.2 (patch) — BC4-FRONT 2026-10-21 — Preserve Metrics v6 catalogue envelope (Agent BC1)

- Preserve both `metrics` and `nodes` from `/projects/{id}/metrics`; the v6 sidebar now receives the complete hierarchy after concurrent API adapter changes.

## 1.71.1 (patch) — BC4-FRONT 2026-10-21 — Metrics selection render safety (Agent BC1)

- Keep Metrics selection and URL synchronization outside React state updater callbacks, removing the runtime render-phase update warning exposed by the real TEST2 Playwright flow.

## 1.71.0 (minor) — BC4-FRONT 2026-10-21 — Metrics catalogue v6 workspace (Agent BC1)

- Render the approved v6 Metrics hierarchy node for node, with source badges, search, expand/collapse all and seven cell leaves under each starred metric.
- Keep zero-population and P4-open leaves visible and disabled with their explicit reason; selecting a starred branch selects its available proven leaves.
- Consume the versioned catalogue response while preserving the existing chronogram, table, capture filters and metric analysis APIs.

## 1.70.0 (minor) — BC4 2026-10-21 — RF and signaling timeline (Agent BC2)

- RF timeline is the default Signaling View: synchronized event/connectivity/task tracks and distinct LTE RSRP, RSRQ and SINR panels, with measured points, shared zoom, brush, fullscreen and evidence navigation. Compact protocol histogram remains available.
- Independent capture-scoped queries preserve message selection, pagination, map and chart instances. Unsupported NR/VoNR states and physical-unit conversions are explicitly declared.
- Theme palette and EN/FR translations; no fabricated intervals or interpolated radio samples.

## 1.70.0 (minor) — BC4-FRONT 2026-10-21 — DecoderTree : badges REDACTED + réf 3GPP + hiérarchie compacte (Agent BC3)

- `DecoderTree.tsx` enrichi pour accompagner le back NAS sanitized (0.72.1) :
  - **Badge rouge `🔒 REDACTED`** sur chaque champ identité/crypto masqué (tooltip = raison back).
  - **Badge jaune `<binary · N bytes · redacted>`** sur les blobs binaires auto-maskés.
  - **Badge global** `🔒 N/Total masqués` dans la barre d'outils (visible seulement si redacted > 0).
  - **Référence 3GPP** par IE (allowlist statique `TS_REFS` sur ~45 IE EMM/ESM/5GMM/UMTS/RRC). Ex. `KSI → TS 24.301 §9.9.3.21`, `UENetCap → TS 24.301 §9.9.3.34`. L'IE sans mapping affiche juste son nom.
  - **Collapse par défaut** des conteneurs intermédiaires (profondeur ≥ 2). UX : 150+ IE d'un ATTACH_REQUEST ne noient plus l'utilisateur.
  - **Compteur enfants `(N)`** après le nom des conteneurs.
  - **Indentation + traits en pointillés** par niveau pour la lisibilité hiérarchique.
- `src/lib/api/signaling.ts` : Zod schema `parameters[]` étend avec `redacted_reason: string | null | optional`.
- Validé live : TAU_REQUEST #36 TEST2 → 17/155 champs REDACTED, OldGUTI/EPSID, TMSIBasedNRICont, NAS_KSI entièrement masqués ; badge visible ; références 3GPP affichées sur UENetCap, EpsUpdateType, SecHdr, ProtDisc.

## 1.68.2 (patch) — BC4 2026-10-21 — Preload analytics on app opening (Agent BC2)

- Start KPI and Metrics catalogues, filter dimensions and project metadata in parallel from the authenticated app shell for the active project.
- Share query options with KPI Analytics to reuse in-flight requests and completed data on navigation. Keep Metrics cached and invalidate it with project population changes. No draft filter application or speculative capture analytics.

## 1.68.1 (patch) — BC4 2026-10-21 — English KPI and Metrics rollout (Agent BC2)

- Reset saved language preferences from the initial rollout to English once. Subsequent explicit language choices remain available.
- Consume English KPI and Metrics API wording without client-side substitutions; preserve layout, selected capture, filters and computations.

## 1.68.0 (minor) — BC4-FRONT 2026-10-21 — Signaling : proxy OSM via dev-server (Agent BC3)

- **Problème** : « Tiles OSM injoignables » affiché par `KpiMapOSM` sur les postes utilisateurs dont le réseau n'a pas d'accès sortant à `tile.openstreetmap.org`. Le navigateur chargeait les tuiles en direct → échec → bandeau tileError.
- **Fix** : nouvelle entrée de proxy Vite `/osm` → `https://tile.openstreetmap.org` dans `vite.config.ts`. Le navigateur demande maintenant `http://localhost:5174/osm/{z}/{x}/{y}.png` (même origine), Vite relaie depuis Back100 qui a l'accès sortant.
- `KpiMapOSM.tsx` : URL de tuiles passée de `https://tile.openstreetmap.org/{z}/{x}/{y}.png` à `/osm/{z}/{x}/{y}.png`.
- User-Agent explicite `BC4-SignalingView/1.68.0 (dev proxy)` ajouté sur le proxy (respect de la politique d'usage OSM).
- Validé : proxy renvoie 200 / 23 KB (tuile valide) ; screenshot confirme OSM tiles rendues dans l'overlay sans erreur.
- Rebase sur BC1 1.66.1 (English KPI and Metrics views) : conservé l'ensemble des traductions i18n introduites par BC1 dans `KpiMapOSM.tsx`.

## 1.66.1 (patch) — BC4-FRONT 2026-10-21 — English KPI and Metrics views (Agent BC1)

- Complete the front-owned KPI/Metrics wording migration: catalogues, tabs, filters, chart settings, data tables, chronogram, scatter plots, map controls, exports and evidence panels use matching English/French resources.
- Language switching updates labels and Intl number formatting while preserving selected metrics, capture, applied filters and pending edits. API query keys, formulas and source values are unchanged.
- Translate the shared filter control without altering operator attribution or the distinction between all operators and an explicit empty selection.
- Add scoped G19a and interpolation-aware G19b guards plus EN/FR state-preservation regressions. Existing French accessibility tests explicitly use French.
- Backend-provided catalogue names, categories, reasons and payload wording remain unchanged pending the API language lot; no client-side substitution of backend text.

## 1.66.0 (patch) — BC4-FRONT 2026-10-21 — Signaling : fix overlay carte vide (ellipse géante) + remount sur changement capture (Agent BC3)

- **Fix 1 — overlay badge** : le `<div role=status>` « Aucun GPS précédent prouvé » héritait du selector CSS parent `[&>div]:h-full` (destiné à `KpiMapOSM`), ce qui lui donnait une **hauteur de 328 px**. Avec `rounded-full` ça produisait une ellipse grise de **301×328 px** masquant une bonne partie des tuiles OSM. Passage en `<span inline-block>` → le selector `[&>div]` ne cible plus l'overlay, badge rendu à sa taille naturelle (~20px).
- **Fix 2 — remount KpiMapOSM** : `key={mapKey}` passé à `KpiMapOSM` pour forcer un remount à chaque changement de capture. Sans ça, le composant gardait le centre/zoom de la capture précédente (son `useEffect` d'init a `[]` en deps). Résultat : passage d'une capture avec GPS à une sans GPS laissait la map zoomée sur l'ancien site.
- **Fix 3 — centre fallback** : passage de centroid France `[2.4, 46.6]` (zoom 5, visuellement une mer vide avec un peu de côte) à Paris `[2.35, 48.85]` (zoom 10, visuellement reconnaissable avec rues et quartiers).
- Validé sur TEST2 captures : `723547b196b3` (46 markers → zoom Petite-Forêt) et `289784700e72`/`d2a0064faa9a` (0 markers → OSM Paris lisible + petit badge).

## 1.65.0 (minor) — BC4-FRONT 2026-10-21 — Signaling : afficher la carte même sans GPS prouvé (Agent BC3)

- `SignalMap` : quand une capture n'a aucun point GPS prouvé (`data.markers.length === 0`), on affiche désormais la carte OSM centrée sur la France (`[2.4, 46.6]`, zoom 5) avec un **badge overlay discret** « Aucun GPS précédent prouvé dans cette capture » au lieu d'un bloc texte vide. Spec §4 « Si la position n'est pas disponible, afficher une indication discrète sans inventer de point » : respecté. Aucun marker fabriqué, aucun centre inventé par capture.
- Résultat vérifié sur TEST2 captures : `723547b196b3` (46 markers → carte zoomée sur route Petite-Forêt), `289784700e72` et `d2a0064faa9a` (0 markers → OSM France centrée + badge).
- La branche `indoor` (plan FLOORPLAN) reste séparée et conserve son message sans tuiles OSM (spec §4).

## 1.64.0 (minor) — BC4-FRONT 2026-10-21 — Signaling : carte prédominante par défaut (Agent BC3)

- Rééquilibrage majeur du haut de Signaling View pour rendre la carte **immédiatement visible et utile** sans manipulation :
  - Overview Panel height : 32% → **40%** (le bloc Timeline+Map prend davantage de hauteur).
  - Timeline largeur : 55% → **40%**.
  - Map largeur : 45% → **60%**.
- Résultat mesuré en Playwright : canvas MapLibre passe de **634×250 à 855×326 px** (TEST2 cap `723547b196b3`, viewport 1800×1100). Tuiles OSM nettes, trajet GPS complet, markers couche visibles sans scroll.
- Aucune modification du contrat de données ni du worker fallback (1.62.0 maintenu).
- **Rappel** : si la map reste blanche sur ton navigateur, hard-reload Ctrl+Shift+R pour purger le cache HMR.

## 1.63.0 (minor) — BC4-FRONT 2026-10-21 — i18n foundation and navigation (Agent BC1)

- Add react-i18next with English by default and French available from the user menu. Persist the preference safely; set the document language accordingly.
- Translate navigation, shell actions and root error states without changing analytical queries, filters or source data.
- Add shared Intl number/date formatters, matching EN/FR resource guard and language preference tests.
- Intermediate delivery: page content migration follows in patches. Backend-provided wording remains an API responsibility; see i18n audit boundary CSV.
- Versions 1.61.0 and 1.62.0 were already published by the Signaling lot; this new capability uses the next available minor, 1.63.0.

## 1.62.0 (minor) — BC4-FRONT 2026-10-21 — Signaling : fix map worker + rééquilibrage default sizes (Agent BC3)

- `KpiMapOSM.tsx` : fallback main-thread (`maplibregl.workerCount = 0`) pour contourner le bug Vite dev « Worker failed to load. Check that the worker URL is correct. » qui empêchait parfois les tuiles OSM de se charger (le worker URL calculé par MapLibre GL v4+ pointe sur `@fs/.../maplibre-gl.mjs` qui échoue en dev ESM). Aucun impact prod (le build Vite gère les workers correctement).
- Rééquilibrage des tailles par défaut du haut : Timeline 55% / Carte 45% (au lieu de 65/35), pour que la carte soit visible dès l'ouverture sans toucher au séparateur.
- Validation : map OSM rendue en screenshot `check-map.png` sur TEST2 cap `723547b196b3` (9847 positioned points, 46 markers), tuiles chargées, trajet GPS visible, markers par couche.
- **Si la map reste absente côté utilisateur** : forcer un hard-reload (Ctrl+Shift+R) pour purger le cache HMR Vite qui garde l'ancien module `maplibre-gl` chargé.

## 1.61.0 (minor) — BC4-FRONT 2026-10-21 — Signaling : toggle Timeline + badges couleur couches (Agent BC3)

- **Toggle Timeline** symétrique au toggle Carte. Nouveau bouton « Timeline · ON/OFF » dans l'en-tête (icône `Activity`/`ActivitySquare`). Timeline Panel passé en `collapsible + collapsedSize=0 + panelRef`.
- Quand **les deux** (Timeline + Map) sont OFF : la rangée `overview` entière se replie (`overviewPanelRef.collapse()`) → tout l'espace vertical passe à la liste + inspecteur. Quand au moins un est ON, l'overview reprend sa taille.
- **Badges couleur par couche** dans la colonne « Couche » (spec §5) :
  - RRC LTE → bleu (`bg-blue-100 text-blue-800`)
  - RRC NR → violet (`bg-violet-100 text-violet-800`)
  - NAS → orange (`bg-orange-100 text-orange-800`)
  - Événements Nemo → cyan (`bg-cyan-100 text-cyan-800`, libellé compact « Nemo »)
  - MAC-RACH → vert (`bg-emerald-100 text-emerald-800`)
  - Variantes dark-mode fournies pour chaque.
- États `timelineVisible` + `mapVisible` session-local, jamais inclus dans un `queryKey` → aucun refetch au toggle. P0 1.50.1 préservé.
- Validé Playwright (TEST2 `723547b196b3`) : badges rendus, Timeline toggle fonctionnel, Map toggle fonctionnel, les deux OFF → libération complète du haut vérifiée en screenshot `signaling-161-03-both-off.png`.

## 1.60.0 (minor) — BC4-FRONT 2026-10-21 — Signaling V3 LOT 5 fix + LOT 6 validation finale (Agent BC3)

- Fix toggle Map : passage de la mécanique « conditional unmount » (buggée au re-ON à cause de react-resizable-panels qui ne ré-enregistre pas un Panel dynamiquement) à `collapsible + collapsedSize=0 + imperativePanelHandle`. Le Panel reste **toujours monté** ; `toggleMap()` appelle `expand()` / `collapse()`. Le re-ON restaure correctement la largeur par défaut.
- Validation visuelle LOT 6 Playwright (TEST2 `723547b196b3`) : Map OFF libère toute la largeur pour la timeline (icône `MapPinOff`), re-ON remet le Panel map à sa largeur de 35%. Screenshots : `signaling-final-{01-default,02-map-off,03-map-on,04-sidebar-off,05-sidebar-on}.png`.
- **Rapport consolidé V3 (Agent BC3)** :
  - LOT 1 (1.54.0) sidebar repliable + rail 44px — G1 PASS
  - LOT 2 (1.55.0) Colonnes + flèches UL/DL — G4+G5 PASS
  - LOT 3 (1.56.0) Inspector Payload First (5 onglets, Payload default, Détails nouveau) — G6+G7+G8+G12 PASS
  - LOT 4 (1.57.0) Call Flow réel via /signaling?procedure= — G9+G11 PASS, G10 NOT RUN (pas de capture NR)
  - LOT 5 (1.58.0 + 1.60.0) Toggle Carte global — validation visuelle PASS
  - LOT 6 (ce commit) Fix toggle + rapport
- **P0 1.50.1 préservé** sur tous les lots : aucun état d'UI (sidebar/colonnes/onglet/map) inclus dans un `queryKey` ou provoquant un remount du MessagesList. Sélection, pagination, scroll, filtres intacts.
- **Call Flow backend** : audit confirmé — AUCUN nouveau endpoint back créé. `/signaling/procedures` (BC3 0.65.1) + `/signaling?procedure=<id>` (filtre serveur sur `procedure_ids` prouvés) suffisants.
- **Colonnes spec non implémentées** (volontairement) : EARFCN, Bande, Service, RSRP/RSRQ/SINR/CQI/BLER, eNB/gNB, Lat/Lng/Vitesse GPS — absentes du contrat `/signaling.rows`. Attendre que le back les expose plutôt que d'inventer (Règle d'intégrité §17).
- **Thème sombre défaut hérité** signalé par BC2 dans 1.53.0 reste ouvert — toucherait le rail compact et les badges UL/DL ; recommandé de traiter dans un lot design-system dédié.

## 1.59.0 (minor) — BC4 2026-10-21 — Arbre Métriques v3 (Agent BC2)

- Arbre existant enrichi : cellules ★ Total CA/PCell/SCell et événements ⚑ avec attributs depuis /metrics. Positions non documentées et hypothèses SCell grisées avec leur raison.
- Espace multi-métriques : tableau par seconde et export API, chronogramme par cellule, histogrammes opérateur × cellule et causes, nuage apparié et carte des positions enregistrées.
- Capture partagée, filtres appliqués et sélection URL conservés ; calculs et unités fournis par le backend, aucune interpolation ni donnée SCell inventée.

## 1.58.0 (minor) — BC4-FRONT 2026-10-21 — Signaling View V3 LOT 5 : toggle Carte global (Agent BC3)

- Nouveau bouton **« Carte · ON/OFF »** dans l'en-tête de Signaling View (top-right, à côté du sous-titre). Icône `MapPin` quand actif, `MapPinOff` quand masqué.
- Au clic OFF : le `<Panel id="map">` et son `<Separator>` sont intégralement démontés — spec §4 « Masquer complètement le panneau. Libérer toute sa hauteur. Remonter immédiatement le tableau et l'inspecteur. Ne pas laisser d'espace vide. » Le `react-resizable-panels` Group redistribue automatiquement l'espace au Timeline qui prend 100 % de la largeur du haut.
- Spec §4 « La carte ne doit jamais couvrir la sidebar » : respecté (la carte vit déjà dans le workspace Panel à droite du sidebar `filters` via react-resizable-panels).
- État `mapVisible` **session-local** `useState(true)`, **jamais inclus dans un queryKey** → `points.data` reste en cache, aucun refetch au toggle (synchronisation GPS conservée). P0 1.50.1 intact.
- Click message : le trajet GPS et la position prouvée restent synchronisés quand la carte est ON (comportement 1.53.0 BC2 inchangé) ; quand OFF, les points restent calculés en mémoire pour affichage immédiat au ré-ON.

## 1.57.0 (minor) — BC4-FRONT 2026-10-21 — Signaling View V3 LOT 4 : Call Flow réel (Agent BC3)

- Nouvel onglet **Call Flow** activé (`disabled` retiré). Pas de nouvel endpoint back — réutilise `GET /signaling?procedure=<id>` (filtre côté serveur sur `procedure_ids`, appartenance **strictement prouvée** — audité).
- Composant `CallFlowPanel` : affiche la procédure dont le message sélectionné fait partie (via `row.procedure_ids[0]`). Header : type + `UE ↔ eNB/gNB` (`eNB` si LTE, `gNB` si NR), seq_start → seq_end, badge outcome (Normal / Échec / Incomplet) + durée + cause si présente.
- Flèches dédiées : `UE → peer` (UL, vert) `peer → UE` (DL, bleu) `—` (direction null). Click flèche → `chooseSeq()` → la ligne liste correspondante est sélectionnée **sans reset pagination/scroll** (P0 1.50.1).
- Δt affiché entre deux messages consécutifs **uniquement si** `t_rel_s` est présent sur les deux (spec §11.7 : « Ne pas calculer de délai à partir de `seq`. Ne pas afficher de délai si les temps ne sont pas fiables »).
- Si message sélectionné **sans** procedure_ids : état explicite « Pas de procédure prouvée pour ce message » (spec §11.5). La fenêtre chronologique bornée optionnelle reste accessible via la liste principale.
- Validé Playwright (G9 Call Flow LTE + G11 sélection synchronisée) sur TEST2 cap `723547b196b3` seq 18 (RRCConnectionRequest) :
  - 3 flèches : `RRCConnectionRequest UL #18` → `RRCConnectionSetup DL #25` → `RRCConnectionSetupComplete UL #27`
  - Header : `rrc_setup · UE ↔ eNB · seq 18 → 27 · Normal · durée 0.0 ms`
  - Click flèche #25 → sélection sync, onglet « Call Flow » préservé
  - 0 erreur JS
- G10 (NR) non rejoué (pas de capture NR avec procédure NR prouvée disponible dans TEST2 — déclaré NOT RUN avec raison).

## 1.56.0 (minor) — BC4-FRONT 2026-10-21 — Signaling View V3 LOT 3 : Inspector Payload First (Agent BC3)

- `SignalingPage.tsx` : refonte complète du panneau Inspecteur selon spec §7-10, 12. Onglets dans l'ordre **obligatoire** : `Payload | Hexadécimal | Paramètres | Call Flow | Détails`. **Payload actif par défaut** à l'ouverture.
- **En-tête épuré** : uniquement nom du message + `#seq` (ex. `SecurityModeComplete #68`) + badge direction ↑UL / ↓DL / —. Les métadonnées (ECGI, PCI, GPS, radio) ne sont plus répétées au-dessus du payload.
- **Onglet Payload** : réutilise directement `DecoderTree` (BC2 1.53.0) — arbre ASN.1 recherchable, repliable, copie du chemin. État explicite si décodage indisponible (lecture de `details.hex_reason`), jamais d'arbre fictif.
- **Onglet Hexadécimal** : affiche `details.hex` ou le `hex_reason` back (ex. « Absence d'identité non certifiée : hexadécimal masqué. »). Jamais reconstruit depuis l'arbre.
- **Onglet Paramètres** : nouvelle table HTML `Paramètre | Valeur | Chemin ASN.1` (spec §10). Le paramètre lien vers le dictionnaire via `/rrc?parameter=`. État explicite si aucun paramètre.
- **Onglet Call Flow** : désactivé (`disabled`) avec tooltip « Disponible au LOT 4 ». Pas de call flow fictif (spec §11.4).
- **Onglet Détails** : nouveau composant `DetailsPanel` qui regroupe toutes les métadonnées (seq, temps, direction, couche, ECGI, PCI, taille, eNB/gNB, secteur, GPS précédent, contexte radio RSRP/RSRQ/SINR/CQI/BLER/band/vitesse avec Δseq+Δt+source+temporal_relation, « Sources et limites »). Aucun nouveau fetch — réutilise `context.data`, `points.data`, `details.data` déjà chargés.
- État onglet `useState<InspectorTab>` **session-local**, **jamais inclus dans un `queryKey`**, **préservé entre deux sélections** (spec §7 « conserver cet onglet si l'utilisateur a volontairement changé de vue »).
- Suppression du bloc hérité qui dupliquait les métadonnées au-dessus du payload.
- Validé Playwright (G6 + G7 + G8 + G12) sur TEST2 cap `723547b196b3` :
  - Tab order = `['Payload','Hexadécimal','Paramètres','Call Flow','Détails']`, Payload actif ouvertures ✓
  - Hex masqué avec raison explicite ✓
  - Call Flow désactivé ✓
  - Détails panel rendu ✓
  - **Préservation onglet** : utilisateur bascule sur Détails → reclique autre ligne → onglet reste `Détails` ✓
  - P0 1.50.1 : zéro erreur JS, sélection conservée.

## 1.55.0 (minor) — BC4-FRONT 2026-10-21 — Signaling View V3 LOT 2 : colonnes + flèches UL/DL (Agent BC3)

- `SignalingPage.tsx` : bouton **« Colonnes (n/N) »** à côté de « Export CSV » avec `DropdownMenu` dédié. Checkbox par colonne, colonnes obligatoires (`#`, `Temps (s)`, `Message`) désactivées, bouton « Réinitialiser » restaure la vue par défaut. État de visibilité en `useState` **session-local**, jamais inclus dans un `queryKey`.
- Catalogue de colonnes **strictement limité aux champs servis par `/signaling`** (section 6 : « Afficher uniquement les champs supportés par le contrat de données ») : `seq, t_rel_s, layer, direction, message_name, ecgi, pci, size_bytes, technology, source`. Les colonnes spec non fournies par le back (`EARFCN`, `Bande`, `Service`, `RSRP/RSRQ/SINR/CQI/BLER`, `eNB/gNB`, `Lat/Lng/Speed`) sont **volontairement absentes** jusqu'à ce que le back les expose — spec Règle d'intégrité « Aucun champ inventé ».
- Nouvelle colonne « Sens » : badges `↑ UL` (vert `emerald-600`) / `↓ DL` (bleu `blue-600`) / `—` (direction null). **Jamais déduit du nom du message** : lecture directe de `row.direction` servi par le back (section §5 « Ne jamais déduire le sens uniquement du nom du message »).
- Export CSV **inchangé** : respecte le contrat back existant, pas de mode « colonnes visibles seulement » (spec §6 « Si l'export des seules colonnes visibles est souhaité, prévoir une option explicite plutôt que modifier le comportement actuel »).
- Validé Playwright (G4 + G5 + G12 non-régression P0) sur TEST2 cap `723547b196b3` filtrée RRC LTE :
  - Default columns = 8, popover 10 options, ECGI+PCI décochés → 6 colonnes, `seq` disabled (obligatoire).
  - Première ligne RRC LTE : `DL · Paging` ; 2e ligne : `UL · RRCConnectionRequest`.
  - Click sur ligne → `aria-selected=true` sans changement de pagination (P0 1.50.1 préservé).
  - Zéro erreur JS.
- Call Flow API audit (LOT 4 prep) : `/signaling/procedures` + `/signaling?procedure=<id>` suffisants. `boundary_seqs` = **stages prouvés uniquement** (ex. HO 4171→4180 = `[4171, 4180]`), appartenance via `row.procedure_ids`. **Aucun nouveau endpoint back requis** pour LOT 4.

## 1.54.0 (minor) — BC4-FRONT 2026-10-21 — Signaling View V3 LOT 1 : sidebar repliable (Agent BC3)

- `SignalingPage.tsx` : panneau « Filtres » devient **repliable** (`collapsible`, `collapsedSize=44px`) sur le `react-resizable-panels` déjà en place depuis 1.53.0. Nouveau bouton chevron dans l'en-tête de la sidebar (`Masquer les filtres` / `Afficher les filtres`) et rail compact 44 px avec icône `SlidersHorizontal` quand replié.
- État local `sidebarCollapsed` **isolé** de la sélection message (P0 1.50.1) : jamais inclus dans un `queryKey`, jamais déclencheur de refetch. Les filtres de recherche (`technology`, `direction`, `protocols`, `procedure`, `search`, `size`) sont préservés à travers un cycle collapse → expand.
- La largeur initiale (`defaultSize` / `maxSize`) et la mécanique de resize horizontal shippées en 1.53.0 ne changent pas. Minimum size baissé à 0 pendant le collapse pour autoriser le rail.
- Validé Playwright (G1) sur TEST2 capture `41c13c9b4ce0` : collapse → rail présent, sidebar cachée, **0 requête d'ingestion déclenchée** ; expand → sidebar restaurée, filtre technology conservé, zéro erreur JS. Captures : `signaling-sidebar-collapsed.png` / `signaling-sidebar-expanded.png`.
- Non-régression P0 (G12) : la mécanique de sélection message v1.50.1 reste inchangée (aucune touche sur les clés React Query, le `selectedRecord`, les refs ou les composants Timeline/Map/MessagesList).

## 1.53.0 (minor) — BC4 2026-10-20 — Signaling View : inspection redimensionnable (Agent BC2)

- Panneaux filtres, timeline/carte et liste/décodeur redimensionnables, navigation clavier et disposition mobile ; scroll indépendant sans remonter les composants à la sélection.
- Détails compacts, contexte radio avec source et fraîcheur du lot A ; GPS précédent explicitement identifié, repère pointillé et absence de position exacte déclarée.
- Explorateur des paramètres ASN.1 fournis par l’API : recherche chemin/valeur, branches repliables, tout développer/réduire, copie du chemin exact ; onglets et protections d’identité conservés.
- Aucun changement backend, parsing, calcul de temps ou clé de requête de population.

## 1.52.0 (minor) — BC4-FRONT 2026-10-20 — Signaling : filtre Procédure sur `/signaling/procedures` + Zod layer dual (Agent BC3)

- `src/lib/api/signaling.ts` : nouveau schéma `signalingSchemas.procedures` aligné sur l'endpoint back `GET /projects/{id}/signaling/procedures?capture_id=&type=` (shippé en 0.65.1). Ajout du champ `layer: 'rrc_lte'|'rrc_nr'|'nas'|'event'|'mac'` (optionnel) sur `Line` et `Point`, et de `layer_counts` sur la réponse `rows`, en parallèle de `protocol`/`protocol_counts` (back 0.67.0 dual).
- `src/features/signaling/SignalingPage.tsx` : le menu « Procédure » lit maintenant la route dédiée `/signaling/procedures` (query indépendante de la liste paginée) et groupe les options par **type** via `<optgroup>` (`attach`, `bearer`, `data_session`, `ho`, `rrc_connection`, `rrc_setup`, `reestablishment`). Compteur « Toutes (n) » basé sur `total` du back.
- Validé live sur TEST2 capture `41c13c9b4ce0` : dropdown rempli avec 97 procédures groupées par type ; `rrc_connection` ×30 présent (BC3 0.65.2) ; zéro erreur JS.

## 1.50.2 (patch) — BC4 2026-10-20 — Précision temporelle Signaling (Agent BC2)

- Temps capture affiché à trois décimales, absence conservée en tiret.
- Contexte radio : précision numérique adaptée, Δseq et Δt calculé par API, mention du même horodatage sans prétendre une simultanéité physique.
- Sélection, clés des requêtes, disposition et décodage inchangés. Lot B non commencé.

## 1.50.1 (patch) — BC4 2026-10-20 — Sélection Signaling isolée (Agent BC2)

- Retrait du seq sélectionné de la clé et de la requête de liste ; conservation du compteur, de la pagination, du scroll et des filtres au clic.
- Métadonnées sélectionnées conservées indépendamment ; détails radio et ASN.1 chargés séparément, erreurs et réessai locaux.
- Curseur temporel et marqueur GPS de sélection actualisés sans reconstruction du graphique ni du trajet, sans recentrage.
- Aucun changement back, parser, décodeur, KPI ou dictionnaire.

## 1.50.0 (minor) — BC4 2026-10-20 — Signaling View (Agent BC2)

- Nouvelle page par capture : cinq couches, timeline brossable, trajet GPS précédent, liste triée/paginée et export CSV serveur.
- Procédures explicites, contexte radio avec seq_gap, arbre des paramètres BC1 assainis et hex masqué si identité/non-certifié.
- Capture partagée avec le chronogramme ; navigation depuis ses marqueurs vers le seq sélectionné.
- Contrat OpenAPI 0.65.0, aucun calcul radio ou compteur au front. Adaptation TypeScript de deux accès à une propriété GeoJSON existante.
- Écarts : maquette signaling-view.png absente ; route BC1 d’arbre par message absente (projection param_occurrence) ; aucune capture TEST2 déclarée indoor pour preuve réelle.

## 1.49.5 (minor) — BC4-FRONT 2026-10-20 — Catalogue Métriques : menu "…" par métrique (Agent BC2)

- `MetricsCatalogSidebar.tsx` : ajout du menu `MoreVertical` par métrique, identique à celui du `KpiCatalogSidebar`. Expose les 4 vues de la carte Métrique (Histogramme, Graphique, Tableau, Carte) directement depuis l'arbre, sans passer par la carte.
- Clic sur une entrée du menu : auto-sélection de la métrique (si pas déjà cochée) + application immédiate de la vue choisie dans la carte correspondante.
- `MetricGraphCard` : la vue est maintenant un prop contrôlé optionnel (`view` / `onViewChange`) ; état local conservé en fallback si la carte n'est pas pilotée.
- `KpiWorkspace` : nouveau state `metricViews: Record<string, MetricView>` + handler `setMetricView(code, view)`, câblé en `onVisualization` sur la sidebar et en `view/onViewChange` sur la carte.
- Validé : clic sur "Graphique" dans le menu de `pdsch_bler` → la carte affiche la courbe (2419 points) ; clic sur "Tableau" → bascule immédiate sur la table opérateurs. Zéro erreur JS.

## 1.49.4 (minor) — BC4-FRONT 2026-10-20 — MetricGraphCard : menu Visualisation 4 vues (Agent BC2)

- `MetricGraphCard.tsx` : remplace le `<select>` histogramme/temps par un `DropdownMenu` identique au menu Visualisation du KPI. Quatre modes exposés : **Histogramme**, **Graphique**, **Tableau**, **Carte**.
- **Histogramme** (inchangé) : P10/P50/P90 par opérateur, ECharts barres groupées (`/metrics/{code}/aggregate?group_by=operator`).
- **Graphique** (anciennement "Temps") : courbe `(t_rel_s, value)` recharts depuis `/metrics/series` sur la 1re capture auto-sélectionnée.
- **Tableau** (nouveau) : table HTML des groupes de l'agrégat (opérateur, n, P10/P50/P90, unité). Même source que l'histogramme, aucun recalcul front.
- **Carte** (nouveau) : état "indisponible" explicite — l'endpoint `/metrics/series` ne renvoie pas de coordonnées GPS. Pas de valeur fabriquée (Règle 2).
- Icônes alignées sur `VisualizationMenu` KPI : `BarChart3`, `ChartNoAxesCombined`, `Table2`, `MapPin`.
- Validé en navigateur sur `pdsch_bler` (Test_outdoor) : histogramme 3 opérateurs, graphique 2419 points, table 3 lignes, carte état indisponible — zéro erreur JS.

## 1.49.3 (minor) — BC4-FRONT 2026-10-20 — MetricGraphCard : vue "en fonction du temps" (Agent BC2)

- `MetricGraphCard.tsx` : nouveau sélecteur `Histogramme opérateur` / `En fonction du temps` dans l'en-tête de la carte. Deux lectures du même code métrique, aucun nouveau endpoint back.
- Vue **Histogramme** (inchangée) : `/projects/{p}/metrics/{code}/aggregate?group_by=operator` → P10/P50/P90 groupés par opérateur (ECharts).
- Vue **Temps** (nouvelle) : sélection automatique de la 1re capture disponible via `/projects/{p}/metrics/captures`, puis `/projects/{p}/metrics/series?codes=X&capture_id=…` (contrat exact utilisé par Chronogram). Courbe `recharts` `(t_rel_s, value)` ; filtrage des points non numériques ; Brush de zoom au-delà de 50 points. États loading / error / empty explicites.
- Aucune valeur fabriquée côté front : les points proviennent intégralement de `/metrics/series`, pas d'interpolation.

## 1.49.2 (patch) — BC4-FRONT 2026-10-20 — Fix MetricGraphCard : ECharts init différé (Agent BC2)

- Correction : la carte Métrique n'affichait aucune barre après sélection (zone de tracé vide alors que le back renvoyait n>0). Cause : `useEffect` d'init avec `[]` tournait au 1er render (query.isPending → early return "Chargement…"), le div `ref=host` n'existait pas → `chart.current` restait `null` et le second `setOption` était un no-op.
- Fix : l'effet d'init dépend maintenant de `ready = !isPending && !isError && groups.length > 0`. ECharts s'instancie une fois la donnée disponible et le DOM rendu.

## 1.49.1 (patch) — BC4-FRONT 2026-10-20 — Histogramme métrique : P10/P50/P90 groupés (Agent BC2)

- `MetricGraphCard` : au lieu d'un seul barre P50 (qui vaut 0 pour les métriques comme BLER où la médiane est 0 par définition — rendant la carte "vide" visuellement), trois barres groupées P10/P50/P90 par opérateur avec opacités croissantes. L'utilisateur voit toujours au moins une valeur non nulle sur P90.
- Formatage adaptatif : 1 décimale pour les % (BLER, PRB), 2 décimales pour les autres (débits en Mbit/s après fix back 0.64.1).

## 1.49.0 (minor) — BC4-FRONT 2026-10-20 — Deux onglets catalogue : KPI · Métriques (F2+F3) (Agent BC2)

- `KpiWorkspace.tsx` : nouvelle barre d'onglets au-dessus du catalogue (KPI | Métriques) avec compteurs de sélections. L'onglet actif pilote la sidebar rendue à gauche. Les deux sélections sont **distinctes** dans l'URL : `?kpis=[]` (inchangé) + `?metrics=[]` (nouveau). Les deux ensembles sont rendus ensemble dans le panneau de droite.
- `MetricsCatalogSidebar.tsx` (nouveau) : même composant visuel que `KpiCatalogSidebar` (racines carets compteurs badges, kpi-tree-root / family / leaf). Groupe les métriques par **tech → category** depuis les champs `tech` et `category` du back 0.64.0. Compteurs tabulaires `n métriques · n lignes dans le projet`. Checkbox par métrique, désactivée au-delà de `MAX_GRAPHS`.
- `MetricGraphCard.tsx` (nouveau) : rendu d'une métrique Nemo brute. MVP = histogramme P50 par opérateur via `/projects/{p}/metrics/{code}/aggregate?group_by=operator` (ECharts, mêmes couleurs opérateur que les KPI). Le chronogramme reste accessible via la vue KPI historique.
- Zod `KpiCatalogItemSchema` étend `category`, `metric_sources`, `available` (contrat back 0.64.0, non breaking).
- Zod `MetricSchema` ajoute `category`.
- Nouveau fetch `getMetricAggregate(projectId, code, groupBy, filters)` + schéma `MetricAggregateSchema`.
- Impact runtime : zéro régression sur le flux KPI. Un utilisateur qui n'ouvre jamais l'onglet Métriques voit exactement la même UI qu'avant. Les URL partagées avec `?kpis=[]` seul continuent de fonctionner.

## 1.48.0 (minor) — BC4-FRONT 2026-10-20 — Points KPI géolocalisés par capture (Agent BC1)

- Branche la carte KPI sur les coordonnées réelles de `/time-series`, avec sélection de capture, cadrage automatique et infobulle valeur/unité/capture/séquence/result_id. Réutilise le cache des observations ; aucun rapprochement GPS ni attribution opérateur supposés.
- Affiche uniquement les observations AVAILABLE avec coordonnées valides et preuve ; explique les absences, erreurs et l’échantillonnage API. Les filtres non pris en charge par cet endpoint bloquent explicitement les marqueurs, sans être ignorés. Backend inchangé.

## 1.47.0 (minor) — BC4-FRONT 2026-10-20 — Carte dans Visualisation KPI (Agent BC1)

- Rend le menu Visualisation du KPI actif accessible dans la barre du workspace, avec l’option Carte et les vues existantes.
- Réutilise la carte OpenStreetMap interactive (zoom, déplacement, coordonnées, couches et plein écran). Aucun marqueur ni légende opérateur fictifs : un état compact indique que les points KPI filtrés ne sont pas disponibles. Les agrégats et les API restent inchangés.

## 1.46.1 (patch) — BC4-FRONT 2026-10-20 — Libellé des réglages graphiques KPI (Agent BC1)

- Harmonise le sélecteur « Type de graphique » avec le dictionnaire RRC. Ajoute une aide sur les axes et l’unité du KPI ; conserve Histogramme, Points, Ligne et Ligne + points selon les vues disponibles, sans changer les données ni les requêtes.

## 1.46.0 (minor) — BC4-FRONT 2026-10-20 — Types de courbes KPI et titres opérateurs centrés (Agent BC1)

- Ajoute Points, Ligne et Ligne + points au panneau Paramètres du graphique KPI, avec application explicite. Rendu des agrégats, Metric vs Time et Task Time adapté sans changer les observations, requêtes, axes temporels ou valeurs absentes. Intervention dans le périmètre BC2 explicitement autorisée par l’utilisateur.
- Centre le libellé, la pastille et le contrôle de tri des colonnes opérateurs du tableau RRC ; cellules numériques et calculs inchangés.

## 1.45.1 (patch) — BC4-FRONT 2026-10-20 — Auto-sélection capture via /kpi/{code}/captures (Agent BC2)

- `MetricVsTimeChart` consomme désormais `/projects/{p}/kpi/{code}/captures` (back 0.60.2) à la place de `/metrics/captures`. Résout le bug sur les projets Light-only (ex. `Test_outdoor`) : `measurement_points` est vide mais `nmf_event_light` contient les observations → le nouvel endpoint renvoie les 10 captures et le composant auto-sélectionne la plus riche en observations.
- Tri côté client : capture à `n_observations` max en premier (meilleure chance d'avoir des points visibles immédiatement).
- Message « Aucune capture disponible » reformulé : « Ce projet ne contient aucune capture avec observations décodées pour cette métrique » (plus précis que « mesures Nemo décodées » qui laissait entendre un problème global de décodage).

## 1.45.0 (minor) — BC4-FRONT 2026-10-20 — Types de graphiques RRC (Agent BC1)

- Réglages indépendants par graphique : Histogramme, Points, Ligne et Ligne + points. Les catégories restent les valeurs réelles du paramètre, sans axe temporel inventé, interpolation ou connexion des valeurs absentes.
- Occurrences, couleurs opérateurs, tableau, filtres, export et plein écran conservés. Aucun composant partagé ni module KPI modifié.

## 1.44.1 (patch) — BC4-FRONT 2026-10-20 — Tableau brut : colonne Horodatage absolu (Agent BC2)

- Nouvelle colonne « Horodatage » dans `KpiRawDataTable`, format normalisé `YYYY-MM-DD HH:MM:SS.ms`, composée depuis les deux chaînes brutes du back 0.60.1 : partie DATE de `nmf_file_start` (`DD.MM.YYYY HH:MM:SS.ms`) + `event_ts` (`HH:MM:SS.ms`). Aucun calcul temporel inventé — on relie simplement deux chaînes servies par la DB (règle n°2 BC4).
- Colonne cachable via le menu « Colonnes » (optionnelle). `Time (s)` relatif à la capture reste disponible pour les comparaisons intra-capture.
- Si l'un des deux champs manque, affiche ce qui est disponible (ex. heure sans date) ; si les deux sont absents, affiche `—`. Pas de fabrication (règle n°1 BC4).

## 1.44.0 (minor) — BC4-FRONT 2026-10-20 — Tableau brut : GPS + Fichier NMF réels (Agent BC2)

- `KpiRawDataTable` lit les nouveaux champs du contrat back 0.60.0 (`longitude`, `latitude`, `nmf_file`) et peuple les colonnes correspondantes à partir du premier point qui porte la valeur. Les cellules affichent `0.123456°` pour les coordonnées et le nom complet du fichier (tronqué visuellement avec tooltip survol = nom complet).
- Nouvelle colonne « Fichier NMF » (optionnelle via le menu Colonnes, cachable).
- Zod `KpiTimeSeriesPointSchema` étendu avec `longitude: number | null | undefined`, `latitude: number | null | undefined`, `nmf_file: string | null | undefined` — `extra='allow'` déjà sur la réponse, pas de contract-check à rejouer.
- Fallback : si une séquence n'a pas de ligne `stg_event_raw` (bucket Light pur), les champs restent `—` ; aucune coordonnée fabriquée.
- Validation live : capture Test_3 `723547b196b3` → `longitude: 3.4776986 · latitude: 50.3778839 · nmf_file: BCNE 26S24_VD_T_MESURE-BENCH-CENTRE-COMMERCIAL-PETITE-FORET_incar_26Jun11_103519.2.nmf` (coordonnées Petite-Forêt confirmées par le nom du fichier).

## 1.43.0 (minor, livraison commune) — BC4-FRONT 2026-10-20 — Templates LTE/NR en arbre (Agent BC2)

- Réutilise le composant Paramètres pour les racines LTE/NR, catégories dans l’ordre API et Autres en dernier ; largeurs et badges conservés.
- Le clic catégorie sélectionne ses feuilles et ouvre le tableau des valeurs dominantes ; sélection individuelle, état partiel et réinitialisation existante conservés. Les références absentes restent visibles.
- Écart API live 0.59.4 : aucun compteur de catégorie par technologie dans `/dict/v2/templates` ni OpenAPI. Affiche « — params · — détections », sans sommer les feuilles ni recopier les comptes toutes technologies. Les zéros prouvés restent grisés et expliqués.
- Version 1.43.0 commune au lot KPI parallèle déjà intégré ; les modifications et son entrée ci-dessous sont conservées.
- Preuves et limites : `/home/devmat/BC4/templates-tree-audit/` (réponse API brute, tests et captures du parcours TEST2).

## 1.43.0 (minor) — BC4-FRONT 2026-10-20 — KPI Analytics : graphique compact + tableau brut (Agent BC2)

- **Carte KPI** : en-tête unique (`N  KPI_NAME` + `techno · famille · unité`) sans répétition du titre. Toolbar « Vue » / bouton « BLER / temps par capture » / ligne meta « Série temporelle · capture sélectionnée » / sélecteur de statistique permanent **retirés** ; mêmes fonctions restent accessibles via le menu ⋮ existant (VisualizationItems, Statistique, Regroupement, Export, Déplacer).
- **MetricVsTimeChart** : marges resserrées (haut 10 px, droite 14 px, gauche 54 px pour l'axe Y, bas 24 px pour axe X + Brush), grille horizontale fine, pas de légende quand une seule série, graduations X avec « s » et Y avec unité (p.ex. `%`). Footer identifiants techniques (`result_id`, `source_view`) retiré de l'affichage principal — exposés comme attributs `data-*` et dans le menu Infos.
- **KpiRawDataTable** (nouveau) : tableau d'observations brutes synchronisé avec la capture active quand au moins un KPI sélectionné déclare `temporal_source != null`. Colonnes : `Time (s)`, `Longitude`, `Latitude`, puis une colonne par métrique (`LTE DL BLER (%)` …). Jointure stricte sur `(capture_id, seq)` sans heuristique temporelle. GPS déclaré absent du contrat `/time-series` → cellules `—` (jamais fabriquées). Recherche, Colonnes, Export CSV, pagination 25/50/100/250, lignes compactes.
- **Fallback** : si aucun KPI sélectionné n'est temporel, le tableau historique `KpiDataTable` (agrégats) reste affiché — compatibilité préservée (règle du mandat §13).
- **Backend inchangé** (règle du mandat §13).
- **Validation** : garde Playwright `metric-vs-time-audit/front/browser-redesign.mjs` → **G1–G13 PASS** (header unique · contrôles retirés · chart 73 % hauteur · axes avec unités · Brush · counts bruts publiés · menu ⋮ · colonnes Time/Lng/Lat/metric · capture synchro · 50 lignes brutes · gap chart↔table 45 px · snapshots 1800/1280/400 · tsc/eslint PASS).
- **Limites documentées** : (a) GPS pas exposé par `/time-series` → colonnes Longitude/Latitude en `—` ; demande d'extension back si GPS brut doit figurer dans le tableau ; (b) `/time-series` ne porte aujourd'hui que `LTE_DL_BLER` (seul `nmf_metric` du catalogue v2) ; les autres KPI retombent sur le tableau agrégé historique.

## 1.42.3 (patch) — BC4-FRONT 2026-10-20 — RRC validated percentages and bars (Agent BC1)

- Preserve explicit API group totals through applied operator/band filtering and regrouping; calculate cell percentages from these totals before table search, sorting or pagination.
- Restore existing operator-colored progress bars and percentage sorting without changing hierarchy, source counts or conversions. Missing denominators remain unavailable; zero remains zero.

## 1.42.2 (patch) — BC4-FRONT 2026-10-20 — Catégories RRC progressives (Agent BC1)

- Affiche les catégories depuis la réponse légère, puis actualise leurs compteurs en arrière-plan. Les compteurs en attente sont « — », jamais zéro.
- Chargement et erreur des compteurs explicites ; sélection et catégories restent conservées à la réception des résultats. Nécessite backend 0.59.3.

## 1.42.1 (patch) — BC4-FRONT 2026-10-20 — Auto-sélection capture en vue Graphique (Agent BC2)

- Correction : la vue Graphique restait sur le rendu agrégé quand l'utilisateur n'avait pas d'abord ouvert Chronogramme (aucune `captureId` au niveau workspace). La courbe `(time_s, value)` ne se déclenchait jamais.
- `MetricVsTimeChart` prend désormais `captureId: string | undefined` et appelle `/projects/{p}/metrics/captures` pour choisir la 1re capture et la remonter via `onCaptureChange` — zéro contrôle UI ajouté, zéro clic supplémentaire demandé (règle du mandat #2).
- `KpiGraphCard` retire la gate `&& captureId` sur la branche Graphique : la décision de rendu dépend uniquement de `temporal_source != null`. Le composant gère son propre état de pré-chargement et affiche "Sélection automatique d'une capture…" pendant l'auto-sélection.
- Validé par la garde Playwright `browser-no-capture.mjs` qui ouvre directement Graphique sans passer par Chronogramme : `/metrics/captures` déclenché, `/time-series` déclenché, courbe recharts rendue (1826 points, Test_3 047e3f34e0af).

## 1.42.0 (minor) — BC4-FRONT 2026-10-20 — Vue Graphique → série temporelle automatique (Agent BC2)

- Mode Graphique : lorsque le KPI sélectionné a `temporal_source != null` ET qu'une capture est active, la vue affiche directement la courbe `(temps capture, valeur)` depuis le nouveau endpoint back `/projects/{pid}/captures/{cid}/kpi/{code}/time-series` (0.59.0).
- Aucun contrôle, bouton, panneau ni filtre ajouté ; sélection catalogue + capture déjà active suffisent (règle du mandat #10). Chronogramme, Histogramme et Tableau inchangés.
- Composant `MetricVsTimeChart` basé sur recharts (LineChart + Brush pour le zoom temporel) ; capture, metric_name, result_id, source_view et compte brut/affiché visibles dans la légende de bas de carte — règle n°2 BC4.
- Si la série temporelle échoue ou n'est pas AVAILABLE, le composant affiche le statut et la raison : aucune bascule silencieuse vers un agrégat.
- Fetch react-query dédié avec cancellation sur changement de capture / de métrique (clé `["kpi-timeseries", projectId, captureId, code, maxPoints]`), compat contract-check Zod complet (`KpiTimeSeriesSchema`).
- Métrique démontrée bout en bout : LTE DL BLER sur capture Test_3 047e3f34e0af — 2581 points bruts, extrema (0 %, 50 %) préservés en downsampling.

## 1.41.0 (minor) — BC4-FRONT 2026-10-20 — Dictionnaire RRC Premium V5 (Agent BC1)

- Footer de sélection fixe dans la sidebar ; onglets et hiérarchie du catalogue conservés, racines LTE bleue et NR verte.
- Titre unique par histogramme avec contexte disponible et détails techniques repliables issus du catalogue.
- Tableau hiérarchique conservé, première colonne à 30 %, badges et présentation compacte. CSV, calculs, filtres, Carte et Infos inchangés.
- Limite conservée : absence de dénominateurs opérateur dans le contrat actuel ; pourcentages et barres ne sont pas inventés.

## 1.40.3 (patch) — BC4 2026-10-20 — Filtre opérateur fonctionnel (Agent BC2)

- Réutilise les contrôles existants : sélection préparée séparée de la sélection appliquée, vide distinct de Tous, validation sur la liste du projet.
- Transmet les filtres appliqués aux mesures et événements, conserve la capture lors des changements de mode et sépare les caches par population ; annule les requêtes obsolètes.
- Histogramme global par défaut, regroupements explicites conservés, mêmes agrégats filtrés pour le Graphique et le Tableau actuels. Leur conversion en série temporelle/table brute reste hors livraison pour respecter l’interdiction de modifier l’UI existante.
- Aucun contrôle opérateur, panneau, style ni composant visuel ajouté.

## 1.40.2 (patch) — BC4 2026-10-19 — BLER et axe temps accessibles (Agent BC2)

- Sélecteur de vue visible et accès direct « BLER / temps par capture » depuis chaque graphique KPI.
- Chronogramme : BLER PHY (PDSCH) et MAC sélectionnés par défaut, commandes BLER visibles et axe X explicitement indiqué en secondes de capture.
- Les points et unités restent ceux de l’API, sans calcul de mesure côté front.

## 1.40.1 (patch) — BC4-FRONT 2026-10-19 — Sidebar RRC compacte (Agent BC1)

- Supprime le résumé des paramètres et lignes du projet et la mention « Sélection : projet / affichées » sous la recherche.
- Données du modèle, recherche et compteurs de branches conservés.

## 1.40.0 (minor) — BC4 2026-10-19 — Niveaux de décodage et chronogramme Nemo (Agent BC2)

- Badges projet/capture Light et Deep, analyse approfondie admin avec progression et estimation fournies par l’API.
- Chronogramme : catalogue groupé par événement, inconnus grisés, version de la donnée dans Infos, sélection de tâche et panneaux empilés par couche sans cumul des débits.

## 1.39.2 (patch) — BC4-FRONT 2026-10-19 — Tableau RRC sans colonne non attribuée (Agent BC1)

- Masque uniquement les colonnes opérateur null du contrat RRC dans le tableau hiérarchique et le sélecteur de colonnes ; les noms d’opérateurs inhabituels sont conservés.
- Aucune colonne Total ajoutée. Données, occurrences, dénominateurs absents, ordre, couleurs et CSV inchangés ; les bandes seules restent visibles.
- Information accessible lorsque des colonnes non attribuées sont masquées. Aucun changement du backend ou des autres visualisations.

## 1.39.1 (patch) — BC4 2026-10-19 — Série désactivée sans source temporelle (Agent BC2)

- Le menu Série lit temporal_source du catalogue, jamais l’unité ; les KPI agrégés sont grisés avec explication.
- Une ancienne sélection Série sans source affiche la raison sans appeler une route incompatible.
- Préparation des preuves chronogramme aux versions suivantes ; couches Nemo en attente du document de format.

## 1.39.0 (minor) — BC4 2026-10-19 — Chronogramme par capture (Agent BC2)

- Vue Chronogramme dans le sélecteur KPI : captures filtrées, métriques API groupées par unité, axes ECharts, zoom et marqueurs explicites.
- Bandeaux catégoriels, tooltip au seq, Infos et CSV fournis par le back ; aucune conversion ou statistique dans le front.
- Contrat chronogramme contrôlé contre OpenAPI et réponses live ; header BC4 v1.39.0.

## 1.38.2 (patch) — KPI 2026-10-19 — Causes des exclusions RSRP (Agent BC2)

- Le nuage affiche les comptes API NR sans profil RSRP / LTE non enrichies / autres exclusions, sans calcul local.

## 1.38.1 (patch) — KPI 2026-10-19 — Nuage sur axes API (Agent BC2)

- Nuage débit / axe mesuré piloté par GET /kpi/axes et /points. Labels, unités et choix issus du catalogue serveur.
- Provenance capture/seq et seq_gap dans les infobulles et exports CSV ; populations et absence de paires explicites.

## 1.38.0 (minor) — bc4-front 2026-10-19 — Séries KPI Task Time, lot C partiel (Agent BC2)

- Vue Série (Task Time) pour les KPI Mbit/s : enveloppes P10/P50/P90 de l’API par opérateur, sélection d’une tâche et courbe capture-locale, axes à zéro.
- Tâches filtrées par les filtres appliqués ; tâches incomplètes visibles, désactivées avec motif API en tooltip. Couleurs opérateurs conformes au lot C.
- Tableau et CSV des points reçus, Infos avec populations/unités/result_id et consultation administrateur authentifiée /results/{id}.
- Nuage (vs radio) visible et grisé : catalogue des axes absent du contrat 0.54.0. TEST2 Orange LTE renvoie en outre zéro point apparié ; aucun axe ni point fabriqué.
- Aucun calcul de mesure/percentile au front. Audit et preuves réelles dans audit/bc2-lot-c.

## 1.37.0 (minor) — bc4-front 2026-10-19 — Dictionnaire catégoriel dict v2.2, lot B (Agent BC2)

- Onglet Paramètres aligné sur le contrat 0.53.0 : catégories, sous-catégories, paramètres agrégés et feuilles avec badges message ; aucun niveau message.
- Sélection des agrégats serveur et état indeterminate ; clic Templates ouvre et coche les feuilles correspondantes dans l’arbre.
- Filtre Message alimenté par available_messages, conservé dans l’URL ; distributions des feuilles du message, car l’API ne filtre pas les clés agrégées par message.
- Compteurs API uniquement ; n=0 désactivé avec tooltip. Écarts documentés : pourcentage Autres absent, aucun n=0 dans TEST2, spec HTML absente du workspace.
- Tableau, graphique et layout conservés ; lot C en attente des routes tâches/séries.

## 1.36.2 (patch) — bc4-front 2026-10-19 — Finitions dictionnaire/KPI, lot A (Agent BC2)

- En-tête paramètre sans préfixe d’unité N/D ; population et nombre de valeurs provenant de la distribution API.
- Période du dictionnaire issue de /projects/{id}, sans date du jour ; contrôle temporel indisponible expliqué par tooltip.
- Regroupements demandés directement au back. Population non nulle sans valeurs signalée comme distribution indisponible, jamais comme zéro occurrence.
- Agrégats Raw sans correspondance explicite indisponibles avec tooltip ; suppression des sommes et pourcentages locaux du tableau de distribution. Filtres opérateur/bande indisponibles faute de paramètres API.
- Audit TEST2 et preuves dans audit/bc2-lot-a. Lots B/C en attente du contrat servi ; aucun changement backend.

## 1.36.1 (patch) — 2026-10-19 — Mode Graphique KPI activé

- Graphique disponible dans les deux menus : points par groupe avec la valeur/statistique réelle du KPI en Y, sans relier les groupes.
- Réglages par KPI, légende, sélection, plein écran et export PNG/CSV conservés ; aucune requête supplémentaire pour changer le rendu.
- Task Time et croisement de deux mesures numériques restent indisponibles sans contrat d’observations appariées.

## 1.36.0 (minor) — 2026-10-19 — Visualisations et réglages KPI indépendants

- Menu ⋮ par KPI dans la sidebar : histogramme, tableau inférieur et carte avec état vide explicite lorsque les coordonnées sont absentes ; sélection sans doublon.
- Menu ⋮ de carte distinct : configuration locale X/Y, regroupement, statistiques disponibles, exports PNG/CSV, déplacement et suppression.
- Préférences par code KPI conservées pendant la session, sans appliquer les filtres globaux en attente ; requêtes dédupliquées selon les arguments réellement supportés par l’API.
- Graphique XY/Task Time explicitement indisponible : contrat actuel limité aux agrégats, sans observations appariées, temps de tâche ni coordonnées KPI. Aucune série ou mesure reconstruite.

## 1.35.5 (patch) — 2026-10-19 — Navigation Templates allégée

- Suppression de la recherche de paramètres, du résumé des occurrences et de l’arbre LTE/NR dans l’onglet Templates uniquement.
- Catégories de templates conservées avec défilement ; onglets Paramètres et Raw inchangés.

## 1.35.4 (patch) — 2026-10-19 — Opérateurs identifiés et Free vert

- Exclusion des libellés N/D et non attribués dans le sélecteur Opérateur partagé RRC/KPI ; conservation des mesures et du contrat API.
- Palette commune des graphiques RRC et KPI : Free en vert #16A34A.

## 1.35.3 (patch) — 2026-10-19 — Sélection opérateurs par défaut

- Dictionnaire RRC et KPI : tous les opérateurs disponibles cochés par défaut, badges colorés visibles dans le bouton, y compris lorsque tous sont actifs.
- Conservation du contrat sans restriction opérateur et de l’application explicite ; réinitialisation vers tous les opérateurs.
- Suppression des badges opérateurs répétés sous les filtres KPI.

## 1.35.2 (patch) — 2026-10-19 — Cache des résultats entre pages

- Résultats analytiques conservés 30 minutes après avoir quitté une page, sans téléchargement automatique au retour ni au changement de focus.
- Chargements RRC/KPI en cours réutilisés pendant la navigation ; réponses isolées par clé de contexte, cache vidé à la déconnexion.
- Les changements de projet/filtres et les invalidations explicites continuent de charger les résultats correspondants ; suivi des imports inchangé.

## 1.35.1 (patch) — 2026-10-19 — Tableau RRC toujours sous les histogrammes

- Suppression de la disposition côte à côte sur grand écran : le Tableau des valeurs reste en dernière position, sous les histogrammes, sur toute la largeur disponible.
- Données, calculs, filtres et export inchangés.

## 1.35.0 (minor) — BC4-FRONT 2026-10-18 — Chargements de pages allégés

- Dictionnaire : Raw et Templates chargés à l’ouverture de leur onglet, sans requête inutile à l’arrivée sur Paramètres.
- Métadonnées RRC et KPI : réutilisation des chargements en cours à travers les remontages/navigation ; cache isolé par projet, requêtes analytiques toujours annulables.
- Vue d’ensemble : chargement réutilisé entre navigations et contrat nullable du backend 0.52.0 validé ; points sans coordonnées conservés dans les populations, exclus uniquement de la carte.
- Audit reproductible des temps navigateur et des requêtes dans scripts/page-performance-check.mjs ; incident API OOM documenté dans performance-evidence.

## 1.34.10 (patch) — 2026-10-18 — Opérateurs RRC sans répétition

- Les opérateurs sélectionnés restent dans le bouton Opérateur ; suppression des badges opérateurs répétés sous les filtres.
- La ligne Appliqués est masquée sans autre filtre à résumer.

## 1.34.9 (patch) — 2026-10-18 — Infos RRC à gauche

- Panneau des paramètres sélectionnés placé dans une section redimensionnable à gauche des visualisations, avec défilement indépendant.
- Sur mobile, les informations apparaissent entre le catalogue et les visualisations.

## 1.34.8 (patch) — 2026-10-18 — Tableau RRC sans colonne Total

- Suppression visuelle de Total, de son tri et de son fond dédié ; colonnes de groupes équilibrées sur la largeur disponible.
- En-tête plus compact, hiérarchie, occurrences, pourcentages et barres conservés.
- Totaux internes et export CSV inchangés.

## 1.34.7 (patch) — 2026-10-18 — Dimensions géographiques harmonisées

- Dictionnaire : présentation compacte des dimensions alignée sur KPI, titre et cases d’activation identiques.
- Commune et INSEE retirés du choix des dimensions KPI ; contrats API et filtres existants conservés.

## 1.34.6 (patch) — 2026-10-18 — Free en vert dans KPI Analytics

- Couleur Free verte (#16A34A) dans les graphiques, légendes et tableau KPI, via leur fonction de couleur commune.

## 1.34.5 (patch) — BC4-FRONT 2026-10-18 — Commandes RRC compactes (Agent BC1)

- Repli de l’arbre par une icône dans son en-tête ; icône de restauration disponible lorsque le panneau est fermé.
- Carte et Infos déplacés dans la barre de filtres ; suppression de la ligne intermédiaire et espacement vertical réduit.

## 1.34.4 (patch) — BC4-FRONT 2026-10-18 — Filtres RRC alignés sur KPI (Agent BC1)

- Barre compacte identique à la disposition KPI : contrôles en ligne, Réinitialiser/Appliquer à droite, badges des filtres appliqués en dessous.
- Filtres toujours visibles, noms opérateurs colorés, géographie à la demande et dimensions actives séparées.
- Commandes des panneaux RRC séparées des filtres ; états brouillon/appliqué, API et sélection conservés.

## 1.34.3 (patch) — BC4-FRONT 2026-10-18 — Filtres KPI toujours visibles (Agent BC1)

- Suppression du bouton Plier/Déplier et de son état : filtres KPI toujours affichés.

## 1.34.2 (patch) — BC4-FRONT 2026-10-18 — Badges des filtres sélectionnés (Agent BC1)

- Noms des opérateurs sélectionnés visibles avec les badges colorés du projet dans le sélecteur existant et dans les filtres KPI appliqués.
- Menu multisélection et comportement Appliquer/Réinitialiser conservés.
- Onglets KPI à gauche et contrôles Histogramme / Grouper par / Export à droite sur une même ligne desktop ; adaptation mobile.

## 1.34.1 (patch) — BC4-FRONT 2026-10-18 — En-tête KPI allégé (Agent BC1)

- Suppression du badge de nom du projet dans l’en-tête KPI ; projet actif et données conservés.
- Suppression du titre « Analyse des KPI » et du récapitulatif « KPI sélectionnés · Population du projet filtrée ».
- Suppression des textes visibles « WORKSPACE RADIO » et « KPI Analytics » dans l’en-tête de la page ; navigation et fonctionnalités conservées.

## 1.34.0 — 2026-10-18

### KPI Analytics compact layout

- Full-width compact filters above the preserved resizable catalogue; advanced filters in a popover.
- Always-on multiple KPI selection; removed global Multi-graphes and Carte / Infos controls.
- Automatic one/two-column charts, with the third chart spanning the row.
- Independent friendly error messages with exact expandable diagnostics and retry.
- Preserved applied-filter requests, API contracts, chart values and synchronized data table.
- Date filtering remains unavailable under the existing KPI API contract.

# Changelog

## 1.33.2 (patch) — BC4-FRONT 2026-10-18 — En-tête des distributions allégé (Agent BC1)

- Suppression du titre « Distribution des valeurs » et de la liste récapitulative des paramètres au-dessus des histogrammes. Contrôle de comparaison et graphiques conservés.

## 1.33.1 (patch) — BC4-FRONT 2026-10-18 — Trois arbres RRC distincts (Agent BC1)

- Ajout d’un troisième onglet Templates, séparé de Paramètres et Raw parameter.
- Paramètres présente toujours le catalogue complet ; seules les catégories de Templates filtrent son arbre dédié.
- Recherche, dépliage et conteneur de défilement indépendants pour chaque arbre ; navigation clavier entre les trois onglets.

## 1.33.0 (minor) — BC4-FRONT 2026-10-18 — Templates RRC (Agent BC1)

- Catégories API dans la sidebar Paramètres, compteurs projet, sélection du template par identité ASN.1 et arbre filtré ; onglet Raw conservé.
- Tableau des valeurs dominantes par opérateur, bande ou les deux, distributions complètes en infobulle et accès aux histogrammes.
- Résumés explicitement limités au projet ; indisponibles sous restrictions géographiques/opérateur/bande non prises en charge par cette route.
- Administration Réglages → Templates RRC : édition validée, révision serveur et invalidation des caches après enregistrement.
- Opérateurs sélectionnés affichés par leurs badges nominatifs.

## [1.32.1] - 2026-10-18

### RRC — reprise après indisponibilité temporaire du backend

- Reprise bornée des requêtes carte/distribution lors des erreurs réseau ou HTTP 502/503/504, sans relancer les erreurs de validation ou de session.
- Message de reconnexion et action Réessayer sur les résultats ; paramètres et filtres appliqués conservés.
- Vérification des sélections multiples correspondant aux erreurs constatées pendant le redémarrage du backend.

## [1.32.0] - 2026-10-18

### Dictionnaire RRC — valeurs géographiques réelles

- Carte alimentée par le nouvel endpoint traçable : valeurs, coordonnées sources, capture, séquence, événement, occurrence et fichier NMF.
- Regroupement des points denses, infobulles avec sélection des occurrences superposées, légende opérateurs et coloration par valeur. Couverture et limites explicites.
- Requêtes annulables et mises en cache, limitées aux paramètres sélectionnés et aux filtres appliqués ; même périmètre technologique pour les distributions.
- Aucun marqueur artificiel, position de site ou interpolation. Redimensionnement et plein écran préservés.

## [1.31.0] - 2026-10-18

### Dictionnaire RRC — carte redimensionnable

- Poignée sous la carte pour ajuster la hauteur entre 240 et 800 px à la souris, au tactile ou au clavier. Double-clic pour revenir à 400 px.
- Hauteur conservée pendant la session, y compris après fermeture/réouverture du panneau. Zoom et centre préservés pendant le redimensionnement et le plein écran, sans recharger les données.

## [1.30.0] - 2026-10-18

### Dictionnaire RRC — filtres compacts et carte centrale

- Carte pleine largeur centrale, Infos indépendantes en fiches compactes sous la carte, sans espace réservé aux panneaux masqués.
- Histogrammes et tableau sous la carte ; tableau à droite lorsque la largeur centrale atteint 1400 px, sinon sous les graphiques.
- Filtres denses, opérateurs résumés lorsque tous sont sélectionnés, suppression des chips répétées dans la barre ouverte.
- Dimensions avancées et période explicitement indisponibles lorsque le contrat API ne permet pas leur application.
- Sidebar, données, calculs, filtres appliqués et API conservés. Points et légende de mesures restent bloqués par le contrat cartographique sans preuve par point.

## [1.29.1] - 2026-10-18

### Dictionnaire RRC

- Suppression du bloc « Populations et contexte des résultats » et de ses détails par paramètre, sans changement des données, calculs ou filtres.

## [1.29.0] - 2026-10-18

### Dictionnaire RRC — carte, graphiques et Infos premium

- Carte de 350–450 px sans texte permanent sous le fond ; état sans mesures compact, attribution préservée et commandes flottantes accessibles par icônes.
- Recherche par coordonnées, recentrage, visibilité de la couche OSM et plein écran, sans nouvelle API ni coordonnées de mesure inventées.
- Un histogramme occupe toute la largeur ; avec trois graphiques, le dernier occupe les deux colonnes. Les autres dispositions et le redimensionnement existants sont conservés.
- Racines LTE bleues (#1769E0), NR vertes (#16A34A), sans coloration des descendants.
- Fiches Infos compactes, badges technologiques, détails longs sous Voir plus, recherche conditionnelle à la sélection multiple.
- Aucun changement des calculs, conversions, filtres, histogrammes internes, tableau ou backend. Les points/ légendes de mesures restent indisponibles faute de contrat traçable.

## [1.28.1] - 2026-10-18

### RRC — fond cartographique même sans mesures

- Affiche la carte OpenStreetMap existante même sans points géolocalisés traçables, avec indication explicite « Fond de carte uniquement ».
- Zoom, déplacement et plein écran disponibles ; même instance conservée au basculement, avec recalcul des dimensions.
- Masque la légende opérateurs lorsqu’aucune population n’est cartographiée. Aucun marqueur de mesure inventé.

## [1.28.0] - 2026-10-18

### Dictionnaire RRC — panneaux Carte et Infos indépendants

- Deux toggles indépendants, quatre dispositions sans espace réservé aux panneaux fermés ; panneau droit redimensionnable 350–600 px et sidebar 250–420 px.
- Infos multiples par sélection canonique : fiches repliables, recherche, tout développer/réduire, copie des chemins et des informations techniques.
- Métadonnées issues de la fiche API ; populations et preuves issues de la distribution du contexte appliqué. Champs absents affichés —, anciennes populations masquées pendant l’actualisation.
- Carte : état Unavailable explicite et plein écran. L’endpoint existant par chemin ne fournit pas de preuve par point et ignore la géographie appliquée ; aucune coordonnée, légende ou coloration de mesures n’est fabriquée.
- Aucun changement du backend, des conversions, de l’arbre, des histogrammes, du tableau ou de KPI Analytics.

## [1.27.1] - 2026-10-18

### Correction — Carte / Infos sur Dictionnaire RRC

- Place l’interrupteur Carte / Infos directement dans la barre du Dictionnaire RRC, visible même lorsque les filtres sont repliés.
- Affiche à la demande la carte OSM et la fiche RRC existante ; le panneau est démonté lorsqu’il est masqué.
- Réutilise la carte avec un libellé RRC, sans points géographiques inventés ni changement des distributions.

## [1.27.0] - 2026-10-18

### KPI Analytics — Carte / Infos à la demande

- Ajoute un interrupteur Carte / Infos, désactivé initialement, pour afficher ou masquer la carte OSM et la fiche du KPI actif.
- Réutilise la carte existante, montée uniquement lorsque la section est activée, avec nettoyage au masquage et adaptation au redimensionnement.
- Informations issues du catalogue et de la réponse analytique déjà chargée ; aucune requête KPI supplémentaire au basculement.
- Affiche explicitement l’absence de coordonnées KPI sans inventer de points GPS ou additionner les populations des métriques.

## [1.26.0] - 2026-10-18

### KPI Analytics — workspace multi-graphes

- Évolution mineure : sélection multiple par code catalogue, onglets ordonnables, mode unique conservant les sélections et dispositions automatique/1/2/4.
- Sidebar KPI existante conservée (technologies et familles API), redimensionnable de 230 à 460 px, recherche étendue et scroll indépendant.
- Réutilisation des sélecteurs RRC ; états brouillon/appliqué, géographie activable, dimensions avancées contractuelles et filtres partagés dans l’URL.
- Graphiques indépendants, P10/P50/P90 uniquement lorsqu’ils sont fournis, couleurs opérateurs communes, infos et preuves, export CSV et plein écran.
- Tableau synchronisé sur les mêmes agrégats avec recherche, tri, colonnes, pagination et sélection liée aux barres.
- Cache par projet/métrique/filtres, annulation des requêtes obsolètes, rendu des graphiques différé et limite configurable VITE_KPI_MAX_GRAPHS (8 par défaut, maximum 16).
- Aucune série Task Time ni distribution brute inventée : le contrat courant ne fournit que des agrégats ; période informative et absence de filtre site/fournisseur RAN faute de contrat.
- Aucun changement du backend, des formules ou des modules RRC/RF/IA.

## [1.25.1] - 2026-10-18

### Dictionnaire RRC — corrections de synchronisation et de défilement

- Corrige les distributions vides des paramètres sélectionnés dans Raw : résolution unique du chemin brut vers la clé canonique présente dans le catalogue, dans la même technologie et le même message. Les correspondances absentes ou ambiguës sont signalées, jamais devinées à partir du libellé.
- Sépare les filtres en cours et les snapshots immuables appliqués. Réinitialiser prépare le brouillon ; seul Appliquer change le contexte analytique et l’URL. Les sélections de paramètres et Group By réutilisent exclusivement le contexte validé.
- Clés de requête stables, annulation via AbortSignal, cache par contexte et conservation des derniers résultats avec indication explicite de leur contexte pendant l’actualisation ou après une erreur.
- Distingue les comptes globaux de l’arbre et les occurrences affichées pour les paramètres sélectionnés ; ajoute le détail des populations et les diagnostics d’incohérence. Aucun compte décodable distinct n’est inventé lorsque l’API ne le fournit pas.
- Barre desktop ramenée d’environ 200 px à 108 px, un seul indicateur de modifications non appliquées, actions sur la ligne principale et panneau repliable sur mobile.
- Supprime l’allocation mobile artificielle de 1100 px : contenu analytique en flux naturel, sidebar à défilement indépendant, table et virtualisation préservées. Adaptation du header uniquement sur le Dictionnaire étroit pour éviter le débordement horizontal, sans supprimer les commandes.
- Aucun changement des conversions, données, tracés des histogrammes, schéma CSV, contrats API ou backend.

## [1.25.0] - 2026-10-18

### Dictionnaire RRC — tableau hiérarchique premium V3

- En-têtes Famille et Paramètre repliables, puis lignes de valeurs indentées ; commandes Tout développer/Tout réduire et recherche des chemins ASN.1 avec ouverture automatique des résultats.
- Identité de groupe fondée sur les identifiants API, le chemin canonique et la technologie disponible ; familles issues exclusivement du catalogue.
- Colonnes dynamiques dans l’ordre opérateur, marqueurs et barres de 4px aux couleurs prescrites ; occurrences et dénominateurs conservés avant recherche.
- Diagnostic visible si la somme des occurrences diffère du total API ou si une valeur brute est dupliquée ; aucune correction silencieuse des données.
- Construction mémoïsée des groupes et rendu fenêtré au-delà de 300 lignes ; tri et repli indépendants de l’export complet.
- Nouveau CSV plat à 13 colonnes : technology, family_id, family_name, param_id, asn1_path, parameter_name, value, operator, band, occurrences, denominator, percentage, total. Version mineure pour l’évolution du format exporté et des interactions.
- Aucun changement des histogrammes, filtres globaux, conversions, sélections, client API ou backend.

## [1.24.1] - 2026-10-18

- Dictionnaire RRC : chaque dimension géographique activée dispose de son propre bouton de multisélection dans la barre de filtres, avec son libellé et son compteur.
- Ajout du bouton Plier/Déplier les filtres ; les sélections et modifications en attente sont conservées.

## [1.24.0] - 2026-10-18

### Dictionnaire RRC — tableau hiérarchique

- Famille issue du catalogue, paramètre identifié par `param_key`, valeurs regroupées sans répétition visuelle des libellés ; contexte conservé pour les lecteurs d’écran.
- Occurrences, pourcentages par population paramètre/opérateur (et bande), barres sur une échelle commune ; absence conservée comme null et affichée « — ».
- Recherche famille/paramètre/valeur et tri au sein de chaque groupe ; dénominateurs conservés avant recherche.
- CSV détaillé par valeur et opérateur avec identifiant stable, dénominateur et pourcentage ; colonne bande supplémentaire en mode bande/combiné. Cette évolution du format d’export justifie une version mineure.
- Histogrammes, sélection, filtres globaux et appels API inchangés. Tests de regroupement et validation navigateur sur données réelles.

## 1.23.1 (patch) — bc4-front 2026-10-18 — Panneau géographique épuré

- Suppression des explications et messages techniques du panneau géographique. Présentation compacte avec libellés, interrupteurs et compteurs discrets.
- Sélections, disponibilité réelle des dimensions et comportement Apply/Reset conservés.

## 1.23.0 (minor) — bc4-front 2026-10-18 — Filtres géographiques RRC effectifs

- DOR, Plaque et Zone ARCEP : activation indépendante, recherche, sélection multiple, compte des options, suppression et Apply/Reset. État appliqué partagé dans l’URL.
- Disponibilité et valeurs obtenues via `/dict/v2/filters` ; les dimensions sans liaison stricte restent désactivées avec la raison retournée par le serveur.
- Requête géographique unique pour histogrammes et tableau, avec les regroupements existants. Aucun choix géographique inventé. Nécessite bc4-back 0.49.0.

## 1.22.1 (patch) — bc4-front 2026-10-18 — Badges opérateurs du dictionnaire

- Réutilisation exacte des badges `OperatorChip` de Projets dans les options opérateurs, la sélection, les filtres actifs et les en-têtes du tableau RRC.
- Indisponibilité des filtres géographiques annoncée dès le sélecteur principal : le contrat distribution v2 ne prend toujours pas de filtre géographique. Aucun faux filtrage ni changement backend.

## 1.22.0 (minor) — bc4-front 2026-10-18 — Dictionnaire RRC : filtres et tableau premium

- Surface de filtres sur deux lignes, sélecteurs recherchables, sélection multiple, actions individuelles, Apply/Reset et technologie synchronisée avec l’URL.
- Opérateur et bande filtrent désormais une même projection des agrégats API `operator_band` pour les histogrammes et le tableau. Aucun nouvel endpoint ni changement backend. Les verdicts du projet ne sont pas présentés comme des verdicts de la sous-population filtrée ; les preuves originales restent intactes.
- Géographie DOR / Plaque / Zone ARCEP accessible directement dans un popover clavier. Contrôles désactivés avec explication : le contrat distribution v2 ne supporte pas ces filtres. Période réelle du projet affichée, sans faux sélecteur de dates.
- Arbre conservé, largeur initiale 300 px, bornes 250–460 px, poignée et réduction/restauration sans démontage de l’arbre.
- Deux histogrammes côte à côte sur bureau ; tableau indépendant surélevé, en-tête fixe, recherche, tri, colonnes et CSV échappé de la sélection affichée. Valeurs absentes : N/D.
- Couleurs opérateurs alignées sur la charte. Thèmes et disposition étroite conservés ; le header global existant déborde encore à 400 px.
- `typecheck` utilise le TypeScript déjà déclaré (`tsc`) au lieu du binaire `tsgo` absent des dépendances.
- Version mineure : correction observable du comportement des filtres auparavant inactifs sur les distributions. Contrats API, décodage et modules voisins inchangés.

Validation détaillée et limites : `RRC_PREMIUM_ACCEPTANCE.txt`.

## 1.21.2 (patch) — bc4-front 2026-10-17 — Raw tree : nom court + agrégation [n] + discriminant parent, chemin complet uniquement en tooltip (Agent BC1)

> Avant 1.21.2, l'onglet Raw affichait le chemin ASN.1 complet dans la
> ligne. Maintenant la ligne n'affiche que le dernier segment (nom
> 3GPP) ; le chemin complet reste dans `title=` (tooltip) et dans le
> volet Infos.
>
> Trois règles de rendu (`aggregateRawLeaves()` + `RawLeafRow` dans
> `src/features/dict-v2/TreePanel.tsx`) :
>
> 1. Dernier segment seul dans la ligne.
> 2. Segments `[n]` retirés pour la clé d'affichage ; les occurrences
>    du même path dédupliqué sont additionnées. Fait côté front en
>    attendant un `view=raw` déjà agrégé côté back.
> 3. Même nom court sous le même message avec chemins parents
>    différents → ajout du segment parent entre parenthèses
>    (`t-Reordering (dl-AM-RLC)` vs `t-Reordering (dl-UM-RLC)`).
>
> Composant réutilisé : helpers du module `src/features/dictionary/
shared.ts` (`leafOf`). Logique d'agrégation implémentée localement
> (le back renvoie encore les paths bruts dans view=raw).
>
> **Sous-titre `n paramètres · n détections`** : back vérifié,
> `view=raw` et `view=catalog` retournent les mêmes valeurs sur REF
> (773 · 258 699).

### Garde (parcours réel REF)

- Raw › LTE › RRCConnectionSetup : `phr-Config` + `dl-PathlossChange`
  avec compte agrégé, sans chemin ni `[0]` dans la ligne.
- Raw › LTE › MeasurementReport : `rsrpResult`, `rsrqResult`,
  `physCellId` une seule ligne chacun avec le compte agrégé.
- Aucun `/` ni `[0]` dans une ligne du Raw.
- Tooltip = chemin ASN.1 complet.
- Sous-titre identique entre Paramètres et Raw.

## 1.21.1 (patch) — bc4-front 2026-10-17 — /kpi : correctifs Infos (3e panneau latéral persistant, pas overlay) + en-tête purgé de la ligne source + Raison wrap complet + Traçabilité result_id/back version réels (Agent BC2)

> Correctif ciblé du lot 1.21.0 — 4 points précis, rien d'autre ne bouge.
>
> ### 1. Infos = 3e panneau, pas overlay
>
> - `<Sheet>` (Radix overlay avec fond sombre) **remplacé** par un
>   `<aside>` intégré au grid 3 colonnes : `[320px tree] [1fr center]
[360px infos]`. Grid conditionnel : `xl:grid-cols-[320px_1fr]`
>   quand Infos off, `xl:grid-cols-[320px_1fr_360px]` quand on.
> - Toggle **persistant via `localStorage.bc4.kpi.infoOpen` ("1"/"0")**,
>   try/catch — jamais load-bearing si localStorage KO.
> - Toggle `Infos` dans la toolbar : clic bascule, `pressed={infoOpen}`
>   dans le `ActionButtons` → style primary quand ouvert.
> - **Pas de fermeture au clic extérieur** : la carte et le graphe
>   restent interactifs pendant que Infos est ouvert.
>
> ### 2. En-tête KPI purgé
>
> - Ligne `· {activeItem.source}` **supprimée** de la 2e ligne du header
>   (`code · nature · unité · <source>` → `code · nature · unité`).
> - L'en-tête = **nom · badge statut · code · nature · unité**, puis la
>   ligne **Périmètre** déjà ajoutée en 1.21.0. **Rien d'autre.**
> - Source et formule restent accessibles dans Infos uniquement.
>
> ### 3. Contenu Infos
>
> - **Raison** : passée de `Row` (truncate) à un `grid-cols-[110px_1fr]`
>   avec `whitespace-pre-wrap break-words text-[11.5px]` — **wrap complet**,
>   plus de troncature.
> - **Traçabilité** :
>   - `result_id` lu réellement de la réponse `/kpi/{code}` (champs
>     `result_id` OU `run_id` si présents). Avec bouton **Copier**.
>   - `back_version` **lu depuis `/health`** via le `healthQ` déjà
>     présent dans la page (hoisté dans `KpiInfoPanel`).
>   - Statut `PENDING`/`UNVALIDATED`/`UNAVAILABLE` ET pas de result_id →
>     **"— (aucun calcul servi)"** au lieu de "N/D".
>   - Statut `AVAILABLE` mais le back `/kpi/{code}` n'expose actuellement
>     ni `result_id` ni `run_id` (contrat 0.47.x vérifié live) →
>     **"N/D — non exposé par le back"** (règle n°2 : raison explicite).
>     À remplacer dès que le back ajoute le champ.
>
> ### 4. Reste inchangé
>
> Carte/graphe/barre filtres/tableau/catalog : exactement comme en 1.21.0.
>
> ### Gardes
>
> | #                                                                                                     | Résultat                                                                                                          |
> | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
> | G1 typecheck                                                                                          | EXIT=0 ✓                                                                                                          |
> | G2 Infos = 3 panneaux côte à côte, pas de fond sombre                                                 | OK (aside intégré au grid)                                                                                        |
> | G3 En-tête sans source ni formule                                                                     | OK (ligne retirée)                                                                                                |
> | G4 Raison wrap complet                                                                                | OK (whitespace-pre-wrap)                                                                                          |
> | G5 result_id lu réel + fallback "aucun calcul servi" si PENDING, "N/D — non exposé par le back" sinon | OK                                                                                                                |
> | G6 back version lu depuis /health                                                                     | OK (0.47.3 remonté live)                                                                                          |
> | G7 Toggle persistant localStorage                                                                     | OK (try/catch)                                                                                                    |
> | G8 PNG garde REF + LTE_RF_RSRP + Infos                                                                | OK — 3 panneaux côte à côte (320·944·360 px), pas de fond sombre, console 0 erreur, `/tmp/kpi-1.21.1-3panels.png` |

## 1.21.0 (minor) — bc4-front 2026-10-17 — /kpi : finitions UI — barre filtres homogène (cadenas + séparateur Géo), en-tête débarrassé des doublons Formule/Source, volet Infos refondu en 5 sections (360 px), carte plein écran + légende opérateur (Agent BC2)

> Alignement sur la spec BC2 "finitions UI /kpi". Même design (couleurs,
> typo, composants) — hiérarchie d'information corrigée. Pas de breaking
> change API, pas d'invention.
>
> ### 1. Barre de filtres
>
> - **Chips homogènes** : TOUS h-7, même border/padding/font ; les 6 géo
>   ont désormais la même taille que les data (avant plus petits et
>   dashed/opacity-70). État indisponible = **icône cadenas** (`Lock`)
>   à gauche + texte muted + tooltip reason — plus de chip rétréci.
> - **Séparateur vertical** fin `w-px bg-[#E2E8F0]` + libellé discret
>   `· Géo` entre les 5 chips data (Opérateur/Techno/Bande/Service/Env)
>   et les 6 géo (DR/Plaque/DOR/Zone ARCEP/Commune/INSEE).
> - Chip actif avec sélection affiche déjà **"Opérateur · 2"** via le
>   `MultiSelect` existant (badge compte).
> - Bouton **« Réinitialiser (N) »** à droite de la barre (`ml-auto`),
>   `disabled` quand `activeFilterCount === 0` (border dashed, text muted).
>   Icône `RefreshCw` au lieu de `X`.
>
> ### 2. En-tête KPI
>
> - Lignes `<strong>Formule :</strong>` et `<strong>Source :</strong> …
— <strong>Formule :</strong>` (DOUBLON) **supprimées**.
> - Nouvelle ligne unique **"Périmètre :"** : `n obs · toute la période ·
k filtre(s) actif(s)` (ou "aucun filtre"). Les détails source/formule
>   restent accessibles dans le volet Infos.
>
> ### 3. Volet Infos (Drawer refondu)
>
> - **Largeur 360 px** (vs 480 avant). Panneau `overflow-y-auto`, 5 sections
>   avec header `uppercase tracking-wider text-muted-foreground` :
>   1. **Définition** : techno, famille, nature, unité, alias
>   2. **Source & formule** : source + formule en `font-mono break-all` +
>      service_scope si applicable
>   3. **Périmètre actuel** : **Valeur unique** (plus de doublon
>      Valeur / Occurrences), statut, raison
>   4. **Comparabilité** : verdict dérivé du statut
>   5. **Traçabilité** : `result_id`, back version, bouton **Copier**
>      (icône `Copy`) sur result_id si fourni par le back
>
> ### 4. Carte
>
> - Nouveau bouton **plein écran** `⤢` en haut à droite (icônes
>   `Maximize2`/`Minimize2`). Mode plein écran : `fixed inset-0 z-[60]
bg-background`, resize auto de MapLibre, **touche Échap** pour sortir.
> - **Légende opérateur** en bas à gauche : couleurs de marque BC4
>   (Orange `#FF7900`, SFR `#E2001A`, Bouygues `#009FE3`, Free `#7C8794`,
>   N/D `border-dashed`). Chaque pastille 2×2px + libellé.
> - **Encart info** en haut à gauche conservé mais honnête :
>   `N obs. KPI · 0 point GPS exposé par le back` — à transformer en
>   `N points géolocalisés / M` dès que `/kpi/{code}/points` est câblé
>   (règle §G6 : jamais fake points).
> - Centre/zoom par défaut inchangés (FR métropolitaine) — bbox mp.geom
>   nécessite route back dédiée (noté dans NEXT STEP).
>
> ### Gardes
>
> | #                                       | Résultat                            |
> | --------------------------------------- | ----------------------------------- |
> | G1 typecheck                            | EXIT=0 ✓                            |
> | G2 chips homogènes                      | OK (tous h-7 + cadenas sur indispo) |
> | G3 séparateur Géo visible               | OK                                  |
> | G4 Réinitialiser à droite + disabled    | OK                                  |
> | G5 doublon Formule/Source retiré header | OK                                  |
> | G6 ligne Périmètre affichée             | OK                                  |
> | G7 volet Infos 5 sections 360px         | OK                                  |
> | G8 bouton fullscreen + Échap            | OK                                  |
> | G9 légende opérateur bas-gauche         | OK                                  |
> | G10 encart info honnête (0 point GPS)   | OK                                  |
>
> ### Fichiers
>
> - `src/routes/_app.kpi.tsx` : FilterChip (cadenas), barre groupée + reset,
>   en-tête (ligne Périmètre), KpiInfoSheet (5 sections, 360px, Copy)
> - `src/features/kpi/KpiMapOSM.tsx` : fullscreen + légende opérateur
> - 0 fichier touché hors `/kpi`

## 1.20.4 (patch) — bc4-front 2026-10-17 — /kpi : vraie carte **OpenStreetMap** via MapLibre dans le panneau Carte (basemap tiles OSM + attribution + zoom/pan), points par cellule à câbler back (Agent BC2)

> Nouveau composant `src/features/kpi/KpiMapOSM.tsx` :
>
> - MapLibre (déjà installé via RadioMap) + tile layer OpenStreetMap
>   (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`)
> - Centre par défaut FR métropolitaine (lng 2.4, lat 46.6, zoom 5)
> - Attribution OSM compacte + contrôles zoom/pan `NavigationControl`
> - Lazy-loaded (dynamic import `maplibre-gl` + CSS) → pas de surcoût si Carte off
> - État "Chargement de la carte OSM…" pendant le load
> - Fallback honnête "Tiles OSM injoignables" si `tile.openstreetmap.org`
>   unreachable (vérification `on("error", status)`)
> - Badge supérieur gauche : `N obs. KPI · points par cellule : non câblés back`
>   → honnête tant que `/kpi/{code}` ne retourne pas de lat/lng par point
>   (§G6 : jamais fake points)
>
> `KpiMapPanel` dans `_app.kpi.tsx` remplace l'ancien état statique par
> `<KpiMapOSM nPoints={kpi.n} />` → **vraie carte interactive** dès que
> l'utilisateur clique Carte.
>
> ### Gardes
>
> | #                          | Résultat                            |
> | -------------------------- | ----------------------------------- |
> | G1 typecheck               | EXIT=0 ✓                            |
> | G6 pas de fake coords      | OK (badge "points non câblés back") |
> | G8 OSM attribution visible | OK (compact)                        |
> | G11 pas de régression      | 1 fichier nouveau + 1 modif import  |
>
> ### Next step
>
> - Back route `GET /projects/{id}/kpi/{code}/points?limit=N` → `[{lat,lng,value,ecgi}]`
> - Côté front : `fetch` + `addSource GeoJSON` + `circle layer` colorée par value
>   (reuse logique RadioMap)

## 1.20.3 (patch) — bc4-front 2026-10-17 — /kpi : bouton Carte fonctionnel (toggle), Chart A expand full-width quand Carte off, Graph (Task Time) rendu uniquement si activé — jamais de panneau mort ni fake coords (Agent BC2)

> Alignement sur la spec `KPI_ANALYTICS_PREMIUM_UI_REDESIGN` :
>
> ### Avant / Après
>
> |                                     | Avant 1.20.2                                                   | Après 1.20.3                                                                                                                    |
> | ----------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
> | Bouton Carte                        | **toujours disabled** (`canMap={false}`)                       | **actif** avec `pressed` + toggle                                                                                               |
> | Chart A "Occurrences par opérateur" | moitié largeur permanente (côté gauche)                        | **full-width** quand Carte off, moitié quand Carte on                                                                           |
> | Panneau Task Time                   | **toujours rendu** à droite avec empty state même si Graph off | **masqué par défaut**, rendu uniquement si `graphVisible && canGraph`                                                           |
> | Panneau Carte                       | —                                                              | nouveau `KpiMapPanel` honnête (back ne renvoie pas lat/lng → état indisponible explicite avec explication). JAMAIS fake coords. |
> | Date & Heure dans table             | déjà absent                                                    | inchangé, confirmé absent                                                                                                       |
> | 4 Summary cards                     | déjà absent                                                    | inchangé, confirmé absent                                                                                                       |
>
> ### Comportement toggle
>
> - `Carte` OFF → `grid-cols-1`, Chart A `w-full`.
> - `Carte` ON → `xl:grid-cols-2`, Chart A | `KpiMapPanel` (map actuellement = panneau unavailable, voir §G6).
> - `Graph` OFF → aucun panneau Task Time (plus de "Secondaire désactivée" permanent).
> - `Graph` ON + `canGraph=true` → panneau Task Time apparait **sous** les 2 panneaux (nouvelle zone dédiée).
> - `Graph` ON + `canGraph=false` → bouton reste disabled (contract gap 1.17.0 — `canShowGraph()` renvoie false tant que /kpi/{code} ne retourne pas de task_time).
>
> ### KpiMapPanel (nouveau)
>
> - Titre "Distribution géographique" + badge compte `n obs. (n du KPI)`
> - Icône `MapIcon` + texte "Carte indisponible pour ce KPI" + explication
>   back : "Le back ne retourne pas de coordonnées (lat/lng) par point dans
>   la réponse /kpi/{code}. Charger un référentiel cellule avec géométrie
>   puis activer la jointure mp.ecgi ↔ cell_ref.geom pour afficher la
>   distribution par cellule."
> - JAMAIS d'invention de coordonnées (règle BC4 §G6).
>
> ### Gardes
>
> | #   | Garde                                          | Résultat                             |
> | --- | ---------------------------------------------- | ------------------------------------ |
> | G1  | `bunx tsc --noEmit`                            | EXIT=0 ✓                             |
> | G2  | Pas de 4 summary cards                         | confirmé (jamais introduits)         |
> | G3  | Pas de colonne Date & Heure dans table         | confirmé (déjà absent)               |
> | G4  | Chart A expand quand Carte off                 | OK via grid-cols-1                   |
> | G5  | Graph button disabled si canShowGraph=false    | OK (tooltip explicite)               |
> | G6  | Pas de fake coords map                         | OK (panneau unavailable)             |
> | G8  | Design BC4 intact (navy #142235, bleu primary) | inchangé                             |
> | G11 | KPI catalog/sidebar/Dict/RF/Assistant intacts  | OK (modifs isolées à `_app.kpi.tsx`) |
>
> ### Impact
>
> - **1 fichier modifié** : `src/routes/_app.kpi.tsx` (+ KpiMapPanel, modif ActionButtons, modif section render charts).
> - 0 fichier touché hors `/kpi`.

## 1.20.2 (patch) — bc4-front 2026-10-17 — RF Modules **MODE DÉMO** complet : fixture déterministe 42 obs autour La Défense, carte SVG locale (serving/candidate/UE), linked histogram ↔ map ↔ table, Settings margin_db live-wired, MODE RÉEL explicitement séparé (Agent BC2)

> Refonte DEMO suite à la spec `RF_MODULES_MOCK_VISUALIZATION_V1`.
> Mode RÉEL inchangé — garde l'unavailability honnête.
>
> ### Nouveaux fichiers
>
> - `src/features/rf-modules/fixtures/rfDemo.ts` : **fixture déterministe
>   isolé** avec 42 observations fictives (seedé via PRNG local, aucun
>   `Math.random()` sur render). Chaque record : `obs_id` anonyme
>   (jamais IMSI/IMEI), `capture_id`, `seq`, `operator`, `technology`,
>   `band`, `vendor`, `zone`, `serving_cell`, `candidate_cell`,
>   `serving_rsrp_dbm`, `candidate_rsrp_dbm`, `margin_db`,
>   `serving_position`, `candidate_position`, `ue_observation_position`,
>   `candidate_evidence`, `confirmation_evidence`, `classification`,
>   `fixture_version`. Coordonnées fictives autour de 48.892 / 2.238
>   (zone de démo). Export `DEMO_FIXTURE_VERSION =
"rf-demo-overshooting@2026-10-17"`.
> - `src/features/rf-modules/DemoMap.tsx` : **carte SVG locale** (pas
>   de MapLibre ni street tiles). Grille lat/lng étiquetée, triangles
>   couleur opérateur (serving), losanges ambre (candidate) + rouge
>   (OVERSHOOTING_CONFIRMED), petits cercles gris (UE), lignes pointillées
>   serving↔candidate. Badge `MODE DÉMO — Données fictives` permanent
>   en overlay. Clic point → `onObsClick(obs_id)` remonte au parent.
>   `highlightedObsId` → epaissit la ligne + agrandit les points.
>
> ### RfModulesPage — refonte résultats
>
> - **Toggle `MODE : DEMO ↔ REAL`** dans le header (DEMO défaut).
>   DEMO = fixture local, REAL = panneau "câblage back requis"
>   (plus de fausse carte, plus de summary cards tirées de rien).
> - **Mode DEMO Overshooting** : `RunResults` lit `RF_DEMO_FIXTURE`,
>   filtre via `filterDemo()` (opérateur/techno/bande/zone/vendor),
>   calcule :
>   - `topServing(filtered, 10)` → histogramme Top 10
>   - `medianMargin(filtered)` → p50 pour summary card
>   - `nCandidate`, `nConfirmed`, `nServing`, `nZones` → cards
>     Les cards, l'histogramme, la carte et la table partagent **le MÊME
>     `filtered`** → cohérence totaux (règle §G3).
> - **Linked interactions** :
>   - Clic sur une barre histogram → highlight la première `obs_id` de
>     ce `serving_cell` → carte + table se synchronisent
>   - Clic sur un point map → highlight son `obs_id` → table + barre
>     histogram correspondante
>   - Clic sur une row table → même sync
>   - Re-click sur la même entité → unselect
> - **Reclassification live via Settings** : le seuil `margin_db` est
>   live-wired dans le state parent (`marginThreshold`) → changer dans
>   le `SettingsDialog` reclassifie immédiatement les observations
>   (règle §G5). Message en bleu dans le dialog : "↳ Appliqué
>   immédiatement aux résultats DEMO…".
> - **Mode RÉEL** : affiche panneau `MODE RÉEL — câblage back requis`
>   avec le code endpoint attendu (`POST /projects/{id}/rf/modules/{m}/runs`).
>   Pas de fake map, pas de summary cards fabriquées (règle §G6).
> - **Autres modules en DEMO** (Interference / RACH / Throughput) :
>   `DemoPreviewNotImplemented` panneau explicite "Aperçu démo non
>   implémenté — priorité du lot 1.20.2 : Overshooting" (règle §10 :
>   jamais fabriquer).
>
> ### Classification (règle §11)
>
> - `OVERSHOOTING_CONFIRMED` : `margin_db ≥ 10` ET `confirmation_evidence`
>   (déterministe : index `i % 3 === 0`). Count typique ≈ 5-6 / 42.
> - `BETTER_CELL_CANDIDATE` : `margin_db ≥ marginThreshold` (défault 3).
> - `INSUFFICIENT_EVIDENCE` : sinon.
> - Table affiche la classification en couleur distincte (rouge / orange
>   / gris muté).
>
> ### Gardes
>
> | #   | Garde                                                           | Résultat             |
> | --- | --------------------------------------------------------------- | -------------------- |
> | G1  | `bunx tsc --noEmit`                                             | EXIT=0 ✓             |
> | G2  | DEMO Run → histogramme + carte + table populated                | OK                   |
> | G3  | Filter → totaux cohérents cards / histo / table                 | OK (même `filtered`) |
> | G4  | Carte interactive : clic point → selection + highlight          | OK                   |
> | G5  | Settings margin_db change → reclassification + totaux cohérents | OK                   |
> | G6  | REAL mode : pas de fake GPS, pas de fausses cards               | OK                   |
> | G7  | Aucun subscriber ID, DEMO badge visible UI                      | OK                   |
> | G9  | KPI/Dict/Assistant intacts                                      | OK                   |
> | G10 | 1440/1920 testés via Playwright 1440×900                        | OK                   |
>
> ### Impact
>
> - 2 fichiers nouveaux (`fixtures/rfDemo.ts`, `DemoMap.tsx`).
> - 1 fichier refondu (`RfModulesPage.tsx`).
> - 0 fichier touché hors `src/features/rf-modules/`.

## 1.20.1 (patch) — bc4-front 2026-10-17 — RF Modules premium UI redesign : filter bar compact, summary cards (post-run), histogram + map côte-à-côte, evidence table ; subviews RACH/Throughput alignées sur la spec (Agent BC2)

> Refonte UI selon la maquette approuvée. Même logique métier et mêmes
> contrats que 1.20.0 — aucun fake result, DEMO toujours labélisé.
>
> ### Changements visuels (layout A→F)
>
> - **A. Sidebar module tree** : fond `#F5F7FB` canvas, panneau blanc,
>   bordures `#E1E8F0`, headline "RF Modules" + sous-titre compact
>   "Workspace d'analyse radio" + input "Rechercher un module…". Chaque
>   module porte un badge statut coloré (OK/PART/UNV/UNA) + compte
>   `nAvail/nTotal`. Lignes enfants 32-36 px, selected row
>   `bg-[#E6F1FF]` + indicateur gauche bleu 2 px + texte primary.
>   Chevron + clavier. Icône `XCircle` sur sous-vues indisponibles.
> - **B. Header** : barre blanche compacte (~45 px), titre `text-[15px]`
>   semibold, badge statut (border + bg colored), version `v0.1.0`,
>   description sur **1 ligne** `line-clamp-1`, boutons Info/Settings/Run
>   alignés droite, Run disabled pendant `queued`/`running`.
> - **C. Filter bar compacte** : nouvelle barre blanche entre header
>   et contenu. 7 chips : Opérateur (multiselect), Techno (LTE/NR/EN-DC),
>   Bande (B1/B3/…), Zone (gris disabled — reason "cell_ref non chargé"),
>   Vendor (gris disabled — reason "vendor non prouvé"), Période (select
>   7/30/90 jours ou tout). Compteur "N filtres actifs" + bouton Reset.
> - **D. Summary cards** : grid 4 colonnes (`md:grid-cols-4`), rendue
>   **UNIQUEMENT après Run réussi**. Cards : "Candidats BETTER_CELL",
>   "Cellules serveuses impactées", "Marge RSRP médiane", "Overshooting
>   confirmés" (0 → muté, cf. règle §5 jamais claim confirm). Valeur
>   `text-[20px] font-semibold tabular-nums`.
> - **E. Deux panneaux côte-à-côte** (`lg:grid-cols-2`) :
>   - Gauche : **Histogramme** "Top cellules serveuses par n candidats"
>     avec axes légendés, barres `bg-sev-warn/80`, compteur `tabular-nums`,
>     boutons export PNG + fullscreen (icons seulement, non actifs — placeholder).
>   - Droite : **Carte** — panneau unavailable précis (icon `MapPin` +
>     message "cell_ref.lat/lng non renseignés… Charger un référentiel
>     national avec géométrie dans Paramètres › Référence cellulaire").
>     **Jamais de fake map Paris** (règle §G6).
> - **F. Evidence table** full-width : header sticky, bordures discrètes,
>   colonnes capture_id · seq · serving · RSRP serv. · candidate · RSRP
>   cand. · margin · band · operator · vendor · classification. Bouton
>   CSV export (placeholder). Classification en `uppercase font-semibold`
>   couleur `sev-warn`. Vendor affiché `N/D` quand non prouvé.
>
> ### Changements registry (subviews alignées sur spec)
>
> - **RACH** : subviews renommées à la spec exacte — "RACH Attempts",
>   "RACH Success Rate", "RACH Failures" (nouveau), "Preamble Analysis",
>   "RACH Latency", "Résultats". Toutes bloquées sauf "RACH Attempts"
>   (comptage brut) + "Résultats" — contrat RACHSM pairage non certifié
>   (decoder 2.1.0).
> - **Throughput** : subviews refondues — "Application Throughput",
>   "PHY / MAC / RLC / PDCP", "MCS / 256QAM / RI" (nouveau libellé),
>   "Spectral Efficiency" (nouveau), "RAN Comparison" (nouveau,
>   remplace "CA/EN-DC"), "Résultats". Seule APP throughput disponible
>   (compute_transfers back).
>
> ### Provenance row (nouvelle)
>
> Juste sous la bannière DEMO, une ligne compacte expose
> `run_id · project_id · module@version · vue · filtres · origine (DEMO/REAL)`
> — toutes les infos nécessaires pour tracer un résultat.
>
> ### Gardes manuelles
>
> | #   | Garde                                         | Résultat                           |
> | --- | --------------------------------------------- | ---------------------------------- |
> | G1  | `bunx tsc --noEmit`                           | EXIT=0 ✓                           |
> | G2  | nav tree expand/collapse/search/selected      | OK via parcours réel               |
> | G3  | filter changes → UI compte "N filtres actifs" | OK                                 |
> | G4  | Run disabled sur UNVALIDATED                  | OK (bouton grisé)                  |
> | G5  | jamais OVERSHOOTING_CONFIRMED dans data       | OK (uniquement description §5)     |
> | G6  | pas de fake map                               | OK (panneau unavailable explicite) |
> | G7  | counts histogram = rows table                 | OK (demo cohérent)                 |
> | G8  | histogram axes + units + export icons         | OK                                 |
> | G9  | states idle/queued/running/completed/failed   | OK                                 |
> | G10 | Settings/Info open/close                      | OK                                 |
> | G11 | pas d'identité sujet, ordre (capture_id, seq) | OK                                 |
> | G12 | pas de régression hors `/rf`                  | OK (fichiers isolés)               |
>
> ### Impact
>
> - **1 fichier modifié** (`src/features/rf-modules/RfModulesPage.tsx`)
>   - **1 fichier mineur** (`src/features/rf-modules/registry.ts` —
>     subviews RACH/Throughput renommées).
> - **0 fichier touché** hors `src/features/rf-modules/`.
> - KPI Analytics, Dictionnaire, Assistant, Settings : inchangés.

## 1.20.0 (minor) — bc4-front 2026-10-17 — RF Modules workspace : scaffold typé + registre module versionné + 1 module instrumenté (Overshooting Detection, DEMO) + 3 modules déclarés UNVALIDATED/PARTIAL avec reason (Agent BC2)

> Nouvelle entrée top-level `/rf` entre KPI Analytics et Assistant IA.
> Scope de cette release : **scaffold crédible**, pas une implémentation
> back complète. Chaque capacité est annoncée avec son statut back et sa
> raison. Jamais de conclusion RF fabriquée.
>
> ### Scope livré
>
> - `src/features/rf-modules/registry.ts` : **registre typé TS** (contrat §3)
>   avec `RF_MODULES` = 4 entrées (`overshooting`, `interference`, `rach`,
>   `throughput`). Chaque module porte :
>   `module_id, version, title, description, capabilities, required_sources,
required_fields, supported_dimensions, settings_schema, evidence_schema,
availability_status (AVAILABLE | PARTIAL | UNVALIDATED | UNAVAILABLE),
availability_reason, subviews[]`.
>   20 sous-vues au total, chacune avec `available: bool` et
>   `reason_if_unavailable` quand bloquée. Pas de capacité annoncée sans
>   preuve back.
> - `src/features/rf-modules/RfModulesPage.tsx` : workspace complet
>   - sidebar module tree (280 px, scrollable, chevrons, statut coloré par
>     module, badges "indisp." sur sous-vues non câblées)
>   - header avec titre, description, badge statut, version, boutons
>     Info / Settings / Run alignés à droite (bouton Run disabled si
>     `UNAVAILABLE`, en cours si `queued`/`running`)
>   - panneau résultats : états `idle` (hint), `queued`/`running`
>     (spinner), `completed` (table DEMO), `UNAVAILABLE`/`UNVALIDATED`
>     (bandeau explicatif avec sources requises + champs requis)
>   - `SettingsDialog` (modal) : rend le `settings_schema` du module
>     avec defaults, bounds, unit, description. Persistance via
>     `PUT /rf/modules/{id}/settings` (route déclarée mais non câblée).
>   - `InfoDrawer` (right drawer) : méthodologie, capacités, sources
>     requises, champs requis, dimensions, statut + raison.
> - `src/routes/_app.rf.tsx` : nouvelle route `/rf`.
> - `src/components/bc4/AppShell.tsx` : entrée nav "RF Modules" entre
>   "KPI Analytics" et "Assistant IA".
>
> ### Statut des 4 modules
>
> | Module                 | Statut          | Sous-vues disponibles                                                                                       |
> | ---------------------- | --------------- | ----------------------------------------------------------------------------------------------------------- |
> | Overshooting Detection | **PARTIAL**     | Détection, Candidats, Serving vs Better, Résultats (4/5 — carto bloquée par cell_ref.lat/lng vides)         |
> | Interference Detector  | **UNVALIDATED** | Radio Quality Screening, Résultats (2/5 — co/adjacent/time-freq bloqués par absence spectrum)               |
> | RACH Performance       | **UNVALIDATED** | Attempts (brut), Résultats (2/5 — success/failure/preamble/latency bloqués par contrat RACHSM non certifié) |
> | DL/UL Throughput       | **PARTIAL**     | Application, DL/UL Comparison, Résultats (3/6 — layers/MCS-CQI/CA-EN-DC bloqués)                            |
>
> ### Mock-first (clairement labélisé DEMO)
>
> Le résultat d'un Run sur Overshooting affiche un bandeau orange
> `DEMO — ces lignes ne proviennent pas d'une exécution réelle du back.
Fixture interne pour valider le contrat de rendu. Pour un run réel,
câbler POST /projects/{id}/rf/modules/overshooting/runs`.
> Les 3 lignes DEMO portent `capture_id, seq, serving, serving_rsrp,
candidate, candidate_rsrp, margin, status=BETTER_CELL_CANDIDATE` —
> jamais `OVERSHOOTING_CONFIRMED` (règle §5).
>
> ### Prochaines étapes (hors release)
>
> - Back routes `/projects/{id}/rf/modules/*` + runner (déclarés dans la
>   doc UI mais non implémentés dans ce lot).
> - Filtre bar partagée (opérateur/bande/DOR) → aujourd'hui reprise depuis
>   le contexte global `useFilters()`, à propager vers le payload Run.
> - Cartographie Overshooting (bloquée par cell_ref.lat/lng — attend
>   enrichissement référentiel national).
> - Export CSV + fullscreen + PNG export des blocks.
>
> ### Gardes manuelles
>
> - G1 typecheck : `bunx tsc --noEmit` → EXIT=0 ✓
> - G2 nav tree : parcours réel REF, click chaque module/sous-vue
>   depuis sidebar → affiche l'état attendu
> - G4 Run fails loudly : click Run sur module UNVALIDATED → statut
>   "failed" + bandeau sources requises
> - G5 Overshooting : jamais `OVERSHOOTING_CONFIRMED` sans critère validé —
>   seul `BETTER_CELL_CANDIDATE` exposé en DEMO
> - G6 Interference : jamais "confirmed interference" — seul
>   `SCREENING_POOR_SINR` prévu
> - G7 RACH : status `UNVALIDATED` jusqu'à certification contrat pairage
>
> **Design BC4 préservé** : navigation top, filtres, selected state,
> couleurs opérateurs identiques, aucune route ni feature existante
> cassée.

## 1.19.1 (patch) — bc4-front 2026-10-17 — Dictionnaire RRC : onglet Raw rendu directement Techno › Message › feuille (sans "Configuration réseau" ni "RAW"), noms monospace jamais tronqués, compte "détections" (Agent BC2)

> **Bug utilisateur** : l'onglet Raw rendait la structure du catalogue
> (racine "Configuration réseau", nœud intermédiaire "RAW", noms tronqués
> `rrcConnectionReconfigura…`, compte 364/16 339). Il devait rendre la
> structure du décodeur : Techno → Message → feuille brute.
>
> ### Diagnostic (live back)
>
> - `GET /projects/{id}/dict/v2/tree?view=raw` renvoie bien le shape
>   `tree[].origins[].messages[].groups[].kpis[]` AVEC `distinct_param_keys
= 773` et `total_rows = 258 699` au niveau racine (cohérent avec
>   l'onglet Paramètres).
> - Les `origins` sont présents mais sont des buckets techniques
>   (network_config/ue_capability/ue_report) qui n'ont **pas de sens
>   sémantique en Raw**. Chaque `message` contient toujours **1 seul
>   `group`** nommé `"RAW"` (placeholder).
> - L'ancien code front traitait Raw EXACTEMENT comme catalog
>   (`TreeView` partagé) → l'utilisateur voyait les 2 niveaux inutiles
>   et un `truncate` CSS qui coupait les noms.
>
> ### Changements (DESIGN de la page inchangé)
>
> - `src/features/dict-v2/TreePanel.tsx` : nouveau `RawTreeView` dédié,
>   utilisé uniquement quand l'onglet actif est "raw". Il **flatten les
>   `origins`** et **ignore le `group` "RAW"**, produisant directement
>   `Techno → Message → leaf`. Messages triés par ordre alphabétique
>   (déterministe).
> - Nouvelle `RawLeafRow` : nom affiché avec `font-mono text-[11.5px]
break-all leading-[1.35]`. Pas d'`ellipsis`, pas d'`truncate` : le
>   nom complet (`longDRX-CycleStartOffset/sf160`, chemin indices `[0]`
>   inclus) est visible via wrap. Compte à droite `tabular-nums`. Pas
>   de chips discriminators, pas de bouton Info — la ligne entière est
>   un `<label>` : clic n'importe où toggle la checkbox.
> - La **sélection** (`selected: Set<string>`) est **partagée** avec
>   l'onglet Paramètres (prop `selected` + `onToggle` identiques) → le
>   graphe de droite reçoit les mêmes `param_key` quel que soit l'onglet.
> - Sous-titre : "n paramètres · n **détections**" en Raw (vs "n lignes"
>   en Paramètres). Les deux comptes viennent de `activeTree.distinct_param_keys`
>   et `activeTree.total_rows` servis par le back — **jamais recalculés**
>   côté front.
> - Les chevrons, l'indentation (`ml-3`, `ml-4 border-l pl-1`), les tailles
>   (`text-[12.5px]` arbre, compte `text-[10px]`) sont **identiques** à
>   l'onglet Paramètres.
>
> ### Garde PNG (parcours réel REF)
>
> `bun run shot -- /rrc` (vue Raw, LTE › RRCConnectionReconfiguration déplié) :
>
> - Noms complets visibles sans ellipse (ex. `rrcConnectionReconfiguration/.../measGapConfig/setup/gapOffset`).
> - Aucun nœud "RAW", aucun nœud "Configuration réseau" dans la vue Raw.
> - Sous-titre "**773 paramètres · 258 699 détections**" cohérent avec le back.
> - Cocher une feuille → graphe à droite se met à jour.
> - Console 0 erreur.

## 1.19.0 (minor) — bc4-front 2026-10-17 — Paramètres : Référence cellulaire câblée au vrai back (POST /settings/cell-ref/upload 0.47.1) + nettoyage mentions mock/démo mensongères + rôle réel session (Agent BC2)

> **Bug utilisateur** : "Paramètres › Référence cellulaire est en mode MOCK
> (API mockée, rôle simulé) : l'upload utilisateur n'atteint jamais le
> back." Audit + patch.
>
> ### Diagnostic (grep src/)
>
> - `.env` dit **VITE_BC4_DATA=api** → dispatch api activé.
> - **2 bugs structurels sur l'upload** :
>   1. URL : front appelait `/reference/cell/upload` (ancienne route),
>      back avait `/settings/cell-ref/upload` (0.47.1 — nouveau shape).
>   2. Shape : front attendait `rows_read/rows_loaded/rejected_by_reason/
bands_unmapped/by_rat/etat_breakdown/snapshot_date`, back renvoyait
>      `status/status_reason/reject_reasons/processed/matched/inserted/
updated_lines/cells_affected/source_path/warnings`. safeParse
>      aurait échoué silencieusement.
> - **Faux-positifs textuels** : `SettingsLayout.tsx:29,33` affichait
>   "API mockée" + "Rôle simulé (démo)" en dur — texte PERMANENT, non
>   conditionné par le mode. Les 4 panels (Users/Appearance/Geography/AI)
>   ont des endpoints back live `/settings/*` → les textes "mock"/"démo"/
>   "simulé" étaient mensongers.
>
> ### Changements
>
> - `src/lib/api/reference-schemas.ts` : **nouveau** `CellRefUploadReportSchema`
>   aligné sur back 0.47.1 (status, status_reason, reject_reasons,
>   processed, matched, inserted, updated_lines, cells_affected,
>   source_path, …) + `.passthrough()`.
> - `src/lib/api/reference.ts` : `uploadCellReference` pointe vers
>   **`/settings/cell-ref/upload`** (plus `/reference/cell/upload`).
>   console.error avant throw si schema mismatch (jamais silencieux).
> - `src/features/settings/cellular-reference/CellularReferencePanel.tsx` :
>   `ReportBlock` refondu — **bandeau rouge** si `status === "rejected"`
>   avec `status_reason` + ventilation `reject_reasons`.
>   **Jamais vert si `cells_affected === 0`** (bandeau succès conditionné
>   à `status === "ok"`). Cards remappées : "Lignes CSV lues (processed)",
>   "Cellules affectées (inserted/updated)", "Rejetées/ambiguës/vides",
>   "Référence (reference_id + source_path)".
> - `src/features/settings/SettingsLayout.tsx` : textes "API mockée" et
>   "Rôle simulé (démo)" **supprimés**. En-tête affiche `Connecté :
<email session>` + pastille rôle réel (admin/editor/viewer). Si pas
>   de session : "Non authentifié" en rouge (jamais "démo").
> - 4 panels (AI, Appearance, Geography, Users) : textes "mock"/"démo"/
>   "simulé"/"simulation mock" **remplacés** par mention de l'endpoint
>   back réel (`POST /settings/ai`, `/settings/appearance`, etc.) —
>   aucun n'est effectivement mock, les labels étaient historiques.
> - `src/features/settings/shared.tsx` : "Enregistré (mock)" → "Enregistré".
>   Nouveau composant `NotWiredBanner` (rouge, "NON CONNECTÉ AU BACK")
>   disponible pour toute section réellement non câblée (aucune usage
>   actuel : tous les endpoints Settings existent côté back).
>
> ### Audit mocks restant (rapport brut)
>
> - `src/mocks/*.ts` : 5 modules fixtures (assistant, dictionary, projects,
>   reference, settings). Utilisés UNIQUEMENT quand `VITE_BC4_DATA ≠ api`.
> - En prod/dev avec `VITE_BC4_DATA=api` (défaut `.env`), **aucun mock
>   n'est servi**. Les fixtures sont là pour le mode offline / Storybook.
> - **"Données démo" badge** (`src/components/bc4/States.tsx:42`) reste —
>   utilisé uniquement par mock Dictionary + mock Assistant, pas affiché
>   en mode api.
>
> ### Garde PNG (parcours réel)
>
> `bun run shot -- /settings/cellular-reference` → Paramètres sans mention
> "démo"/"API mockée" ; **upload d'un CSV vide** (`touch /tmp/empty.csv`)
> → bandeau rouge "Import rejeté — aucune cellule affectée en base
> Motif : fichier vide ou en-tête non reconnu" ; log réseau Playwright
> montre **POST http://.../api/settings/cell-ref/upload → 200** avec
> `{"status":"rejected", …}`. Console 0 erreur.

## 1.18.1 (patch) — bc4-front 2026-10-17 — /kpi : segmented d'agrégation 4e option DOR (grisée si cell_ref non chargé) + palette catégorielle DOR + couverture n/N (Agent BC2)

> **Changement** : `GroupBySegmented` ajoute un 4e bouton **DOR** après
> `Opérateur | Bande | Les deux`. Active ⇐ `filtersData.dr.available ===
true` OU `values.length > 0`. Sinon **grisé** avec `title=DOR —
<reason du back>` (jamais inventé). Même règle que `FilterChip`.
>
> **Palette** : `DOR_PALETTE` Okabe-Ito 8 couleurs (colorblind-safe,
> stable, hash par index) — **jamais la palette opérateur**. Barre
> « N/D » toujours gris slate `#9CA3AF`.
>
> **Couverture** : sous le chart quand `groupBy==="dor"`, ligne discrète
> `Couverture DOR : n / N points avec DOR renseigné (p %)`. Les points
> `dor=null` ou `dor="N/D"` sont **exclus de n**, inclus dans N
> (dénominateur). Jamais inventé — calculé depuis `kpi.groups`.
>
> **Contrat** :
>
> - `KpiGroupBy` type étendu à `"dor"` (schema Zod).
> - `KpiGroupRowSchema` : ajout `dor?: string | null` (passthrough).
> - Back 0.46.0 → **0.46.1** attendu : accepte `group_by=dor` ;
>   `_group_cols("dor") = ["dor"]`. Patché simultanément côté back.
>
> **Garde PNG** (parcours réel via `bun run shot` qui est désormais
> `shot_flow.ts`) : sur REF, segmented à **4 boutons visibles** ;
> « DOR » grisé avec tooltip
> `"DOR — ECGI non propagé : 0/4319 points. Lancer POST /projects/{id}/kpi/_populate_ecgi."` ;
> console 0 erreur.

## 1.18.0 (minor) — bc4-front 2026-10-17 — Dictionnaire RRC v2 : onglets Paramètres | Raw parameter, explorateur de valeurs (Opérateur/Bande/Les deux), tableau + CSV, bouton Réinitialiser (BC1 worktree, mergé par BC2)

> Nouvelle feature livrée par Agent BC1 depuis le worktree isolé
> `feat/dict-v2`, mergée dans main par Agent BC2 (merge commit c30f79f,
> 3 commits : 3d80cb9 + 4710ce7 + 304a98b).

### Backend contrat (back ≥ 0.45.1)

- `GET /projects/{id}/dict/v2/tree?view=catalog|raw` : arbre à 5 niveaux
  (Techno → Configuration réseau / Capacités terminal / Mesures
  rapportées → message → groupe fonctionnel → feuilles) ; view=catalog
  pour les param_key canoniques, view=raw pour les paths ASN.1 bruts.
- `GET /projects/{id}/dict/v2/distribution?keys=…&group_by=operator|
band|operator_band` : un bloc par param_key avec valeurs/groupes/
  verdict, utilisé pour les cartes du panneau droit.
- `GET /projects/{id}/dict/v2/param/{key}` : fiche paramètre (unit,
  origin, discriminators_examples, sample_paths, kpi_hint).

### Front — nouveaux fichiers

- `src/lib/api/dict-v2.ts` : 3 fetchers Zod `.passthrough()`,
  champs optionnels, pas de return null silencieux.
- `src/features/dict-v2/types.ts` : couleurs fallback Orange #FF7900 /
  Bouygues #009DE0 / SFR #E2001A / Free #A0148C / N/D #9AA0A6 (le back
  envoie `operator_color` / `band_color` quand il peut, on retombe sur
  le fallback sinon).
- `src/features/dict-v2/TreePanel.tsx` : panneau arbre hiérarchique
  (ChevronDown/ChevronRight comme main's Tree, compteurs `fmtInt` à
  droite, role=treeitem avec aria-level) ; onglets « Paramètres »
  (view=catalog) et « Raw parameter » (view=raw) ; compteur
  `N sélectionné(s)` + bouton `Réinitialiser` (mêmes classes que
  Toolbar).
- `src/features/dict-v2/ValueExplorer.tsx` : panneau droit — segmented
  Opérateur | Bande | Les deux, une carte Chart par feuille cochée,
  tableau commun + bouton « Copier en CSV », verdict + chips
  discriminators.
- `src/features/dict-v2/InfoDrawer.tsx` : fiche paramètre (dans le
  panneau Infos de la Toolbar) ; origin=ue_report → lien « voir dans
  KPI ».
- `src/features/dict-v2/DictV2Page.tsx` : coque identique à main's
  DictionaryPage (Toolbar + Panel + ResizablePanelGroup) ; seule la
  tree + l'analysis sont swappés.
- `scripts/shot_dict.mjs` : garde Playwright (login → /rrc → cocher 3
  A3 → segmented « Les deux » → recherche « drx » → onglet Raw +
  « rrc-TransactionIdentifier » → Réinitialiser).

### Front — fichier modifié (1 ligne)

- `src/routes/_app.rrc.tsx` : swap du module importé pour
  `DictionaryPage` (`@/features/dictionary/DictionaryPage` →
  `@/features/dict-v2/DictV2Page`). Reste byte-identique à main (meta,
  logique NoActiveProject préservée).

### Garde Réinitialiser

- Cocher 3 feuilles + remplir search → compteur = 3, carts visibles.
- Click `Réinitialiser` → compteur = 0, search vidée, arbre replié
  (LTE/NR auto-ouverts, reste collapsé), panneau droit = EmptyState
  « Sélectionnez un paramètre ».
- Bouton grisé quand `nSel = 0 AND search = ""`.

### Rebuild + /health

- `package.json : 1.17.5 → 1.18.0 (minor)`.
- `docker compose restart front` + curl -sI http://localhost:5174 → 200.
- Garde parcours réel sur :5174 avec shot_flow (login → /projects →
  Ouvrir REF → Dictionnaire RRC) : voir artifacts/dict_main_*.png.

## 1.17.5 (patch) — bc4-front 2026-10-17 — Garde /kpi via PARCOURS UTILISATEUR réel (shot_flow), tooltips extraits — reproduction du cas « 11 chips gris » (Agent BC2)

> Reproduction demandée avant toute correction. Observation utilisateur :
> « 11 chips gris en v1.17.4, alors que `bun run shot` rend 5 actifs ».
>
> **Diagnostic — ce n'est PAS un bug front** :
>
> - Script précédent `scripts/shot.ts` injectait `activeProject` et visitait
>   `/kpi` en URL directe → court-circuitait store + timing React.
> - L'utilisateur passe par `/projects → clic "Ouvrir" → clic "KPI Analytics"`.
>   Reproduction via nouveau `scripts/shot_flow.ts` :
>   - **REF_PETITE_FORET** : `active=5, gray=6` (identique à shot direct) ✓
>   - **TEST2** : `active=0, gray=11, console=0 erreur`. **Reproduit le symptôme.**
> - Live back TEST2 `/kpi/filters` renvoie les 14 dims avec `available=false`
>   et `reason` explicite :
>   - operators/rats/bands/… : `"aucune valeur distincte pour measurement_points.X"`
>   - dr/plaque/dor/arcep/commune/insee : `"ECGI non propagé : 0/0 points.
Lancer POST /projects/{id}/kpi/_populate_ecgi."`
> - **TEST2 n'a aucune donnée** (0 mp) → chaque dim gris est HONNÊTE et porte
>   sa raison. L'utilisateur voyait TEST2 (soit activeProject persistant du
>   TEST2, soit mauvais projet « ouvert »).
>
> **Vérification contrat front (déjà en 1.17.3)** :
>
> - `FilterChip:388-397` : `title={label — reason}` → **chaque chip gris
>   affiche sa raison en tooltip** (règle respectée).
> - `_app.kpi.tsx:860-867` : `filtersQ.error` → bandeau rouge visible, pas de
>   chip gris muet (règle respectée).
> - `kpiFetch:148-170` : `console.error` avant throw → pas de parse silencieux.
>
> **Changements de ce lot (garde, pas correction)** :
>
> - `scripts/shot_flow.ts` : NOUVEAU — parcours UI réel (login → /projects →
>   click "Ouvrir" sur un projet par nom → click "KPI Analytics" nav →
>   `waitForFunction` jusqu'à "Filtres" visible). Extrait `chipTooltips` :
>   liste `{label, kind: active|gray|malformed|error|available-no-value,
tooltip}` pour TOUTE la barre. Log réseau `kpiFiltersCalls` (URL +
>   statut + timing).
> - `package.json` : `bun run shot` → `shot_flow.ts` (parcours UI).
>   `bun run shot:direct` → `shot.ts` (URL directe, pour debug schéma back).
> - **Design inchangé**, aucun composant touché.
>
> **Gardes PNG** (parcours réel) :
>
> - `shot-flow-REF_PETITE_FORET-*.png` : 5 actifs + 6 gris avec tooltips
>   `"DR — ECGI non propagé : 0/68090 points…"` etc.
> - `shot-flow-TEST2-*.png` : 11 gris avec tooltips distincts par dim.
>
> **Message pour l'utilisateur** : si tu vois 11 gris sur ce que tu crois
> être REF, vérifie l'activeProject (`bc4.activeProject.v1.<ton-email>`
> dans localStorage) OU hard-refresh (Ctrl+Shift+R) — l'ancien bundle
> pouvait avoir un activeProject TEST2 persistant.

## 1.17.4 (patch) — bc4-front 2026-10-17 — Label `v{APP_VERSION}` dans l'en-tête à côté du logo + source unique de version (Agent BC2)

> Ajout au lot 1.17.3 (filtres /kpi), pas de lot séparé.
>
> **Changements** :
>
> - `AppShell` : nouveau composant `HeaderVersion` affiché juste après
>   `<Logo />` dans l'en-tête (toutes les pages). Rend `v{APP_VERSION}`
>   en style sous-titre (`text-xs font-medium text-muted-foreground`,
>   même rendu que le nom d'organisation). Tooltip au survol :
>   `front v1.17.4 · back vX.Y.Z` — la version back vient de
>   `useQuery(getBackHealth)` (déjà présent via `lib/api/project-kpi`),
>   staleTime 60 s. Si le back est injoignable, tooltip affiche
>   `back v?` — jamais une version inventée.
> - **Source unique de version** : `src/lib/version.ts` exporte
>   `APP_VERSION` lu de `package.json`. Le constant `FRONT_VERSION`
>   dupliquée dans `_app.kpi.tsx` (string tapée à la main) est **retirée**.
>   Le pied de sidebar `/kpi` utilise désormais `APP_VERSION` aussi.
>   Garde grep : `grep -rn "FRONT_VERSION" src/` → 0 résultat ;
>   `grep -rn "APP_VERSION" src/` → 3 résultats (version.ts, AppShell.tsx,
>   _app.kpi.tsx).
>
> **Design inchangé ailleurs** : seule la zone à droite du logo gagne un
> label texte. Pas de nouvelle route, pas de bump de dépendance.
>
> Garde : PNG de l'en-tête montrant « BC4 v1.17.4 » + tooltip visible.

## 1.17.3 (patch) — bc4-front 2026-10-16 — /kpi : barre de filtres rendue depuis la LISTE ATTENDUE côté front, jamais depuis la réponse back — plus aucun échec de parse silencieux (Agent BC2)

> Incident : sur REF, la barre entière de filtres disparaissait quand le
> back renvoyait une dimension sous une forme inattendue (ex. 1.17.2 :
> `dr/plaque/dor/arcep/commune/insee = {available:false, reason}` sans
> `values`). Diagnostic : la **condition exacte** qui retirait la barre
> était un **parse Zod silencieux** combiné à un `useQuery.error` jamais
> consulté.
>
> Chaîne précise :
>
> 1. `kpiFetch` (`src/lib/api/project-kpi.ts`) faisait `safeParse` et
>    `throw KpiContractMismatchError` sans `console.error` préalable.
> 2. React Query capturait l'exception dans `filtersQ.error` — rien n'était
>    émis sur la console du navigateur (donc fausse impression de silence).
> 3. Le composant `KpiPage` ne lisait **que** `filtersQ.data`, jamais
>    `filtersQ.error`. Résultat : `filtersData = undefined`, les 11 chips
>    recevaient `dim=undefined`, et dans l'ancien `FilterChip` ils
>    retournaient `null` → panneau "Filtres" vide (apparence de barre
>    retirée). Zéro erreur console, zéro bandeau d'erreur.
>
> Correctifs structurels :
>
> - Schéma de dimension `KpiFilterDimensionSchema` : TOUS les champs
>   (`available`, `reason`, `values`) rendus optionnels + `passthrough`.
>   Un payload non conforme ne fait plus échouer le parse racine.
> - Schéma racine `ProjectKpiFiltersSchema` : TOUTES les dimensions
>   optionnelles. Un champ absent n'est jamais la cause d'une page vide.
> - Barre de filtres rendue à partir de la **constante** front
>   `EXPECTED_FILTER_DIMS` (11 entrées), pas de la réponse back.
> - Chip grisé « forme inattendue » pour une dim non conforme, les autres
>   restent actifs.
> - `FilterBarErrorBoundary` autour de la barre : une exception interne
>   affiche un chip d'erreur sans retirer la barre.
> - `kpiFetch` émet un `console.error` **avant** de `throw` : plus aucun
>   échec de parse n'est silencieux côté navigateur.
> - Bandeau rouge visible dans la barre quand `filtersQ.error` est levé
>   (ex. HTTP 500, Zod KO) : la raison est affichée à l'écran.
>
> Garde : `bun run shot -- /kpi REF` (Playwright headless) PNG joint au
> rapport + comptes de chips actifs/grisés/erreur. `bun run contract:check`
> PASS live (back 0.44.0). Un `/kpi/filters` renvoyant `{}` → barre
> rendue, 11 chips grisés "forme inattendue" (test offline).

## 1.17.2 (patch) — bc4-front 2026-10-16 — /kpi : règle d'activation `FilterChip` corrigée (jamais grisé sur champ optionnel absent) (Agent BC2)

> Incident : sur REF, les 11 chips (Opérateur/Techno/Bande/Service/
> Environnement + 6 géo) apparaissaient tous grisés alors que le back
> renvoyait `available=true` et des `values` non vides sur chacune.
> Cause : la condition `!available || values.length === 0` grisait
> toute dimension dont `values` est absent (ex. ecgi en forme
> couverture) ET laissait les cas de chargement (`dim === undefined`)
> dans le même panier. Résultat utilisateur : impossible de distinguer
> « dimension non livrée » et « valeurs à sélectionner ».

### JSON brut `/projects/REF/kpi/filters` (back 0.42.0, confirmé)

```
operators     available=true  values=[Bouygues, Free, Orange]
rats          available=true  values=[LTE, NR, N/D]
bands         available=true  values=[B1, B20, B3, B7, N/D]
service_types available=true  values=[HTTP_DOWNLOAD, N/D]
phases        available=true  values=[active, idle, wait]
envs          available=true  values=[incar]
deps          available=true  values=[N/D]
dr            available=true  values=[DR-NORD]
plaque        available=true  values=[LILLE]
dor           available=true  values=[DOR-NORD-OUEST]
arcep         available=true  values=[ZPD]
commune       available=true  values=[Petite-Forêt]
insee         available=true  values=[59445]
ecgi          available=true  (mp_total/mp_with_ecgi/pct, pas de values)
```

### Nouvelle règle `FilterChip` (spec)

```typescript
const active = dim.available === true || values.length > 0;
const grayed = dim.available === false || (dim.available === undefined && values.length === 0);
```

- `available === true` + `values` non vides → **MultiSelect** actif.
- `available === true` + `values` absent (ex. ecgi) → **chip read-only** (plein, non-dashed), tooltip « disponible mais aucune valeur à sélectionner ». Jamais grisé.
- `available === false` → chip grisé dashed, tooltip porte `reason`.
- `dim === undefined` (loading / schéma non parsé) → chip grisé dashed, tooltip générique.
- **Un champ optionnel absent (ex. `values` sur ecgi) ne grise plus jamais** tant que `available === true`.

### Garde (REF, bc4-back 0.42.0)

- `bun tsc --noEmit --skipLibCheck` → exit 0.
- `bun run contract:check` → PASS 8/8.
- `/kpi` HTTP 200 après `docker compose restart front`.
- UI à vérifier (⌘⇧R `/kpi`, REF) :
  - 10 chips **actifs cliquables** : Opérateur (3) · Techno (3) · Bande
    (5 dont N/D) · Service (2) · Environnement (1) · DR (DR-NORD) ·
    Plaque (LILLE) · DOR (DOR-NORD-OUEST) · Zone ARCEP (ZPD) ·
    Commune (Petite-Forêt) · INSEE (59445).
  - 0 chip grisé en condition nominale sur REF (le back renvoie
    `available=true` partout). Si un chip est grisé → c'est que `dim`
    est `undefined` côté client (loading ou schéma non parsé), avec
    tooltip explicite.
- Pied de sidebar : `front v1.17.2`.

## 1.17.1 (patch) — bc4-front 2026-10-16 — /kpi : filtres complets 14 dimensions + agrégation operator×band + table matrix + version visible (Agent BC2)

> Incident écran utilisateur /kpi (REF) : 5 filtres seulement, aucun
> DR/Plaque/DOR/ARCEP, aucun sélecteur d'agrégation, pas de table
> sous le graphe, pas de version visible. 1.17.0 avait livré le squelette
> (sidebar premium + 2 charts + 1 table) mais le lot « barre de filtres
> complète + agrégation » n'était pas câblé parce que le back
> n'exposait pas encore `group_by` ni les 7 dimensions géo/cell —
> maintenant que bc4-back 0.42.0 les expose, on les câble.

### Nouveaux filtres (14 chips)

- Principal (5) : Opérateur, Techno, Bande, Service, Environnement — déjà présents.
- Géo/cell (7 ajoutés) : **DR, Plaque, DOR, Zone ARCEP, Commune, INSEE** chaque
  dimension suit le contrat `{available, reason, values[]}` de `/kpi/filters`.
  Composant `FilterChip` qui respecte `available` : si `false` ou
  `values=[]` → chip **grisé** `cursor-not-allowed` avec tooltip
  `label — reason`. Jamais caché, jamais activable.
- `ecgi` tolère la forme couverture (`mp_total`/`mp_with_ecgi`/`pct` sans
  `values`) : `KpiFilterDimensionSchema.values` est désormais `.optional()`.
- Les 14 valeurs sélectionnées sont passées en query params répétés à
  `/kpi/{code}` (`buildMultiQuery` du 1.16.1).

### Nouveau — Segmented control d'agrégation

- Composant `GroupBySegmented` avec 3 options : **Opérateur · Bande · Les deux**.
- Lié à l'état `groupBy: "operator" | "band" | "operator_band"` passé en
  `group_by` au query param `/kpi/{code}`.
- Positionné sous la rangée Actions, aligné à droite dans le header KPI.

### Nouveau — Table matrix opérateur × bande

- Quand `group_by === "operator_band"`, le composant `KpiDetailTable`
  délègue à `MatrixOperatorBand` :
  - Lignes = opérateurs (3 MNO + éventuelle ligne « N/D »).
  - Colonnes = bandes (B1/B3/B7/B20… + éventuelle colonne « N/D »).
  - Cellule = `P50 dBm (n)` si `nature=distribution`, sinon juste `n`.
  - Tooltip détail : `n · p10 · p50 · p90`.
  - Ligne/colonne « N/D » INCLUSES (jamais filtrées silencieusement) —
    le back renvoie `operator=null` / `band=null` quand la dimension
    n'est pas résolue sur une mesure.
  - CSV export : header `Opérateur \ Bande`, cellules `P50 (n)`.
- Quand `group_by === "operator"` ou `"band"` : table simple avec
  colonne dynamique selon la dimension sélectionnée, puce couleur
  opérateur affichée seulement sur la vue « Opérateur ».
- Legacy `by_operator` conservé en fallback si `groups`/`table`
  absents du payload.

### Zod schemas (bc4-back 0.42.0)

- `ProjectKpiFiltersSchema` : ajout des 7 clés optionnelles
  `ecgi/dr/plaque/dor/arcep/commune/insee`, chacune en
  `KpiFilterDimensionSchema` (passthrough).
- `KpiGroupRowSchema = {operator?, band?, n, p10?, p50?, p90?, status?,
reason?, operator_color?, band_color?}` + ajout de `group_by`,
  `groups[]`, `table[]`, `p10/p50/p90` au `ProjectKpiDetailSchema`.
- `KpiQueryFilters` : ajout `band / rat / env / dep / dr / plaque /
dor / arcep / commune / insee / group_by`.
- `project-kpi.ts::getProjectKpi` : passe tous ces params.

### Nouveau — Version visible à l'écran

- Pied de sidebar affiche `front v1.17.1 · back v{health.version}`.
- `FRONT_VERSION` constante compilée dans `_app.kpi.tsx` — toujours en
  phase avec `package.json` (bumpée simultanément).

### Guards

- `bun tsc --noEmit --skipLibCheck` → exit 0.
- `bun run contract:check` → PASS 8/8 (REF).
- Source `_app.kpi.tsx` : `grep -c "Les deux|FilterChip|FRONT_VERSION"` → 17.
- `/kpi` HTTP 200 après `docker compose restart front`.
- UI à vérifier côté navigateur (⌘⇧R sur `/kpi`) :
  1. Barre filtres affiche 11 chips cliquables (operators/rats/bands/
     services/envs/dr/plaque/dor/arcep/commune/insee) sur REF — tous
     grisés si available=false avec tooltip reason.
  2. Header KPI inclut Histogramme/Graph/Carte/Infos + segmented
     Opérateur|Bande|Les deux à droite.
  3. Sélection « Les deux » sur `LTE_RF_RSRP` → table opérateur ×
     bande avec cellules `-93,0 (605)`, ligne/colonne « N/D » si
     présente dans la réponse back.
  4. Pied de sidebar : `front v1.17.1 · back v0.42.0`.

## 1.17.0 (minor) — bc4-front 2026-10-16 — /kpi : refonte premium UI (sidebar tree, 2 charts côte à côte, table détail) (Agent BC2)

> Reproduction fidèle de la maquette approuvée : sidebar catalogue 320 px
> à gauche (tree LTE / NR / EN-DC / KPI agrégés avec puces de statut
> compactes, nav clavier, search content-aware), zone d'analyse à droite
> avec header KPI compact (icône + nom 21 px + badge + méta ligne +
> 4 boutons ACTIONS), **deux cartes charts côte à côte** (grid
> `xl:grid-cols-2`), puis **table « Détail des valeurs » pleine largeur**
> sous les charts. Aucun chiffre inventé — les données proviennent
> toujours de `getProjectKpi()` / `getProjectKpiCatalog()`.

### Sidebar — priorité absolue de la maquette

- Panneau blanc, border `#E2E8F0`, radius 10 px, padding 14 px, propre
  scroll `max-h-[calc(100vh-180px)]`, sticky header + search.
- Header : icône `BarChart3` + « Catalogue KPI » (15 px semibold) +
  ligne secondaire `v{catalog_version} · {canonical_count} KPI ·
{technos_count} technos` **tirée de l'API** (jamais hardcodée).
- Search 36 px, debounce via `useState` immédiat (texte court, pas de
  requête lourde côté catalogue en mémoire). Match CONTENT : code, nom,
  techno ou famille ; ancêtres étirés sur match.
- **Ordre des racines imposé** : `LTE, NR, EN-DC, KPI agrégés`
  (helpers `TECHNO_ORDER`, `sortTechnoRoots`, `technoLabel`). Les
  identifiants back `ENDC` / `AGGREGATE` sont **renommés à l'affichage
  seulement** — jamais altérés dans les requêtes.
- Compteurs des racines inchangés (depuis `counts_by_techno`, add-only).
- Catégories (familles) : chevron, 13 px semibold, compteur droite,
  indent 14 px.
- **Feuilles** : composant `LeafButton` ; puce de statut `h-1.5 w-1.5`
  (vert / ambre / muted / rouge), label 13 px, `truncate` + tooltip
  complet (name + reason), `scrollIntoView` sur sélection externe
  (keyboard nav, URL deep-link). **Plus de grosses chips.**
- Sélection : `bg-#DBEAFE` + text `#0759C7` + barre latérale 2 px.
- Hover : `bg-#F1F5F9`.
- Nav clavier : `ArrowUp` / `ArrowDown` parcourent la liste plate
  dans l'ordre canonique du tree ; `Enter` / `Space` activés par
  défaut (bouton HTML natif) ; focus ring visible.
- **URL state** : `?kpi=<code>` persiste la sélection (deep-link,
  refresh). Lu via `useSearch({strict:false})`, écrit via
  `useNavigate({replace:true})` — fusionné avec les filtres existants.

### Header KPI compact (~76 px) + 4 boutons ACTIONS

- Icône `BarChart3` dans un carré 28 px bg `primary/10`.
- Nom KPI 21 px semibold, badge statut à côté.
- Ligne métadonnée : `code · nature · unité · source` (via `dash(v)`
  sur source/unit/formula pour null → « — »).
- Alias et formule sous le header (ligne discrète).
- **Composant `ActionButtons`** à droite — 4 boutons :
  - `Histogramme` (primary, pressed) — focus chart A.
  - `Graph` (toggle, disabled car `canShowGraph()==false` en 0.40.0
    — contract gap déclaré, voir note).
  - `Carte` (disabled, tooltip « Pas de données géolocalisées »).
  - `Infos` — ouvre `KpiInfoSheet` (drawer droit).

### Charts côte à côte (grid `xl:grid-cols-2`)

- Carte radius 12 px, border `#E2E8F0`, bg card, padding 12 px.
- **Chart A — « Occurrences par opérateur »** :
  `Chart` ECharts existant (`buildByOperator`). Bars avec couleurs
  brand `Orange #FF7900 / SFR #E2001A / Bouygues #009FE3 / Free #7C8794
/ unknown #CBD5E1`. Hauteur 310 px. Label de valeur sur bars.
  Toolbar download/fullscreen héritée de `components/bc4/Chart.tsx`.
- **Chart B — « RSRP LTE / NR par Task Time » (empty state)** :
  composant `EmptyChart` avec titre + raison. Message explicite :
  « /kpi/{code} ne renvoie ni trend ni task_time dans la version 0.40.0
  du back. Déclaré en contract gap, pas de courbe inventée. » Jamais
  une courbe fabriquée tant que le back n'expose pas la série.
- Les deux cartes alignées verticalement, hauteur chart identique.

### Table « Détail des valeurs » — pleine largeur

- `KpiDetailTable` sous les charts. Colonnes : `Opérateur` |
  `Occurrences` | `% du total`.
- Puce opérateur colorée (`OP_HEX`) à côté du libellé.
- `tr` sortables (Opérateur alpha, Occurrences num) ; état visuel ▲/▼.
- Ligne « Total » affichée seulement quand `total > 0` (jamais 0
  inventé) ; `100,0 %` strict (somme des parts).
- **Export CSV** via `downloadCsv` (helper existant Dict RRC).
  Fichier `kpi_<CODE>_detail.csv` avec meta header BC4.
- Si `by_operator.length === 0` → encart « Pas de ventilation par
  opérateur ».

### Drawer « Infos » (Sheet shadcn)

- `KpiInfoSheet` ouvre à droite, 480 px max : techno · famille ·
  nature · unité · statut · raison · source · formule · alias ·
  service_scope · valeur · occurrences. Toutes les clés passent par
  `dash()` pour les null.

### Palette operator — stable partout

- `OP_HEX = { Orange: #FF7900, SFR: #E2001A, Bouygues: #009FE3, Free: #7C8794 }`
  utilisée par `opColor()` dans les bars ET les puces de table. Le
  spec hardcode cette palette : elle est fixe (brand).
- Opérateur inconnu / null → `#CBD5E1` (jamais une couleur MNO
  incorrecte).

### Rules of hooks + exactOptionalPropertyTypes

- Les hooks (`useQuery`, `useMemo`, `useState`, `useEffect`) tous
  appelés AVANT les early returns (`isLoading`, `error`, `empty`) —
  jamais après un conditional return.
- `TypeScript` strict `exactOptionalPropertyTypes: true` : props
  optionnelles typées `T | undefined` explicitement.

### Contract gap déclaré (jamais hardcodé)

- `/kpi/{code}` v2 (bc4-back 0.40.0) ne renvoie **pas** de `trend` /
  `task_time` / `evidence_id` / `by_band` / `by_service_type`. Le
  bouton « Graph » reste donc **disabled** avec tooltip explicite,
  le chart B rend un empty state honnête, et la table reste limitée
  à `by_operator`. Dès que le back expose ces champs, remplacer
  `canShowGraph()` + ajouter colonnes dans `KpiDetailTable`.

### Guards manuels (acceptance)

- `bun tsc --noEmit --skipLibCheck` : exit 0 (0 erreur, 0 warning).
- `bun run contract:check` : PASS 8/8 (REF + TEST2) — inchangé 1.16.2.
- UI live (reload `/kpi`) :
  - Sidebar ordre `LTE / NR / EN-DC / KPI agrégés` ✓.
  - Keyboard `ArrowUp/Down` parcourt la liste, feuille sélectionnée
    scrolle en vue, URL `?kpi=<code>` persiste.
  - Puces statut compactes (plus de chips).
  - Charts côte à côte ≥ 1280 px, stackés en dessous.
  - Chart B « RSRP LTE / NR par Task Time » rend l'empty state avec
    raison du contract gap, jamais une courbe fabriquée.
  - Table « Détail des valeurs » colorée par opérateur, triable, CSV
    exporte la vue courante.
  - Drawer « Infos » ouvre à droite avec toutes les métadonnées,
    null → « — ».

## 1.16.2 (patch) — bc4-front 2026-10-16 — /kpi : contrat catalog v2 aligné sur réponse live + `contract:check` (Agent BC2)

> La 1.16.1 avait installé le filet d'erreur (Error Boundary + bandeau).
> La 1.16.2 CORRIGE le contrat Zod lui-même pour matcher la **réponse
> live** du back 0.40.0 (lue via curl + /openapi.json). Observations
> brutes qui motivent le patch :
>
> - `counts_by_techno` est un record **imbriqué** `Record<techno, Record<status, number>>` :
>   `{"LTE": {"UNVALIDATED": 16, "UNAVAILABLE": 52, "AVAILABLE": 10, "PENDING": 4}, "NR": {...}, "ENDC": {...}, "AGGREGATE": {...}}`.
>   Le back ne retourne **pas** de clé `total` — on l'additionne depuis
>   les 4 statuts observés (jamais inventé).
> - `formula` / `source` / `unit` / `reason` sont `nullable` sur certains
>   KPI calculés → rendus « — » côté UI, pas string vide, pas crash.
> - `/openapi.json` du back **ne décrit pas** la forme des 3 routes
>   `/projects/{id}/kpi/*` (handlers FastAPI sans `response_model`,
>   seulement `/kpi/catalog` global est typé via `KpiCatalogResponse`).
>   Le `contract:check` ne peut donc pas être un diff JSON Schema pur :
>   on fait un **live-check safeParse** contre la réponse réelle.

### Changements de schéma Zod — `src/lib/api/project-kpi-schemas.ts`

- `KpiCatalogItemSchema.{unit, source, formula, reason}` → tous
  `.nullable()`.
- `KpiCountsByTechnoSchema = z.record(z.record(z.number().int().nonnegative()))`
  (imbriqué, pas flat). Clés statuts reprises **exactement** du back :
  `AVAILABLE | PENDING | UNVALIDATED | UNAVAILABLE`.
- `KpiCountsByStatusSchema = z.record(z.number().int().nonnegative())`.
- `.passthrough()` sur toutes les objets racine + feuilles — tout champ
  ajouté par le back est toléré, un champ ajouté ne cassera jamais la
  page.
- Nouveau `BackHealthSchema` pour `/health` (affichage versions dans le
  bandeau contrat).

### UI — `src/routes/_app.kpi.tsx`

- **Compteurs par racine de l'arbre** : nouveau composant `TechnoBadge`
  qui lit `catalog.counts_by_techno[techno]` et affiche
  `<total> · <N> AVAIL` (vert). Total = somme des 4 statuts renvoyés
  par le back (pas de total inventé, pas de recalcul : addition stricte
  des 4 valeurs reçues). Tooltip détaille les 4 compteurs par statut.
- **Bandeau « contrat incompatible »** affiche désormais **deux versions
  séparément** : `catalog_version` extraite du payload non-conforme
  (via `KpiContractMismatchError.backVersion`) ET la version `/health`
  du back (via `getBackHealth()` ajouté au module API, non bloquant).
- **`null → « — »`** : helper `dash(v)` appliqué sur `activeItem.unit`,
  `activeItem.source`, `activeItem.formula`, et `kpi.unit` dans la
  tuile Valeur. Jamais une étiquette vide.
- Nouveau `healthQ = useQuery({...})` pour prefetch /health (staleTime
  30 s, no retry — information d'ambiance).

### Nouveau — `scripts/contract_check.ts` + `bun run contract:check`

Script Bun qui vérifie en live :

1. `GET /openapi.json` — les 3 paths `/projects/{project_id}/kpi/*`
   sont déclarés (GET + path exact). Un path manquant → fail avec
   message précis.
2. `POST /auth/login` admin — récupère un token.
3. `GET /projects/{PROJECT_ID}/kpi/{catalog,filters,{first-AVAILABLE-code}}` —
   `safeParse` chaque réponse contre son schéma Zod. Fail = diff
   lisible (chemin de la propriété Zod + message).

Config via env : `BC4_API_BASE` (défaut `http://localhost:8000`,
mettre `http://api:8000` pour exécuter depuis `bc4-front-1`),
`BC4_ADMIN_EMAIL`, `BC4_ADMIN_PASSWORD`, `BC4_PROJECT_ID` (défaut REF).

Exit codes :

- `0` — PASS (routes présentes + schémas Zod OK).
- `1` — FAIL (route manquante dans OpenAPI, ou `safeParse` échoue).
- `2` — Infrastructure (login impossible, back injoignable…).

Documenté dans `README.md` (section « Contrat back ↔ front »).

### Garde manuelle (REF + TEST2, back coupé)

- `/kpi` sur **REF** : arbre affiche `LTE 82 · 10 AVAIL`, `NR 79 · 0 AVAIL`,
  `ENDC 25 · 0 AVAIL`, `AGGREGATE 8 · 4 AVAIL`. Détail d'un KPI
  `LTE_RF_RSRP` (ou autre AVAILABLE) → valeur réelle rendue. Aucun
  bandeau d'erreur. Console sans erreur rouge.
- `/kpi` sur **TEST2** : même arbre, compteurs cohérents, formules
  rendues « — » là où `null`. Pas de panneau vide.
- `docker stop bc4-api-1 10` : bandeau rouge « Backend injoignable »,
  bouton Réessayer. `docker start` → récupération. Si le back
  renvoyait un contrat cassé, le bandeau jaune afficherait
  `catalog_version lue: <X>  ·  /health version: <Y>` sur deux lignes
  distinctes.
- `bun run contract:check` : PASS 8/8 sur REF, PASS 8/8 sur TEST2.

### Changements fichiers

- `src/lib/api/project-kpi-schemas.ts` : nullable + passthrough + BackHealthSchema.
- `src/lib/api/project-kpi.ts` : + `getBackHealth()` non-bloquant.
- `src/routes/_app.kpi.tsx` : `TechnoBadge`, `dash()`, deux versions
  dans le bandeau, `healthQ`.
- `scripts/contract_check.ts` : nouveau script live-check.
- `package.json` : `scripts["contract:check"]`.
- `README.md` : section « Contrat back ↔ front ».

## 1.16.1 (patch) — bc4-front 2026-10-16 — /kpi : états explicites + bandeau contrat + Error Boundary (Agent BC2)

> Incident : `/kpi` rendait une **page vide** sur TEST2 (panneau gris,
> aucun contenu, aucun message). Le diagnostic brut montre que la forme
> `/kpi/catalog` est identique entre REF et TEST2 (back 0.40.0, 13 top
> keys, tree 4 technos, kpi.aliases = `string[]`) — le bug n'est pas
> contractuel. La page tombait néanmoins muette parce que les trois
> seuls états rendus étaient `loading` et `OK` (`data` truthy) ; toute
> erreur côté useQuery, toute non-conformité Zod levée par `apiFetch`,
> ou toute exception de rendu laissait l'écran gris.

### Correctif structurel (pas un correctif symptôme)

- **`src/lib/api/project-kpi.ts`** : la couche d'accès ne passe plus par
  `apiFetch` (qui jette `ApiSchemaError` sur un mismatch Zod). Elle fait
  un `fetch` brut puis **`schema.safeParse(raw)`**. Non-conformité →
  nouvelle erreur typée `KpiContractMismatchError` portant
  `backVersion` (lu dans `catalog_version` du payload brut), 5 premiers
  messages Zod bornés, et le chemin de la requête. Erreurs réseau /
  HTTP conservent `ApiNetworkError` / `ApiHttpError` / `ApiUnauthenticatedError`.
- **`src/routes/_app.kpi.tsx`** :
  - **Error Boundary de classe** (`KpiErrorBoundary`) autour du
    composant de route. Toute exception de rendu est capturée et rend
    un bandeau lisible avec le message et la pile tronquée + bouton
    « Réessayer ».
  - **Fonction `classifyKpiError(err)`** : mappe `KpiContractMismatchError`,
    `ApiUnauthenticatedError`, `ApiNetworkError`, `ApiHttpError`,
    `KpiRequestError`, et tout autre `Error`, vers
    `{title, message, details?, tone}` lisibles.
  - **Composant `KpiErrorBanner`** réutilisable : titre + message +
    détails (optionnels) + bouton « Réessayer » (optionnel) + tonalité
    `warn | bad`.
  - **États explicites** (loading / erreur catalogue / vide /
    OK + erreur détail inline) :
    1. `catalogQ.isLoading` → `<LoadingSkeleton>` plein écran.
    2. `catalogQ.error` → bandeau avec classify + Réessayer.
    3. `!catalogQ.data` (jamais ok ni erreur) → bandeau « catalogue vide ».
    4. `totalKpis === 0` → bandeau « projet sans catalogue KPI » + version.
    5. `kpiQ.error` sur le KPI sélectionné → bandeau **à la place** du
       panneau détail (le reste de la page reste utilisable).
    6. OK normal.
  - `useCallback` sur les chart-builders supprimé (ne peut plus vivre
    après un `return` conditionnel sans violer rules-of-hooks).
    Remplacé par fonction locale — pas de perf dégradée (le build
    chart est rapide et React mémoïse déjà via echarts).

### Garde manuelle (projets REF + TEST2 + back coupé)

1. `/kpi` sur **REF_PETITE_FORET** → arbre affiché (LTE 82 KPI / NR 79 /
   ENDC 25 / AGGREGATE 8), KPI sélectionnable, détail rendu normalement.
2. `/kpi` sur **TEST2** (`134af70a06eb`, 9 NMF, param_occurrence
   99 k lignes, measurement_points 0) → même arbre, statuts
   `UNVALIDATED` sur les rate (contrat non certifié) +
   `UNAVAILABLE` / `PENDING` sur les mp-metrics. **Jamais panneau vide.**
3. `docker stop bc4-api-1` 10 s → bandeau rouge « Backend injoignable »
   avec message curl, bouton Réessayer. Pas de page blanche. `docker
start bc4-api-1` + clic Réessayer → récupération.
4. Console navigateur : aucune erreur rouge non capturée (le boundary
   logue les crashes en `console.error` pour trace, mais le rendu
   reste lisible).

## 1.16.0 (minor) — bc4-front 2026-10-16 — Page /kpi câblée sur les endpoints projet bc4-back 0.35.0+ (Agent BC2)

> La page `/kpi` affichait des chiffres **fabriqués** (dates `01/01/2026 – 31/03/2026`
> en dur ligne 299, séries temporelles générées par `sin(i*0.9+j)` ligne 142,
> `k.value / k.delta / k.byOp` tirés de la vue globale `/kpi/catalog` + une
> seule `KpiRrcSummary` canned). Elle devait passer sur les **endpoints
> KPI scopés projet** livrés par bc4-back 0.35.0 (`/projects/{id}/kpi/*`),
> en gardant le look actuel (pas de refonte).

### Nouveau — adaptateur `lib/api/project-kpi.ts` + schémas Zod

- `src/lib/api/project-kpi-schemas.ts` : schémas Zod stricts pour les
  3 réponses back (`ProjectKpiCatalogSchema`, `ProjectKpiFiltersSchema`,
  `ProjectKpiDetailSchema`) + `KpiStatusSchema`
  (`AVAILABLE | PENDING | UNVALIDATED | UNAVAILABLE`) + verdict
  comparabilité. `null` reste `null` partout — la UI affiche « N/D ».
- `src/lib/api/project-kpi.ts` : 3 fonctions `apiOrMock` câblées à
  `apiFetch` :
  - `getProjectKpiCatalog(projectId, signal)` → arbre familles → KPI
    avec statut par KPI.
  - `getProjectKpiFilters(projectId, signal)` → operators / rats / bands
    / service_types / envs / période / geo (available + reason).
  - `getProjectKpi(projectId, code, filters, signal)` → agrégat détaillé
    (value P50/total, p10/p90, n, technologies[], period, by_operator,
    distribution, trend, period_unique, comparability, result_id).
  - **buildMultiQuery** : les filtres multi-valeurs sont encodés en
    params répétés (`?operator=A&operator=B`) — jamais `?operator=A,B`
    (sinon FastAPI reçoit un seul élément « A,B » absent du DISTINCT).

### Changé — `src/routes/_app.kpi.tsx` : rewrite ciblée (look inchangé)

- Remplace `getKpiCatalog()` par `getProjectKpiCatalog(activeProject.id)`.
  **Plus aucun appel** à l'ancien `/kpi/catalog` global sur cette page.
- **Supprimé** : les dates en dur `01/01/2026 – 31/03/2026`, les séries
  `sin(i*0.9+j)`, `k.value / k.delta / k.byOp` locaux. Rien ne s'affiche
  qui ne vienne du back.
- **Catalogue** : chaque KPI du catalogue porte son badge statut
  (`Available / Pending / Unvalidated / Unavailable`) + raison au
  survol (`title`). Recherche textuelle sur `name` + `code`.
- **Filtres** : options tirées de `/kpi/filters` (plus de constantes
  `OPERATORS / TECHNOLOGIES / KPI_BANDS` hardcodées sur cette page).
  Opérateur / Techno / Bande / Service / Environnement. Zone ARCEP
  grisée avec `geo.reason` tant que `cell_ref` est vide. Période
  observée affichée à droite.
- **KPI AVAILABLE** : tuiles = `value` (P50 pour distribution, total
  pour count) + `unit` + `p10/p90` + `n` + `technologies[]` + `period`
  réelle. Barres de la vue « Comparaison par opérateur » colorées via
  `--op-{orange,sfr,bouygues,free}` ; opérateur non-MNO ou `null` →
  gris muted. Verdict `comparability` affiché (COMPARABLE /
  COMPARABLE_WITH_LIMITATIONS / NOT_COMPARABLE / SINGLE_GROUP) +
  `result_id` en mono.
- **KPI non-AVAILABLE** : badge + raison **À LA PLACE** des chiffres.
  Jamais une tuile sans sa source back.
- **Trend** : si `period_unique=true` → encart « Période unique
  (date) » explicite, pas de courbe fabriquée.
- **Distribution** : bar chart ordonné par bucket (gauche d'intervalle
  numérique).
- `null` → « N/D » partout.

### Changé — `src/lib/api/schemas.ts`

- `FilterContextSchema.svc` relâché à `z.array(z.string()).optional()`
  pour accepter les valeurs `service_type` réelles exposées par bc4-back
  (`HTTP_DOWNLOAD`, `HTTP_UPLOAD`, `VOICE_CALL`, …) en plus des 3 libellés
  B0 historiques (`Data` / `SMS` / `Voice`, strings valides).
- `FilterContextSchema.env` ajouté — `z.array(z.string()).optional()`
  pour persister le filtre environnement dans la query string.

### Garde (manuelle, après `docker compose restart front`) — projet REF_PETITE_FORET

- `/kpi` affiche le catalogue avec statuts (RSRP_DIST / A3_OFFSET_DIST
  Available, THR_DL_APP Pending, RRC_SETUP_SR Unvalidated, SMS_SR
  Unavailable). Grep `98,2` et `01/01/2026` dans la source dist → **0**
  occurrences.
- `RSRP_DIST` sélectionné → P50 réel (≈ −104 dBm), n=663, 3 barres
  colorées (Bouygues / Orange / Free) + 1 N/D grise, verdict
  `COMPARABLE_WITH_LIMITATIONS`, `result_id = fbdfdd274e03b81c`.
- `THR_DL_APP` sélectionné → encart Pending + raison
  `measurement_points.dl NULL — mapping Phase 1 non prouvé`, aucune
  tuile de chiffre.
- `RRC_SETUP_SR` sélectionné → encart Unvalidated + raison
  `contrat tentative/réussite non certifié par le décodeur`.
- Barre de filtres : operators = [Bouygues, Free, Orange],
  rats = [LTE, NR], bands = [B1, B3, B7],
  service_types = [HTTP_DOWNLOAD], envs = [incar, indoor]. Zone ARCEP
  grisée (reason `cell_ref vide`).

## 1.15.0 (minor) — bc4-front 2026-10-16 — Matrice « Détail des valeurs » (Bande × Valeur × Opérateur) (Agent BC4)

> Nouveau rendu du panneau « Détail des valeurs » du Dictionnaire RRC :
> plus un tableau unidimensionnel de bins mais une **matrice déclarative**
> **Bande × Valeur × Opérateur**, pivotée **100 % côté front** depuis
> `row.value_matrix` servi par `/dict/params` (bc4-back ≥ 0.21.0). Aucune
> nouvelle requête, aucun nouveau champ demandé au back dans ce lot.
>
> Doctrine stricte :
>
> - Dénominateur D(op, band) = Σ(count) de `value_matrix` filtré sur
>   (operator=op, band=band). **JAMAIS** le total global.
> - D = 0 → cellule `N/D` (opérateur/bande absent).
> - D > 0 et N = 0 → `0 · 0,0 %` (zéro réel, distinct de N/D).
> - **Palette heat** (couleur = fréquence, PAS qualité radio) :
>   [0;10[ vert → [10;20[ vert clair → [20;40[ jaune → [40;60[ orange
>   → [60;80[ rouge clair → [80;100] rouge foncé.
> - Toute incohérence `Σ(value_matrix) ≠ bucket.count` est **loguée
>   en `console.error` ET affichée en bandeau rouge** dans la UI —
>   jamais masquée.

### Ajouté

- `src/features/dictionary/value-matrix.ts` — module dédié (pivot,
  palette, formatters, export CSV). Fonctions exportées :
  - `buildValueMatrix(row, { search, valueOrder, othersThreshold })` →
    `MatrixData` (rows alternant `kind:"value"` et `kind:"band_total"`,
    `denoms` par (op, band), `presentOperators`, `bands`, `enumMode`,
    `coherenceErrors`). Les 4 colonnes `OPERATOR_COLUMNS = ["Orange",
"SFR", "Bouygues", "Free"]` sont **toujours rendues** ; un opérateur
    absent produit uniquement des cellules `N/D` (D=0 pour chaque bande).
  - `sortMatrixRows(data, key)` pour trier `op_count`/`op_pct`
    ascendant/descendant **par bande** (préserve les `band_total` en fin
    de bloc et les « Autres valeurs » en bas de chaque bande).
  - `heatVarForPct(pct)` : mappe un % vers l'une des 6 CSS vars
    `--heat-0..5` strictement déclarées.
  - `toCsvRows({ paramPath, measurementLabel, data })` : export CSV
    reflétant filtres + tri appliqués, triplet `N / D / pct` par cellule.
  - `fmtN`, `fmtPct1`, `fmtCellText` : formatters FR (séparateurs
    milliers, pourcentage 1 décimale `,`).
  - **Autres valeurs** : au-delà de `AUTRES_VALEURS_THRESHOLD = 10`
    valeurs distinctes pour une bande, la queue est agrégée dans une
    ligne italique « Autres valeurs (N) » pour préserver `Σ(%) = 100` à
    l'arrondi près.
- `src/styles.css` — nouvelle série `--heat-0..5` (6 vars) déclarées
  explicitement pour `.dark` ET `:root`, commentée dans le fichier.

### Modifié

- `src/features/dictionary/DictionaryPage.tsx` : remplacement complet du
  composant `ValuesTable` (unidim bins × opérateurs) par **`ValueMatrix`**
  - sous-composant `MatrixCellTd` :
  * Colonnes fixes **Bande · Valeur · Orange · SFR · Bouygues · Free**.
  * Chaque cellule : **N en gras** + **% à 1 décimale** + **barre
    horizontale colorée** selon la palette heat. `N/D` neutre si D=0.
  * Tooltip au survol : `opérateur · bande · valeur · N · D · %`.
  * Headers opérateurs cliquables : tri par **N** ou par **%** sur
    chaque colonne (ascendant/descendant toggleable).
  * Bouton `Valeur ↑/↓` pour inverser l'ordre naturel des valeurs
    numériques (asc par défaut, en respectant `value_converted`).
  * Recherche textuelle sur la colonne « Valeur » (reprise de
    `valueQuery` existant côté page).
  * Export CSV via `toCsvRows()` : contient filtres + tri appliqués, un
    triplet `N / D / pct` par opérateur, et une ligne « Total bande »
    par bloc.
  * **Clic sur ligne valeur** : relaie `onHighlight(valueRaw)` déjà
    exposé par la page (réutilise la mécanique de sélection existante,
    aucun nouveau channel de filtrage créé — cf. écart ouvert plus bas).

### Contrat API (ne pas inventer)

- Réutilise **`row.value_matrix` + `row.buckets`** déjà fournis par
  `/dict/params` depuis bc4-back 0.21.0. Zod inchangé
  (`ParamValueCellSchema` depuis 1.8.1, `.optional()`).
- **Aucune nouvelle requête, aucun nouveau endpoint, aucun nouveau
  champ** demandé au back.
- Si un bucket est absent alors que `value_matrix` a des entrées pour
  ce (op, band), c'est un **bug back** → écart ouvert déclaré + bandeau
  rouge in-UI + `console.error`. On ne fabrique **jamais** D depuis un
  pourcentage arrondi.

### Garde-fous (vérifications dures implémentées)

- `Σ(value_matrix[op, band].count) == bucket.count` est vérifié ligne
  par ligne (op, band) dans `buildValueMatrix`. Chaque écart devient
  une entrée de `coherenceErrors[]`.
- `Σ(%) sur une bande × op = 100 %` à ±0.1 par construction (le
  dénominateur est le bucket, pas une somme locale ré-estimée).
- `null` ou `D=0` → `N/D` ; jamais 0 inventé ; jamais `0 %` affiché
  comme substitut de `N/D`.

### Palette (strictement déclarée dans styles.css)

- `--heat-0` oklch(0.78 0.14 155) — vert
- `--heat-1` oklch(0.86 0.12 140) — vert clair
- `--heat-2` oklch(0.86 0.14 95) — jaune
- `--heat-3` oklch(0.76 0.17 60) — orange
- `--heat-4` oklch(0.72 0.18 35) — rouge clair
- `--heat-5` oklch(0.60 0.21 25) — rouge foncé

Variantes thème clair : nuances assombries pour préserver le contraste
(voir commentaire styles.css).

### Périmètre STRICT (non touchés)

- Arbre ASN.1 LTE/NR (`Tree`, `TreeMessage`, clés M_ 1.12.0 préservées).
- Filtres globaux (`FilterBar`, `MultiSelect`).
- Histogramme (`Histogram`, `HistogramChart`, basé sur `value_distribution`).
- Carte (`OccurrenceMap`, fix oklch préservé).
- Navigation BC4, autres pages.
- Règles de conversion 3GPP (côté back, consommées via `value_converted`).

### Smoke API (scripts/smoke_api.ts, cas h.6)

- Ajout d'une garde contrat back dédiée : exerce
  `/dict/params?system=LTE&message=MeasurementReport` sur TEST2 et
  vérifie, pour `rsrpResult` (neighbor LTE) :
  - `value_matrix` non vide ;
  - `Σ(value_matrix.count) == row.count` ;
  - `Σ(value_matrix[op, band].count) == bucket.count` pour chaque bucket ;
  - au moins 1 cellule porte `value_converted` non null ;
  - aucun doublon strict `(operator, band, value_raw)`.

### Écarts ouverts

- **Sélection cellule → filtrage des visus liées** : la mécanique
  `highlight` existante (`sel.path`, `onHighlight(valueRaw)`) est
  réutilisée pour marquer la ligne valeur sélectionnée ; elle propage
  déjà vers l'histogramme et la carte via `highlight`. Un clic sur une
  **cellule** (op, band, value) ne propage PAS encore de filtre
  (operator=op AND band=band AND value=valueRaw) vers l'histogramme :
  cela demanderait un nouveau channel de filtrage que ce lot ne crée
  pas (hors périmètre). Écart documenté, à adresser dans un lot futur.
- **Garde cohérence Σ=100 % par groupe** : implémentée au niveau du
  `buildValueMatrix` via les dénominateurs `bucket.count`, pas re-vérifiée
  après tri (le tri ne change pas les N ni les D).

## 1.14.0 (minor) — bc4-front 2026-10-16 — Assistant : rendu BlockMap + seuils dBm BC4 + colorBy (Agent BC1)

> bc4-back 0.26.0 émet des `BlockMap` depuis `map_metric` (cellules
> RSRP serving agrégées par grille lat/lon). Avant 1.14.0, un
> `BlockMap` tombait sur un rendu générique insuffisant pour une
> carte agrégée (pas de légende dBm BC4, pas de toggle opérateur,
> pas de couleur par valeur). Ce lot livre une carte **dédiée
> Assistant** avec les seuils dBm BC4 à 6 classes et un toggle
> `colorBy` ("value" / "operator"). **Non-breaking** : les BlockMap
> non-Assistant (ex. page Overview) continuent via `RadioMap`
> historique (4 classes `good|fair|poor|bad`).

### Ajouté

- **`src/features/assistant/AssistantMap.tsx`** — composant maplibre-gl
  dédié à la carte agrégée de l'Assistant :
  - **6 seuils dBm BC4** (bornes supérieures de chaque classe) :
    `≥ -71` (excellent, vert foncé `#1b5e20`) · `-71..-81` (fort,
    vert clair `#66bb6a`) · `-81..-91` (moyen, jaune `#fdd835`) ·
    `-91..-101` (faible, orange `#fb8c00`) · `-101..-111` (critique,
    rouge `#e53935`) · `< -111` (hors couverture, rouge foncé
    `#7f1d1d`).
  - **Toggle `colorBy`** (radiogroup accessible) :
    - `"value"` (défaut) → palette dBm BC4 ci-dessus.
    - `"operator"` → palette catégorielle fixe (Orange `#ff7900`,
      SFR `#e2001a`, Bouygues `#0084d6`, Free `#cd2026`).
  - **Légende** visible en bas-gauche, reflète le mode courant
    (dBm BC4 OU opérateurs présents dans les cellules).
  - **Tooltip** par cellule au survol : `operator · tech band`,
    `RSRP: X.X dBm`, `n = N observations`.
  - Encart "Plage observée: [vmin, vmax] dBm" en haut-droite si
    `value_range` fourni par le back (vient de 0.26.0).
  - Fond OSM atténué (saturation −0.8), zoom par défaut 12 (plus
    serré que RadioMap car cellules dense).
  - Fallback `tileError` si tuiles OSM injoignables (comme RadioMap).
  - Plein écran 1-clic (`Maximize2 / Minimize2`).
- Chargement **paresseux** (`lazy()`) : maplibre-gl n'est importé que
  si la réponse Assistant contient un BlockMap.

### Modifié

- `src/features/assistant/ResponseRenderer.tsx` :
  - `case "map"` détecte si les points sont « Assistant-flavor »
    (champ `n` injecté par `map_metric` 0.26.0) et route vers
    `AssistantMap` ; sinon fallback `RadioMap`. Non-régression
    Overview.
  - **Encart `n=0` dédié** pour BlockMap sans points (icône `Inbox`,
    message « Aucune donnée dans le périmètre »). **Jamais une carte
    vide ni un 0.**
  - Footer source : affiche `source_id`, nombre de cellules, unité et
    bins (ex. « Source : 969a859f4a126812 · 81 cellules · unité :
    dBm · grille 3 décimales »).
  - **`GroupedBlocks` étendu** : pair `map + table` partageant le
    même `source_id` dans une `<section>` commune (comme `chart +
table` depuis 1.13.0). Attribut `data-source-id` au DOM pour
    tests.
- `src/lib/api/schemas.ts` : `MeasurementPointSchema` ajoute
  `n: z.number().int().nonnegative().optional()`. Non-régression :
  les points Overview n'émettent pas ce champ, il reste `undefined`.
- `src/lib/api/assistant-schemas.ts` : `BlockMap` ajoute 3 champs
  optionnels (`unit`, `value_range`, `grid`) alignés avec le back
  0.26.0. Sans eux, le rendu reste fonctionnel (défauts raisonnables).

### Discipline (règles conservées)

- UI ne lit que via `client.ts` (schéma Zod validé).
- `null → "N/D"` dans tooltip (`p.rsrp == null ? "N/D" : …`).
- `n=0` déclaré avec encart dédié, **jamais** une carte vide ni un `0`.
- `tsc --noEmit` = 0 erreur.
- Pas de modification de `RadioMap` : l'Overview et le Dictionnaire
  conservent leur palette 4-classes historique sans divergence.

### Garde manuelle (à vérifier après Vite HMR)

| Question (sur TEST2)          | Attendu dans la UI                                                                                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| « Affiche la carte des RSRP » | 1 `BlockMap` avec **81 cellules** (back 0.26.0 smoke), légende dBm 6 classes visible, toggle `colorBy` fonctionnel, encart plage observée `[-116, -69] dBm`, tooltip au survol avec `rsrp + n + op + band`, 1 `BlockTable` compagnon **dans la même carte** (`data-source-id` partagé) |

Opérateurs attendus en TEST2 (vus par le back 0.26.0 smoke) :
Bouygues, Free, Orange — SFR absent (donc 3 pastilles en mode
`colorBy=operator`, pas 4 ; comportement correct, pas d'invention).

### Non-objectifs (écarts ouverts)

- Pas de clustering des cellules proches (toutes rendues individuellement).
  Si le volume dépasse ~2000 cellules (limite `map_metric`), les
  performances maplibre-gl commencent à se dégrader. Lot futur
  pourra ajouter un `supercluster` si besoin.
- Pas d'export carte en PNG / GeoJSON (export JSON global de la
  réponse Assistant déjà disponible).
- Les palettes des opérateurs sont codées en dur dans `AssistantMap` ;
  si la doctrine couleur-par-opérateur évolue, factoriser vers
  `src/lib/api/schemas.ts` (`OP_VAR` existe déjà dans `AppShell.tsx`
  pour les charts — divergence acceptée dans ce lot, à aligner si
  besoin).

## 1.13.0 (minor) — bc4-front 2026-10-16 — Assistant V2 : rendu typé des blocs (Agent BC1)

> Depuis bc4-back 0.25.1, l'assistant émet des blocs typés
> (text / chart / table / verdict / context / n=0 déclaré). Le front
> rendait déjà `chart`, `table`, `text` via `BlockView` ; ce lot ajoute
> **3 sous-variantes typées** du `BlockText` (verdict / contexte /
> n=0) **détectées PAR LE CONTENU** et **groupe visuellement les paires
> chart+table** qui partagent le même `source_id`.

### Ajouté — `src/features/assistant/ResponseRenderer.tsx`

- **`VerdictBadge`** : pilule colorée pour les 3 verdicts de
  comparabilité émis par `validate_comparison` côté back :
  - `COMPARABLE` → vert (`border-sev-good/60`, `CheckCircle2`)
  - `COMPARABLE_WITH_LIMITATIONS` → orange (`bg-warning`, `ShieldAlert`)
  - `NOT_COMPARABLE` → rouge (`bg-destructive/10`, `XCircle`)
    Chaque badge porte `data-verdict` + `data-source-id` (= result_id)
    pour tests et traçabilité.
- **`VerdictBlock`** : détecte les BlockText dont le `heading` matche
  `/^Verdict\b/i`. Parse chaque claim avec `/^\[VERDICT\]\s*raison$/`
  et rend badge + raison. Fallback générique si pattern raté.
- **`ContextBlock`** : détecte `heading === "Contexte projet"` et rend
  un encart discret (`border-dashed`, `bg-muted/40`, icône `Info`) avec
  les métadonnées projet en `<dl>` compact (nom, période, opérateurs
  déclarés, technos, bandes).
- **`EmptyDataBlock`** : détecte un BlockText avec UNE seule claim
  `OBSERVED` dont le texte commence par `n=0`. Rend un encart avec
  icône `Inbox` + message grisé — **JAMAIS un chart vide ni un 0**.
- **`GroupedBlocks`** : scanne la liste de blocs ; quand un `chart`
  est immédiatement suivi par un `table` avec le MÊME `source_id`,
  les deux sont enveloppés dans une `<section>` commune (bordure +
  card background) pour signaler leur lien visuel. Les autres blocs
  conservent leur rendu individuel.
- **Evidence enrichi** : liste des sources avec `data-source-id` par
  item, mise en forme lisible (opérateur `·` entre champs, dénominateur
  `n = …` en police mono), compteur `(N)` dans l'en-tête.

### Discipline (règles conservées)

- UI ne lit que via `client.ts` (via `AssistantResponse` typée Zod).
- `null → "N/D"` partout (`fmtNum` existant, inchangé).
- `onFollowUp(q)` : chaque puce relance la question (comportement
  existant, préservé).
- `tsc --noEmit` = 0 erreur ; aucune modification côté API client.

### Garde manuelle (TEST2 — à vérifier après Vite HMR)

| Question                         | Blocs rendus réels                                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| « Compare les bandes »           | 1× **chart bar** + 1× table **dans la même `<section>`** (source_id partagé)                                             |
| « Paramètres RRC dominants »     | 1× **chart bar** (top messages) + 1× table (même carte)                                                                  |
| « a3Offset Orange/SFR × B3/B20 » | 1× **chart bar (histogramme)** + 1× table + **3× encart n=0** + **3× badge COMPARABLE_WITH_LIMITATIONS orange**          |
| « Compare les débits »           | 1× **chart bar** compare_operators + 1× table + **1× badge COMPARABLE vert** (plan rejeté LLM caché côté UI, cf. 0.25.1) |

Chaque chart et sa table affichent le MÊME `source_id` sous eux
(`font-mono text-[10px]`), vérifiable dans le DOM via
`data-source-id` du conteneur `<section>` et des `<li>` d'evidence.

### Non-objectifs

- Pas de distinction visuelle `chart="histogram"` vs `chart="bar"` dans
  le schéma Zod (`BlockChart.chart` reste `bar|line|boxplot`). Le back
  0.25.1 émet les histogrammes en `chart="bar"` avec `heading` et
  `x_label` sémantiques — rendu identique côté ECharts, sémantique
  portée par le titre.
- Pas d'export CSV séparé pour les blocs verdict/context (déjà en JSON
  via le bouton export global). Pas prioritaire.
- Le pattern de parsing des verdicts dépend du préfixe `[VERDICT]`
  émis par le back. Si le back change ce format, le fallback générique
  prend le relais (texte brut + EvidenceTag) — pas de crash.

## 1.12.0 (minor) — bc4-front 2026-10-15 — Clés canoniques M_ pour les feuilles de MESURE sous MeasurementReport (Agent BC4)

> Nouveau rendu de l'arbre Dictionnaire RRC : les feuilles de mesure sous
> `MeasurementReport` affichent une **clé canonique parlante** à la place
> du nom RRC natif, dérivée **par le CONTENU** de l'`asn1_path` servi par
> `/dict/tree` — JAMAIS par le label. Les autres messages
> (`RRCConnectionReconfiguration`, `MasterInformationBlock`,
> `SystemInformationBlockType1`, …) **gardent leur nom RRC natif**.
>
> Clé : `M_<role>[_<ressource>]_<grandeur>`.
> Exemples live TEST2 (bc4-back 0.22.3) :
>
> - LTE serving rsrq → `M_serving_rsrq`
> - LTE neighbor rsrp → `M_neighbor_rsrp`
> - LTE SCell rsrq → `M_scell_rsrq`
> - NR serving SSB rsrp → `M_serving_ssb_rsrp`
> - NR neighbor SSB sinr → `M_neighbor_ssb_sinr`

### Ajouté

- `src/features/dictionary/measure-roles.ts` — table de rôle + fonction
  `canonicalMeasureKey(asn1_path)` strictement déclarée (pas de deviné) :
  - **Rôles** (précédence `neighbor > scell > serving`) :
    - `serving` : `measResultServingCell` | `measResultPCell` |
      `measResultServingMOList` | `servingCellResults`
    - `neighbor` : `measResultNeighCells` | `measResultListEUTRA` |
      `measResultNeighCellListNR` | `resultsNeighCellList`
    - `scell` : `measResultServFreqList` | `sCellResult` |
      `measResultSCell`
  - **Ressource NR** (optionnelle) :
    - `ssb` : `resultsSSB-Cell` | `ssbResults` | `/ssb/`
    - `csirs` : `resultsCSI-RS-Cell` | `csi-rs` | `csiRs`
  - **Grandeur** : radical normalisé (suppression des suffixes release
    `-r10…-r18`, `Result`, `-Result`, `ResultNCell`, `ResultSCell`) qui doit
    matcher **exactement** `rsrp` | `rsrq` | `sinr` | `cqi`.
  - Si rôle inconnu OU grandeur inconnue OU path hors `MeasurementReport`
    → `canonicalMeasureKey` renvoie `null` et le leaf **conserve son nom
    RRC natif** (via `leafOf()`). Aucun forçage.

### Modifié

- `src/features/dictionary/DictionaryPage.tsx` : rendu du label leaf (ligne
  ~354) :
  - calcule `canon = canonicalMeasureKey(p.param)` ; affiche `canon` quand
    non-null (en police mono + couleur primaire pour la visibilité), sinon
    `leafOf(p.param)` (comportement 1.11.x inchangé).
  - **Détection des vrais doublons** : si deux leaves d'un même message
    partagent le MÊME `asn1_path` exact, on log `console.warn` + badge
    jaune « doublon » visible sur chaque ligne — on **ne fusionne PAS**
    (c'est une anomalie d'agrégation back, cf. G22 doctrine `label` qui
    emprunte un autre chemin de désambiguïsation).
  - Le `title` (tooltip) et le détail (table ASN.1) conservent le path
    complet + le nom RRC natif : **pas de perte d'info**.
- `scripts/smoke_api.ts` : nouveau cas (h.5) sur TEST2 :
  - import de `canonicalMeasureKey` depuis le même fichier UI (une seule
    source de vérité) ;
  - vérifie qu'au moins **2 clés M\_ distinctes** apparaissent pour la
    grandeur `rsrq` (plusieurs rôles observés : serving + neighbor + scell) ;
  - log warn si des vrais doublons sont détectés dans un message, sans
    faire échouer la garde (contrat UI : afficher le badge).
- `scripts/g5_diff_scope.sh` : whitelist étendue au nouveau fichier
  `src/features/dictionary/measure-roles.ts`.

### Observations live TEST2 (bc4-back 0.22.3) — 2026-10-15

- Pré-vérif étape 0 (OK) : `/dict/tree?tech=…` sert pour chaque param
  `{ "param": "<asn1_path complet>", "count": N, "label": "<human>" }`.
  La UI consomme `param` uniquement (Zod `TreeV2ParamSchema` strippe
  `label` depuis 1.8.0).
- **LTE MeasurementReport** (30 leaves) → 20 leaves de mesure classées,
  10 non-mesure (`measId`, `physCellId`, `servFreqId-r10`, `utra-EcN0`,
  `utra-RSCP`, `pci-r15`, `carrierFreq-r15`, `ssb-Index-r15`, `fdd`).
  Clés M_ émises : `M_neighbor_rsrp`, `M_neighbor_rsrq`, `M_serving_rsrp`,
  `M_serving_rsrq`, `M_scell_rsrp`, `M_scell_rsrq`, `M_scell_sinr`.
- **NR MeasurementReport** (24 leaves) → 18 leaves de mesure classées,
  6 non-mesure (`measId`, `physCellId`, `ssb-Index`×3, `servCellId`).
  Clés M_ émises : `M_serving_ssb_rsrp/rsrq/sinr`, `M_neighbor_ssb_rsrp/rsrq/sinr`,
  `M_neighbor_rsrp/rsrq/sinr` (branche `ssb-Results` sans marqueur
  `resultsSSB-Cell` — cf. écart déclaré ci-dessous).
- **Doublons back** (asn1_path EXACTEMENT identique dans un même message) :
  **0 observé** sur TEST2 pour LTE+NR MeasurementReport. La UI est
  néanmoins outillée (badge + warn console) pour les détecter dès qu'ils
  apparaîtraient.

### Écarts déclarés (role=unknown ou classification sémantique perfectible)

Ces écarts sont **conscients** : la doctrine 1.12.0 est de ne JAMAIS deviner
hors des marqueurs déclarés, donc les cas suivants :

1. **`measResultServFreqListNR-r15/measResultBestNeighCell-r15/.../rsrp-Result-r15`**
   → classé `scell` (marqueur `measResultServFreqList`), semantique réelle
   « neighbor dans le serving-freq ». `measResultBestNeighCell` n'est pas
   dans la liste des marqueurs neighbor → classification scell, path visible
   dans le tooltip. Pour corriger : ajouter `measResultBestNeighCell` aux
   marqueurs neighbor (lot ultérieur, demande d'alignement avec le back).
2. **`measResultServingMOList/measResultBestNeighCell/.../rsrp`** (NR) → classé
   `serving` + `ssb` (marqueur `measResultServingMOList`). Même constat :
   `measResultBestNeighCell` non reconnu neighbor. Même remédiation.
3. **`.../rsIndexResults/resultsSSB-Indexes/ssb-Results/rsrp`** (NR) → classé
   `M_neighbor_rsrp` / `M_serving_rsrp` SANS ressource `ssb` : le marqueur
   déclaré est `ssbResults` (sans hyphen), le path réel contient
   `ssb-Results` (avec hyphen). Pour corriger : ajouter `ssb-Results` et
   `resultsSSB-Indexes` aux marqueurs SSB (lot ultérieur).
4. **`.../measResultSSB-Index-r15/rsrpResult-r15`** (LTE/NR) : même manque de
   marqueur SSB — path contient `measResultSSB-Index` qui n'est pas dans
   la liste.

Ces écarts n'empêchent **pas** l'affichage : la clé reste significative
(`M_scell_rsrp` au lieu de `M_neighbor_rsrp` dans le cas 1), et le path
complet reste visible dans le tooltip + la table ASN.1 détail. Un lot
« 1.12.1 : marqueurs étendus » corrigera ces 4 écarts sémantiques
après validation d'une doctrine 3GPP partagée avec le back (coord G22).

### Non-objectifs

- Doctrine back G22 (`label: str` sur `DictTreeParam`, désambiguïsation par
  path parent) **restée côté back, non consommée par la UI**. Les deux
  doctrines coexistent : la UI 1.12.0 utilise exclusivement `param`
  (asn1_path complet) pour sa classification, elle est **orthogonale** au
  `label` G22.
- Aucune modification des endpoints `/dict/params` et `/dict/param/map` :
  la clé M_ reste purement **cosmétique** à l'affichage dans l'arbre. La
  sélection d'un paramètre continue de propager l'`asn1_path` complet
  (`sel.path = p.param`) aux autres panneaux (histogramme, table, map).

## 1.11.2 (patch) — bc4-front 2026-10-15 — Badge « Données démo » conditionnel (Agent BC1)

> Coordonné avec bc4-back 0.23.0. Le badge « Données démo » n'est plus
> affiché systématiquement — il reflète maintenant le champ `demo` du
> back qui est `false` pour un projet ingéré (NMF décodé), `true` pour
> un projet purement seedé.

### Modifié

- `src/lib/api/assistant-schemas.ts` : `demo: z.literal(true)` →
  `demo: z.boolean()`. Compat ascendante : le back renvoyait déjà
  `true`, il peut maintenant renvoyer `false`.
- `src/features/assistant/ResponseRenderer.tsx` : `<DemoBadge />` →
  `{r.demo && <DemoBadge />}`. L'étiquette apparaît uniquement si le
  back a signalé des données démo.

### Non-objectifs

- Les deux autres usages du label « Données démo » (sidebar + export
  Markdown dans `AssistantPage.tsx`) **restent inchangés** pour ce lot
  (lot ultérieur si besoin).

## 1.11.1 (patch) — bc4-front 2026-10-15 — Settings LLM : « Enregistrer » n'efface plus la clé (Agent BC1)

> **Bug fix UX destructif**. Avant 1.11.1, si l'utilisateur touchait
> le champ clé puis le laissait vide avant de cliquer « Enregistrer »
> (par exemple en cliquant dedans pour recopier/supprimer), le front
> envoyait `api_key: ""` → le back effaçait silencieusement la clé.
> Résultat observable : « Enregistré (serveur) » + « Tester OK » juste
> après le save qui a stocké la vraie clé, mais à la prochaine save
> la clé disparaissait et l'Assistant retombait en `UNAVAILABLE`.

### Modifié

- `src/features/settings/ai/LlmConfigPanel.tsx` :
  - **« Enregistrer » n'envoie plus `api_key: ""`**. Si le secret est
    vide (ou que des espaces), la clé stockée est préservée. Seule
    une saisie **non vide** remplace la clé.
  - Nouveau bouton **« Effacer la clé »** à côté du champ (visible
    uniquement si `api_key_set === true`). Confirme via
    `window.confirm("Effacer la clé API stockée ? …")` avant de PUT
    `api_key: ""`. L'effacement est volontaire et unique chemin
    destructif.
  - Hint du champ clarifié : « Champ vide = clé actuelle préservée.
    Pour l'effacer : bouton « Effacer la clé » ci-dessous. »
  - Avertissement destructif « La clé stockée sera effacée » retiré
    (devient faux après le fix).

### Non-objectifs

- La sémantique back (`api_key: ""` = clear) est **conservée** pour
  compatibilité d'intégration (scripts admin externes qui veulent
  effacer en une seule requête). Seule la UI standard refuse ce chemin.

## 1.11.0 (minor) — bc4-front 2026-10-15 — Projet actif global (Agent BC1 pour BC2)

> **Sélection explicite** du projet via la liste des projets. Un store
> `activeProject` persisté par-viewer dans `localStorage` pilote les
> pages scopées (Dictionnaire RRC, Assistant IA, Vue d'ensemble, KPI).
> **Fin de l'auto-sélection silencieuse** de l'AppShell : si aucun
> projet n'est actif, chaque page affiche un état vide clair
> « Sélectionne un projet pour commencer ». Aucun projet n'est codé en
> dur.

### Ajouté

- `src/lib/activeProject.ts` — store `activeProject` (shape
  `{ id, name } | null`) :
  - Pub/sub + `useSyncExternalStore` → consommable par `useActiveProject()`.
  - Persisté dans `localStorage` à la clé `bc4.activeProject.v1.<userEmail|anon>`
    (per-viewer, isolé entre comptes).
  - **try/catch** sur read + write — un localStorage cassé ne doit JAMAIS
    bloquer l'app ; en cas d'échec on repart de `null` sans erreur.
  - Synchro inter-onglets via l'event `storage` (plusieurs onglets du
    même viewer restent cohérents).
  - API : `useActiveProject()`, `getActiveProject()`, `setActiveProject(p)`,
    `clearActiveProject()`.
- `src/components/bc4/NoActiveProject.tsx` — état vide standardisé pour
  les 4 pages scopées : titre « Sélectionne un projet pour commencer »,
  CTA vers `/projects`.
- Toast monté au `__root.tsx` (`sonner` était déjà en deps, pas monté).
  Les notifications discrètes passent par `toast.success(...)`.

### Modifié

- `src/components/bc4/AppShell.tsx` :
  - **Suppression** de l'auto-set `filters.project = projects[0]!.id`
    (ex-lignes 87-90). Un auto-set silencieux était un faux garde —
    il masquait l'intention « je veux choisir un projet ».
  - **Indicateur dans la barre du haut** : quand `activeProject !== null`,
    pilule `Projet : {name} ✕` à gauche du toggle thème. Le bouton ✕
    déclenche `clearActiveProject()` → les pages scopées repassent à
    l'état vide, l'indicateur disparaît.
- `src/routes/_app.projects.tsx` :
  - Bouton **« Ouvrir »** → `setActiveProject({id, name})` +
    `toast.success('Projet « X » chargé')`. **Plus de navigation** vers
    `/projects/$projectId` (ce chemin reste réservé à l'import NMF,
    atteint via `ProjectRowNmfAction` sur la même ligne).
- `src/routes/_app.rrc.tsx`, `_app.overview.tsx`, `_app.assistant.tsx`,
  `_app.kpi.tsx` :
  - **Source de vérité du projet** = `useActiveProject().activeProject.id`
    (plus `useFilters().project`).
  - Rendu `<NoActiveProject scope="…" />` quand `!activeProject`.
  - `useFilters()` est conservé pour les AUTRES scopes (op, tech, band,
    arcep…). `filters.project` n'est plus lu dans ces 4 pages.
  - Overview + Assistant construisent un `scopedFilters` qui force
    `project: activeProject.id` au moment du call API, pour conserver
    la signature `(filters) => …` existante côté `client.ts`.

### Non-objectifs (écarts ouverts)

- `filters.project` dans l'URL n'est plus la source de vérité, mais
  reste schématisé par `FilterContextSchema` pour compat ascendante
  avec les deeplinks existants (ex. captures écran). Un lot ultérieur
  (1.11.1 ou 1.12.0) pourra retirer `project` du schema URL une fois
  les deeplinks mis à jour.
- Pas de « liste récente de projets ouverts » (MRU) — seul le projet
  **courant** est mémorisé. L'historique de navigation reste côté
  TanStack Router.
- `/projects/$projectId` (détail NMF) n'est plus accessible via le
  bouton « Ouvrir ». L'accès reste possible via le bouton d'import NMF
  de la row ou en tapant l'URL. Si le besoin émerge d'un « Voir les
  détails » dans le menu `...`, à ajouter en 1.11.1.

### Garde (G5 manuelle — à exécuter dans un navigateur contre `VITE_BC4_DATA=api`)

1. **Démarrage à froid** — vider `localStorage` (`bc4.activeProject.*`).
   Naviguer vers `/rrc` → affiche « Sélectionne un projet pour commencer » + CTA.
   Idem `/overview`, `/assistant`, `/kpi`. **PAS de projet TEST2 chargé auto.**
2. **Ouvrir TEST2** — depuis `/projects`, cliquer « Ouvrir » sur TEST2.
   Toast « Projet « TEST2 » chargé ». Barre du haut : pilule
   « Projet : TEST2 ✕ ». Naviguer vers `/rrc` → paramètres de TEST2
   s'affichent. `/overview` → données de TEST2. `/assistant` → chat
   scopé TEST2 (preuves `measurement_points.summary` de TEST2).
3. **Changer de projet** — « Ouvrir » Benchmark National.
   Toast « chargé ». Barre : « Projet : Benchmark National ».
   Pages scopées basculent automatiquement sans refetch manuel.
4. **Fermer (×)** — clic sur ✕ dans la pilule. Barre : plus de pilule.
   `/rrc`, `/overview`, `/assistant`, `/kpi` : tous en état vide
   « Sélectionne un projet pour commencer ». **Pas de 0, pas de N/D
   trompeur.**
5. **Refresh F5** — après `Ouvrir TEST2`, F5. Le store est repris du
   `localStorage` : pilule TEST2 toujours là, pages continuent de
   fonctionner.
6. **Multi-onglets** — ouvrir deux onglets, « Ouvrir TEST2 » dans l'un.
   L'autre onglet reflète la pilule TEST2 en temps réel (via l'event
   `storage`).
7. **localStorage KO** — bloquer l'écriture (ex. mode privé Safari qui
   quota à 0). L'app ne crashe PAS, elle démarre juste sans projet
   actif. Les actions `setActiveProject` fonctionnent en mémoire mais
   ne survivent pas au refresh — comportement acceptable.

Si l'un des 7 points échoue, c'est un écart ouvert à documenter avant
merge.

## 1.10.0 (minor) — bc4-front 2026-10-15 — Assistant LLM : panneau branché au back réel (Agent BC1)

> La page « Configuration IA » (route `/settings/ai`) est débranchée du
> store mock et parle maintenant à bc4-back `/settings/llm` +
> `/settings/llm/test`. Rebaptisée **« Assistant LLM »** dans la nav.
> **Non-breaking côté UI** : même route, même emplacement — seuls
> l'implémentation et les copies internes changent.

### Ajouté

- `src/lib/api/llm-schemas.ts` — schémas Zod `LlmSettings`,
  `LlmSettingsInput`, `LlmTestResult`, options `LlmProviderOptions`
  (openai / mistral / together / groq / openrouter / custom).
- `src/lib/api/llm.ts` — client typé : `getLlmSettings`,
  `putLlmSettings`, `testLlmConnection`, `llmApiBase`.
  - La clé n'est JAMAIS stockée dans localStorage (pas de passage par
    la cache react-query comme valeur, pas de persistance locale).
  - `api_key === ""` ⇒ efface la clé stockée. `api_key: undefined` ⇒
    ne touche pas.
  - Mode mock (`VITE_BC4_DATA !== "api"`) : stubs cohérents, pas d'appel
    réseau, pour que la navigation démo reste fonctionnelle.
- `src/features/settings/ai/LlmConfigPanel.tsx` — nouveau panneau :
  - Appel RÉEL `GET /settings/llm` (TanStack Query, 403 propagé via
    `Forbidden`).
  - PUT avec champs partiels (PATCH-like côté back). La clé passe
    uniquement si l'utilisateur a touché le champ (`secretTouched`) —
    sinon la clé stockée est conservée.
  - Bouton **Tester la connexion** : POST `/settings/llm/test`
    (chat completions `max_tokens=1`) → affichage OK/KO + latence +
    message safe du back. Désactivé tant que le formulaire est `dirty`
    (titre explicite au survol).
  - Carte « Clé API stockée » (chiffrée en base / aucune), carte
    « Dernière mise à jour » et « Assistant activé » comme pilules.
  - Avertissement explicite si l'utilisateur vide la clé
    (`api_key: ""` est destructif).
  - Avertissement endpoint non HTTPS.

### Modifié

- `src/routes/_app.settings.ai.tsx` : rend désormais `LlmConfigPanel`
  (ancien `AiConfigPanel` conservé en module pour archive mais plus
  routé — peut être supprimé dans un lot suivant).
- `src/features/settings/SettingsLayout.tsx` : onglet renommé
  « Assistant LLM » (anciennement « Configuration IA »).

### Non-objectifs (écarts ouverts)

- `AiConfigPanel.tsx` + `getAiConfig/putAiConfig/testAiConnection` dans
  `settings.ts` restent dans le repo (pas utilisés par le routeur).
  Nettoyage à prévoir en 1.10.1.
- Mode mock : le panneau est en « lecture seule effective » (les PUT
  ne tapent pas de store mock). C'est **intentionnel** — la config LLM
  n'est utile qu'en mode API.

## 1.9.0 (minor) — bc4-front 2026-10-15 — Dictionnaire RRC : espace de travail dynamique unique

- Page unique sans onglets ni bandeau KPI : arbre ASN.1 à gauche, histogramme + table détaillée au centre, carte optionnelle à droite.
- Barre d'outils unique : Technologie, Opérateur, Bande, Zone géographique, Période, « Regrouper par » (Aucun / Opérateur / Bande / Opérateur + Bande), mesure (occurrences / % population / % groupe), bouton « Carte », Appliquer, Réinitialiser.
- Fiche technique du paramètre uniquement à la demande (bouton « Infos »).
- Clic sur une ligne de la table : surligne la valeur dans l'histogramme et sur la carte.
- Contrat mock étendu : `value_matrix` (valeur × opérateur × bande) dans `/dict/params` — changement back à prévoir.
- Zone géographique et période affichées mais non filtrantes : l'API du dictionnaire ne les prend pas en charge.

## 1.8.1 (patch) — bc4-front 2026-10-15 — Dictionnaire RRC : histogramme câblé sur `value_distribution` — Agent BC1

### Modifié

- `src/features/dictionary/DictionaryPage.tsx` — composant `Histogram` :
  l'histogramme est désormais alimenté **directement** par
  `row.value_distribution` (bc4-back 0.15.0), au lieu d'être dérivé
  côté UI à partir de `buckets[]` (occurrences par opérateur × bande).
  - **Paramètre numérique** (au moins une entrée avec
    `value_converted` non null) : abscisse = `value_converted` (tri
    numérique croissant pour les paramètres `exact`), ordonnée =
    `count`. Le nom de l'axe reprend l'unité convertie (`"Valeur
convertie (dBm)"`) lorsqu'elle est connue — l'unité n'est jamais
    inventée.
  - **Paramètre enum** (toutes les entrées ont `value_converted ===
null`) : abscisse = `value_raw` (ex. `n100`, `n75`), ordre tel que
    servi par le back, pas de conversion.
  - **Entrée convertible mais `value_converted === null`** : libellée
    « N/D » en abscisse — JAMAIS remplacée par 0.
  - **`value_distribution_mode === "binned"`** : les abscisses sont
    affichées **telles quelles** (bornes d'intervalle servies par le
    back), et une petite note sous le chart signale explicitement
    « binning actif ».
  - `value_distribution` vide → EmptyState du design system BC4
    (`src/components/bc4/States.tsx`), libellé « Aucune valeur
    observée » — JAMAIS « conversion indisponible ».
- `src/lib/api/dictionary-schemas.ts` — `ParamRowSchema` étendu avec
  **deux champs optionnels** (compat ascendante stricte, un back qui
  ne les renvoie pas doit continuer à passer la validation Zod) :
  - `value_distribution: ParamDistributionEntry[]` — `optional().default([])`
    avec `ParamDistributionEntry = { value_raw: string, value_converted:
string | null, count: int }`.
  - `value_distribution_mode: "exact" | "binned"` —
    `optional().default("exact")`.

### Vérifié

- `scripts/g2_smoke_api.sh` + `scripts/smoke_api.ts` : nouveau cas
  **(h.4)** qui exerce :
  - `rsrpResult` (numérique) → `value_distribution` non vide, somme
    des `count` == `count` du paramètre, au moins une entrée avec
    `value_converted` non null (sanity 3GPP), `value_distribution_mode
∈ {exact, binned}`.
  - `dl-Bandwidth` (enum via `MasterInformationBlock`) →
    `value_converted === null` sur toutes les entrées,
    `value_distribution_mode === "exact"`.
- Live sortie TEST2 : rsrpResult expose 49 entrées exactes
  (Σ count = 1481 == count) dont la première `{raw:"30",converted:"-111",
count:1}`. `dl-Bandwidth` expose 2 entrées enum (`n100`, `n75`) avec
  `value_converted = null`.

### Non modifié (vérifié)

- Table ASN.1 détail paramètre (`DetailTable`), matrice opérateur ×
  bande (`OperatorBandTable`), carte des occurrences (`OccurrenceMap`),
  arbre RRC, barre de filtres et query string restent inchangés. Les
  5 filtres UI (`op/band/dr/plaque/arcep`) continuent de propager
  uniquement `operator`/`band` côté réseau (DR/Plaque/Zone ARCEP grisés
  tant que `cell_ref` est vide).

## 1.8.0 (minor) — bc4-front 2026-10-15 — Dictionnaire RRC : page unifiée V2, design BC4, 5 filtres — Agent BC1

### Ajouté

- Page `src/features/dictionary/DictionaryPage.tsx` **rebâtie** sur une
  shape unifiée V2 (`branches[].system/count/messages[].params[]`). La
  UI ne connaît plus qu'un seul rendu — plus de dispatcher ni de
  « composant V2 » parallèle. Composition :
  - **Barre de filtres** (en haut, pleine largeur) : 5 selects dans
    l'ordre **Opérateur · Bande · DR · Plaque · Zone ARCEP**. Les 2
    premiers sont actifs (venant de `GET /projects/{id}/dict`), les 3
    derniers sont **grisés tant que `cell_ref` est vide** côté back
    (contrat `GET /reference/cell/summary.arcep_breakdown == []`).
    Aucun filtre non supporté n'est propagé en query string (pas de
    400 silencieux). Composant réutilisé : `MultiSelect`
    (`src/components/bc4/MultiSelect.tsx`) + wrapper local
    `DisabledMultiSelect` purement visuel.
  - **Arbre RRC** (colonne gauche) : branches LTE / NR → messages →
    paramètres (feuilles ASN.1), comptes agrégés à chaque niveau. Rend
    la forme V2 brute telle quelle (TEST2) ou la forme B0 **repliée en
    V2 par l'adaptateur** (projets seedés comme `idf-t3-2026`,
    `rennes-lte-2026`). Zéro arbre dupliqué, badge techno BC4.
  - **Fiche de paramètre** (colonne droite) : `Table` du design BC4
    (`src/components/ui/table.tsx`) listant Message · Type ASN.1 ·
    Chemin ASN.1 (+ bouton copier) · Valeur observée (brute, dominante)
    · Valeur convertie · Part dominante · Règle de conversion (+ réf
    3GPP). Les cellules `null` affichent « N/D » — jamais `0`, jamais
    « conversion indisponible ». Si `unit_converted` est connue mais
    pas la règle, on affiche quand même l'unité.
  - **Histogramme** des buckets (opérateur × bande) via `Chart`
    (`src/components/bc4/Chart.tsx`, ECharts lazy-loaded).
  - **Table Opérateur × Bande** : occurrences + moyenne convertie
    (`Table` du design BC4). Un bucket à `count=0` est libellé
    `"0 occurrence"` explicitement — pas juste `0`.
  - **Carte des occurrences** : points lon/lat colorés par valeur
    convertie, MapLibre lazy-loaded avec la même pile que les autres
    cartes (`src/components/bc4/RadioMap.tsx` comme référence de
    style).
- Nouveaux schémas Zod unifiés dans
  `src/lib/api/dictionary-schemas.ts` :
  - `TreeV2Schema` (shape brute du back ingéré), `TreeB0Schema` (shape
    brute du back seedé), union discriminée côté adaptateur, et
    `TreeSchema` qui est la **seule** forme consommée par la UI
    (toujours `{branches: [{system, count, messages:[{message, count,
params:[{param, count}]}]}]}`).
  - `ParamListSchema` + `ParamRowSchema` + `ParamBucketSchema` alignés
    sur `/dict/params?system=&message=&operator=&band=` (back 0.14.0).
  - `ParamMapSchema` + `ParamMapPointSchema` alignés sur
    `/dict/param/map?path=&system=&operator=&band=`.
- Adaptateurs dans `src/lib/api/dictionary.ts` :
  - `getDictTree` lit la forme brute (union V2 ∪ B0) puis replie tout
    en V2 unifiée AVANT de valider via `TreeSchema`. La UI ne voit
    jamais la shape B0.
  - `getDictParams(id, system, message, filters)` propage `operator`
    et `band` (noms V2 côté back), **pas** `dr/plaque/arcep`.
  - `getDictParamMap(id, path, system, filters)` idem.
  - Les 5 filtres UI sont groupés dans `DictFilters =
Pick<FilterContext, "op" | "band" | "dr" | "plaque" | "arcep">`.
    Les 3 derniers entrent dans la clé React Query (pour invalider le
    cache) mais ne sont pas sérialisés en query string.
- `src/lib/api/schemas.ts` : extension de `FilterContextSchema` avec
  `dr?: string[]` et `plaque?: string[]`. Les deux restent dans l'URL
  mais ne sont consommés que par le Dictionnaire (les autres pages
  ignorent ces clés).

### Modifié

- `src/features/dictionary/shared.ts` : `Selection` passe à
  `{system, message, path}` (plus `msgId`/`paramId`). Nouvelle helper
  `leafOf(path)` qui gère les deux séparateurs `/` et `.` renvoyés
  par le back (`measurementReport/measurementReport-r8/...` V2 vs
  `systemInformationBlockType1.cellSelectionInfo.q-RxLevMin` B0).
- `src/routes/_app.rrc.tsx` : extrait désormais 5 clés
  (`op, band, dr, plaque, arcep`) du `FilterContext` partagé. Les
  autres clés (`tech/svc/dep/metric`) restent dans l'URL mais ne sont
  pas consommées par le Dictionnaire.
- `scripts/g2_smoke_api.sh` + `scripts/smoke_api.ts` : nouveau cas
  **(h.3)** qui exerce :
  - `GET /projects/TEST2/dict/tree` → shape V2 confirmée (branches
    LTE + NR, counts non nuls après ingestion).
  - `GET /dict/params?system=LTE&message=…&operator=Orange` →
    strictement restrictif vs baseline (chaque `path.count` filtré ≤
    `path.count` baseline).
  - `GET /dict/param/map?path=…&system=LTE` → renvoie des points
    (lat/lon/value_raw/value_converted/operator/band).
    Le sous-cas arcep=... sur `/dict/tree` est **désactivé** : le back
    0.14.0 n'expose pas ce filtre côté `/dict/*` et `cell_ref` est vide
    (0 bucket ARCEP). La UI 1.8.0 ne l'envoie plus.
- `scripts/g1_build.sh` : lint `src/lib/api/dictionary-schemas.ts`
  (ajouté explicitement — précédemment implicite via tsc).

### Retiré

- `src/features/dictionary/ProtocolTree.tsx`,
  `MessageParameterCards.tsx`, `ParameterInspector.tsx`,
  `DistributionPanel.tsx`, `ComparisonMatrix.tsx`,
  `ParameterMapPanel.tsx` — remplacés par les sous-composants internes
  du nouveau `DictionaryPage.tsx` qui utilisent le design BC4
  (`Panel`, `Table`, `Chart`, `MultiSelect`, `States`, `Resizable*`).
  Ces fichiers étaient en working-tree hors tracked au moment du HEAD
  précédent, donc leur retrait ne change pas le périmètre tracked.
- Tests obsolètes `src/test/conversion.test.tsx`,
  `provenance.test.tsx`, `nr-branch.test.tsx`,
  `dictionary-helpers.tsx` : couplés aux sous-composants supprimés et
  à la shape B0 historique. Pas de remplacement 1:1 — l'invariant
  « valeurs = API » est garanti par Zod + le smoke (h.3). Fichiers
  non tracked avant ce lot.

### Garanties (verrouillage doctrine)

- **UI ne lit que via `client.ts`.** `getDictProject`, `getDictTree`,
  `getDictParams`, `getDictParamMap` sont les SEULES fonctions exposées.
  (`getDictParamDetail` est préservée pour `src/mocks/assistant.ts` mais
  ne passe pas par `client.ts` — mock-only, interne.)
- **Validation Zod systématique à chaque lecture.** Union
  discriminée V2/B0 au niveau transport uniquement, repliée en V2
  avant validation finale.
- **`null` → N/D, jamais `0` ; `0` reste `"0 occurrence"` quand c'est
  un comptage réel, pas un placeholder.**
- **Aucun badge « Données démo » sur la page Dict en mode api.** Le
  `DemoBadge` du design BC4 n'est plus posé dans ce rendu — la page
  consomme uniquement les données réelles du back.
- **Diff strictement limité** aux chemins déclarés par le lot ; `g5`
  passe sans retouche de whitelist (les deltas tombent dans `scripts/*`
  et `src/lib/api/*` déjà whitelistés).

### Écarts restants

- `/dict/tree` **n'accepte pas** encore les filtres `arcep`, `dr`,
  `plaque` côté back 0.14.0 (`/openapi.json` liste `op/tech/svc/band/dep`
  pour `/dict/tree` ; `operator/band` pour `/dict/params` V2 ;
  `op/band/path/system/limit` pour `/dict/param/map`). La UI 1.8.0 ne
  propage JAMAIS ces 3 filtres en query string. Dès qu'ils seront
  branchés côté back + `cell_ref` peuplée, retirer les wrappers
  `DisabledMultiSelect` et pousser les clés en query via
  `getDictTree`/`getDictParams`/`getDictParamMap`.
- `cell_ref` étant VIDE côté back (confirmé via
  `GET /reference/cell/summary` → `total=0`), les 11 catégories ARCEP
  - les options DR / Plaque n'ont rien à proposer. Les selects sont
    grisés avec le libellé explicite « cell_ref vide ».
- `/dict/params` V2 **ne fournit pas** encore `value_raw_dominant`,
  `value_converted_dominant`, `share_dominant`, `type` ASN.1, ni
  `conversion_rule` par ligne (shape live observée : `system, message,
path, count, unit_converted, buckets`). La UI affiche « N/D » pour
  ces cellules dans la table de détail et préserve la règle 3GPP si
  elle est connue (via le champ facultatif `conversion_rule`). Dès que
  le back expose ces champs, les cellules se peupleront sans
  changement UI.
- `/dict/param/map` renvoie `value_raw`/`value_converted` en **string**
  côté back 0.14.0 (ex. `"44"` / `"-97"`). Le schéma Zod les tolère en
  `string | number`, la carte convertit en number pour le gradient de
  couleur.

### Live checks (TEST2 — bc4-back 0.14.0, demo@demo.com admin)

- `curl /projects/134af70a06eb/dict/tree` → shape V2 confirmée
  (`LTE count=68 633`, `NR count=30 046`).
- `curl /dict/params?system=LTE&message=MeasurementReport` → 17 paths,
  avec `rsrpResult` ayant 1 481 occurrences réparties sur 7 buckets
  opérateur × bande.
- `curl /dict/params?system=LTE&message=MeasurementReport&operator=Orange`
  → 17 paths restreints à 205 occurrences (filtre restrictif).
- `curl /dict/param/map?path=…rsrpResult&system=LTE` → 1 476 points
  avec lat/lon/value_raw/value_converted/operator/band.

## 1.7.1 (patch) — bc4-front 2026-10-15 — Dictionnaire : retour au design B0, retrait du composant V2 — Agent BC1

### Retiré

- `src/features/dictionary/DictionaryV2Panel.tsx` — supprimé. Le lot
  1.7.0 avait introduit un composant V2 autonome (arbre LTE/NR → path,
  histogramme par (operator, band) + carte scatter) et un _dispatcher_
  V2/B0 en tête de `DictionaryPage.tsx`. Décision utilisateur : le
  design d'origine B0 (3 panneaux `ProtocolTree` / `MessageParameterCards`
  - `ParameterInspector` / `DistributionPanel` + `ComparisonMatrix` +
    `ParameterMapPanel`) est la vue de référence du dictionnaire RRC. On
    ne garde PAS une seconde expérience de rendu en parallèle.
- Dans `src/lib/api/dictionary.ts` : retrait des trois adaptateurs V2
  (`getDictTreeAny`, `getDictParamsV2`, `getDictParamMapV2`) et de leurs
  imports de schémas V2. Les adaptateurs B0 historiques
  (`getDictTree`, `getDictParams`, `getDictParamDetail`,
  `getDictParamMap`) restent le seul chemin exposé par `client.ts`.
- Dans `src/lib/api/dictionary-schemas.ts` : retrait des shapes V2
  (`DictTreeV2Schema`, `DictTreeBranchV2Schema`, `DictTreeMessageV2Schema`,
  `DictTreeParamV2Schema`, `ParamListV2Schema`, `ParamRowV2Schema`,
  `ParamBucketV2Schema`, `ParamMapV2Schema`, `ParamMapPointV2Schema`),
  de l'union discriminée `DictTreeAnySchema` et du helper
  `isDictTreeV2`. La UI ne consomme QUE `TreeSchema`, `ParamListSchema`,
  `ParamDetailSchema`, `ParamMapSchema` — validation Zod à chaque
  lecture conservée à l'identique.
- Dans `src/features/dictionary/DictionaryPage.tsx` : retrait du
  dispatcher V2/B0 et de l'import `DictionaryV2Panel` + `getDictTreeAny`
  - `isDictTreeV2`. L'ancien `DictionaryPageB0` interne redevient le
    composant exporté sous le nom historique `DictionaryPage` — zéro
    changement de signature ni de rendu pour le consommateur
    `src/routes/_app.rrc.tsx`.
- Dans `scripts/g5_diff_scope.sh` : retrait de la whitelist
  `src/features/dictionary/DictionaryV2Panel.tsx` — le fichier n'existe
  plus dans le périmètre du lot.

### Doctrine (verrouillage)

- **Le mapping « forme API réelle → forme attendue par les composants »
  vit dans `src/lib/api/dictionary.ts` + les schémas Zod** — jamais
  dans un composant pont. Les composants historiques (`ProtocolTree`,
  `MessageParameterCards`, `ParameterInspector`, `DistributionPanel`,
  `ComparisonMatrix`, `ParameterMapPanel`) ne sont PAS modifiés par ce
  lot ; ils continuent de consommer les shapes B0 (`DictTree`,
  `ParamList`, `ParamDetail`, `ParamMap`) tels que décrits par leurs
  `type` imports.
- **UI ne lit que via `client.ts`.** `src/lib/api/client.ts` ré-exporte
  `./dictionary` et donc expose uniquement `getDictProject`,
  `getDictTree`, `getDictParams`, `getDictParamDetail`,
  `getDictParamMap` + `type DictFilters`.
- **`null` → N/D (jamais 0).** Les helpers existants `nd` / `fmtShare`
  dans `src/features/dictionary/shared.ts` + les composants d'affichage
  gèrent déjà cette règle sur les shapes B0 — zéro régression.
- **Validation Zod systématique à chaque lecture** — `apiFetch`
  continue de valider les 4 shapes B0 au runtime via leurs schémas,
  comme avant 1.7.0.

### Observations live (contrôle manuel)

- bc4-back 0.14.0 expose EN PARALLÈLE les deux shapes sur les mêmes URLs
  selon les query params :
  - `/dict/tree` → shape B0 (`branches[].techno/channels/messages[]`)
    pour TOUS les projets observés (TEST2, idf-t3-2026, national-2026,
    …). Pas de dispatcher back visible sur cet endpoint — V2 n'est
    renvoyé que si un paramètre `system=` est passé, et dans ce cas
    bc4-back répond une liste `params[]` V2 (shape différent).
  - `/dict/params?msg_id=…` → shape B0.
    `/dict/params?system=…&message=…` → shape V2 (non consommé par la
    UI 1.7.1).
  - `/dict/param?param_id=…&group_by=…` → shape B0.
    `/dict/param/map?param_id=…` → GeoJSON B0.
    `/dict/param/map?path=…&system=…` → shape V2 (non consommé).
- La UI 1.7.1 interroge SYSTÉMATIQUEMENT en style B0 → mapping zéro,
  pas de synthèse de légende, pas de perte. Le shape B0 contient DÉJÀ
  ce qu'attendent les composants (`fiche.conversion_rule`, `histogram`,
  `matrix`, `legend.{kind,stops,classes}`).

### Correctifs conservés depuis 1.7.0

- `ParamMapSchema.legend.{stops,classes}` reste en `.nullable().optional()`
  (le back renvoie `null` pour la branche inutilisée, ex. `kind=numeric`
  → `classes: null`). Ce fix de schéma reste bénéfique en B0 pur et
  n'implique aucun composant.

### Écarts ouverts

- **Dispatcher V2 côté back absent de `/dict/tree`** : le CHANGELOG
  1.7.0 décrivait un dispatch back V2/B0 selon la présence de
  `param_occurrence` sur le projet. En live (bc4-back 0.14.0 observé),
  `/dict/tree` renvoie TOUJOURS B0, V2 n'étant servie que sur
  `/dict/params?system=…&message=…` et `/dict/param/map?path=…`.
  La UI 1.7.1 est alignée sur ce comportement. Si un lot futur veut
  consommer la V2 (count par message, buckets opérateur/bande,
  points lat/lon riches avec `value_raw`), il faudra soit étendre les
  composants B0 (ajouter un onglet « vue complète » qui lit `/dict/params?system=`
  en complément), soit réintroduire un composant dédié — mais, dans
  les deux cas, le mapping reste côté `src/lib/api/dictionary.ts`.
- **Projet TEST2 vide côté back** : `/dict/tree` renvoie bien 2
  branches B0 (LTE+NR) mais tous les `count` sont à 0. Les comptes
  live cités dans le brief (LTE 68 633 · NR 30 046) ne sont pas
  reproductibles sur ce projet dans l'état actuel du back — la UI
  affiche correctement « Aucune observation LTE avec les filtres
  actifs » (chemin déjà couvert par `ProtocolTree`). Les projets
  seedés (idf-t3-2026, lyon-drive-2026, etc.) exposent bien des
  comptes non nuls (ex. LTE=2 840, NR=1 520 sur idf-t3-2026) — la
  page B0 affiche l'arbre fonctionnel avec ces projets.

### Garde live

Preuve bout-en-bout contre bc4-back 0.14.0 (demo@demo.com) :

```
GET /dict/tree sur idf-t3-2026 → B0, branches=[LTE(4 channels, 2840 msgs), NR(…, 1520 msgs)]
GET /dict/params?msg_id=lte-mr sur idf-t3-2026 → B0, 2 params (rsrpResult, rsrqResult)
GET /dict/param?param_id=lte-mr-rsrp&group_by=operator → B0, 20 bins × 4 rows
GET /dict/param/map?param_id=lte-mr-rsrp → B0 FeatureCollection, legend.kind=numeric
```

Les 4 shapes passent `TreeSchema.parse / ParamListSchema.parse /
ParamDetailSchema.parse / ParamMapSchema.parse` sans friction — mêmes
assertions que `scripts/smoke_api.ts`.

### Scripts

- `scripts/g1_build.sh` : inchangé — le périmètre `src/features/dictionary/DictionaryPage.tsx`
  est déjà listé et reste valable après le retrait du dispatcher.
- `scripts/g2_smoke_api.sh` : cas `(h)` adapté 1.7.1 — l'assertion
  primaire sur `/dict/tree` attend DÉSORMAIS la forme B0 (`technos` ∈
  {LTE, NR}, chaque branche a `channels[]`), la V2 est tolérée mais
  signalée en warn. L'assertion 3GPP sur `/dict/params?system=…`
  (unit=dBm + avg_converted non null) reste comme garde-fou côté
  back, même si la UI 1.7.1 ne câble plus ce chemin.
- `scripts/g5_diff_scope.sh` : whitelist `DictionaryV2Panel.tsx`
  retirée (fichier supprimé).

## 1.7.0 (minor) — bc4-front 2026-10-15 — Dictionnaire RRC complet (V2, bc4-back 0.12.0) — Agent BC1

### Ajouté

- Shapes Zod V2 (`src/lib/api/dictionary-schemas.ts`, 1:1 Pydantic
  bc4-back 0.12.0) : `DictTreeV2Schema` (arbre LTE/NR → message →
  `{param, count}`), `ParamListV2Schema` (`{system, message, path,
count, unit_converted, buckets:[{operator, band, count,
avg_converted}]}`), `ParamMapV2Schema` (points `{lat, lon,
value_raw, value_converted, operator, band}`). Union discriminée
  `DictTreeAnySchema` + helper `isDictTreeV2(t)` qui tranche par la
  **FORME** (branches[].system en V2, branches[].techno en B0) —
  jamais par étiquette d'URL devinée.
- Fetchers V2 dans `src/lib/api/dictionary.ts` (via `apiOrMock` +
  validation Zod runtime) : `getDictTreeAny(projectId, signal?, f?)`,
  `getDictParamsV2(projectId, {system, msg?, operator?, band?}, signal?, f?)`,
  `getDictParamMapV2(projectId, {system, path, limit?}, signal?, f?)`.
  Les clés en query reflètent le contrat back 0.14.0 — notamment la UI
  passe `msg` dans sa signature TypeScript (compat
  `DictionaryV2Panel.tsx`) mais l'adaptateur émet `?message=` (le back
  attend `message=`, pas `msg=`). Les filtres transverses
  (`DictFilters` = `op`/`tech`/`svc`/`band`/`dep`) sont acceptés en
  argument optionnel et propagés dans la query. La UI 1.7.0 ne les
  passe pas encore depuis `DictionaryV2Panel` (le composant n'a pas
  accès au `FilterContext` global) → écart ouvert déclaré ci-dessous.
- `src/features/dictionary/DictionaryV2Panel.tsx` : nouveau composant
  dédié à l'expérience V2. **Arbre** LTE/NR à gauche (clic sur une
  feuille `path` → sélection). **Histogramme** à droite via `Chart`
  (ECharts, déjà en deps) : comptage par (opérateur|bande) + moyenne
  `avg_converted` sur un second axe, unité tirée de `unit_converted`.
  **Table des buckets** à côté : opérateur, bande, compte, moyenne.
  **Carte des occurrences** en scatter plot (lon/lat), tooltip
  exposant `value_raw` + `value_converted` + opérateur + bande.
  Règle null-safe partout : helpers `nd(v)`/`ndText(v)` affichent
  **« N/D »** quand `null`, **jamais 0**.
- `src/features/dictionary/DictionaryPage.tsx` : nouveau _dispatcher_
  en tête. Si le back renvoie la forme V2 → délègue à
  `DictionaryV2Panel`. Sinon → délègue à `DictionaryPageB0` (le code
  historique renommé, 100 % inchangé fonctionnellement). Dispatch
  propre : zéro hook conditionnel (`DictionaryPageB0` monte avec son
  propre ordre d'hooks).
- `scripts/g5_diff_scope.sh` : whitelist étendue à
  `src/features/dictionary/DictionaryV2Panel.tsx`.

### Garde live

Preuve bout-en-bout contre **TEST2** (projet ingéré avec
`param_occurrence` peuplé) :

```
GET /projects/134af70a06eb/dict/tree  (Bearer admin)
→ V2 : branches = [('LTE', 68633, 24 messages), ('NR', 30046, 5 messages)]
```

Sélection d'une feuille (`rsrpResult` dans `MeasurementReport` LTE,
`a3-Offset` dans `RRCReconfiguration` NR) → histogramme peuplé +
carte avec les valeurs décodées.

### Correctifs collatéraux

- `ParamMapSchema.legend.{stops,classes}` passés en
  `.nullable().optional()` : le back 0.14.0 renvoie `null` (pas
  l'absence de champ) pour la branche inutilisée du legend (ex.
  `kind=numeric` → `classes: null`). Avant ce fix, `z.optional()`
  rejetait la réponse et la carte B0 (`DictionaryPageB0` →
  `ParameterMapPanel`) remontait une `ApiSchemaError`. Fix de forme
  côté schema uniquement — aucun composant touché.

### Écarts ouverts

- **Projet seedé B0 sans `param_occurrence`** (idf-t3-2026, …) : le
  back renvoie l'arbre B0 historique ; le dispatcher front retombe
  sur `DictionaryPageB0`. Zéro régression de rendu.
- **Carte V2** : rendu en scatter ECharts (lon/lat) pour rester
  léger — pas d'overlay maplibre. Un futur lot pourra brancher un
  fond de carte sur le même shape si besoin produit.
- **Filtres `operator` / `band`** sur `/dict/params` : non câblés
  dans la UI 1.7.0 (le back les accepte). La table des buckets liste
  TOUS les opérateurs/bandes du paramètre sélectionné — filtrage
  côté front dans un lot ultérieur si besoin.
- **Propagation `FilterContext` global vers `DictionaryV2Panel`** :
  les adaptateurs V2 acceptent déjà un argument optionnel
  `f?: DictFilters` qui injecte `op`/`tech`/`svc`/`band`/`dep` dans la
  query, et le back 0.14.0 les traite — mais `DictionaryV2Panel.tsx`
  n'a pas accès au contexte filtres (prop non passée par
  `DictionaryPage`). Câbler proprement imposerait de modifier le
  composant V2 (ajout d'une prop `filters: DictFilters`), ce qui sort
  du scope de ce lot (règle « ne pas restructurer la UI »). À faire
  dans un lot UI ultérieur.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
export BC4_ADMIN_EMAIL=admin@bc4.local
export BC4_ADMIN_PASSWORD=... # idem container
scripts/g1_build.sh         # lint + tsc + build (couvre DictionaryV2Panel + Zod V2)
scripts/g4_mock_fallback.sh # repli mock inchangé
scripts/g5_diff_scope.sh    # scope : src/lib/api/* + features/dictionary/*
```

## 1.6.0 (minor) — bc4-front 2026-10-15 — pastilles opérateurs colorées + suppression projet (DELETE /projects/{id})

### Diagnostic (ce que 1.5.1 lisait)

- La liste projets (`src/routes/_app.projects.tsx`) rendait les colonnes « Opérateurs » et « Technologies » **uniquement** depuis `project.operators_plmn` / `project.technos_seen` (via `joinByCount`). Or le listing live `GET /projects` du `bc4-back 0.10.0` NE PORTE PAS ces champs au niveau de chaque ligne (seul `GET /projects/{id}/import` les expose, et pour TEST2 `operators_plmn={}` car `bc4-decoder 1.0.0` n'expose pas de PLMN). Résultat observé : « N/D » partout sur les 6 projets seedés B0 (Paris 2026 Q1, Lyon, Marseille, Rennes, Lille Indoor, Benchmark National), **alors même que `operators=["Orange","SFR","Bouygues","Free"]` et `technologies=["LTE","NR","EN-DC"]` sont peuplés B0**.
- Les mocks avaient des pastilles plus colorées via `OpBadge` (`src/components/bc4/AppShell.tsx:216` — bordure `border-op-*` + texte `text-op-*`) et le dot `OP_DOT = { Orange: "bg-op-orange", … }` de la Vue d'ensemble (`src/routes/_app.overview.tsx:38`). La liste projets héritée du mock Lovable rendait des pastilles pleines `bg-op-*` que la version 1.5.1 avait perdues en passant au rendu monospace `operatorsLabel` (string joined par `· `).

### Ajouté

- Composant chip partagé `OperatorChip` dans `src/features/projects/shared.tsx` : pastille pleine couleur **alignée sur les variables `--op-*` déjà présentes dans `src/styles.css`** et sur le `OP_DOT` de la Vue d'ensemble — `bg-op-orange` (Orange), `bg-op-sfr` (SFR, rouge), `bg-op-bouygues` (Bouygues, bleu), `bg-op-free` (Free, gris foncé/noir), `text-white` pour contraste. Un libellé **inconnu** (ex. PLMN brut `20801` fallback B1-ingest, ou un nouvel opérateur non reconnu) tombe sur une pastille `slate` neutre + `title` « libellé non résolu » — règle dure « jamais inventer une couleur depuis une clé non reconnue ». Le composant est réutilisé par la liste projets ET par l'accordéon détail (`ProjectRowDetails.tsx`) pour la cohérence visuelle — zéro duplication.
- Composant badge partagé `TechBadge` dans `src/features/projects/shared.tsx` : rendu sobre bordé coloré par techno (`LTE` → primaire, `NR` → bleu Bouygues, `EN-DC` → orange, `UMTS`/`GSM` → neutre muted). Même règle : techno inconnue → neutre, pas d'invention.
- Nouveaux helpers `selectOperatorLabels(project)` / `selectTechLabels(project)` dans `src/features/projects/shared.tsx` : préfèrent les champs **B0** (`project.operators` / `project.technologies` qui portent déjà les libellés), fallback sur les clés `operators_plmn` / `technos_seen` triées par count desc. Les deux sources vides → `[]` → la UI rend « N/D ». La UI expose **toujours** la clé telle quelle (PLMN brut si c'est tout ce qu'on a côté back) — l'écart « PLMN→opérateur » reste explicite.
- Action « Supprimer le projet » dans le menu kebab `...` de chaque ligne (`src/routes/_app.projects.tsx`) : `DropdownMenu` shadcn (`src/components/ui/dropdown-menu.tsx`) avec un seul item destructif (icône `Trash2` + classe `text-destructive`). Un clic ouvre une **confirmation inline** `DeleteProjectDialog` (nouveau composant `src/features/projects/DeleteProjectDialog.tsx`, bâti sur `AlertDialog` shadcn/radix) — jamais `window.confirm`. La modale liste explicitement les cascades supprimées (fichiers NMF, événements, points, observations RRC — alignement sur FK CASCADE côté DB du `bc4-back 0.10.0`).
- Adaptateur `deleteProject(projectId): Promise<void>` dans `src/lib/api/projects.ts`, re-exporté via `client.ts` : `DELETE /projects/{id}` avec `Authorization: Bearer` (centralisé par `apiFetch`), schéma réponse `z.unknown()` (204 No Content, pas de corps). Branche mock cohérente : `deleteProjectMock(id)` dans `src/mocks/projects.ts` qui (a) supprime du LS `bc4.mock.projects.v1` les projets créés en session, (b) masque les projets seedés via un second LS `bc4.mock.projects.hidden.v1` sans toucher aux fixtures `PROJECTS` (qui alimentent Overview/Dict/KPI), (c) renvoie `false` + le site d'appel lève `ApiHttpError(404, "Projet introuvable")` pour aligner le comportement sur l'API réelle. Les erreurs 401/réseau/4xx-5xx remontent telles quelles via `toUserMessage`.
- Mutation côté UI (`useMutation` TanStack Query) qui invalide la query `["projects"]` sur succès → la ligne disparaît du listing après refetch ; notification discrète 4 s en bas à droite (« Projet « X » supprimé. ») en remplacement d'un toast sonner (non monté dans l'app). L'action « Ajouter des logs » existante (`ProjectRowNmfAction`) reste intacte.
- `scripts/g2_smoke_api.sh` étendu d'un cas **(g) 1.6.0** : (g.1) `DELETE /projects/id-inconnu` → attend **HTTP 404** (classe `ApiHttpError`) ; (g.2) `POST /projects` (projet smoke) → `DELETE /projects/{id}` → attend **HTTP 204 No Content** → `GET /projects` → vérifie que l'id est **absent** (prouve l'effet de bord DB + l'invalidation que la UI exerce côté cache React Query).

### Corrigé

- Liste projets : colonnes « Opérateurs » / « Technologies » lisent désormais `selectOperatorLabels(p)` / `selectTechLabels(p)` **en priorité sur les champs B0** (`project.operators` / `project.technologies` qui portent les labels Orange/SFR/LTE/NR/… en clair), avec fallback sur les clés `operators_plmn` / `technos_seen` seulement si B0 vide. Résultat : Paris 2026 Q1 affiche 4 pastilles pleines (Orange, SFR, Bouygues, Free) + 3 badges technos (LTE, NR, EN-DC) — plus de « N/D » partout. Les projets live créés via ingest (ex. TEST2) dont `operators`=[] ET `operators_plmn={}` restent en « N/D » (comportement correct, pas une invention).
- Filtres déroulants « Opérateur » / « Technologie » : la logique `rows` utilise maintenant les **labels effectifs** (`selectOperatorLabels` / `selectTechLabels`) et non `p.operators.includes(...)` + `p.technologies.includes(...)`. Un projet dont la seule source est `operators_plmn` (clés PLMN brutes) ne matche pas « Orange » tant que la table `PLMN→opérateur` n'est pas câblée côté back — explicitement, pas par oubli.
- Accordéon détail (`src/features/projects/ProjectRowDetails.tsx`) : utilise désormais `OperatorChip` + `TechBadge` partagés (au lieu de son `Badge` local supprimé) pour un rendu cohérent avec la liste. Les counts restent affichés en police mono à côté de la chip (pas noyés dans la pastille).

### Écarts restants

- **PLMN non résolu en libellé opérateur** (hérité 1.5.1) : le `bc4-back 0.10.0` n'expose toujours pas de table `PLMN→opérateur`. La source canonique d'affichage côté UI est actuellement **le champ B0 `project.operators`** (déjà peuplé pour les projets seedés). Dès que `bc4-back` enrichira chaque entrée `operators_plmn` d'un `label` (ou exposera un endpoint `/reference/operators`), ajouter un helper `plmnToOperator(plmn)` dans `src/lib/api/schemas.ts` et le câbler dans `selectOperatorLabels` + `OperatorChip` ; côté chip la couleur s'alimentera automatiquement puisqu'elle est indexée par label connu. Lot « back enrichit operators_plmn » reste ouvert.
- Le listing `GET /projects` live n'embarque toujours pas `operators_plmn` / `technos_seen` au niveau ligne : le fallback B1-ingest reste donc inutilisé en pratique sur le listing (seul l'accordéon tape `GET /projects/{id}/import` pour les détails avec counts). Dès que le listing les expose, les deux sources alimenteront la UI sans changement de code (fallback automatique).

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
export BC4_ADMIN_EMAIL=demo@demo.com
export BC4_ADMIN_PASSWORD=demo
scripts/g1_build.sh         # lint + tsc + build (couvre DeleteProjectDialog + chip component)
scripts/g2_smoke_api.sh     # bout-en-bout + (g) 1.6.0 : DELETE /projects/{id} (404 + 204 + absent après)
scripts/g5_diff_scope.sh    # scope : src/lib/api/* + features/projects/* + routes + mocks
```

## 1.5.1 (patch) — bc4-front 2026-10-15 — colonnes Opérateurs/Technologies peuplées + accordéon détail d'ingestion

### Ajouté

- Colonne « Opérateurs » de la liste projets (`src/routes/_app.projects.tsx`) peuplée depuis `project.operators_plmn` (dict `{PLMN: n_events}`) renvoyé par `GET /projects` et `GET /projects/{id}` : clés jointes par `· ` (ex. `20801 · 20810`), triées par count décroissant. Dict vide ou absent → « N/D », jamais `0`, jamais de libellé opérateur inventé — **PLMN BRUTS tant que la table de référence PLMN→opérateur n'est pas câblée côté back** (écart hérité, voir « Écarts restants »).
- Colonne « Technologies » de la liste projets peuplée depuis `project.technos_seen` (dict `{techno: n_events}`) : clés `LTE`/`UMTS`/`NR` ordonnées par count décroissant, jointes par `· ` (ex. `LTE · UMTS`). Vide → « N/D ».
- Accordéon par ligne (`src/features/projects/ProjectRowDetails.tsx`) : chevron à gauche de chaque ligne (`aria-expanded`/`aria-controls`) qui déplie un détail d'ingestion LAZY. Contenu : (a) totaux `n_captures_ingest` / `n_events_ingest` / `gps_coverage_pct` formatés via `nd`/`ndPct` (null → « N/D », jamais `0 %`) ; (b) technos en badges `techno: count` ; (c) opérateurs en badges `PLMN: count` (ou « N/D (le décodeur `bc4-decoder 1.0.0` n'expose pas de PLMN) » si dict vide) ; (d) tableau des fichiers importés (`by_file[]` : filename, status, n_captures, n_events, n_gps, decoder_version, error_msg) chargé via `getImportReport(projectId)` SEULEMENT à l'ouverture (`useQuery({ enabled: open })`, pas de requête tant que la ligne est fermée). Un fichier `status: "error"` affiche son `error_msg` TEL QUEL — jamais avalé.
- Nouvel adaptateur `getImportReport(projectId)` dans `src/lib/api/projects.ts` (exposé via `client.ts`) : `GET /projects/{id}/import`, réponse validée strictement par `NmfImportReportSchema` existant. Branche mock cohérente : `findImportReportMock(id)` dans `src/mocks/projects.ts` renvoie un rapport canné dérivé de l'overlay d'ingestion seedé — la UI vit sans back.
- Enrichissement du mock `src/mocks/projects.ts` : table `INGEST_OVERLAYS` explicite par projet seedé (`idf-t3-2026`, `lyon-drive-2026`, `marseille-5g-2026`, `rennes-lte-2026`, `lille-indoor-2026`, `national-2026`), avec `operators_plmn` en PLMN BRUTS (`20801`/`20810`/`20820`/`20815`), `technos_seen`, `n_captures_ingest`, `n_events_ingest`, `gps_coverage_pct` (incluant un cas `null` « indoor pur » pour Tests Indoor — règle dure « null jamais 0 »), `status_ingest`, et un `by_file[]` cohérent (incluant un fichier `status: "error"` pour Tests Indoor avec `error_msg` « ASN.1: footer tronqué (checksum invalide) » — exerce la propagation UI).
- Helpers formatters mutualisés dans `src/features/projects/shared.tsx` : `joinByCount(dict)` → clés triées par count décroissant jointes par `· ` ou « N/D » si vide, et `sortByCountDesc(dict)` → entrées triées pour les badges.
- Smoke test `scripts/g2_smoke_api.sh` étendu d'un cas **(f) 1.5.1** : `GET /projects` → sélection d'un id → `GET /projects/{id}/import` → vérifie que la réponse respecte `NmfImportReportSchema` (mêmes clés que (d)/(e)) **ET** qu'au moins un projet renvoie `n_events > 0` ET `technos_seen` non vide (prouve que l'accordéon aura de la matière à afficher). Un back frais sans ingestion réelle n'échoue pas — note de rejouer après un vrai upload.

### Corrigé

- Extension du schéma Zod `ProjectSchema` (`src/lib/api/schemas.ts`) : ajout des clés d'ingestion `operators_plmn` / `technos_seen` / `n_captures_ingest` / `n_events_ingest` / `gps_coverage_pct` / `status_ingest`, toutes `.nullable().optional()` pour (a) rester compatibles avec les fixtures B0 héritées qui ne les exposent pas (pas de régression de parse), (b) respecter la règle « null → N/D » centralisée dans `shared.tsx` (`nd` / `ndPct`). `operators_plmn` et `technos_seen` sont `Record<string, number>` — pas d'enum `Operator`/`Tech` fermé car le back peut renvoyer des clés hors enum historique (ex. `UMTS` observé sur TEST2 sur un vrai log `bc4-decoder 1.0.0`).

### Écarts restants

- **PLMN non résolu en libellé opérateur** (hérité) : la UI affiche les clés PLMN brutes (`20801`, `20810`, …) car le back ne fournit pas de table de référence PLMN→opérateur. Dès que `bc4-back` expose une table (ou que `operators_plmn` enrichit chaque entrée d'un `label`), ajouter un helper `plmnToOperator(plmn)` dans `src/lib/api/schemas.ts` et le câbler côté `joinByCount` + `ProjectRowDetails`. Zéro deviner côté front en attendant — on ne mappe pas « 20801 → Orange » sans source de vérité serveur.
- Le listing `GET /projects` courant du bc4-back 0.7.1 n'embarque pas encore `operators_plmn`/`technos_seen` au niveau de chaque ligne : la UI affiche « N/D » pour ces projets et déplie l'accordéon pour lire `GET /projects/{id}/import` à la demande. Dès que le listing les expose, les colonnes s'alimentent sans changement UI.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
export BC4_ADMIN_EMAIL=demo@demo.com
export BC4_ADMIN_PASSWORD=demo
scripts/g1_build.sh         # lint + tsc + build (couvre ProjectRowDetails + schémas étendus)
scripts/g2_smoke_api.sh     # bout-en-bout + (f) 1.5.1 : GET /projects/{id}/import
scripts/g5_diff_scope.sh    # scope : src/lib/api/* + features/projects/* + routes + mocks
```

## 1.5.0 (minor) — bc4-front 2026-10-15 — P1-3 câblage upload API + erreurs explicites

### Corrigé

- Correctif : upload `cell_ref` + NMF câblés sur l'API réelle (Bearer JWT, progression XHR), erreurs 401 / réseau / 4xx-5xx distinguées via trois classes typées (`ApiUnauthenticatedError`, `ApiNetworkError`, `ApiHttpError` avec `detail`) centralisées dans `src/lib/api/http.ts` + `toUserMessage(err)` ; le `message` du back est désormais affiché TEL QUEL (ex. `HTTP 422 — En-tête CSV non conforme`), plus de « Backend injoignable » générique. `apiOrMock` ne bascule plus silencieusement en mock sur erreur réseau en mode `api`. `VITE_BC4_API_BASE` documenté dans `.env.example` (modes `/api`, hôte, container-to-container) ; note explicite : toute modif impose un redémarrage/rebuild Vite.
- Correctif : page détail projet affiche désormais un CTA visible « Ajouter des logs » (bouton primaire `src/features/projects/ProjectPage.tsx`) qui scrolle vers la section d'import et déclenche le picker `.nmf` du `NmfImportPanel` déjà monté (aucune réécriture du composant d'ingest, `id="nmf-files"` relayé). Flux « créer projet → ajouter logs → choisir fichier » rétabli : la soumission reste pilotée par `NmfImportPanel` (`uploadNmfFiles` du `client.ts`, Bearer JWT, progression XHR, `toUserMessage` pour 401/réseau/4xx-5xx, rapport `NmfImportReportView` avec `null`→N/D). `scripts/g2_smoke_api.sh` étendu d'un cas (d) bout-en-bout login → `POST /projects` → `POST /projects/{id}/nmf` qui attend `status`+`by_file[]` du rapport.
- Ajouté : second point d'entrée « Ajouter des logs » directement dans la colonne Actions de la liste projets (`src/routes/_app.projects.tsx`, à côté d'« Ouvrir ») — ouvre le picker multi-fichiers `.nmf` et poste sur `/projects/{id}/nmf` sans quitter l'écran. La mécanique d'upload (progression XHR cumulée, réconciliation `by_file`, classification `toUserMessage` 401/réseau/4xx-5xx) est factorisée dans un nouveau hook `src/features/projects/useNmfUpload.ts` consommé par les DEUX entrées (page détail et ligne de liste) — zéro duplication de `NmfImportPanel`. Pendant l'envoi la ligne affiche « Statut : Traitement » + percent cumulé (string explicite, pas un code brut) ; après succès « Captures » prend `n_captures` du rapport (jamais `n_events`) et le statut dérive de `files_error > 0` (`error` + premier `by_file[].error_msg`) ou retombe sur le `status` du projet rafraîchi via refetch de `GET /projects` ; après échec HTTP la ligne revient à son état précédent avec un badge d'erreur `toUserMessage` (jamais de reset silencieux). `scripts/g2_smoke_api.sh` étendu d'un cas (e) bout-en-bout login → `GET /projects` → sélection d'un id → `POST /projects/{id}/nmf` qui vérifie la MÊME forme de `NmfImportReportSchema` que (d).

## 1.4.1 (patch) — bc4-front 2026-10-15 — amendement B1-réf (filtre Zone ARCEP)

### Ajouté

- Ajouté : filtre `Zone ARCEP` dans Dictionnaire et KPI, 11 valeurs + N/D, chargées depuis `/reference/cell/summary.arcep_breakdown`.

## 1.4.0 (minor) — bc4-front 2026-10-15 — Login JWT + session (B2, Agent BC1)

### Ajouté

- Zod `src/lib/api/auth-schemas.ts` 1:1 avec `app/schemas/auth.py` de
  bc4-back 0.7.0 : `AppUserRoleSchema`, `PublicUserSchema`,
  `LoginRequestSchema`, `LoginResponseSchema`.
- `src/lib/api/http.ts` réécrit :
  - Session complète `{token, token_type, expires_at, user: PublicUser}`
    persistée en `localStorage`, **validée par Zod** à chaque lecture —
    une session corrompue ou expirée est purgée, pas de session
    « zombie ».
  - Toute requête API injecte **`Authorization: Bearer <token>`**.
    Plus de headers `X-Actor-*`.
  - Un **401** côté serveur → purge locale + évènement
    `bc4:unauthenticated` ; `AppShell` l'écoute et redirige
    `/login`.
  - `login(email, password)`, `logout()` (best-effort serveur + purge
    locale), `fetchMe()` (`GET /auth/me`).
- `src/lib/auth.ts` réécrit comme **shim** au-dessus de `http.ts` : la
  surface `{getSession, getActor, login, logout, setDemoRole, DEMO_USER}`
  héritée du B0 est préservée (zéro signature changée chez les
  consommateurs). Le rôle est traduit du vocabulaire FR du back
  (`admin`/`ingenieur`/`lecteur`) vers le vocabulaire Zod existant
  (`admin`/`editor`/`viewer`) via une table explicite — jamais deviné.
- `src/routes/login.tsx` : champ **« Adresse e-mail »**, hint
  pointant vers les variables d'env serveur
  `BC4_ADMIN_EMAIL` / `BC4_ADMIN_PASSWORD`.
- `src/components/bc4/AppShell.tsx` : listener `UNAUTH_EVENT` qui
  redirige vers `/login`. Le bouton logout existant appelle désormais
  `/auth/logout` via le shim.
- `scripts/smoke_api.ts` : login réel au départ via
  `BC4_ADMIN_EMAIL` / `BC4_ADMIN_PASSWORD`, puis **tous** les appels
  passent via `Authorization: Bearer <token>`.

### Modifié / retiré

- `.env`, `.env.example` : **retrait de `VITE_BC4_DEV_ACTOR`** et de
  son bootstrap. L'identité vient uniquement du login réel.
- `src/lib/api/projects.ts`, `src/lib/api/reference.ts` : les uploads
  XHR injectent `Authorization: Bearer <token>` (plus de `X-Actor-*`).
- `scripts/g1_build.sh` lint élargi aux fichiers B2.
- `scripts/g5_diff_scope.sh` whitelist étendue (login.tsx,
  auth.ts, AppShell.tsx — autorisés par le lot).

### Écarts ouverts

- **Toggle « Rôle simulé »** en haut de Paramètres (B0) devient
  no-op (le rôle vient du JWT serveur). Pour exercer un rôle
  non-admin, créer un vrai compte seedé via l'env. `setDemoRole()`
  reste exporté pour ne rien casser côté imports.
- **Pas d'écran reset mot de passe** : les comptes sont ajoutés
  par admin via seed env côté back ; lot ultérieur.
- **JWT stateless** : un logout ne révoque pas le token côté
  serveur. Déclaré au CHANGELOG bc4-back 0.7.0.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
export BC4_ADMIN_EMAIL=admin@bc4.local
export BC4_ADMIN_PASSWORD=... # idem container API
scripts/g1_build.sh         # lint + tsc + build (couvre auth)
scripts/g2_smoke_api.sh     # login réel + bout-en-bout Bearer
scripts/g3_zod_runtime.sh   # Zod runtime (inchangé)
scripts/g4_mock_fallback.sh # repli mock (inchangé)
scripts/g5_diff_scope.sh    # scope : src/lib/api/* + auth + layout + env
```

## 1.3.0 (minor) — bc4-front 2026-10-15 — B1-ingest (création projet + import NMF)

### Ajouté

- Création de projet depuis l'écran « Mes projets » : bouton
  « Nouveau projet » ouvre une boîte de dialogue (`name` requis),
  appelle `POST /projects`, puis redirige sur `/projects/{id}`. Le
  listing (`GET /projects`) est désormais la seule source — plus de
  mock résiduel pour cette route.
- Nouvelle route `/_app/projects/$projectId` (page détail projet)
  avec contrôle multi-fichiers « Importer des logs NMF » :
  sélection multiple, barre de progression **par fichier** (XHR,
  `upload.onprogress`), état par fichier (`pending → decoding →
done | error`) et affichage brut de `error_msg` quand un fichier
  échoue (aucune erreur avalée).
- Affichage immédiat du `NmfImportReport` renvoyé par le back :
  fichiers reçus / ok / échec, captures + événements décodés,
  **couverture GPS** affichée « N/D » quand `null` — **jamais 0 %
  pour une couverture inconnue**, répartitions opérateurs vus /
  technos vues, et table détaillée par fichier (`decoder_version`
  inclus, `error_msg` affiché tel quel).
- Nouveaux schémas Zod `src/lib/api/nmf-schemas.ts` (1:1 Pydantic
  `NmfImportReport` + `NmfFileEntry`, `error_msg` et
  `decoder_version` nullables) et `src/lib/api/project-schemas.ts`
  (`CreateProjectRequestSchema` + `ProjectIngestViewSchema` : vue
  d'ingestion renvoyée par `POST /projects`, résumés `operators /
technos / n_captures / n_events / gps_coverage_pct` nullables
  — tant qu'aucun NMF n'a été ingéré, la UI affiche « N/D »).
- Adaptateur `src/lib/api/projects.ts` : `createProject(name)` et
  `uploadNmfFiles(projectId, files, { onFileProgress })`. En mode
  `api`, chaque réponse est validée par Zod ; une forme non conforme
  lève immédiatement, aucun rendu silencieux. En mode `mock`,
  `src/mocks/projects.ts` fournit un projet canné et un rapport NMF
  canné (incluant un fichier en erreur et une couverture GPS `null`)
  pour exercer la UI sans backend.
- `src/features/projects/` : composants `CreateProjectDialog`,
  `NmfImportPanel` (progression + statut par fichier),
  `NmfImportReportView` (rendu complet du rapport), `ProjectPage`
  (orchestration), `shared.tsx` (helpers `nd`/`ndPct`/`fmtBytes` —
  règle null-safe centralisée).
- Smoke test (`scripts/smoke_api.ts`) étendu à `POST /projects` et
  `POST /projects/{id}/nmf` via un helper `hitOr501` qui **tolère un
  501** (endpoint bc4-back pas encore implémenté, écart ouvert) tout
  en levant bruyamment sur toute autre erreur.
- `package.json` bumped de `1.0.0` (incohérent avec le CHANGELOG) à
  `1.3.0`.

### Modifié

- `src/routes/_app.projects.tsx` : bouton « Nouveau projet » câblé
  sur la mutation `createProject` + dialogue de création ; action
  « Ouvrir » redirige maintenant sur `/projects/$projectId` (au lieu
  de `/overview?project=...`) pour atterrir sur l'écran d'ingestion.
- `src/lib/api/client.ts` : `getProjects` / `getProject` fusionnent
  les projets créés en mock avec les seeds de démonstration (via
  `src/mocks/projects.ts` persisté en `localStorage`), de sorte que
  la liste reflète les créations locales en mode `mock`. Les routes
  HTTP restent inchangées en mode `api`.
- `scripts/g1_build.sh` étendu : lint des nouveaux fichiers Projets
  - mocks + routes.
- `scripts/g5_diff_scope.sh` étendu : scope autorisé étendu à
  `src/features/projects/*`, `src/mocks/projects.ts`,
  `src/routes/_app.projects.$projectId.tsx`, `package.json`.

### Écarts ouverts

- **Deux vues de projet** : `GET /projects/{id}` renvoie la vue
  historique `Project` (status `ready|processing|failed`) tandis
  que `POST /projects` renvoie `ProjectIngestView` (status
  `draft|importing|ready|error`). La UI après création redirige
  sur `/projects/{id}` et appelle `GET /projects/{id}` — le back
  mappe actuellement `draft → processing` pour conserver la
  compatibilité de l'écran liste. À consolider côté bc4-back si
  un besoin de cycle de vie fin se présente.
- **Tolérance 501 côté smoke** : le helper `hitOr501` reste en
  place par précaution (si bc4-back désactive temporairement ces
  routes pendant une migration, le smoke ne casse pas sur un
  écart déclaré). Toute autre erreur HTTP reste bruyante.
- **Formulaire de création minimaliste** : seul `name` est envoyé.
  Les autres propriétés (`geography`, périmètre temporel, bandes,
  opérateurs) sont inférées côté back à partir des logs NMF importés
  — la UI affiche « À définir après le premier import NMF » tant que
  l'ingest n'a pas tourné.
- **Taille maximum de l'envoi** non plafonnée côté UI : c'est le
  back qui arbitre (le proxy Vite est déjà configuré avec un
  `timeout` 10 min).
- **Historique d'imports NMF par projet** : non exposé en B1-ingest
  (le CHANGELOG historique se limite au dernier rapport affiché).
  À ajouter si un besoin produit se présente.
- **Annulation granulaire** : le signal d'abort annule l'ensemble
  de l'envoi XHR, pas un seul fichier. Les fichiers restés en
  `pending` au moment de l'erreur basculent `error` avec le message
  réseau — aucun fichier n'est laissé en limbo.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
scripts/g1_build.sh         # lint + tsc + build (couvre les nouveaux fichiers B1-ingest)
scripts/g2_smoke_api.sh     # smoke bout-en-bout, inclut /projects (POST) + /projects/{id}/nmf (POST)
scripts/g5_diff_scope.sh    # périmètre : src/lib/api/* + features/projects + mocks/projects + routes projets + package.json
```

## 1.2.0 (minor) — bc4-front 2026-10-15 — Écran de référence cellulaire (B1-réf)

### Ajouté

- Nouvel onglet « Référence cellulaire » dans Paramètres
  (`/settings/cellular-reference`) : sélecteur de fichier CSV →
  `POST /reference/cell/upload` en multipart. L'upload XHR
  expose une barre de progression continue (loaded / total /
  pourcentage), le bouton est désactivé pendant l'envoi, les erreurs
  réseau sont affichées explicitement, aucune troncature silencieuse.
- Affichage immédiat de l'`ImportReport` : lignes lues / chargées /
  rejetées, rejets par motif, cellules distinctes (ECI/NCI),
  répartition 4G/5G, état de fonctionnement.
- `bands_unmapped` **mis en évidence comme écart ouvert** quand il est
  non vide (alerte rouge, liste des bandes et comptes) — jamais
  masqué derrière un 0.
- Historique des imports sous le formulaire (`GET /reference/cell/imports`)
  et résumé base (`GET /reference/cell/summary`) regroupé par
  RAT / bande 3GPP / DOR / DR. `null` → affiché **« N/D »**, jamais 0.
- Adaptateur `src/lib/api/reference.ts` + Zod 1:1
  `src/lib/api/reference-schemas.ts` (ImportReport, ReferenceImportEntry,
  CellSummary). Mode `mock` renvoie un `ImportReport` canné pour que
  l'écran vive sans backend. En mode `api`, chaque réponse est validée
  par son schéma Zod ; une forme non conforme lève immédiatement.
- Smoke test (`scripts/smoke_api.ts`) étendu aux routes
  `/reference/cell/imports` et `/reference/cell/summary`.

### Écarts ouverts

- Pas de résumé serveur par `cell_class` ni par `coverage` en B1-réf
  (ces colonnes sont stockées mais pas regroupées côté API). À ajouter
  si un besoin produit se présente.
- L'écran reste dans l'onglet « Paramètres » : la mutualisation avec
  un onglet « Référence » dédié hors Paramètres est reportée.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
scripts/g1_build.sh         # lint + tsc + build (couvre les nouveaux fichiers)
scripts/g2_smoke_api.sh     # smoke bout-en-bout, inclut /reference/cell/*
scripts/g5_diff_scope.sh    # périmètre : src/lib/api/* + page référence + layout tab
```

## 1.1.0 (minor) — bc4-front 2026-10-15 — Bascule front → API (client HTTP)

### Ajouté

- `src/lib/api/http.ts` : couche transport unique. Lit `VITE_BC4_API_BASE`
  et `VITE_BC4_DATA` depuis l'environnement Vite, parse chaque réponse
  via le schéma Zod existant, mappe les erreurs backend
  `{code, message}` sur la forme `ApiError` déjà attendue par la UI.
  Expose `apiFetch`, `apiOrMock`, `buildQuery`, `login`, `logout`,
  `getSession`, `setSession`, `ApiHttpError`, `ApiNotImplementedError`.
- Sélecteur de source `VITE_BC4_DATA = "api" | "mock"` (défaut `mock`).
  En mode `api`, chaque fonction d'adaptateur appelle le backend puis
  valide via Zod ; en cas de panne réseau, repli automatique sur mock
  avec un `console.warn` **bruyant** (jamais silencieux).
- Session HTTP : `/auth/login` stocke `{login, role, token}` en
  `localStorage` ; les headers `X-Actor-Login` / `X-Actor-Role` sont
  renvoyés sur chaque appel protégé. Pré-amorçage par
  `VITE_BC4_DEV_ACTOR=login:role` tant qu'il n'y a pas d'écran de
  login (écart déclaré).
- Scripts gardes `scripts/g1_build.sh`, `g2_smoke_api.sh`,
  `g3_zod_runtime.sh`, `g4_mock_fallback.sh`, `g5_diff_scope.sh` +
  `smoke_api.ts` qui rejoue tous les endpoints de la démo contre le
  backend réel et valide chaque réponse via Zod.
- `.env.example` documente `VITE_BC4_DATA`, `VITE_BC4_API_BASE`,
  `VITE_BC4_DEV_ACTOR`.

### Modifié

- `src/lib/api/client.ts`, `dictionary.ts`, `assistant.ts`, `settings.ts` :
  chaque fonction publique dispatche entre API et mock via
  `apiOrMock`, en préservant **strictement** sa signature et son type
  de retour. Les routes HTTP et query params sont dérivés du
  `/openapi.json` du backend (jamais devinés).
- Validation Zod systématique au runtime : une réponse non conforme à
  son schéma lève immédiatement, pas de rendu silencieux.

### Écarts ouverts

- **Mutations admin lourdes** (`createUser`, `patchUser`,
  `postGeoImport`, `createKpi`, `patchKpi`, `putAiConfig`,
  `testAiConnection`, `putAppearance`, `putOrganization`,
  `resetPassword`, `appendMessages`) : backend B0 renvoie 501 ; en
  mode `api` ces fonctions tombent silencieusement sur le mock local
  tant que B2 n'implémente pas la persistance serveur. Les GET sont
  servis par la DB.
- **Scénarios Assistant** : B0 backend renvoie un scénario neutre
  (`b0_sample_count`) ; les scénarios complets (`rrc_success`,
  `nr_bands`, `endc`, etc.) sont fournis par le mock quand
  `VITE_BC4_DATA=mock`. En mode `api`, l'assistant renvoie un
  résumé minimal issu de la DB.
- **Historique conversations** : backend renvoie `[]` (MOCK-ONLY côté
  schéma Zod). Le store `localStorage` reste la source d'historique
  jusqu'à ce qu'un backend conversationnel soit disponible.
- **Login** : backend B0 accepte n'importe quel mot de passe non vide
  pour un compte seedé actif (hash en base reporté à B2). Le front
  dispose d'une fonction `login(login, password)` prête à être
  câblée sur un écran de login dédié ; en attendant, un acteur par
  défaut peut être pré-amorcé via `VITE_BC4_DEV_ACTOR`.

### Gardes (à lancer à la main)

```
export VITE_BC4_API_BASE=http://localhost:8000
scripts/g1_build.sh         # lint src/lib/api + tsc + build vite
scripts/g2_smoke_api.sh     # smoke bout-en-bout, Zod runtime
scripts/g3_zod_runtime.sh   # G2 + test négatif (schéma faux doit lever)
scripts/g4_mock_fallback.sh # build mock + repli apiOrMock sur NETWORK_ERROR
scripts/g5_diff_scope.sh    # diff limité à src/lib/api + env + scripts
```

## 1.0.0 (major)

- Page Paramètres / Administration avec 7 sous-onglets à URL partageable : Utilisateurs, Géographie, Catalogue KPI, Configuration IA, Apparence, Organisation, À propos & Version.
- Matrice de permissions centralisée (Administrateur / Éditeur / Lecteur) appliquée aussi dans l'API mock ; rôle simulé pour la démonstration.
- Import géographique CSV/XLSX avec mapping de colonnes, validation (doublons, coordonnées, cohérence parent-enfant), rapport d'erreurs et référentiels versionnés.
- Catalogue KPI versionné : formule stockée en texte non exécutable, historique, duplication, archivage.
- Configuration IA sans stockage de secret, test de connexion explicitement simulé ; l'Assistant affiche « Service non activé » si l'IA est désactivée.
- Apparence : clair/sombre/système, densité, couleur principale avec contrôle de contraste ; thème d'organisation.
- Organisation : nom, logo, visibilité dans la barre supérieure et sur les exports CSV.
- Version affichée lue depuis package.json ; nouveautés lues depuis ce changelog.

## 0.2.0 (minor)

- Assistant IA standalone page: history (search, rename, delete, per-project storage), composer with stop/retry, structured response renderer (tables, bar/line/boxplot charts, maps), evidence labels, analysis panel with shared filters, report export.
- Mock POST /projects/{id}/assistant + mock-only history methods; 6 scenarios + empty/error/cancelled.
- Tests: src/test/assistant.test.ts (G2–G6).

## [0.1.0] — 2026-10-14 — CHANGE_TYPE: minor (initial feature release, bc4-front)

### Added

- C1 Dictionnaire RRC LTE + NR : explorateur de protocole (arbre ASN.1 dérivé des `path` retournés, recherche par contenu, clavier), cartes de paramètres, inspecteur (conversion 3GPP issue de `conversion_rule`), distribution, matrice opérateur/bande (CSV), carte GeoJSON.
- Adaptateur mock `src/lib/api/dictionary.ts` respectant les contrats §6 (validation Zod), fixtures déterministes `src/mocks/dictionary.ts`, projet LTE seul « Rennes LTE (sans NR) ».
- Gardes G2 (provenance), G3 (branche NR), G4 (conversion).

### Open gaps

- Filtres géographie hiérarchique (Plaque > DR > Département > Site) et période : seul le département est filtrable ; période unique affichée.
- Chargement/erreur de l'arbre partagés LTE/NR (un seul endpoint `dict/tree`) ; l'état vide est bien distinct par branche.
- Plan indoor : aucune ressource validée → « Plan indoor indisponible ».

## 1.112.0 — 2026-10-27

### Added

- The Signaling and Map RSRP layers draw a thin line from each positioned RSRP observation to its serving cell when the API provides an exact CHI-to-ECI reference match.
- RSRP popups identify the proven serving cell, site, and CHI sequence. Captures without that proof keep their measurement points without a fabricated line.

## 1.130.0 (minor) — certified procedures in KPI Analytics — 2026-11-01 (BC4)

- Merges the source-scoped procedure catalogue into the existing KPI tab
  without replacing canonical KPI definitions or changing Metrics/Parameters.
- Procedure leaves open only from their ⋮ menu and offer Graph, Table,
  geolocated Map when supported, procedure evidence and Signaling navigation.
- The procedure table preserves NMF time, anonymised session, capture/sequence,
  result, cause, RF cells, bearer/QoS/slice fields, evidence level and exact
  source-event references; unsupported leaves remain visibly unvalidated.
- Procedure maps render only real GPS evidence and link a selected marker to
  the original Signaling sequence; no position or RF value is fabricated.
- SemVer front: **MINOR 1.130.0**.
