import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Modal,
  Animated,
} from "react-native";
import {
  Color,
  FontFamily,
  FontSize,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useHeaderHeight } from "../utils/responsive";
import { RaceStage } from "../src/data/mockData";
import { ChevronDown } from "lucide-react-native";

interface StageDropdownProps {
  selectedStage: RaceStage;
  onStageSelect: (stage: RaceStage) => void;
  stages: RaceStage[];
  stageLabels: Record<RaceStage, string>;
}

const StageDropdown: React.FC<StageDropdownProps> = ({
  selectedStage,
  onStageSelect,
  stages,
  stageLabels,
}) => {
  const headerHeight = useHeaderHeight();
  const [isVisible, setIsVisible] = React.useState(false);
  const [opacity] = React.useState(new Animated.Value(0));

  React.useEffect(() => {
    Animated.timing(opacity, {
      toValue: isVisible ? 1 : 0,
      duration: 200,
      useNativeDriver: true,
    }).start();
  }, [isVisible, opacity]);

  const toggleDropdown = () => setIsVisible(!isVisible);
  const selectStage = (stage: RaceStage) => {
    onStageSelect(stage);
    setIsVisible(false);
  };

  return (
    <>
      <View style={styles.container}>
        <Pressable style={styles.dropdownButton} onPress={toggleDropdown}>
          <View style={styles.dropdownContent}>
            <Text style={styles.dropdownText}>
              {stageLabels[selectedStage]}
            </Text>
            <View
              style={{ transform: [{ rotate: isVisible ? "180deg" : "0deg" }] }}
            >
              <ChevronDown size={18} color={Color.colorWhite} />
            </View>
          </View>
        </Pressable>
      </View>

      <Modal
        visible={isVisible}
        transparent={true}
        animationType="none"
        onRequestClose={() => setIsVisible(false)}
      >
        <Pressable
          style={[styles.modalOverlay, { paddingTop: 165, paddingRight: 40 }]}
          onPress={() => setIsVisible(false)}
        >
          <View style={styles.dropdownWrapper}>
            <Animated.View
              style={[styles.dropdownList, { opacity }]}
              onStartShouldSetResponder={() => true}
            >
              {stages.map((stage) => (
                <Pressable
                  key={stage}
                  style={[
                    styles.stageItem,
                    selectedStage === stage && styles.selectedStageItem,
                  ]}
                  onPress={() => selectStage(stage)}
                >
                  <Text
                    style={[
                      styles.stageItemText,
                      selectedStage === stage && styles.selectedStageItemText,
                    ]}
                  >
                    {stageLabels[stage]}
                  </Text>
                </Pressable>
              ))}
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
    gap: 6,
  },
  dropdownText: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.ntfGrantBold,
    color: Color.colorWhite,
    fontWeight: "600",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "flex-start",
    alignItems: "center",
  },
  dropdownWrapper: {
    alignItems: "flex-end",
    width: "100%",
  },
  dropdownList: {
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_6,
    width: 110,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
    overflow: "hidden",
  },
  stageItem: {
    paddingVertical: Padding.padding_12,
    paddingHorizontal: Padding.padding_16,
    borderBottomWidth: 1,
    borderBottomColor: Color.colorGray400,
    alignItems: "flex-end",
    paddingRight: 30,
  },
  selectedStageItem: {
    backgroundColor: Color.colorGray400,
  },
  stageItemText: {
    fontSize: FontSize.fs_16,
    color: Color.colorWhite,
    fontFamily: FontFamily.ntfGrantBold,
  },
  selectedStageItemText: {
    color: Color.colorGold,
  },
});

export default StageDropdown;
