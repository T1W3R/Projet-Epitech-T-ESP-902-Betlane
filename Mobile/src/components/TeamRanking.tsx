import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Modal,
  ActivityIndicator,
} from "react-native";
import { Image } from "expo-image";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import DraggableFlatList, {
  ScaleDecorator,
  RenderItemParams,
} from "react-native-draggable-flatlist";
import {
  Color,
  FontFamily,
  FontSize,
  Width,
  Height,
  Padding,
  Border,
} from "../../GlobalStyles";
import { Ionicons } from "@expo/vector-icons";
import {
  QualifyingDriver,
  getCountryFlag,
  Team,
  EMULATOR_TEST_RACE_ID,
} from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import {
  savePrediction,
  getPrediction,
  saveTeamPrediction,
} from "../services/predictionService";
import { getTeamRanking, saveTeamRanking } from "../services/rankingService";
import { getTeamLogoByTeamName } from "../utils/teamLogos";
import { DriverNumberBadge } from "../utils/driverNumberBadge";
import { useGetLiveRaceDataQuery } from "../services/f1Api";

export type BetCategory = {
  id: string;
  label: string;
  icon?: string;
  bets: BetType[];
};

export type BetType = {
  id: string;
  label: string;
  maxItems?: number;
  showTeams?: boolean;
};

const betCategories: BetCategory[] = [
  {
    id: "race",
    label: "Paris sur la course",
    bets: [
      { id: "gp-winner", label: "Gagnant du Grand Prix", maxItems: 1 },
      { id: "podium", label: "Podium (Top 3)", maxItems: 3 },
      { id: "top-6", label: "Top 6", maxItems: 6 },
      { id: "top-10", label: "Top 10", maxItems: 10 },
      { id: "fastest-lap", label: "Tour le plus rapide", maxItems: 1 },
      { id: "driver-duel", label: "Duel pilote vs pilote", maxItems: 2 },
      {
        id: "team-winner",
        label: "Écurie gagnante",
        maxItems: 1,
        showTeams: true,
      },
      {
        id: "double-podium",
        label: "Double podium d'une écurie",
        maxItems: 1,
        showTeams: true,
      },
      { id: "first-dnf", label: "Premier abandon", maxItems: 1 },
      { id: "safety-car", label: "Présence d'une Safety Car", maxItems: 0 },
      { id: "safety-car-count", label: "Nombre de Safety Cars", maxItems: 0 },
      { id: "dnf-count", label: "Nombre d'abandons", maxItems: 0 },
      { id: "last-place", label: "Pilote classé dernier", maxItems: 1 },
      { id: "gap-1-2", label: "Écart entre le 1er et le 2e", maxItems: 2 },
      {
        id: "laps-led",
        label: "Nombre de tours menés par un pilote",
        maxItems: 1,
      },
      {
        id: "winner-pitstops",
        label: "Nombre d'arrêts aux stands du vainqueur",
        maxItems: 0,
      },
      {
        id: "first-pitstop",
        label: "Premier pilote à effectuer un arrêt aux stands",
        maxItems: 1,
      },
      { id: "dotd", label: "Pilote du jour (Driver of the Day)", maxItems: 1 },
      {
        id: "pole-to-win",
        label: "Pilote qui gagne depuis la pole",
        maxItems: 1,
      },
      {
        id: "beat-teammate",
        label: "Pilote qui bat son coéquipier en course",
        maxItems: 1,
      },
      {
        id: "team-points",
        label: "Écurie avec le plus de points sur le week-end",
        maxItems: 1,
        showTeams: true,
      },
      {
        id: "total-laps",
        label: "Nombre total de tours effectués par tous les pilotes",
        maxItems: 0,
      },
    ],
  },
  {
    id: "qualifying",
    label: "Paris sur les qualifications",
    bets: [
      { id: "pole", label: "Pole position", maxItems: 1 },
      {
        id: "qualify-beat-teammate",
        label: "Pilote qui bat son coéquipier en qualifs",
        maxItems: 1,
      },
    ],
  },
  {
    id: "sprint",
    label: "Paris sur le Sprint",
    bets: [
      { id: "sprint-winner", label: "Vainqueur du Sprint", maxItems: 1 },
      {
        id: "weekend-points",
        label:
          "Pilote qui marque le plus de points sur le week-end (Sprint + GP)",
        maxItems: 1,
      },
    ],
  },
  {
    id: "season",
    label: "Paris saisonniers",
    bets: [
      {
        id: "driver-champion",
        label: "Champion du monde pilotes",
        maxItems: 1,
      },
      {
        id: "constructor-champion",
        label: "Champion du monde constructeurs",
        maxItems: 1,
        showTeams: true,
      },
    ],
  },
  {
    id: "fun",
    label: "Paris fun / bonus",
    bets: [
      { id: "exact-top3", label: "Classement exact du top 3", maxItems: 3 },
      { id: "penalties", label: "Nombre de pénalités", maxItems: 0 },
    ],
  },
];

export type TeamRankingProps = {
  drivers: QualifyingDriver[];
  allDrivers?: QualifyingDriver[];
  teamId: string;
  /** Écuries F1 pour l'affichage (couleurs, etc.). Par défaut depuis useF1SeasonData. */
  teams?: Team[];
};

const TeamRanking: React.FC<TeamRankingProps> = ({
  drivers,
  allDrivers,
  teamId,
  teams: teamsProp,
}) => {
  const [selectedCategory, setSelectedCategory] =
    React.useState<string>("race");
  const [selectedBet, setSelectedBet] = React.useState<string>("gp-winner");
  const [rankedDrivers, setRankedDrivers] = React.useState<QualifyingDriver[]>([
    ...drivers,
  ]);
  const [savedRankings, setSavedRankings] = React.useState<
    Record<string, QualifyingDriver[]>
  >({});
  const [saveStatus, setSaveStatus] = React.useState<
    "idle" | "saving" | "saved" | "error"
  >("idle");
  const [saveErrorMessage, setSaveErrorMessage] = React.useState<string | null>(null);
  /** Type de pari choisi : un seul à la fois (Vainqueur, Top 3, ou Top 10) */
  const [marketTypeOverride, setMarketTypeOverride] = React.useState<
    "winner" | "podium" | "top10"
  >("winner");
  const [oddsByDriver, setOddsByDriver] = React.useState<
    Record<string, number>
  >({});
  const [selectionModalVisible, setSelectionModalVisible] =
    React.useState(false);
  const [modalSelectionIds, setModalSelectionIds] = React.useState<Set<string>>(
    new Set(),
  );
  const [rankingLoading, setRankingLoading] = React.useState(true);

  const getCurrentBetKey = () => {
    return `${selectedCategory}-${selectedBet}-${nextStage ?? "race"}`;
  };

  React.useEffect(() => {
    const category = betCategories.find((cat) => cat.id === selectedCategory);
    if (category && category.bets.length > 0) {
      setSelectedBet(category.bets[0].id);
    }
  }, [selectedCategory]);

  React.useEffect(() => {
    if (marketTypeOverride === "winner") setSelectedBet("gp-winner");
    else if (marketTypeOverride === "podium") setSelectedBet("podium");
    else if (marketTypeOverride === "top10") setSelectedBet("top-10");
  }, [marketTypeOverride]);

  /** Pour podium, top-6, top-10, etc., on a besoin de tous les pilotes (allDrivers).
   * Pour vainqueur ou paris d'équipe, drivers (pilotes de l'équipe) suffit. */
  const driverPoolForBet = React.useMemo(() => {
    const bet = betCategories
      .flatMap((c) => c.bets)
      .find((b) => b.id === selectedBet);
    const needsAllDrivers =
      bet?.maxItems !== undefined &&
      bet.maxItems > 2 &&
      !bet?.showTeams &&
      (allDrivers?.length ?? 0) > (drivers?.length ?? 0);
    return needsAllDrivers ? allDrivers || drivers : drivers || allDrivers;
  }, [selectedBet, drivers, allDrivers]);

  React.useEffect(() => {
    const betKey = getCurrentBetKey();
    const category = betCategories.find((cat) => cat.id === selectedCategory);
    const bet = category?.bets.find((b) => b.id === selectedBet);
    const pool = driverPoolForBet;

    if (savedRankings[betKey]) {
      let saved = [...savedRankings[betKey]];
      if (bet?.maxItems && bet.maxItems > 0) {
        saved = saved.slice(0, bet.maxItems);
      }
      setRankedDrivers(saved);
    } else {
      let initial = [...pool];
      if (bet?.maxItems && bet.maxItems > 0) {
        initial = initial.slice(0, bet.maxItems);
      }
      setRankedDrivers(initial);
    }
  }, [selectedCategory, selectedBet, driverPoolForBet, savedRankings]);


  const { getNextBettableRace, getNextStage, STAGE_LABELS, teams: hookTeams } =
    useF1SeasonData();

  /** Tick périodique pour réévaluer si l'étape de pari a démarré sans recharger l'app. */
  const [nowTick, setNowTick] = React.useState(() => Date.now());
  React.useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const nextRace = React.useMemo(
    () => getNextBettableRace(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getNextBettableRace, nowTick]
  );
  const nextStage = React.useMemo(
    () => getNextStage(nextRace),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nextRace, nowTick]
  );

  /** Si une course est en direct (émulateur ou API live), on verrouille les paris
   *  sur cette course même si le calendrier dit le contraire. */
  const { data: liveRaceData } = useGetLiveRaceDataQuery(undefined, {
    refetchOnMountOrArgChange: false,
    pollingInterval: 30_000,
  });
  const liveLockedRaceIds = React.useMemo(() => {
    const ids = new Set<string>();
    const status = liveRaceData?.race?.status;
    const id = liveRaceData?.race?.id;
    if (id && status === "live") {
      ids.add(id);
      if (id === "emulator-race") ids.add("emulator-test");
      if (id === "emulator-test") ids.add("emulator-race");
    }
    return ids;
  }, [liveRaceData]);
  const isCurrentRaceLive = liveLockedRaceIds.has(nextRace.id);

  /** Cas particulier émulateur : le calendrier est fictif (start = now+1h figé
   *  au montage), donc `nextStage` peut devenir null avant que l'utilisateur
   *  n'ait appuyé sur "Start" côté émulateur. On se fie uniquement au statut
   *  renvoyé par /api/live-race pour autoriser / bloquer les paris. */
  const isEmulatorRace = nextRace.id === EMULATOR_TEST_RACE_ID;
  const emulatorStatus = liveRaceData?.race?.status;
  const canBet = isEmulatorRace
    ? emulatorStatus !== "live" && emulatorStatus !== "finished"
    : nextStage !== null && !isCurrentRaceLive;
  const teams = teamsProp ?? hookTeams ?? [];

  /** Mappe le type de pari côté BDD vers l'id du bouton UI correspondant. */
  const predTypeToBetId = (t: "winner" | "podium" | "top10"): string =>
    t === "winner" ? "gp-winner" : t === "podium" ? "podium" : "top-10";

  const currentCategory = betCategories.find(
    (cat) => cat.id === selectedCategory,
  );
  const currentBet = currentCategory?.bets.find(
    (bet) => bet.id === selectedBet,
  );

  const typeForCurrent = React.useMemo((): "winner" | "podium" | "top10" | null => {
    if (marketTypeOverride) return marketTypeOverride;
    if (selectedBet === "gp-winner") return "winner" as const;
    if (selectedBet === "podium") return "podium" as const;
    if (selectedBet === "top-10") return "top10" as const;
    return null;
  }, [marketTypeOverride, selectedBet]);

  /** Debounce / sérialisation des sauvegardes automatiques. Chaque appel à
   *  `autoSave` remplace l'appel précédent s'il n'a pas encore démarré côté
   *  réseau, afin d'éviter une rafale de POST pendant un drag and drop. */
  const autoSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const autoSaveSeqRef = React.useRef(0);

  /** Sauvegarde automatique du pari courant :
   *  - classement d'équipe (`saveTeamRanking`) pour toute catégorie,
   *  - prédiction utilisateur (`savePrediction`) et prédiction d'équipe
   *    (`saveTeamPrediction`) pour les types winner / podium / top10. */
  const autoSave = React.useCallback(
    (ordered: QualifyingDriver[]) => {
      if (!canBet || !teamId) return;
      const maxItems = currentBet?.maxItems ?? 0;
      const toPick = maxItems > 0 ? ordered.slice(0, maxItems) : ordered;
      const selectionIds = toPick.map((d) => d.id);
      if (selectionIds.length === 0) return;
      const betKey = `${selectedCategory}-${selectedBet}-${nextStage ?? "race"}`;
      setSavedRankings((prev) => ({ ...prev, [betKey]: [...toPick] }));
      setSaveStatus("saving");
      setSaveErrorMessage(null);

      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
      const mySeq = ++autoSaveSeqRef.current;
      autoSaveTimerRef.current = setTimeout(() => {
        const type = typeForCurrent;
        const tasks: Promise<unknown>[] = [
          saveTeamRanking(teamId, betKey, selectionIds),
        ];
        if (type && nextStage) {
          tasks.push(
            savePrediction(teamId, nextRace.id, nextStage, type, selectionIds),
          );
          if (type === "winner" || type === "podium" || type === "top10") {
            tasks.push(
              saveTeamPrediction(
                teamId,
                nextRace.id,
                nextStage,
                type,
                selectionIds,
              ),
            );
          }
        }
        Promise.all(tasks)
          .then(() => {
            if (mySeq !== autoSaveSeqRef.current) return;
            setSaveStatus("saved");
          })
          .catch((e) => {
            if (mySeq !== autoSaveSeqRef.current) return;
            setSaveErrorMessage(
              e instanceof Error ? e.message : "Erreur d'enregistrement",
            );
            setSaveStatus("error");
          });
      }, 350);
    },
    [
      canBet,
      teamId,
      selectedCategory,
      selectedBet,
      currentBet?.maxItems,
      typeForCurrent,
      nextRace.id,
      nextStage,
    ],
  );

  React.useEffect(() => {
    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, []);

  React.useEffect(() => {
    const betKey = getCurrentBetKey();
    const type = typeForCurrent;
    let active = true;
    if (!teamId) {
      setRankingLoading(false);
      return;
    }
    if (type !== "winner" && type !== "podium" && type !== "top10") {
      setRankingLoading(true);
    }
    /** Pour winner/podium/top10, c'est la prédiction utilisateur (effet dédié)
     *  qui fait foi ; on évite d'écraser `savedRankings[betKey]` avec le
     *  classement d'équipe qui, lui, est partagé. */
    const isUserBet =
      type === "winner" || type === "podium" || type === "top10";
    if (isUserBet) {
      return () => {
        active = false;
      };
    }
    getTeamRanking(teamId, betKey).then((ids) => {
      if (!active) return;
      setRankingLoading(false);
      if (!ids) return;
      const pool = allDrivers || drivers;
      const mapped = ids
        .map((id) => pool.find((d) => d.id === id))
        .filter(Boolean) as QualifyingDriver[];
      if (mapped.length > 0) {
        setSavedRankings((prev) => ({ ...prev, [betKey]: mapped }));
        setRankedDrivers(mapped);
      }
    });
    return () => {
      active = false;
    };
  }, [teamId, selectedCategory, selectedBet, nextStage, typeForCurrent, allDrivers, drivers]);

  /** Dernière prédiction utilisateur chargée depuis l'API (brute, sans mapping vers le pool). */
  const [loadedUserPrediction, setLoadedUserPrediction] = React.useState<{
    type: "winner" | "podium" | "top10";
    selections: string[];
    stage: string;
  } | null>(null);

  /** Effet de chargement : tire la prédiction utilisateur UNE FOIS par (team, race, stage)
   *  pour ne pas écraser un changement de pari effectué manuellement lorsque le
   *  pool de pilotes (`drivers`/`allDrivers`) est rafraîchi par RTK Query. */
  React.useEffect(() => {
    let active = true;
    if (!teamId) {
      setRankingLoading(false);
      setLoadedUserPrediction(null);
      return;
    }
    setRankingLoading(true);
    (async () => {
      try {
        const stage = nextStage ?? "race";
        const pred = await getPrediction(teamId, nextRace.id, stage);
        if (!active) return;
        if (pred) {
          const t = pred.type as "winner" | "podium" | "top10";
          if (t === "winner" || t === "podium" || t === "top10") {
            setMarketTypeOverride(t);
            setLoadedUserPrediction({
              type: t,
              selections: pred.selections || [],
              stage,
            });
          } else {
            setLoadedUserPrediction(null);
          }
          const odds = (pred as any).odds || {};
          setOddsByDriver(odds as Record<string, number>);
        } else {
          setLoadedUserPrediction(null);
          setOddsByDriver({});
        }
      } finally {
        if (active) setRankingLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [nextRace.id, nextStage, teamId]);

  /** Mappe la prédiction chargée vers `savedRankings[betKey]` dès que le pool
   *  de pilotes est disponible. Cet effet peut re-tourner si les pilotes
   *  arrivent plus tard (RTK Query) sans déclencher de re-fetch inutile. */
  React.useEffect(() => {
    if (!loadedUserPrediction) return;
    const pool = allDrivers || drivers;
    if (!pool || pool.length === 0) return;
    const mapped = loadedUserPrediction.selections
      .map((id) => pool.find((d) => d.id === id))
      .filter(Boolean) as QualifyingDriver[];
    if (mapped.length === 0) return;
    const betKey = `race-${predTypeToBetId(loadedUserPrediction.type)}-${loadedUserPrediction.stage}`;
    setSavedRankings((prev) => {
      const existing = prev[betKey];
      if (existing && existing.map((d) => d.id).join(",") === mapped.map((d) => d.id).join(",")) {
        return prev;
      }
      return { ...prev, [betKey]: mapped };
    });
  }, [loadedUserPrediction, allDrivers, drivers]);

  const isSingleSelection =
    currentBet?.maxItems === 1 && !currentBet?.showTeams;
  const isMultipleSelection =
    currentBet?.maxItems !== undefined &&
    currentBet.maxItems > 1 &&
    !currentBet?.showTeams;

  const selectedDriverId = React.useMemo(() => {
    if (isSingleSelection && rankedDrivers.length > 0) {
      return rankedDrivers[0].id;
    }
    return null;
  }, [isSingleSelection, rankedDrivers]);

  const displayItems = React.useMemo(() => {
    if (!currentBet) return rankedDrivers;

    if (currentBet.showTeams) {
      const uniqueTeams = new Map<
        string,
        { id: string; name: string; color: string }
      >();
      drivers.forEach((driver) => {
        if (!uniqueTeams.has(driver.teamId)) {
          const team = teams.find((t) => t.id === driver.teamId);
          uniqueTeams.set(driver.teamId, {
            id: driver.teamId,
            name: driver.teamName,
            color: team?.color || "",
          });
        }
      });
      const teams = Array.from(uniqueTeams.values());

      const teamDrivers = teams.map((team) => ({
        id: `team-${team.id}`,
        fullName: team.name,
        country: "",
        countryCode: "",
        session: "Q3" as const,
        teamId: team.id,
        teamName: team.name,
        teamColor: team.color,
      }));

      if (currentBet.maxItems !== undefined && currentBet.maxItems > 0) {
        return teamDrivers.slice(0, currentBet.maxItems);
      }
      return teamDrivers;
    }

    if (currentBet.maxItems === 0) {
      return [];
    }

    if (isSingleSelection) {
      return allDrivers || drivers;
    }

    return rankedDrivers;
  }, [currentBet, rankedDrivers, drivers, isSingleSelection, allDrivers]);

  const selectedDrivers = React.useMemo(() => {
    if (!isMultipleSelection || !currentBet?.maxItems) return [];
    return rankedDrivers.slice(0, currentBet.maxItems);
  }, [isMultipleSelection, currentBet?.maxItems, rankedDrivers]);

  const allDriversPool = React.useMemo(
    () => driverPoolForBet || allDrivers || drivers,
    [driverPoolForBet, allDrivers, drivers],
  );

  const openSelectionModal = React.useCallback(() => {
    setModalSelectionIds(new Set(selectedDrivers.map((d) => d.id)));
    setSelectionModalVisible(true);
  }, [selectedDrivers]);

  const confirmSelectionModal = React.useCallback(() => {
    const maxItems = currentBet?.maxItems ?? 0;
    const pool = allDriversPool;
    const ordered = selectedDrivers.filter((d) => modalSelectionIds.has(d.id));
    const toAdd = pool.filter(
      (d) => modalSelectionIds.has(d.id) && !ordered.some((o) => o.id === d.id),
    );
    const next = [...ordered, ...toAdd].slice(0, maxItems);
    const unselected = pool.filter((d) => !next.some((o) => o.id === d.id));
    const nextRanked = [...next, ...unselected];
    setRankedDrivers(nextRanked);
    setSelectionModalVisible(false);
    autoSave(nextRanked);
  }, [
    modalSelectionIds,
    selectedDrivers,
    allDriversPool,
    currentBet?.maxItems,
    autoSave,
  ]);

  const toggleModalSelection = React.useCallback(
    (driverId: string) => {
      const maxItems = currentBet?.maxItems ?? 0;
      setModalSelectionIds((prev) => {
        const next = new Set(prev);
        if (next.has(driverId)) {
          next.delete(driverId);
        } else if (next.size < maxItems) {
          next.add(driverId);
        }
        return next;
      });
    },
    [currentBet?.maxItems],
  );

  const handleDriverSelect = (driverId: string) => {
    if (!isSingleSelection) return;
    const availableDrivers = allDrivers || drivers;
    const selectedDriver = availableDrivers.find((d) => d.id === driverId);
    if (!selectedDriver) return;
    const nextRanked = [selectedDriver];
    setRankedDrivers(nextRanked);
    autoSave(nextRanked);
  };

  const renderSelectedDriverRow = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<QualifyingDriver>) => {
    const index = getIndex?.() ?? 0;
    const teamLogoSource = getTeamLogoByTeamName(item.teamName);
    return (
      <ScaleDecorator>
        <Pressable
          style={[
            styles.driverRow,
            styles.driverRowSelected,
            isActive && styles.driverRowDragging,
          ]}
          onLongPress={drag}
          delayLongPress={100}
          disabled={isActive}
        >
          <View style={styles.driverContent}>
            <View style={styles.positionContainer}>
              <Text style={styles.positionText}>
                {index < 3 ? ["🥇", "🥈", "🥉"][index] : index + 1}
              </Text>
            </View>
            <View style={styles.sessionBadge}>
              {teamLogoSource ? (
                <Image
                  style={styles.teamLogo}
                  contentFit="contain"
                  source={teamLogoSource}
                />
              ) : (
                <Text style={styles.sessionText}>{item.teamName}</Text>
              )}
            </View>
            <Text style={styles.flagEmoji}>{getCountryFlag(item.country)}</Text>
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>{item.fullName}</Text>
              <Text style={styles.teamName}>{item.teamName}</Text>
              {oddsByDriver[item.id] !== undefined && (
                <Text style={styles.oddsText}>{`@ ${Number(
                  oddsByDriver[item.id],
                ).toFixed(2)}`}</Text>
              )}
            </View>
          </View>
          <View style={styles.dragHandle}>
            <Ionicons
              name="reorder-three-outline"
              size={24}
              color={Color.colorGray500}
            />
          </View>
        </Pressable>
      </ScaleDecorator>
    );
  };

  const renderDriverRow = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<QualifyingDriver>) => {
    const index = getIndex?.() ?? 0;
    const teamLogoSource = getTeamLogoByTeamName(item.teamName);
    return (
      <ScaleDecorator>
        <Pressable
          style={[styles.driverRow, isActive && styles.driverRowDragging]}
          onLongPress={drag}
          delayLongPress={100}
          disabled={isActive}
        >
          <View style={styles.driverContent}>
            <View style={styles.positionContainer}>
              <Text style={styles.positionText}>
                {index < 3 ? ["🥇", "🥈", "🥉"][index] : index + 1}
              </Text>
            </View>
            {currentBet?.showTeams ? (
              <View
                style={[
                  styles.teamColorBadge,
                  {
                    backgroundColor:
                      (item as any).teamColor || Color.colorGray400,
                  },
                ]}
              />
            ) : (
              <>
                <View style={styles.sessionBadge}>
                  {teamLogoSource ? (
                    <Image
                      style={styles.teamLogo}
                      contentFit="contain"
                      source={teamLogoSource}
                    />
                  ) : (
                    <Text style={styles.sessionText}>{item.teamName}</Text>
                  )}
                </View>
                <Text style={styles.flagEmoji}>
                  {getCountryFlag(item.country)}
                </Text>
              </>
            )}
            <View style={styles.driverInfo}>
              <Text style={styles.driverName}>
                {currentBet?.showTeams ? item.teamName : item.fullName}
              </Text>
              {!currentBet?.showTeams && (
                <Text style={styles.teamName}>{item.teamName}</Text>
              )}
              {!currentBet?.showTeams &&
                oddsByDriver[item.id] !== undefined && (
                  <Text style={styles.oddsText}>{`@ ${Number(
                    oddsByDriver[item.id],
                  ).toFixed(2)}`}</Text>
                )}
            </View>
          </View>
          <View style={styles.dragHandle}>
            <Ionicons
              name="reorder-three-outline"
              size={24}
              color={Color.colorGray500}
            />
          </View>
        </Pressable>
      </ScaleDecorator>
    );
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Classement : {nextRace.name}</Text>
        <Text style={styles.subtitle}>
          {nextStage
            ? `Pari sur la prochaine étape : ${STAGE_LABELS[nextStage]}`
            : "Plus de paris disponibles pour ce weekend"}
        </Text>
      </View>

      {currentCategory?.id === "race" && canBet && (
        <View>
          <View style={styles.marketChipsRow}>
            <Pressable
              style={[
                styles.marketChip,
                marketTypeOverride === "winner" && styles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("winner")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  marketTypeOverride === "winner" &&
                    styles.marketChipTextActive,
                ]}
              >
                Vainqueur
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.marketChip,
                marketTypeOverride === "podium" && styles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("podium")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  marketTypeOverride === "podium" &&
                    styles.marketChipTextActive,
                ]}
              >
                Top 3
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.marketChip,
                marketTypeOverride === "top10" && styles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("top10")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  marketTypeOverride === "top10" && styles.marketChipTextActive,
                ]}
              >
                Top 10
              </Text>
            </Pressable>
          </View>
          {currentBet?.maxItems ? (
            <View style={styles.counterRow}>
              <Text style={styles.counterText}>
                {`Sélectionnés: ${Math.min(
                  rankedDrivers.length,
                  currentBet.maxItems,
                )} / ${currentBet.maxItems}`}
              </Text>
              {isMultipleSelection && (
                <Text
                  style={[styles.counterText, { fontSize: 11, opacity: 0.8 }]}
                >
                  Glisse pour classer
                </Text>
              )}
            </View>
          ) : null}
        </View>
      )}
      {!canBet ? (
        <View style={styles.closedBetsFull}>
          <Ionicons name="lock-closed" size={48} color={Color.colorGray500} />
          <Text style={styles.closedBetsFullText}>
            {isCurrentRaceLive
              ? "La course est en direct, paris verrouillés"
              : "Les paris sont fermés pour ce weekend"}
          </Text>
          <Text style={styles.closedBetsFullSubtext}>
            {isCurrentRaceLive
              ? "Tes paris sont figés jusqu'à la fin de la course"
              : "Reviens pour parier sur le prochain Grand Prix"}
          </Text>
        </View>
      ) : rankingLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Color.colorGold} />
          <Text style={styles.loadingText}>Chargement du classement...</Text>
        </View>
      ) : displayItems.length > 0 || isMultipleSelection ? (
        <>
          <View style={styles.autoSaveIndicator}>
            {saveStatus === "saving" ? (
              <>
                <ActivityIndicator size="small" color={Color.colorGray500} />
                <Text style={styles.autoSaveText}>Enregistrement…</Text>
              </>
            ) : saveStatus === "saved" ? (
              <>
                <Ionicons name="checkmark-circle" size={16} color="#10b981" />
                <Text style={[styles.autoSaveText, { color: "#10b981" }]}>
                  Pari enregistré automatiquement
                </Text>
              </>
            ) : saveStatus === "error" ? (
              <>
                <Ionicons name="warning" size={16} color="#ef4444" />
                <Text style={[styles.autoSaveText, { color: "#ef4444" }]}>
                  {saveErrorMessage || "Erreur d'enregistrement"}
                </Text>
              </>
            ) : (
              <Text style={[styles.autoSaveText, { opacity: 0.6 }]}>
                Tes changements sont enregistrés automatiquement
              </Text>
            )}
          </View>
          {(
        isSingleSelection ? (
          <ScrollView
            style={styles.selectionScrollView}
            contentContainerStyle={styles.driversScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {displayItems.map((item, index) => {
              const isSelected = selectedDriverId === item.id;
              const teamLogoSource = getTeamLogoByTeamName(item.teamName);
              const teamColor = teams.find(
                (t: Team) => t.id === item.teamId,
              )?.color;
              const driverNum =
                "number" in item && item.number != null
                  ? item.number
                  : index + 1;
              return (
                <Pressable
                  key={item.id}
                  style={[
                    styles.driverRow,
                    isSelected && styles.driverRowSelected,
                  ]}
                  onPress={() => handleDriverSelect(item.id)}
                >
                  <View style={styles.driverContent}>
                    <DriverNumberBadge
                      number={driverNum}
                      teamColor={teamColor}
                    />
                    <View style={styles.sessionBadge}>
                      {teamLogoSource ? (
                        <Image
                          style={styles.teamLogo}
                          contentFit="contain"
                          source={teamLogoSource}
                        />
                      ) : (
                        <Text style={styles.sessionText}>{item.teamName}</Text>
                      )}
                    </View>
                    <Text style={styles.flagEmoji}>
                      {getCountryFlag(item.country)}
                    </Text>
                    <View style={styles.driverInfo}>
                      <Text style={styles.driverName}>{item.fullName}</Text>
                      <Text style={styles.teamName}>{item.teamName}</Text>
                    </View>
                  </View>
                  <View style={styles.selectIndicator}>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={Color.colorGold}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : isMultipleSelection ? (
          <View style={styles.multiSelectContainer}>
            <Pressable style={styles.selectButton} onPress={openSelectionModal}>
              <Ionicons
                name="people-outline"
                size={20}
                color={Color.colorGray100}
              />
              <Text style={styles.selectButtonText}>
                {selectedDrivers.length > 0
                  ? `Modifier la sélection (${selectedDrivers.length} / ${currentBet?.maxItems})`
                  : `Sélectionner ${currentBet?.maxItems} pilotes`}
              </Text>
            </Pressable>
            {selectedDrivers.length > 0 ? (
              <DraggableFlatList
                data={selectedDrivers}
                onDragEnd={({ data }) => {
                  const unselected = rankedDrivers.slice(
                    currentBet?.maxItems ?? 0,
                  );
                  const nextRanked = [...data, ...unselected];
                  setRankedDrivers(nextRanked);
                  autoSave(nextRanked);
                }}
                keyExtractor={(item) => item.id}
                renderItem={renderSelectedDriverRow}
                contentContainerStyle={styles.driversScrollContent}
                showsVerticalScrollIndicator={false}
                activationDistance={10}
              />
            ) : (
              <View style={styles.emptySelectionHint}>
                <Text style={styles.emptySelectionText}>
                  Appuie sur le bouton pour choisir tes {currentBet?.maxItems}{" "}
                  pilotes
                </Text>
              </View>
            )}
            <Modal
              visible={selectionModalVisible}
              animationType="slide"
              transparent
              onRequestClose={() => setSelectionModalVisible(false)}
            >
              <View style={styles.modalOverlay}>
                <View style={styles.modalContent}>
                  <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>
                      Sélectionne {currentBet?.maxItems} pilotes
                    </Text>
                    <Text style={styles.modalCount}>
                      {modalSelectionIds.size} / {currentBet?.maxItems}
                    </Text>
                    <Pressable
                      onPress={() => setSelectionModalVisible(false)}
                      style={styles.modalCloseButton}
                    >
                      <Ionicons
                        name="close"
                        size={24}
                        color={Color.colorWhite}
                      />
                    </Pressable>
                  </View>
                  <ScrollView
                    style={styles.modalScroll}
                    contentContainerStyle={styles.modalScrollContent}
                    showsVerticalScrollIndicator={false}
                  >
                    {allDriversPool.map((item) => {
                      const isSelected = modalSelectionIds.has(item.id);
                      const teamLogoSource = getTeamLogoByTeamName(
                        item.teamName,
                      );
                      const teamColor = teams.find(
                        (t: Team) => t.id === item.teamId,
                      )?.color;
                      const driverNum =
                        "number" in item && item.number != null
                          ? item.number
                          : null;
                      const canSelect =
                        isSelected ||
                        modalSelectionIds.size < (currentBet?.maxItems ?? 0);
                      return (
                        <Pressable
                          key={item.id}
                          style={[
                            styles.driverRow,
                            isSelected && styles.driverRowSelected,
                            !canSelect && styles.driverRowDisabled,
                          ]}
                          onPress={() =>
                            canSelect && toggleModalSelection(item.id)
                          }
                          disabled={!canSelect}
                        >
                          <View style={styles.driverContent}>
                            {driverNum != null ? (
                              <DriverNumberBadge
                                number={driverNum}
                                teamColor={teamColor}
                              />
                            ) : (
                              <View style={styles.sessionBadge}>
                                {teamLogoSource ? (
                                  <Image
                                    style={styles.teamLogo}
                                    contentFit="contain"
                                    source={teamLogoSource}
                                  />
                                ) : (
                                  <Text style={styles.sessionText}>
                                    {item.teamName}
                                  </Text>
                                )}
                              </View>
                            )}
                            <Text style={styles.flagEmoji}>
                              {getCountryFlag(item.country)}
                            </Text>
                            <View style={styles.driverInfo}>
                              <Text style={styles.driverName}>
                                {item.fullName}
                              </Text>
                              <Text style={styles.teamName}>
                                {item.teamName}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.selectIndicator}>
                            {isSelected && (
                              <Ionicons
                                name="checkmark-circle"
                                size={24}
                                color={Color.colorGold}
                              />
                            )}
                          </View>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  <Pressable
                    style={[
                      styles.confirmButton,
                      modalSelectionIds.size !== (currentBet?.maxItems ?? 0) &&
                        styles.confirmButtonDisabled,
                    ]}
                    onPress={confirmSelectionModal}
                    disabled={
                      modalSelectionIds.size !== (currentBet?.maxItems ?? 0)
                    }
                  >
                    <Text style={styles.confirmButtonText}>Valider</Text>
                  </Pressable>
                </View>
              </View>
            </Modal>
          </View>
        ) : (
          <DraggableFlatList
            data={displayItems}
            onDragEnd={({ data }) => {
              let nextRanked: QualifyingDriver[];
              if (currentBet?.showTeams) {
                const teamOrder = data.map((item) => item.teamId);
                const allDriversByTeam = new Map<string, QualifyingDriver[]>();
                drivers.forEach((driver) => {
                  if (!allDriversByTeam.has(driver.teamId)) {
                    allDriversByTeam.set(driver.teamId, []);
                  }
                  allDriversByTeam.get(driver.teamId)!.push(driver);
                });
                nextRanked = [];
                teamOrder.forEach((teamId) => {
                  const teamDrivers = allDriversByTeam.get(teamId) || [];
                  nextRanked.push(...teamDrivers);
                });
              } else if (currentBet?.maxItems && currentBet.maxItems > 0) {
                const remaining = rankedDrivers.slice(data.length);
                nextRanked = [...data, ...remaining];
              } else {
                nextRanked = data;
              }
              setRankedDrivers(nextRanked);
              autoSave(nextRanked);
            }}
            keyExtractor={(item) => item.id}
            renderItem={renderDriverRow}
            contentContainerStyle={styles.driversScrollContent}
            showsVerticalScrollIndicator={false}
            activationDistance={10}
          />
        )
          )}
        </>
      ) : (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>
            Ce pari ne nécessite pas de classement
          </Text>
        </View>
      )}
    </GestureHandlerRootView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: "100%",
    backgroundColor: Color.colorGray100,
  },
  header: {
    paddingHorizontal: Padding.padding_16,
    paddingTop: Padding.padding_16,
    paddingBottom: Padding.padding_8,
    fontSize: 26,
  },
  title: {
    fontSize: FontSize.fs_24,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
  },
  subtitle: {
    marginTop: 4,
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
  },
  categoriesScrollView: {
    maxHeight: 70,
    marginBottom: Padding.padding_12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.3)",
  },
  categoriesScrollContent: {
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_10,
    gap: Padding.padding_12,
  },
  categorySelector: {
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
    marginRight: Padding.padding_12,
    minWidth: 120,
    alignItems: "center",
  },
  categorySelectorActive: {
    backgroundColor: Color.colorGray300,
    borderColor: Color.colorGold,
    borderWidth: 2,
    shadowColor: Color.colorGold,
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  categorySelectorText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    fontWeight: "400",
    textAlign: "center",
  },
  categorySelectorTextActive: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
  betsScrollView: {
    maxHeight: 70,
    marginBottom: Padding.padding_12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.3)",
  },
  betsScrollContent: {
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_10,
    gap: Padding.padding_8,
  },
  betSelectorContainer: {
    position: "relative",
    marginRight: Padding.padding_8,
  },
  betSelector: {
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_8,
    borderRadius: Border.br_20,
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  betSelectorActive: {
    backgroundColor: Color.colorGray300,
    borderColor: Color.colorGold,
    borderWidth: 2,
  },
  betSelectorText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    fontWeight: "400",
  },
  betSelectorTextActive: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
  savedIndicator: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: Color.colorGray100,
    borderRadius: 10,
  },
  saveButtonContainer: {
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
    marginBottom: Padding.padding_8,
  },
  saveButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Color.colorGold,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    gap: Padding.padding_8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  saveButtonText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
    color: Color.colorGray100,
  },
  marketChipsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    paddingHorizontal: Padding.padding_16,
    paddingBottom: Padding.padding_8,
  },
  marketChip: {
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_8,
    borderRadius: Border.br_20,
    backgroundColor: Color.colorGray200,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  marketChipActive: {
    backgroundColor: Color.colorGray300,
    borderColor: Color.colorGold,
    borderWidth: 2,
  },
  marketChipText: {
    color: Color.colorGray500,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },
  marketChipTextActive: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
  },
  counterRow: {
    paddingHorizontal: Padding.padding_16,
    paddingBottom: Padding.padding_8,
  },
  counterText: {
    color: Color.colorGray500,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
  },
  placeBetButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_6,
    backgroundColor: Color.colorGold,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
  },
  placeBetButtonText: {
    color: Color.colorGray100,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  driversScrollContent: {
    paddingHorizontal: Padding.padding_16,
    paddingBottom: 100,
  },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: Padding.padding_12,
    paddingHorizontal: Padding.padding_12,
    marginBottom: Padding.padding_8,
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    borderWidth: 1,
    borderColor: Color.colorGray400,
  },
  driverRowDragging: {
    opacity: 0.7,
    backgroundColor: Color.colorGray300,
    transform: [{ scale: 1.05 }],
  },
  driverRowSelected: {
    backgroundColor: Color.colorGray300,
    borderColor: Color.colorGold,
    borderWidth: 2,
  },
  selectIndicator: {
    padding: Padding.padding_4,
    width: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionScrollView: {
    flex: 1,
  },
  driverContent: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: Padding.padding_12,
  },
  positionContainer: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Color.colorGray400,
    alignItems: "center",
    justifyContent: "center",
  },
  positionText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
  },
  sessionBadge: {
    backgroundColor: Color.colorGray400,
    borderRadius: Border.br_6,
    paddingHorizontal: Padding.padding_6,
    paddingVertical: Padding.padding_4,
    minWidth: 36,
    minHeight: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
    color: Color.colorWhite,
  },
  teamLogo: {
    width: 28,
    height: 28,
  },
  flagEmoji: {
    fontSize: FontSize.fs_20,
  },
  driverInfo: {
    flex: 1,
    flexDirection: "column",
  },
  driverName: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
    textTransform: "uppercase",
    marginBottom: Padding.padding_2,
  },
  teamName: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    fontWeight: "400",
    color: Color.colorGray500,
  },
  oddsText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorGold,
  },
  dragHandle: {
    padding: Padding.padding_4,
  },
  teamColorBadge: {
    width: 40,
    height: 40,
    borderRadius: Border.br_6,
    marginRight: Padding.padding_8,
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: Padding.padding_24,
    gap: Padding.padding_16,
  },
  loadingText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
  },
  autoSaveIndicator: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_8,
  },
  autoSaveText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
  },
  closedBetsFull: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Padding.padding_24,
    gap: Padding.padding_12,
  },
  closedBetsFullText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorGray500,
    textAlign: "center",
  },
  closedBetsFullSubtext: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    textAlign: "center",
    opacity: 0.8,
  },
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_24,
  },
  emptyStateText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    textAlign: "center",
  },
  sectionHeader: {
    paddingVertical: Padding.padding_8,
    paddingHorizontal: Padding.padding_16,
    marginTop: Padding.padding_8,
  },
  sectionTitle: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },
  sectionHint: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginTop: 2,
  },
  driverRowDisabled: {
    opacity: 0.6,
  },
  multiSelectContainer: {
    flex: 1,
  },
  selectButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: Padding.padding_8,
    backgroundColor: Color.colorGold,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    marginHorizontal: Padding.padding_16,
    marginBottom: Padding.padding_12,
  },
  selectButtonText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorGray100,
  },
  emptySelectionHint: {
    padding: Padding.padding_24,
    alignItems: "center",
  },
  emptySelectionText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: Color.colorGray300,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: "80%",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: Padding.padding_16,
    borderBottomWidth: 1,
    borderBottomColor: Color.colorGray400,
  },
  modalTitle: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  modalCount: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorGold,
  },
  modalCloseButton: {
    padding: Padding.padding_4,
  },
  modalScroll: {
    maxHeight: 400,
  },
  modalScrollContent: {
    padding: Padding.padding_16,
    paddingBottom: Padding.padding_24,
  },
  confirmButton: {
    backgroundColor: Color.colorGold,
    margin: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    alignItems: "center",
  },
  confirmButtonDisabled: {
    backgroundColor: Color.colorGray400,
    opacity: 0.7,
  },
  confirmButtonText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorGray100,
  },
});

export default TeamRanking;
