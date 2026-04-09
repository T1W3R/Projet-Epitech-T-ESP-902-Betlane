import * as React from "react";
import { StyleSheet, View, Text, ScrollView, Animated } from "react-native";
import { Image } from "expo-image";
import Line3 from "../../assets/Line-3.svg";
import {
  Border,
  Width,
  FontFamily,
  LetterSpacing,
  FontSize,
  Height,
  Gap,
  Padding,
} from "../../GlobalStyles";
import { useTheme, DarkColors, ThemeColors } from "../store/theme/ThemeContext";
import { Driver } from "../../src/data/mockData";
import type { SessionResultItem } from "../services/f1SessionResultsService";

/** +1 = a gagné des places, -1 = a perdu, 0 = inchangé */
export type PositionChange = 1 | -1 | 0;

interface LiveLeaderboardProps {
  drivers?: Driver[];
  /** Résultats de session (qualif, sprint) - prioritaire si fourni */
  sessionResults?: SessionResultItem[] | null;
  stageLabel?: string;
  /** Affiche le classement final (course terminée) avec tous les pilotes */
  isFinished?: boolean;
  /** Affiche le leaderboard (false = on affiche la date si pas de résultats) */
  showLeaderboard?: boolean;
  stageSchedule?: { date: string; time?: string } | null;
  isLoading?: boolean;
  /** Positions précédentes (driverId -> position) pour afficher ↑/↓ en temps réel */
  previousPositions?: Map<string, number>;
}

const getTeamLogo = (teamName: string): any | null => {
  const teamLower = teamName.toLowerCase();

  if (teamLower.includes("red bull")) {
    return require("../../assets/logo/redbull.png");
  }
  if (teamLower.includes("mercedes")) {
    return require("../../assets/logo/mercedes.png");
  }
  if (teamLower.includes("ferrari")) {
    return require("../../assets/logo/ferrari.png");
  }
  if (teamLower.includes("mclaren")) {
    return require("../../assets/logo/mclaren.png");
  }
  if (teamLower.includes("aston martin")) {
    return require("../../assets/logo/aston_martin.png");
  }
  if (teamLower.includes("alpine")) {
    return require("../../assets/logo/alpine.png");
  }
  if (
    teamLower.includes("alpha tauri") ||
    teamLower.includes("rb") ||
    teamLower.includes("racing bulls")
  ) {
    return require("../../assets/logo/racing_bulls.png");
  }
  if (teamLower.includes("haas")) {
    return require("../../assets/logo/haas.png");
  }
  if (teamLower.includes("williams")) {
    return require("../../assets/logo/williams.png");
  }
  if (
    teamLower.includes("sauber") ||
    teamLower.includes("kick") ||
    teamLower.includes("cadillac")
  ) {
    return require("../../assets/logo/cadillac.png");
  }
  if (teamLower.includes("audi")) {
    return require("../../assets/logo/audi.png");
  }

  return null;
};

const getTeamColor = (teamName: string): string => {
  const teamLower = teamName.toLowerCase();

  if (teamLower.includes("red bull")) return "#002D5C";
  if (teamLower.includes("mercedes")) return "#00D2BE";
  if (teamLower.includes("ferrari")) return "#DC143C";
  if (teamLower.includes("mclaren")) return "#FF8700";
  if (teamLower.includes("aston martin")) return "#00665E";
  if (teamLower.includes("alpine")) return "#0090FF";
  if (
    teamLower.includes("alpha tauri") ||
    teamLower.includes("rb") ||
    teamLower.includes("racing bulls")
  )
    return "#2B4562";
  if (teamLower.includes("haas")) return "#FFFFFF";
  if (teamLower.includes("williams")) return "#005AFF";
  if (teamLower.includes("sauber") || teamLower.includes("kick"))
    return "#52C41A";
  if (teamLower.includes("cadillac")) return "#2D2D2D";

  return DarkColors.colorGray400;
};

/** Hauteur d'une rangée (height 44 + marginBottom 4) */
const ROW_HEIGHT = 48;

const AnimatedDriverRow: React.FC<{
  driver: Driver;
  statusText: string;
}> = ({ driver, statusText }) => {
  const translateY = React.useRef(new Animated.Value(0)).current;
  const scale = React.useRef(new Animated.Value(1)).current;
  const prevPositionRef = React.useRef<number>(driver.position);
  const [elevated, setElevated] = React.useState(false);

  React.useEffect(() => {
    const prev = prevPositionRef.current;
    const curr = driver.position;
    prevPositionRef.current = curr;
    if (prev === curr) return;

    const deltaY = (prev - curr) * ROW_HEIGHT;
    translateY.setValue(deltaY);
    scale.setValue(1.05);
    setElevated(true);

    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        tension: 70,
        friction: 11,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        tension: 70,
        friction: 11,
      }),
    ]).start(() => setElevated(false));
  }, [driver.position]);

  return (
    <Animated.View
      style={[
        { transform: [{ translateY }, { scale }] },
        elevated && { zIndex: 10, elevation: 10 },
      ]}
    >
      <LeaderboardRow
        position={driver.position}
        logoSource={getTeamLogo(driver.team)}
        driverName={driver.name}
        status={statusText}
        initial={"M"}
        teamColor={getTeamColor(driver.team)}
        teamName={driver.team}
      />
    </Animated.View>
  );
};

export type LeaderboardRowProps = {
  position: string | number;
  logoSource?: any | null;
  driverName: string;
  status?: string;
  initial?: string;
  teamColor?: string;
  teamName?: string;
};

export const LeaderboardRow: React.FC<LeaderboardRowProps> = ({
  position,
  logoSource,
  driverName,
  status,
  initial,
  teamColor,
  teamName,
}) => {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.leaderboardRow,
        styles.leaderParentLayout,
        styles.leaderboardRowContainer,
      ]}
    >
      <View style={[styles.rowDivider, styles.rowDividerBorder, { borderColor: colors.colorWhite }]} />
      <View style={styles.driverDetails}>
        <View style={styles.driverContainer}>
          <Text style={[styles.gap, styles.gapFlexBox, { color: colors.colorWhite }]}>{position}</Text>
          <View style={styles.imageWrapper}>
            {logoSource ? (
              <Image
                style={styles.imageIcon}
                contentFit="contain"
                source={logoSource}
              />
            ) : (
              <View
                style={[
                  styles.teamLogoPlaceholder,
                  { backgroundColor: teamColor || colors.colorGray400 },
                ]}
              >
                <Text style={[styles.teamInitial, { color: colors.colorWhite }]}>
                  {teamName?.substring(0, 2).toUpperCase() || "TE"}
                </Text>
              </View>
            )}
          </View>
          <Text style={[styles.driverNameText, { color: colors.colorWhite }]}>{driverName}</Text>
        </View>
        {status && (
          <View style={styles.wrapper}>
            <Text style={[styles.gapText, styles.leaderTypo, { color: colors.colorWhite }]}>{status}</Text>
          </View>
        )}
        {initial && (
          <View style={styles.wrapper}>
            <Text style={[styles.initialText, { color: colors.colorGold }]}>{initial}</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const LiveLeaderboard: React.FC<LiveLeaderboardProps> = (props) => {
  const { colors } = useTheme();
  return <LiveLeaderboardInner {...props} colors={colors} />;
};

const LiveLeaderboardInner: React.FC<LiveLeaderboardProps & { colors: ThemeColors }> = ({
  drivers: driversProp = [
    {
      id: "ver",
      name: "VER",
      team: "Red Bull",
      position: 1,
      points: 25,
      status: "racing",
    },
    {
      id: "per",
      name: "PER",
      team: "Red Bull",
      position: 2,
      points: 18,
      status: "racing",
    },
    {
      id: "ham",
      name: "HAM",
      team: "Mercedes",
      position: 3,
      points: 15,
      status: "racing",
    },
  ],
  sessionResults,
  stageLabel = "Classement",
  isFinished = false,
  showLeaderboard = true,
  stageSchedule,
  isLoading = false,
  previousPositions,
  colors,
}) => {
  const drivers = driversProp;
  const hasSessionResults = sessionResults && sessionResults.length > 0;
  const showContent =
    showLeaderboard && (hasSessionResults || drivers.length > 0);

  return (
    <View
      style={[
        styles.leaderContainerParent,
        isFinished && styles.leaderContainerParentExpanded,
      ]}
    >
      <View style={[styles.leaderContainer, styles.leaderContainerLayout, { backgroundColor: colors.colorGray200 }]}>
        <View
          style={[styles.leaderContainerChild, styles.leaderContainerLayout]}
        />
        <View style={styles.image17Wrapper}>
          <Image
            style={styles.image17Icon}
            contentFit="cover"
            source={require("../../assets/f1-logo.png")}
          />
        </View>
        <Text style={[styles.race, styles.gapFlexBox, { color: colors.colorWhite }]}>
          {isFinished ? "CLASSEMENT FINAL" : stageLabel.toUpperCase()}
        </Text>
      </View>
      <View
        style={[
          styles.leaderData,
          styles.leaderLayout1,
          { backgroundColor: colors.colorGray400 },
          isFinished && styles.leaderDataExpanded,
        ]}
      >
        <View style={[styles.leaderDataChild, styles.leaderLayout1]} />
        {isLoading ? (
          <View style={styles.schedulePlaceholder}>
            <Text style={[styles.schedulePlaceholderText, { color: colors.colorWhite }]}>
              Chargement des résultats...
            </Text>
          </View>
        ) : showContent ? (
          <ScrollView
            style={styles.leaderDetails}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
          >
            {hasSessionResults
              ? sessionResults!.map((row) => (
                  <LeaderboardRow
                    key={row.id}
                    position={row.position}
                    logoSource={getTeamLogo(row.team)}
                    driverName={row.name}
                    status={row.rightColumn}
                    teamColor={getTeamColor(row.team)}
                    teamName={row.team}
                  />
                ))
              : drivers.map((driver) => {
                  const gapDisplay =
                    driver.position === 1
                      ? isFinished
                        ? "Vainqueur"
                        : "Leader"
                      : driver.status === "dns"
                      ? "DNS"
                      : driver.status === "dsq"
                      ? "DSQ"
                      : driver.status === "dnq"
                      ? "DNQ"
                      : driver.status === "dnf"
                      ? "DNF"
                      : driver.gapDisplay
                      ? driver.gapDisplay
                      : (driver.points || 0) > 0
                      ? `+${(driver.points || 0).toFixed(3)}s`
                      : "—";

                  const prevPos = previousPositions?.get(driver.id);
                  const positionChange =
                    prevPos != null && !isFinished
                      ? prevPos > driver.position
                        ? "↑"
                        : prevPos < driver.position
                        ? "↓"
                        : null
                      : null;
                  const statusWithChange = positionChange
                    ? `${gapDisplay} ${positionChange}`
                    : gapDisplay;

                  return (
                    <AnimatedDriverRow
                      key={driver.id}
                      driver={driver}
                      statusText={statusWithChange}
                    />
                  );
                })}
          </ScrollView>
        ) : (
          <View style={styles.schedulePlaceholder}>
            <Text style={[styles.schedulePlaceholderText, { color: colors.colorWhite }]}>
              {stageSchedule?.date
                ? new Date(stageSchedule.date).toLocaleDateString("fr-FR", {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "—"}
            </Text>
            {stageSchedule?.time && (
              <Text style={[styles.schedulePlaceholderTime, { color: colors.colorGray500 }]}>
                {stageSchedule.time} UTC
              </Text>
            )}
          </View>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  leaderContainerLayout: {
    borderTopRightRadius: Border.br_20,
    borderTopLeftRadius: Border.br_20,
    height: 56,
    width: "100%",
  },
  gapFlexBox: {
    justifyContent: "center",
    textAlign: "right",
    alignItems: "center",
    fontSize: FontSize.fs_17,
    fontWeight: "600",
    zIndex: 1,
  },
  leaderLayout1: {
    borderBottomLeftRadius: Border.br_20,
    borderBottomRightRadius: Border.br_20,
    height: 201,
    width: "100%",
  },
  leaderItemLayout: {
    flex: 1,
    fontFamily: FontFamily.driverBold,
  },
  leaderParentLayout: {
    zIndex: 1,
    width: "100%",
  },
  rowDividerBorder: {
    opacity: 0.15,
    width: "100%",
    borderTopWidth: 1,
    borderStyle: "solid",
  },
  leaderTypo: {
    fontFamily: FontFamily.driverBold,
    fontWeight: "400",
    fontSize: FontSize.fs_14,
    textAlign: "left",
    zIndex: 1,
  },
  dividerLine: {
    position: "absolute",
    height: Height.height_1,
    zIndex: 1,
  },
  contentRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  positionNumber: {
    minWidth: 20,
    justifyContent: "center",
    textAlign: "center",
    fontFamily: FontFamily.driverBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  initialText: {
    fontSize: FontSize.fs_17,
    fontWeight: "600",
    textAlign: "left",
    fontFamily: FontFamily.driverBold,
    zIndex: 1,
  },
  leaderContainerParent: {
    height: 257,
    width: "100%",
  },
  leaderContainerParentExpanded: {
    height: "auto",
    minHeight: 257,
  },
  leaderContainer: {
    paddingLeft: Padding.padding_24,
    paddingRight: Padding.padding_19,
    gap: 10,
    paddingBottom: 5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  leaderContainerChild: {
    display: "none",
  },
  image17Wrapper: {
    paddingTop: Padding.padding_2,
    height: Height.height_24,
    width: Width.width_69,
  },
  image17Icon: {
    height: Height.height_22,
    zIndex: 1,
    width: Width.width_69,
  },
  race: {
    width: 150,
    fontFamily: FontFamily.ntfGrant,
  },
  leaderData: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 250,
  },
  leaderDataExpanded: {
    maxHeight: 500,
  },
  schedulePlaceholder: {
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  schedulePlaceholderText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.ntfGrantBold,
    textAlign: "center",
  },
  schedulePlaceholderTime: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.ntfGrant,
  },
  leaderDataChild: {
    display: "none",
  },
  leaderDataItem: {
    height: Height.height_1,
  },
  leaderDetails: {
    gap: 4,
    flex: 1,
  },
  leaderboardRowContainer: {
    height: 44,
    marginBottom: 4,
  },
  leaderboardRow: {
    height: 44,
  },
  rowDivider: {
    top: 39,
    left: 0,
    position: "absolute",
    height: Height.height_1,
    zIndex: 1,
  },
  driverDetails: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  driverContainer: {
    gap: 12,
    paddingRight: 8,
    zIndex: 1,
    flexDirection: "row",
    alignItems: "center",
  },
  gap: {
    minWidth: 20,
  },
  imageWrapper: {
    width: 32,
    height: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  imageIcon: {
    width: 32,
    height: 32,
    zIndex: 1,
  },
  driverNameText: {
    textAlign: "left",
    fontFamily: FontFamily.driverBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
    zIndex: 1,
  },
  gapText: {
    fontWeight: "400",
    fontSize: FontSize.fs_14,
  },
  secondDriver: {
    paddingTop: Padding.padding_5,
    height: Height.height_24,
  },
  leaderContainerParentPlaceholder: {
    fontWeight: "400",
    fontSize: FontSize.fs_14,
  },
  lastDriver: {
    height: 31,
    paddingTop: 1,
    width: Width.width_10,
    zIndex: 1,
  },
  leaderContainerParentLeaderFirst: {
    height: 45,
    marginTop: -2,
  },
  leaderFirstItem: {
    top: 37,
    left: 0,
    position: "absolute",
    height: Height.height_1,
    zIndex: 1,
  },
  frameParent: {
    left: 4,
    top: 0,
    position: "absolute",
    height: Height.height_36,
  },
  driverRow: {
    gap: 12,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
  },
  wrapper: {
    paddingTop: 7,
  },
  timeGapParent: {
    marginTop: -2,
    height: Height.height_36,
  },
  timeGap: {
    top: 5,
    left: 193,
    height: Height.height_21,
    fontWeight: "300",
    fontSize: FontSize.fs_17,
    width: Width.width_67,
    position: "absolute",
  },
  gapContainer: {
    flex: 1,
    left: 0,
    height: Height.height_36,
  },
  gapContainerChild: {
    opacity: 0.15,
    width: "100%",
    borderTopWidth: 1,
    borderStyle: "solid",
  },
  interval: {
    left: 4,
    top: 0,
    position: "absolute",
    width: Width.width_13,
    justifyContent: "center",
    textAlign: "center",
    height: Height.height_36,
  },
  driverImageParent: {
    left: 40,
    width: 87,
    gap: 25,
    height: Height.height_34,
    flexDirection: "row",
  },
  driverImage: {
    paddingTop: 2,
    width: 39,
    height: 25,
  },
  m3: {
    top: 1,
    left: 310,
    position: "absolute",
  },
  gapDetailsParent: {
    marginTop: -2,
    height: Height.height_36,
  },
  gapDetails: {
    paddingRight: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  ver2: {
    textAlign: "left",
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  teamLogoPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  teamInitial: {
    fontSize: 10,
    fontFamily: FontFamily.interBold,
    fontWeight: "700",
  },
});

export default LiveLeaderboard;
