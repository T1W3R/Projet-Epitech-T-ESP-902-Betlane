import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  FlatList,
} from "react-native";
import {
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { Race, allRaces } from "../../src/data/mockData";
import { ChevronDown } from "lucide-react-native";

interface RaceDropdownProps {
  selectedRace: Race;
  onRaceSelect: (race: Race) => void;
}

const RaceDropdown: React.FC<RaceDropdownProps> = ({
  selectedRace,
  onRaceSelect,
}) => {
  const [isVisible, setIsVisible] = React.useState(false);

  const toggleDropdown = () => {
    setIsVisible(!isVisible);
  };

  const selectRace = (race: Race) => {
    onRaceSelect(race);
    setIsVisible(false);
  };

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
    <View style={styles.container}>
      <Pressable style={styles.dropdownButton} onPress={toggleDropdown}>
        <View style={styles.dropdownContent}>
          <ChevronDown size={24} color={Color.colorWhite} />
          <Text style={styles.dropdownText}>{selectedRace.name}</Text>
        </View>
      </Pressable>

      <Modal
        visible={isVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setIsVisible(false)}
        >
          <Pressable
            style={styles.dropdownList}
            onPress={(e) => e.stopPropagation()}
          >
            <FlatList
              data={allRaces}
              renderItem={renderRaceItem}
              keyExtractor={(item) => item.id}
              showsVerticalScrollIndicator={true}
              style={styles.flatList}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: "relative",
  },
  dropdownButton: {
    paddingVertical: Padding.padding_5,
    paddingHorizontal: Padding.padding_8,
  },
  dropdownContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  dropdownText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.undefined,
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
    paddingTop: 170,
  },
  dropdownList: {
    backgroundColor: Color.colorGray300,
    borderRadius: Border.br_6,
    width: 300,
    maxHeight: 400,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  flatList: {
    padding: Padding.padding_8,
  },
  raceItem: {
    paddingVertical: Padding.padding_12,
    paddingHorizontal: Padding.padding_16,
    borderBottomWidth: 1,
    borderBottomColor: Color.colorGray400,
  },
  selectedRaceItem: {
    backgroundColor: Color.colorGray200,
  },
  raceItemText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.undefined,
    color: Color.colorWhite,
    fontWeight: "600",
  },
  selectedRaceItemText: {
    color: Color.colorGold,
  },
  raceItemCountry: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    opacity: 0.7,
    marginTop: 2,
  },
});

export default RaceDropdown;
