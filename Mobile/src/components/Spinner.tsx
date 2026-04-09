/**
 * Spinner / Loader - Utilise ActivityIndicator de React Native
 *
 * PARAMÉTRAGE :
 * - size: "small" | "large" (ou number >= 40 → large, < 40 → small)
 * - color: string (ex: Color.colorGold, "#fff")
 * - style: style du conteneur
 * - debug: true = bordure rouge + fond pour vérifier le rendu
 *
 * DEBUG : Ajouter debug={true} au Spinner pour afficher une bordure rouge
 * et vérifier si le composant est rendu (ex: <Spinner size={48} debug />)
 *
 * Fichier : Mobile/src/components/Spinner.tsx
 */
import * as React from "react";
import { StyleSheet, View, ActivityIndicator } from "react-native";
import { useTheme } from "../store/theme/ThemeContext";

type SpinnerProps = {
  /** "small" | "large" - React Native ne supporte que ces 2 tailles natives */
  size?: number | "small" | "large";
  /** Couleur du spinner (ex: Color.colorGold, "#fff", "red") */
  color?: string;
  /** Style additionnel pour le conteneur */
  style?: object;
  /** Affiche une bordure rouge pour debug - vérifier si le composant est rendu */
  debug?: boolean;
};

const Spinner: React.FC<SpinnerProps> = ({
  size = 40,
  color,
  style,
  debug = false,
}) => {
  const { colors } = useTheme();
  const resolvedColor = color ?? colors.colorGold;
  const activitySize =
    typeof size === "string" ? size : size >= 40 ? "large" : "small";
  return (
    <View
      style={[
        styles.wrapper,
        style,
        debug && styles.debug,
      ]}
    >
      <ActivityIndicator size={activitySize} color={resolvedColor} />
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    justifyContent: "center",
    alignItems: "center",
    minWidth: 40,
    minHeight: 40,
  },
  debug: {
    borderWidth: 2,
    borderColor: "red",
    backgroundColor: "rgba(255,0,0,0.15)",
  },
});

export default Spinner;
