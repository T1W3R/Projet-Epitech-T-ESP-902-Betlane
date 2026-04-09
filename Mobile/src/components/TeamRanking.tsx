import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  Pressable,
  Alert,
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
  FontFamily,
  FontSize,
  Width,
  Height,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import { Ionicons } from "@expo/vector-icons";
import {
  QualifyingDriver,
  getCountryFlag,
  Team,
} from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import {
  savePrediction,
  getPrediction,
  saveTeamPrediction,
  getTeamPrediction,
} from "../services/predictionService";
import { getTeamRanking, saveTeamRanking } from "../services/rankingService";
import { getTeamLogoByTeamName } from "../utils/teamLogos";
import { DriverNumberBadge } from "../utils/driverNumberBadge";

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
  const { colors } = useTheme();
  const [selectedCategory, setSelectedCategory] =
    React.useState<string>("race");
  const [selectedBet, setSelectedBet] = React.useState<string>("gp-winner");
  const [rankedDrivers, setRankedDrivers] = React.useState<QualifyingDriver[]>([
    ...drivers,
  ]);
  const [savedRankings, setSavedRankings] = React.useState<
    Record<string, QualifyingDriver[]>
  >({});
  const [showSaveButton, setShowSaveButton] = React.useState<boolean>(false);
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

  const dynamicStyles = React.useMemo(() => ({
    container: {
      backgroundColor: colors.colorGray100,
    },
    title: {
      color: colors.colorWhite,
    },
    subtitle: {
      color: colors.colorGray500,
    },
    categorySelector: {
      backgroundColor: colors.colorGray200,
      borderColor: colors.colorGray400,
    },
    categorySelectorActive: {
      backgroundColor: colors.colorGray300,
      borderColor: colors.colorGold,
      shadowColor: colors.colorGold,
    },
    categorySelectorText: {
      color: colors.colorGray500,
    },
    categorySelectorTextActive: {
      color: colors.colorGold,
    },
    betSelector: {
      backgroundColor: colors.colorGray200,
      borderColor: colors.colorGray400,
    },
    betSelectorActive: {
      backgroundColor: colors.colorGray300,
      borderColor: colors.colorGold,
    },
    betSelectorText: {
      color: colors.colorGray500,
    },
    betSelectorTextActive: {
      color: colors.colorGold,
    },
    savedIndicator: {
      backgroundColor: colors.colorGray100,
    },
    saveButton: {
      backgroundColor: colors.colorGold,
    },
    saveButtonText: {
      color: colors.colorGray100,
    },
    marketChip: {
      backgroundColor: colors.colorGray200,
      borderColor: colors.colorGray400,
    },
    marketChipActive: {
      backgroundColor: colors.colorGray300,
      borderColor: colors.colorGold,
    },
    marketChipText: {
      color: colors.colorGray500,
    },
    marketChipTextActive: {
      color: colors.colorGold,
    },
    counterText: {
      color: colors.colorGray500,
    },
    placeBetButton: {
      backgroundColor: colors.colorGold,
    },
    placeBetButtonText: {
      color: colors.colorGray100,
    },
    driverRow: {
      backgroundColor: colors.colorGray200,
      borderColor: colors.colorGray400,
    },
    driverRowDragging: {
      backgroundColor: colors.colorGray300,
    },
    driverRowSelected: {
      backgroundColor: colors.colorGray300,
      borderColor: colors.colorGold,
    },
    positionContainer: {
      backgroundColor: colors.colorGray400,
    },
    positionText: {
      color: colors.colorWhite,
    },
    sessionBadge: {
      backgroundColor: colors.colorGray400,
    },
    sessionText: {
      color: colors.colorWhite,
    },
    driverName: {
      color: colors.colorWhite,
    },
    teamName: {
      color: colors.colorGray500,
    },
    oddsText: {
      color: colors.colorGold,
    },
    loadingText: {
      color: colors.colorGray500,
    },
    closedBetsFullText: {
      color: colors.colorGray500,
    },
    closedBetsFullSubtext: {
      color: colors.colorGray500,
    },
    emptyStateText: {
      color: colors.colorGray500,
    },
    sectionTitle: {
      color: colors.colorWhite,
    },
    sectionHint: {
      color: colors.colorGray500,
    },
    selectButton: {
      backgroundColor: colors.colorGold,
    },
    selectButtonText: {
      color: colors.colorGray100,
    },
    emptySelectionText: {
      color: colors.colorGray500,
    },
    modalContent: {
      backgroundColor: colors.colorGray300,
    },
    modalHeader: {
      borderBottomColor: colors.colorGray400,
    },
    modalTitle: {
      color: colors.colorWhite,
    },
    modalCount: {
      color: colors.colorGold,
    },
    confirmButton: {
      backgroundColor: colors.colorGold,
    },
    confirmButtonDisabled: {
      backgroundColor: colors.colorGray400,
    },
    confirmButtonText: {
      color: colors.colorGray100,
    },
  }), [colors]);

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
  }, [selectedCategory, selectedBet, driverPoolForBet]);

  React.useEffect(() => {
    const betKey = getCurrentBetKey();
    const saved = savedRankings[betKey];
    if (saved) {
      const savedIds = saved.map((d) => d.id).join(",");
      const currentIds = rankedDrivers.map((d) => d.id).join(",");
      setShowSaveButton(savedIds !== currentIds);
    } else {
      setShowSaveButton(rankedDrivers.length > 0);
    }
  }, [rankedDrivers, selectedCategory, selectedBet, savedRankings]);

  const { getNextRace, getNextStage, STAGE_LABELS, teams: hookTeams } =
    useF1SeasonData();
  const nextRace = React.useMemo(() => getNextRace(), [getNextRace]);
  const nextStage = React.useMemo(
    () => getNextStage(nextRace),
    [getNextRace, getNextStage]
  );
  const canBet = nextStage !== null;
  const teams = teamsProp ?? hookTeams ?? [];

  /** Au chargement : si l'utilisateur a déjà un pari sur cette étape, sélectionner le bon type (Vainqueur/Top 3/Top 10) */
  React.useEffect(() => {
    if (!teamId || !nextStage || selectedCategory !== "race") return;
    let active = true;
    getPrediction(teamId, nextRace.id, nextStage).then((pred) => {
      if (!active || !pred) return;
      const t = pred.type as "winner" | "podium" | "top10";
      if (t === "winner" || t === "podium" || t === "top10") {
        setMarketTypeOverride(t);
      }
    });
    return () => {
      active = false;
    };
  }, [teamId, nextRace.id, nextStage, selectedCategory]);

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

  const handleSave = async () => {
    const betKey = getCurrentBetKey();
    setSavedRankings((prev) => ({ ...prev, [betKey]: [...rankedDrivers] }));
    setShowSaveButton(false);
    const ids = rankedDrivers.map((d) => d.id);
    if (teamId) await saveTeamRanking(teamId, betKey, ids);
    const type = typeForCurrent;
    if (!type) return;
    const toPick =
      currentBet?.maxItems && currentBet.maxItems > 0
        ? rankedDrivers.slice(0, currentBet.maxItems)
        : rankedDrivers;
    const selectionIds = toPick.map((d) => d.id);
    if (!nextStage) return;
    try {
      await savePrediction(teamId, nextRace.id, nextStage, type, selectionIds);
      if (type === "winner" || type === "podium" || type === "top10") {
        await saveTeamPrediction(
          teamId,
          nextRace.id,
          nextStage,
          type,
          selectionIds
        );
      }
      Alert.alert("Paris", "Prédiction enregistrée.");
    } catch (e: any) {
      Alert.alert("Paris", e?.message || "Erreur lors de l'enregistrement");
    }
  };

  const handlePlaceBets = async () => {
    const type = typeForCurrent;
    if (!type) {
      Alert.alert("Paris", "Ce type n'est pas pris en charge.");
      return;
    }
    const toPick =
      currentBet?.maxItems && currentBet.maxItems > 0
        ? rankedDrivers.slice(0, currentBet.maxItems)
        : rankedDrivers;
    const selectionIds = toPick.map((d) => d.id);
    if (!nextStage) return;
    try {
      await savePrediction(teamId, nextRace.id, nextStage, type, selectionIds);
      if (type === "winner" || type === "podium" || type === "top10") {
        await saveTeamPrediction(
          teamId,
          nextRace.id,
          nextStage,
          type,
          selectionIds
        );
      }
      Alert.alert("Paris", "Prédiction enregistrée.");
    } catch (e: any) {
      Alert.alert("Paris", e?.message || "Erreur lors de l'enregistrement");
    }
  };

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
    getTeamRanking(teamId, betKey).then((ids) => {
      if (!active) return;
      if (type !== "winner" && type !== "podium" && type !== "top10") {
        setRankingLoading(false);
      }
      if (!ids) return;
      const pool = allDrivers || drivers;
      const mapped = ids
        .map((id) => pool.find((d) => d.id === id))
        .filter(Boolean) as QualifyingDriver[];
      if (mapped.length > 0) {
        setSavedRankings((prev) => ({ ...prev, [betKey]: mapped }));
        if (type !== "winner" && type !== "podium" && type !== "top10") {
          setRankedDrivers(mapped);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [teamId, selectedCategory, selectedBet, nextStage, typeForCurrent, allDrivers, drivers]);

  React.useEffect(() => {
    let active = true;
    const type = typeForCurrent;
    if (!type || !teamId) {
      setRankingLoading(false);
      return;
    }
    const pool = allDrivers || drivers;
    if (!pool || pool.length === 0) {
      setRankingLoading(false);
      return;
    }
    setRankingLoading(true);
    (async () => {
      try {
        const stage = nextStage ?? "race";
        const pred =
          type === "winner" || type === "podium" || type === "top10"
            ? await getTeamPrediction(teamId, nextRace.id, stage)
            : await getPrediction(teamId, nextRace.id, stage);
        if (!active) return;
        if (pred) {
          const mapped = pred.selections
            .map((id) => pool.find((d) => d.id === id))
            .filter(Boolean) as QualifyingDriver[];
          if (mapped.length > 0) setRankedDrivers(mapped);
          const odds = (pred as any).odds || {};
          setOddsByDriver(odds as Record<string, number>);
        }
      } finally {
        if (active) setRankingLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [typeForCurrent, nextRace.id, nextStage, teamId, allDrivers, drivers]);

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
    setRankedDrivers([...next, ...unselected]);
    setSelectionModalVisible(false);
    const type = typeForCurrent;
    const betKey = getCurrentBetKey();
    if (next.length > 0) {
      const selectionIds = next.map((d) => d.id);
      const onErr = (e: unknown) =>
        Alert.alert(
          "Erreur",
          "Impossible d'enregistrer : " +
            (e instanceof Error ? e.message : "erreur inconnue"),
        );
      if (teamId) {
        saveTeamRanking(teamId, betKey, selectionIds).catch(onErr);
      }
        if (type && nextStage) {
          savePrediction(teamId, nextRace.id, nextStage, type, selectionIds).catch(onErr);
          if (type === "winner" || type === "podium" || type === "top10") {
            saveTeamPrediction(teamId, nextRace.id, nextStage, type, selectionIds).catch(
              onErr,
            );
          }
        }
    }
  }, [
    modalSelectionIds,
    selectedDrivers,
    allDriversPool,
    currentBet?.maxItems,
    typeForCurrent,
    teamId,
    nextRace.id,
    nextStage,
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
    if (isSingleSelection) {
      const availableDrivers = allDrivers || drivers;
      const selectedDriver = availableDrivers.find((d) => d.id === driverId);
      if (selectedDriver) {
        setRankedDrivers([selectedDriver]);
        const type = typeForCurrent;
        if (type) {
          const selectionIds = [selectedDriver.id];
          if (nextStage) {
            savePrediction(teamId, nextRace.id, nextStage, type, selectionIds).catch(
              () => {},
            );
          }
          if (type && nextStage && (type === "winner" || type === "podium" || type === "top10")) {
            saveTeamPrediction(
              teamId,
              nextRace.id,
              nextStage,
              type,
              selectionIds,
            ).catch(() => {});
          }
        }
      }
      return;
    }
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
            dynamicStyles.driverRow,
            dynamicStyles.driverRowSelected,
            isActive && dynamicStyles.driverRowDragging,
          ]}
          onLongPress={drag}
          delayLongPress={100}
          disabled={isActive}
        >
          <View style={styles.driverContent}>
            <View style={[styles.positionContainer, dynamicStyles.positionContainer]}>
              <Text style={[styles.positionText, dynamicStyles.positionText]}>
                {index < 3 ? ["🥇", "🥈", "🥉"][index] : index + 1}
              </Text>
            </View>
            <View style={[styles.sessionBadge, dynamicStyles.sessionBadge]}>
              {teamLogoSource ? (
                <Image
                  style={styles.teamLogo}
                  contentFit="contain"
                  source={teamLogoSource}
                />
              ) : (
                <Text style={[styles.sessionText, dynamicStyles.sessionText]}>{item.teamName}</Text>
              )}
            </View>
            <Text style={styles.flagEmoji}>{getCountryFlag(item.country)}</Text>
            <View style={styles.driverInfo}>
              <Text style={[styles.driverName, dynamicStyles.driverName]}>{item.fullName}</Text>
              <Text style={[styles.teamName, dynamicStyles.teamName]}>{item.teamName}</Text>
              {oddsByDriver[item.id] !== undefined && (
                <Text style={[styles.oddsText, dynamicStyles.oddsText]}>{`@ ${Number(
                  oddsByDriver[item.id],
                ).toFixed(2)}`}</Text>
              )}
            </View>
          </View>
          <View style={styles.dragHandle}>
            <Ionicons
              name="reorder-three-outline"
              size={24}
              color={colors.colorGray500}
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
          style={[styles.driverRow, dynamicStyles.driverRow, isActive && dynamicStyles.driverRowDragging]}
          onLongPress={drag}
          delayLongPress={100}
          disabled={isActive}
        >
          <View style={styles.driverContent}>
            <View style={[styles.positionContainer, dynamicStyles.positionContainer]}>
              <Text style={[styles.positionText, dynamicStyles.positionText]}>
                {index < 3 ? ["🥇", "🥈", "🥉"][index] : index + 1}
              </Text>
            </View>
            {currentBet?.showTeams ? (
              <View
                style={[
                  styles.teamColorBadge,
                  {
                    backgroundColor:
                      (item as any).teamColor || colors.colorGray400,
                  },
                ]}
              />
            ) : (
              <>
                <View style={[styles.sessionBadge, dynamicStyles.sessionBadge]}>
                  {teamLogoSource ? (
                    <Image
                      style={styles.teamLogo}
                      contentFit="contain"
                      source={teamLogoSource}
                    />
                  ) : (
                    <Text style={[styles.sessionText, dynamicStyles.sessionText]}>{item.teamName}</Text>
                  )}
                </View>
                <Text style={styles.flagEmoji}>
                  {getCountryFlag(item.country)}
                </Text>
              </>
            )}
            <View style={styles.driverInfo}>
              <Text style={[styles.driverName, dynamicStyles.driverName]}>
                {currentBet?.showTeams ? item.teamName : item.fullName}
              </Text>
              {!currentBet?.showTeams && (
                <Text style={[styles.teamName, dynamicStyles.teamName]}>{item.teamName}</Text>
              )}
              {!currentBet?.showTeams &&
                oddsByDriver[item.id] !== undefined && (
                  <Text style={[styles.oddsText, dynamicStyles.oddsText]}>{`@ ${Number(
                    oddsByDriver[item.id],
                  ).toFixed(2)}`}</Text>
                )}
            </View>
          </View>
          <View style={styles.dragHandle}>
            <Ionicons
              name="reorder-three-outline"
              size={24}
              color={colors.colorGray500}
            />
          </View>
        </Pressable>
      </ScaleDecorator>
    );
  };

  return (
    <GestureHandlerRootView style={[styles.container, dynamicStyles.container]}>
      <View style={styles.header}>
        <Text style={[styles.title, dynamicStyles.title]}>Classement : {nextRace.name}</Text>
        <Text style={[styles.subtitle, dynamicStyles.subtitle]}>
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
                dynamicStyles.marketChip,
                marketTypeOverride === "winner" && dynamicStyles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("winner")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  dynamicStyles.marketChipText,
                  marketTypeOverride === "winner" &&
                    dynamicStyles.marketChipTextActive,
                ]}
              >
                Vainqueur
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.marketChip,
                dynamicStyles.marketChip,
                marketTypeOverride === "podium" && dynamicStyles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("podium")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  dynamicStyles.marketChipText,
                  marketTypeOverride === "podium" &&
                    dynamicStyles.marketChipTextActive,
                ]}
              >
                Top 3
              </Text>
            </Pressable>
            <Pressable
              style={[
                styles.marketChip,
                dynamicStyles.marketChip,
                marketTypeOverride === "top10" && dynamicStyles.marketChipActive,
              ]}
              onPress={() => setMarketTypeOverride("top10")}
            >
              <Text
                style={[
                  styles.marketChipText,
                  dynamicStyles.marketChipText,
                  marketTypeOverride === "top10" && dynamicStyles.marketChipTextActive,
                ]}
              >
                Top 10
              </Text>
            </Pressable>
          </View>
          {currentBet?.maxItems ? (
            <View style={styles.counterRow}>
              <Text style={[styles.counterText, dynamicStyles.counterText]}>
                {`Sélectionnés: ${Math.min(
                  rankedDrivers.length,
                  currentBet.maxItems,
                )} / ${currentBet.maxItems}`}
              </Text>
              {isMultipleSelection && (
                <Text
                  style={[styles.counterText, dynamicStyles.counterText, { fontSize: 11, opacity: 0.8 }]}
                >
                  Glisse pour classer
                </Text>
              )}
            </View>
          ) : null}
        </View>
      )}
      {!canBet && currentCategory?.id === "race" ? (
        <View style={styles.closedBetsFull}>
          <Ionicons name="lock-closed" size={48} color={colors.colorGray500} />
          <Text style={[styles.closedBetsFullText, dynamicStyles.closedBetsFullText]}>
            Les paris sont fermés pour ce weekend
          </Text>
          <Text style={[styles.closedBetsFullSubtext, dynamicStyles.closedBetsFullSubtext]}>
            Reviens pour parier sur le prochain Grand Prix
          </Text>
        </View>
      ) : rankingLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.colorGold} />
          <Text style={[styles.loadingText, dynamicStyles.loadingText]}>Chargement du classement...</Text>
        </View>
      ) : displayItems.length > 0 || isMultipleSelection ? (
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
                    dynamicStyles.driverRow,
                    isSelected && dynamicStyles.driverRowSelected,
                  ]}
                  onPress={() => handleDriverSelect(item.id)}
                >
                  <View style={styles.driverContent}>
                    <DriverNumberBadge
                      number={driverNum}
                      teamColor={teamColor}
                    />
                    <View style={[styles.sessionBadge, dynamicStyles.sessionBadge]}>
                      {teamLogoSource ? (
                        <Image
                          style={styles.teamLogo}
                          contentFit="contain"
                          source={teamLogoSource}
                        />
                      ) : (
                        <Text style={[styles.sessionText, dynamicStyles.sessionText]}>{item.teamName}</Text>
                      )}
                    </View>
                    <Text style={styles.flagEmoji}>
                      {getCountryFlag(item.country)}
                    </Text>
                    <View style={styles.driverInfo}>
                      <Text style={[styles.driverName, dynamicStyles.driverName]}>{item.fullName}</Text>
                      <Text style={[styles.teamName, dynamicStyles.teamName]}>{item.teamName}</Text>
                    </View>
                  </View>
                  <View style={styles.selectIndicator}>
                    {isSelected && (
                      <Ionicons
                        name="checkmark-circle"
                        size={24}
                        color={colors.colorGold}
                      />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        ) : isMultipleSelection ? (
          <View style={styles.multiSelectContainer}>
            <Pressable style={[styles.selectButton, dynamicStyles.selectButton]} onPress={openSelectionModal}>
              <Ionicons
                name="people-outline"
                size={20}
                color={colors.colorGray100}
              />
              <Text style={[styles.selectButtonText, dynamicStyles.selectButtonText]}>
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
                  setRankedDrivers([...data, ...unselected]);
                  const type = typeForCurrent;
                  const betKey = getCurrentBetKey();
                  const selectionIds = data.map((d) => d.id);
                  const onSaveErr = (e: unknown) => {
                    Alert.alert(
                      "Erreur",
                      "Impossible d'enregistrer : " +
                        (e instanceof Error ? e.message : "erreur inconnue"),
                    );
                  };
                  if (teamId) {
                    saveTeamRanking(teamId, betKey, selectionIds).catch(
                      onSaveErr,
                    );
                  }
                  if (type && nextStage) {
                    savePrediction(
                      teamId,
                      nextRace.id,
                      nextStage,
                      type,
                      selectionIds,
                    ).catch(onSaveErr);
                    if (type === "winner" || type === "podium" || type === "top10") {
                      saveTeamPrediction(
                        teamId,
                        nextRace.id,
                        nextStage,
                        type,
                        selectionIds,
                      ).catch(onSaveErr);
                    }
                  }
                }}
                keyExtractor={(item) => item.id}
                renderItem={renderSelectedDriverRow}
                contentContainerStyle={styles.driversScrollContent}
                showsVerticalScrollIndicator={false}
                activationDistance={10}
              />
            ) : (
              <View style={styles.emptySelectionHint}>
                <Text style={[styles.emptySelectionText, dynamicStyles.emptySelectionText]}>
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
                <View style={[styles.modalContent, dynamicStyles.modalContent]}>
                  <View style={[styles.modalHeader, dynamicStyles.modalHeader]}>
                    <Text style={[styles.modalTitle, dynamicStyles.modalTitle]}>
                      Sélectionne {currentBet?.maxItems} pilotes
                    </Text>
                    <Text style={[styles.modalCount, dynamicStyles.modalCount]}>
                      {modalSelectionIds.size} / {currentBet?.maxItems}
                    </Text>
                    <Pressable
                      onPress={() => setSelectionModalVisible(false)}
                      style={styles.modalCloseButton}
                    >
                      <Ionicons
                        name="close"
                        size={24}
                        color={colors.colorWhite}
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
                            dynamicStyles.driverRow,
                            isSelected && dynamicStyles.driverRowSelected,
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
                              <View style={[styles.sessionBadge, dynamicStyles.sessionBadge]}>
                                {teamLogoSource ? (
                                  <Image
                                    style={styles.teamLogo}
                                    contentFit="contain"
                                    source={teamLogoSource}
                                  />
                                ) : (
                                  <Text style={[styles.sessionText, dynamicStyles.sessionText]}>
                                    {item.teamName}
                                  </Text>
                                )}
                              </View>
                            )}
                            <Text style={styles.flagEmoji}>
                              {getCountryFlag(item.country)}
                            </Text>
                            <View style={styles.driverInfo}>
                              <Text style={[styles.driverName, dynamicStyles.driverName]}>
                                {item.fullName}
                              </Text>
                              <Text style={[styles.teamName, dynamicStyles.teamName]}>
                                {item.teamName}
                              </Text>
                            </View>
                          </View>
                          <View style={styles.selectIndicator}>
                            {isSelected && (
                              <Ionicons
                                name="checkmark-circle"
                                size={24}
                                color={colors.colorGold}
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
                      dynamicStyles.confirmButton,
                      modalSelectionIds.size !== (currentBet?.maxItems ?? 0) &&
                        dynamicStyles.confirmButtonDisabled,
                    ]}
                    onPress={confirmSelectionModal}
                    disabled={
                      modalSelectionIds.size !== (currentBet?.maxItems ?? 0)
                    }
                  >
                    <Text style={[styles.confirmButtonText, dynamicStyles.confirmButtonText]}>Valider</Text>
                  </Pressable>
                </View>
              </View>
            </Modal>
          </View>
        ) : (
          <DraggableFlatList
            data={displayItems}
            onDragEnd={({ data }) => {
              if (currentBet?.showTeams) {
                const teamOrder = data.map((item) => item.teamId);
                const allDriversByTeam = new Map<string, QualifyingDriver[]>();
                drivers.forEach((driver) => {
                  if (!allDriversByTeam.has(driver.teamId)) {
                    allDriversByTeam.set(driver.teamId, []);
                  }
                  allDriversByTeam.get(driver.teamId)!.push(driver);
                });
                const newRankedDrivers: QualifyingDriver[] = [];
                teamOrder.forEach((teamId) => {
                  const teamDrivers = allDriversByTeam.get(teamId) || [];
                  newRankedDrivers.push(...teamDrivers);
                });
                setRankedDrivers(newRankedDrivers);
              } else {
                if (currentBet?.maxItems && currentBet.maxItems > 0) {
                  const remaining = rankedDrivers.slice(data.length);
                  const next = [...data, ...remaining];
                  setRankedDrivers(next);
                } else {
                  setRankedDrivers(data);
                }
              }
              const type = typeForCurrent;
              if (type) {
                const selectionIds = (
                  currentBet?.showTeams ? rankedDrivers : rankedDrivers
                ).map((d) => d.id);
                if (nextStage && type) {
                  savePrediction(teamId, nextRace.id, nextStage, type, selectionIds).catch(
                    () => {},
                  );
                }
              }
            }}
            keyExtractor={(item) => item.id}
            renderItem={renderDriverRow}
            contentContainerStyle={styles.driversScrollContent}
            showsVerticalScrollIndicator={false}
            activationDistance={10}
          />
        )
      ) : (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyStateText, dynamicStyles.emptyStateText]}>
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
  },
  subtitle: {
    marginTop: 4,
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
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
    borderWidth: 1,
    marginRight: Padding.padding_12,
    minWidth: 120,
    alignItems: "center",
  },
  categorySelectorActive: {
    borderWidth: 2,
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
    fontWeight: "400",
    textAlign: "center",
  },
  categorySelectorTextActive: {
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
    borderWidth: 1,
  },
  betSelectorActive: {
    borderWidth: 2,
  },
  betSelectorText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    fontWeight: "400",
  },
  betSelectorTextActive: {
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
  },
  savedIndicator: {
    position: "absolute",
    top: -4,
    right: -4,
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
    borderWidth: 1,
  },
  marketChipActive: {
    borderWidth: 2,
  },
  marketChipText: {
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },
  marketChipTextActive: {
    fontFamily: FontFamily.interSemiBold,
  },
  counterRow: {
    paddingHorizontal: Padding.padding_16,
    paddingBottom: Padding.padding_8,
  },
  counterText: {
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
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
  },
  placeBetButtonText: {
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
    borderRadius: Border.br_6,
    borderWidth: 1,
  },
  driverRowDragging: {
    opacity: 0.7,
    transform: [{ scale: 1.05 }],
  },
  driverRowSelected: {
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
    alignItems: "center",
    justifyContent: "center",
  },
  positionText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
  },
  sessionBadge: {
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
    textTransform: "uppercase",
    marginBottom: Padding.padding_2,
  },
  teamName: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    fontWeight: "400",
  },
  oddsText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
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
    textAlign: "center",
  },
  closedBetsFullSubtext: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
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
  },
  sectionHint: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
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
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    marginHorizontal: Padding.padding_16,
    marginBottom: Padding.padding_12,
  },
  selectButtonText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
  },
  emptySelectionHint: {
    padding: Padding.padding_24,
    alignItems: "center",
  },
  emptySelectionText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    textAlign: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  modalContent: {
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
  },
  modalTitle: {
    fontSize: FontSize.fs_17,
    fontFamily: FontFamily.interBold,
  },
  modalCount: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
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
    margin: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    borderRadius: Border.br_20,
    alignItems: "center",
  },
  confirmButtonDisabled: {
    opacity: 0.7,
  },
  confirmButtonText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
  },
});

export default TeamRanking;
