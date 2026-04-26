import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  FlatList,
  Animated,
  Modal,
} from "react-native";
import {
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";
import { Race, EMULATOR_TEST_RACE_ID } from "../../src/data/mockData";
import { useF1SeasonData } from "../hooks/useF1SeasonData";
import { ChevronDown } from "lucide-react-native";

interface RaceDropdownProps {
  selectedRace: Race;
  onRaceSelect: (race: Race) => void;
  /** Course en direct ou terminée (ajoutée en tête de liste) */
  liveRace?: Race | null;
}

const MAX_HEIGHT = 400;

const RaceDropdown: React.FC<RaceDropdownProps> = ({
  selectedRace,
  onRaceSelect,
  liveRace,
}) => {
  const { allRaces } = useF1SeasonData();
  const racesList = React.useMemo(() => {
    if (!liveRace) return allRaces;
    const liveYear = liveRace.date ? new Date(liveRace.date).getFullYear() : 0;
    const liveCountry = (liveRace.country || "").toLowerCase();
    const isEmulatorLive =
      liveRace.id === "emulator-race" || liveRace.id === EMULATOR_TEST_RACE_ID;
    const matchIndex = allRaces.findIndex((r) => {
      if (isEmulatorLive && r.id === EMULATOR_TEST_RACE_ID) return true;
      const rYear = r.date ? new Date(r.date).getFullYear() : 0;
      const rCountry = (r.country || "").toLowerCase();
      return rYear === liveYear && rCountry === liveCountry;
    });
    if (matchIndex >= 0) {
      const next = [...allRaces];
      const apiRace = allRaces[matchIndex];
      next[matchIndex] = {
        ...liveRace,
        schedule: apiRace.schedule,
        isSprintWeekend: apiRace.isSprintWeekend,
        circuitImage: liveRace.circuitImage ?? apiRace.circuitImage,
      };
      return next;
    }
    const matchForImage = allRaces.find((r) => {
      const rCountry = (r.country || "").toLowerCase();
      return rCountry === liveCountry;
    });
    const liveWithImage = matchForImage
      ? { ...liveRace, circuitImage: matchForImage.circuitImage }
      : liveRace;
    return [liveWithImage, ...allRaces];
  }, [allRaces, liveRace]);
  const headerHeight = useHeaderHeight();
  const [isVisible, setIsVisible] = React.useState(false);
  const [modalVisible, setModalVisible] = React.useState(false);
  const [opacity] = React.useState(new Animated.Value(0));
  const [rotateValue] = React.useState(new Animated.Value(0));
  const [scaleY] = React.useState(new Animated.Value(0));
  const [translateY] = React.useState(new Animated.Value(0));
  const dropdownRef = React.useRef<View>(null);

  React.useEffect(() => {
    if (isVisible) {
      // Ouvrir le Modal d'abord
      setModalVisible(true);

      // Réinitialiser les valeurs pour l'ouverture (part du haut)
      opacity.setValue(0);
      scaleY.setValue(0);
      translateY.setValue(-MAX_HEIGHT / 2);

      // Puis démarrer l'animation d'ouverture (du haut vers le bas)
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(rotateValue, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scaleY, {
          toValue: 1,
          tension: 65,
          friction: 11,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start();
    } else if (modalVisible) {
      // Démarrer l'animation de fermeture (du bas vers le haut)
      // Pour fermer du bas vers le haut, le contenu doit se réduire vers le haut
      // Donc translateY va vers le haut (négatif) pendant que scaleY se réduit
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(rotateValue, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(scaleY, {
          toValue: 0,
          duration: 250,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -MAX_HEIGHT / 2,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Fermer le Modal seulement après que l'animation soit terminée
        setModalVisible(false);
        // Réinitialiser les valeurs pour la prochaine ouverture
        translateY.setValue(-MAX_HEIGHT / 2);
      });
    }
  }, [isVisible, modalVisible]);

  const toggleDropdown = () => {
    setIsVisible(!isVisible);
  };

  const selectRace = (race: Race) => {
    onRaceSelect(race);
    setIsVisible(false);
  };

  // ChevronDown pointe vers le bas par défaut, rotation de 180deg pour pointer vers le haut quand ouvert
  const rotateInterpolate = rotateValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  const renderRaceItem = ({ item }: { item: Race }) => (
    <Pressable
      style={[
        styles.raceItem,
        selectedRace.id === item.id && styles.selectedRaceItem,
      ]}
      onPress={() => selectRace(item)}
    >
      <Text
        style={[
          styles.raceItemText,
          selectedRace.id === item.id && styles.selectedRaceItemText,
        ]}
      >
        {item.name}
      </Text>
      <Text style={styles.raceItemCountry}>{item.country}</Text>
    </Pressable>
  );

  return (
    <>
      <View style={styles.container}>
        <Pressable style={styles.dropdownButton} onPress={toggleDropdown}>
          <View style={styles.dropdownContent}>
            <Animated.View
              style={{
                transform: [{ rotate: rotateInterpolate }],
              }}
            >
              <ChevronDown size={24} color={Color.colorWhite} />
            </Animated.View>
            <Text style={styles.dropdownText}>{selectedRace.name}</Text>
          </View>
        </Pressable>
      </View>

      <Modal
        visible={modalVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => setIsVisible(false)}
      >
        <Pressable
          style={[styles.modalOverlay, { paddingTop: headerHeight }]}
          onPress={() => setIsVisible(false)}
        >
          <View style={styles.dropdownWrapper}>
            <Animated.View
              ref={dropdownRef}
              style={[
                styles.dropdownList,
                {
                  opacity: opacity,
                  overflow: "hidden",
                  transform: [{ scaleY: scaleY }, { translateY: translateY }],
                },
              ]}
            >
              <FlatList
                data={racesList}
                renderItem={renderRaceItem}
                keyExtractor={(item) => item.id}
                showsVerticalScrollIndicator={true}
                style={styles.flatList}
                nestedScrollEnabled={true}
              />
            </Animated.View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "relative",
    zIndex: 2,
  },
  dropdownButton: {
    paddingVertical: Padding.padding_5,
    paddingHorizontal: Padding.padding_8,
    zIndex: 1001,
  },
  dropdownContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dropdownText: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.ntfGrantBold,
    color: Color.colorWhite,
    fontWeight: "600",
  },
  dropdownArrow: {
    fontSize: FontSize.fs_12,
    color: Color.colorWhite,
    opacity: 0.7,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  dropdownWrapper: {
    alignItems: "center",
    width: "100%",
  },
  dropdownList: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    width: 300,
    maxHeight: MAX_HEIGHT,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
  flatList: {
    padding: Padding.padding_8,
  },
  raceItem: {
    paddingVertical: Padding.padding_12,
    paddingHorizontal: Padding.padding_16,
    borderBottomWidth: 1,
    borderBottomColor: Color.colorGray400,
    alignItems: "center",
  },
  selectedRaceItem: {
    backgroundColor: Color.colorGray200,
  },
  raceItemText: {
    fontSize: FontSize.fs_17,
    color: Color.colorWhite,
    fontFamily: FontFamily.ntfGrantBold,
    alignSelf: "center",
    textAlign: "center",
  },
  selectedRaceItemText: {
    color: Color.colorGold,
  },
  raceItemCountry: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.ntfGrant,
    color: Color.colorWhite,
    opacity: 0.7,
    marginTop: 2,
  },
});

export default RaceDropdown;
