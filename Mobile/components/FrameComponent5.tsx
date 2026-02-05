import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  ImageSourcePropType,
  ScrollView,
} from "react-native";
import { Image } from "expo-image";
import Line3 from "../assets/Line-3.svg";
import {
  Color,
  Border,
  Width,
  FontFamily,
  LetterSpacing,
  FontSize,
  Height,
  Gap,
  Padding,
} from "../GlobalStyles";

export type LeaderboardRowProps = {
  position: string | number;
  logoSource: ImageSourcePropType;
  driverName: string;
  status?: string;
  initial?: string;
};

export const LeaderboardRow: React.FC<LeaderboardRowProps> = ({
  position,
  logoSource,
  driverName,
  status,
  initial,
}) => {
  return (
    <View
      style={[
        styles.leaderboardRow,
        styles.leaderParentLayout,
        styles.leaderboardRowContainer,
      ]}
    >
      <View style={[styles.rowDivider, styles.rowDividerBorder]} />
      <View style={styles.driverDetails}>
        <View style={styles.driverContainer}>
          <Text style={[styles.gap, styles.gapFlexBox]}>{position}</Text>
          <View style={styles.imageWrapper}>
            <Image
              style={styles.imageIcon}
              contentFit="contain"
              source={logoSource}
            />
          </View>
          <Text style={styles.driverNameText}>{driverName}</Text>
        </View>
        {status && (
          <View style={styles.wrapper}>
            <Text style={[styles.gapText, styles.leaderTypo]}>{status}</Text>
          </View>
        )}
        {initial && (
          <View style={styles.wrapper}>
            <Text style={styles.initialText}>{initial}</Text>
          </View>
        )}
      </View>
    </View>
  );
};

const FrameComponent5 = () => {
  return (
    <View style={styles.leaderContainerParent}>
      <View style={[styles.leaderContainer, styles.leaderContainerLayout]}>
        <View
          style={[styles.leaderContainerChild, styles.leaderContainerLayout]}
        />
        <View style={styles.image17Wrapper}>
          <Image
            style={styles.image17Icon}
            contentFit="cover"
            source={require("../assets/image-171.png")}
          />
        </View>
        <Text style={[styles.race, styles.gapFlexBox]}>RACE</Text>
      </View>
      <View style={[styles.leaderData, styles.leaderLayout1]}>
        <View style={[styles.leaderDataChild, styles.leaderLayout1]} />
        <Line3
          style={[styles.leaderDataItem, styles.leaderItemLayout]}
          width={Width.width_318_66}
          height={Height.height_1}
        />
        <ScrollView
          style={styles.leaderDetails}
          showsVerticalScrollIndicator={false}
        >
          <LeaderboardRow
            position="1"
            logoSource={require("../assets/pngimg-com-red-bull-PNG12-1.png")}
            driverName="VER"
            status="Leader"
            initial="M"
          />
          <LeaderboardRow
            position="1"
            logoSource={require("../assets/pngimg-com-red-bull-PNG12-1.png")}
            driverName="VER"
            status="Leader"
            initial="M"
          />
          <LeaderboardRow
            position="1"
            logoSource={require("../assets/pngimg-com-red-bull-PNG12-1.png")}
            driverName="VER"
            status="Leader"
            initial="M"
          />
          <LeaderboardRow
            position="1"
            logoSource={require("../assets/pngimg-com-red-bull-PNG12-1.png")}
            driverName="VER"
            status="Leader"
            initial="M"
          />
        </ScrollView>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  leaderContainerLayout: {
    backgroundColor: Color.colorGray200,
    borderTopRightRadius: Border.br_20,
    borderTopLeftRadius: Border.br_20,
    height: 56,
    width: Width.width_366,
  },
  gapFlexBox: {
    justifyContent: "center",
    textAlign: "center",
    alignItems: "center", 
    color: Color.colorWhite,
    fontFamily: FontFamily.driverBold,
    fontSize: FontSize.fs_17,
    fontWeight: "600",
    zIndex: 1,
  },
  leaderLayout1: {
    backgroundColor: Color.colorGray400,
    borderBottomLeftRadius: Border.br_20,
    borderBottomRightRadius: Border.br_20,
    height: 201,
    width: Width.width_366,
  },
  leaderItemLayout: {
    width: Width.width_318_66,
    color: Color.colorWhite,
  },
  leaderParentLayout: {
    zIndex: 1,
    width: Width.width_319_5,
  },
  rowDividerBorder: {
    opacity: 0.15,
    width: 320,
    borderTopWidth: 1,
    borderColor: Color.colorWhite,
    borderStyle: "solid",
  },
  leaderTypo: {
    fontFamily: FontFamily.driverBold,
    fontWeight: "400",
    fontSize: FontSize.fs_14,
    textAlign: "left",
    color: Color.colorWhite,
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
    color: Color.colorWhite,
    fontFamily: FontFamily.driverBold,
    fontSize: FontSize.fs_14,
    fontWeight: "600",
  },
  initialText: {
    color: Color.colorGold,
    fontSize: FontSize.fs_17,
    fontWeight: "600",
    textAlign: "left",
    fontFamily: FontFamily.driverBold,
    zIndex: 1,
  },
  leaderContainerParent: {
    height: 257,
    width: Width.width_366,
  },
  leaderContainer: {
    paddingLeft: Padding.padding_24,
    paddingTop: Padding.padding_15,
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
    width: 42,
  },
  leaderData: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 8,
    maxHeight: 250,
  },
  leaderDataChild: {
    display: "none",
  },
  leaderDataItem: {
    height: Height.height_1,
  },
  leaderDetails: {
    gap: 4,
    width: Width.width_319_5,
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
    color: Color.colorWhite,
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
    width: 319,
    left: 0,
    height: Height.height_36,
  },
  gapContainerChild: {
    opacity: 0.15,
    width: 320,
    borderTopWidth: 1,
    borderColor: Color.colorWhite,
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
});

export default FrameComponent5;
