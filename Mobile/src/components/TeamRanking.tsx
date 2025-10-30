import * as React from "react";
import { StyleSheet, View, Text, ScrollView, Pressable } from "react-native";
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
import { QualifyingDriver, getCountryFlag, mockTeams } from "../../src/data/mockData";
import { getTeamRanking, saveTeamRanking } from "../services/rankingService";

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
};

const TeamRanking: React.FC<TeamRankingProps> = ({ drivers, allDrivers, teamId }) => {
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

  const getCurrentBetKey = () => {
    return `${selectedCategory}-${selectedBet}`;
  };

  React.useEffect(() => {
    const category = betCategories.find((cat) => cat.id === selectedCategory);
    if (category && category.bets.length > 0) {
      setSelectedBet(category.bets[0].id);
    }
  }, [selectedCategory]);

  React.useEffect(() => {
    const betKey = getCurrentBetKey();
    const category = betCategories.find((cat) => cat.id === selectedCategory);
    const bet = category?.bets.find((b) => b.id === selectedBet);

    if (savedRankings[betKey]) {
      let saved = [...savedRankings[betKey]];
      if (bet?.maxItems && bet.maxItems > 0) {
        saved = saved.slice(0, bet.maxItems);
      }
      setRankedDrivers(saved);
    } else {
      let initial = [...drivers];
      if (bet?.maxItems && bet.maxItems > 0) {
        initial = initial.slice(0, bet.maxItems);
      }
      setRankedDrivers(initial);
    }
  }, [selectedCategory, selectedBet]);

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

  const currentCategory = betCategories.find(
    (cat) => cat.id === selectedCategory
  );
  const currentBet = currentCategory?.bets.find(
    (bet) => bet.id === selectedBet
  );

  const handleSave = async () => {
    const betKey = getCurrentBetKey();
    setSavedRankings((prev) => ({ ...prev, [betKey]: [...rankedDrivers] }));
    setShowSaveButton(false);
    const ids = rankedDrivers.map((d) => d.id);
    if (teamId) await saveTeamRanking(teamId, betKey, ids);
  };

  React.useEffect(() => {
    const betKey = getCurrentBetKey();
    let active = true;
    if (!teamId) return;
    getTeamRanking(teamId, betKey).then((ids) => {
      if (!active || !ids) return;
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
  }, [teamId, selectedCategory, selectedBet]);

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
          const team = mockTeams.find((t) => t.id === driver.teamId);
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

    if (currentBet.maxItems !== undefined && currentBet.maxItems > 0) {
      return rankedDrivers.slice(0, currentBet.maxItems);
    }

    return rankedDrivers;
  }, [currentBet, rankedDrivers, drivers, isSingleSelection, allDrivers]);

  const handleDriverSelect = (driverId: string) => {
    if (isSingleSelection) {
      const availableDrivers = allDrivers || drivers;
      const selectedDriver = availableDrivers.find((d) => d.id === driverId);
      if (selectedDriver) {
        setRankedDrivers([selectedDriver]);
      }
    }
  };

  const renderDriverRow = ({
    item,
    drag,
    isActive,
    getIndex,
  }: RenderItemParams<QualifyingDriver>) => {
    const index = getIndex?.() ?? 0;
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
              <Text style={styles.positionText}>{index + 1}</Text>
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
                  <Text style={styles.sessionText}>{item.session}</Text>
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
        <Text style={styles.title}>Classement</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.categoriesScrollView}
        contentContainerStyle={styles.categoriesScrollContent}
      >
        {betCategories.map((category) => (
          <Pressable
            key={category.id}
            style={[
              styles.categorySelector,
              selectedCategory === category.id && styles.categorySelectorActive,
            ]}
            onPress={() => setSelectedCategory(category.id)}
          >
            <Text
              style={[
                styles.categorySelectorText,
                selectedCategory === category.id &&
                  styles.categorySelectorTextActive,
              ]}
            >
              {category.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
      {currentCategory && (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.betsScrollView}
            contentContainerStyle={styles.betsScrollContent}
          >
            {currentCategory.bets.map((bet) => {
              const betKey = `${selectedCategory}-${bet.id}`;
              const isSaved = !!savedRankings[betKey];
              return (
                <View key={bet.id} style={styles.betSelectorContainer}>
                  <Pressable
                    style={[
                      styles.betSelector,
                      selectedBet === bet.id && styles.betSelectorActive,
                    ]}
                    onPress={() => setSelectedBet(bet.id)}
                  >
                    <Text
                      style={[
                        styles.betSelectorText,
                        selectedBet === bet.id && styles.betSelectorTextActive,
                      ]}
                    >
                      {bet.label}
                    </Text>
                  </Pressable>
                  {isSaved && (
                    <View style={styles.savedIndicator}>
                      <Ionicons
                        name="checkmark-circle"
                        size={16}
                        color={Color.colorGold}
                      />
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
          {showSaveButton && (
            <View style={styles.saveButtonContainer}>
              <Pressable style={styles.saveButton} onPress={handleSave}>
                <Ionicons
                  name="save-outline"
                  size={20}
                  color={Color.colorWhite}
                />
                <Text style={styles.saveButtonText}>
                  Enregistrer le classement
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
      {displayItems.length > 0 ? (
        isSingleSelection ? (
          <ScrollView
            style={styles.selectionScrollView}
            contentContainerStyle={styles.driversScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {displayItems.map((item, index) => {
              const isSelected = selectedDriverId === item.id;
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
                    <View style={styles.positionContainer}>
                      <Text style={styles.positionText}>{index + 1}</Text>
                    </View>
                    <View style={styles.sessionBadge}>
                      <Text style={styles.sessionText}>{item.session}</Text>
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
                  setRankedDrivers([...data, ...remaining]);
                } else {
                  setRankedDrivers(data);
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
    width: Width.width_393,
    backgroundColor: Color.colorGray100,
  },
  header: {
    paddingHorizontal: Padding.padding_16,
    paddingTop: Padding.padding_16,
    paddingBottom: Padding.padding_8,
  },
  title: {
    fontSize: FontSize.fs_24,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
    color: Color.colorWhite,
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
    borderColor: Color.colorGold,
    borderWidth: 2,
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
    paddingHorizontal: Padding.padding_8,
    paddingVertical: Padding.padding_4,
    minWidth: Width.width_32,
    alignItems: "center",
    justifyContent: "center",
  },
  sessionText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
    fontWeight: "600",
    color: Color.colorWhite,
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
  dragHandle: {
    padding: Padding.padding_4,
  },
  teamColorBadge: {
    width: 40,
    height: 40,
    borderRadius: Border.br_6,
    marginRight: Padding.padding_8,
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
});

export default TeamRanking;
