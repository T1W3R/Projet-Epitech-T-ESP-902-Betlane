import * as React from "react";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import TeamCard from "./TeamCard";
import { Width, Height } from "../../GlobalStyles";

const TeamCardWithImage = () => {
  return (
    <View style={styles.component3Parent}>
      <TeamCard
        component2Position="absolute"
        component2Top={0}
        component2Left={0}
        frameViewBackgroundColor="#efefef"
        rectangleViewBackgroundColor="#efefef"
        showImage1Icon={false}
        name1="Seconde écurie"
        desc="Mini desc"
      />
      <Image
        style={styles.imagepsd2Icon}
        contentFit="cover"
        source={require("../../assets/image-psd-2.png")}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  component3Parent: {
    width: Width.width_393,
    height: Height.height_57,
  },
  imagepsd2Icon: {
    position: "absolute",
    top: 16,
    left: 23,
    width: Width.width_32,
    height: Height.height_18,
    zIndex: 1,
  },
});

export default TeamCardWithImage;
