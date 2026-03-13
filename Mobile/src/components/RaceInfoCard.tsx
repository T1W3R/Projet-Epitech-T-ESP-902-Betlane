import * as React from "react";
import { StyleSheet, View, Text } from "react-native";
import { Image } from "expo-image";
import {
  Color,
  Border,
  Width,
  Padding,
  Height,
  FontSize,
  FontFamily,
  LetterSpacing,
  Gap,
} from "../../GlobalStyles";
import { Race } from "../../src/data/mockData";

// Mapping des pays vers leurs émojis de drapeau (FR + EN pour API f1api.dev)
const countryFlags: Record<string, string> = {
  Bahreïn: "🇧🇭",
  Bahrain: "🇧🇭",
  "Arabie Saoudite": "🇸🇦",
  "Arabie saoudite": "🇸🇦",
  "Saudi Arabia": "🇸🇦",
  Australie: "🇦🇺",
  Australia: "🇦🇺",
  Japon: "🇯🇵",
  Japan: "🇯🇵",
  Chine: "🇨🇳",
  China: "🇨🇳",
  "États-Unis": "🇺🇸",
  "United States": "🇺🇸",
  Italie: "🇮🇹",
  Italy: "🇮🇹",
  Monaco: "🇲🇨",
  Canada: "🇨🇦",
  Espagne: "🇪🇸",
  Spain: "🇪🇸",
  Autriche: "🇦🇹",
  Austria: "🇦🇹",
  "Grande-Bretagne": "🇬🇧",
  "Royaume-Uni": "🇬🇧",
  "Great Britain": "🇬🇧",
  Hongrie: "🇭🇺",
  Hungary: "🇭🇺",
  Belgique: "🇧🇪",
  Belgium: "🇧🇪",
  "Pays-Bas": "🇳🇱",
  Netherlands: "🇳🇱",
  Azerbaïdjan: "🇦🇿",
  Azerbaijan: "🇦🇿",
  Singapour: "🇸🇬",
  Singapore: "🇸🇬",
  Mexique: "🇲🇽",
  Mexico: "🇲🇽",
  Brésil: "🇧🇷",
  Brazil: "🇧🇷",
  Qatar: "🇶🇦",
  "Émirats Arabes Unis": "🇦🇪",
  "Émirats arabes unis": "🇦🇪",
  "United Arab Emirates": "🇦🇪",
  Switzerland: "🇨🇭",
};

interface RaceInfoCardProps {
  race?: Race;
  currentLap?: number;
  totalLaps?: number;
  circuitInfo?: {
    circuitName: string;
    circuitKey: number;
    location: string;
    countryCode: string;
  };
}

const RaceInfoCard: React.FC<RaceInfoCardProps> = ({
  race = {
    id: "mexico-2024",
    name: "GP du Mexique",
    circuit: "Autódromo Hermanos Rodríguez",
    country: "Mexique",
    date: "2024-10-27",
    distance: 305.879,
    laps: 71,
    status: "live",
  },
  currentLap,
  totalLaps,
  circuitInfo,
}) => {
  // Utilise les infos du circuit si disponibles
  const displayCircuit =
    circuitInfo?.circuitName || circuitInfo?.location || race.circuit;
  const displayCountry = race.country;
  const countryFlag = countryFlags[race.country] || "🏁";

  // Utilise totalLaps si disponible (pour les courses en direct), sinon utilise race.laps
  const displayLaps = totalLaps || race.laps;
  const displayDistance = race.distance > 0 ? race.distance : 305.9;
  const lapDistance = displayLaps > 0 ? displayDistance / displayLaps : 4.308;

  // Utilise l'image du circuit ou une image par défaut
  const defaultCircuitImage = require("../../assets/circuit/monza.png");
  const circuitImageSource = race.circuitImage
    ? typeof race.circuitImage === "string"
      ? { uri: race.circuitImage }
      : race.circuitImage
    : defaultCircuitImage;

  return (
    <View style={styles.frameParent}>
      <View style={[styles.rectangleParent, styles.frameChildLayout]}>
        <View style={[styles.frameChild, styles.frameChildLayout]} />
        <View style={styles.imageRaceContainer}>
          <Image
            style={styles.image17Icon}
            contentFit="cover"
            source={require("../../assets/f1-logo.png")}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[styles.race, styles.raceFlexBox]}>RACE</Text>
          {race.isSprintWeekend && (
            <Text style={[styles.race, styles.raceFlexBox, { fontSize: 10, opacity: 0.9 }]}>
              SPRINT
            </Text>
          )}
        </View>
      </View>
      <View style={[styles.courseDetails, styles.courseLayout]}>
        <View style={[styles.courseDetailsChild, styles.courseLayout]} />
        <Text style={[styles.km, styles.lapsFlexBox, styles.boldText]}>
          {displayDistance.toFixed(1)}KM
        </Text>
        <View style={styles.infosCourse}>
          <View style={styles.nooflaps}>
            <View style={styles.nooflaps2}>
              <View style={[styles.lapsContainer, styles.containerSpaceBlock]}>
                <Text
                  style={[
                    styles.noOfLaps,
                    styles.noOfLapsTypo,
                    styles.boldText,
                  ]}
                >
                  No. of laps
                </Text>
              </View>
              <Text style={[styles.lapsValue, styles.km2Typo]}>
                {displayLaps}
              </Text>
            </View>
          </View>
          <View style={styles.distance}>
            <View
              style={[styles.distanceContainer, styles.containerSpaceBlock]}
            >
              <Text
                style={[styles.raceDistance, styles.km2Layout, styles.boldText]}
              >
                Race distance
              </Text>
            </View>
            <Text style={[styles.km2, styles.km2Layout]}>
              {lapDistance.toFixed(3)} km
            </Text>
          </View>
          <Image
            style={styles.path4169Icon}
            contentFit="contain"
            source={circuitImageSource}
          />
        </View>
        <View style={styles.countryParent}>
          <Text style={[styles.country, styles.lapsFlexBox, styles.boldText]}>
            {displayCountry}
          </Text>
          <View style={styles.locationIndicator}>
            <Text style={styles.flagEmoji}>{countryFlag}</Text>
          </View>
        </View>
        <Text style={[styles.circuitName, styles.raceFlexBox]}>
          {displayCircuit}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  boldText: {
    fontFamily: FontFamily.ntfGrantBold,
  },
  frameChildLayout: {
    backgroundColor: Color.colorGray200,
    alignItems: "center",
    borderTopRightRadius: Border.br_20,
    borderTopLeftRadius: Border.br_20,
    height: 55,
    width: "100%",
  },
  raceFlexBox: {
    textAlign: "left",
    color: Color.colorWhite,
  },
  courseLayout: {
    backgroundColor: Color.colorGray400,
    borderBottomLeftRadius: Border.br_20,
    borderBottomRightRadius: Border.br_20,
    height: 150,
    width: "100%",
  },
  lapsFlexBox: {
    textAlign: "left",
    color: Color.colorWhite,
  },
  containerSpaceBlock: {
    paddingBottom: Padding.padding_0,
    height: Height.height_21,
    flexDirection: "row",
  },
  noOfLapsTypo: {
    fontSize: FontSize.fs_16,
    marginBottom: -1,
    fontFamily: FontFamily.ntfGrant,
    height: Height.height_22,
  },
  km2Typo: {
    fontFamily: FontFamily.ntfGrant,
    fontWeight: "700",
    fontSize: FontSize.fs_12,
    height: Height.height_15,
  },
  km2Layout: {
    width: 102,
    textAlign: "left",
    color: Color.colorWhite,
  },
  frameParent: {
    height: 204,
    paddingBottom: 4,
    gap: 0,
    width: "100%",
  },
  rectangleParent: {
    paddingLeft: Padding.padding_24,
    paddingRight: Padding.padding_18,
    paddingBottom: 5,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  frameChild: {
    display: "none",
  },
  imageRaceContainer: {
    height: 23,
    paddingTop: Padding.padding_1,
    width: Width.width_69,
  },
  image17Icon: {
    zIndex: 1,
    height: Height.height_22,
    width: Width.width_69,
  },
  race: {
    fontSize: FontSize.fs_16,
    letterSpacing: 1.2,
    fontFamily: FontFamily.ntfGrant,
    zIndex: 1,
    fontWeight: "600",
  },
  courseDetails: {
    zIndex: 1,
    paddingHorizontal: Padding.padding_24,
    paddingVertical: 13,
  },
  courseDetailsChild: {
    zIndex: 1,
    display: "none",
  },
  km: {
    fontSize: FontSize.fs_20,
    letterSpacing: 1.5,
    zIndex: 2,
    fontWeight: "600",
    fontFamily: FontFamily.ntfGrant,
    paddingBottom: 7,
  },
  infosCourse: {
    width: 177,
    justifyContent: "space-between",
    gap: Gap.gap_20,
    marginTop: -1,
    paddingBottom: 7,
    zIndex: 2,
    alignItems: "center",
    flexDirection: "row",
  },
  nooflaps: {
    height: Height.height_40,
    width: 70,
    flex: 1,
  },
  nooflaps2: {
    top: 0,
    left: 0,
    width: 70,
    position: "absolute",
    height: Height.height_36,
  },
  lapsContainer: {
    width: 70,
  },
  noOfLaps: {
    textAlign: "left",
    color: Color.colorWhite,
    width: 70,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.ntfGrant,
  },
  lapsValue: {
    textAlign: "left",
    color: Color.colorWhite,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
    fontFamily: FontFamily.ntfGrant,
  },
  distance: {
    width: 70,
    paddingBottom: Padding.padding_4,
    height: Height.height_40,
    flex: 1,
  },
  distanceContainer: {
    width: 70,
  },
  raceDistance: {
    fontSize: FontSize.fs_14,
    marginBottom: -1,
    fontFamily: FontFamily.ntfGrant,
    height: Height.height_22,
  },
  km2: {
    fontFamily: FontFamily.ntfGrant,
    fontWeight: "700",
    fontSize: FontSize.fs_14,
    height: Height.height_15,
  },
  path4169Icon: {
    height: 150,
    width: 200,
    right: -170,
    top: -45,
    position: "absolute",
    zIndex: 2,
    color: Color.colorWhite,
  },
  countryParent: {
    width: 170,
    justifyContent: "space-between",
    height: Height.height_28,
    marginTop: -1,
    flexDirection: "row",
  },
  country: {
    fontSize: FontSize.fs_17,
    zIndex: 2,
    fontWeight: "600",
    fontFamily: FontFamily.ntfGrant,
  },
  locationIndicator: {
    height: Height.height_24,
    paddingTop: Padding.padding_4,
    width: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  flagEmoji: {
    fontSize: 27,
    zIndex: 99,
    height: 35,
  },
  circuitName: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.ntfGrant,
    zIndex: 3,
    marginTop: -1,
  },
});

export default RaceInfoCard;
