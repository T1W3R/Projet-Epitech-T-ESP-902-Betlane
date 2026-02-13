import { Dimensions, PixelRatio } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

// Dimensions de référence (iPhone 14 / design Figma)
const BASE_WIDTH = 393;
const BASE_HEIGHT = 852;

const getDims = () => Dimensions.get("window");

/**
 * Scale une valeur basée sur la largeur de l'écran
 */
export const scaleW = (size: number): number => {
  const { width } = getDims();
  return Math.round((width / BASE_WIDTH) * size);
};

/**
 * Scale une valeur basée sur la hauteur de l'écran
 */
export const scaleH = (size: number): number => {
  const { height } = getDims();
  return Math.round((height / BASE_HEIGHT) * size);
};

/**
 * Scale une taille de police (évite les trop grandes variations)
 */
export const scaleFont = (size: number): number => {
  const { width } = getDims();
  const scale = Math.min(width / BASE_WIDTH, 1.3);
  return Math.round(PixelRatio.roundToNearestPixel(size * scale));
};

/**
 * Retourne les dimensions actuelles de l'écran
 */
export const getScreenDimensions = () => getDims();

/** Largeur max du contenu avec padding */
export const getContentMaxWidth = () => {
  const { width } = getDims();
  return Math.min(scaleW(366), width - scaleW(28));
};

const HEADER_CONTENT_HEIGHT = 57;

/** Hook pour obtenir la hauteur du header (identique à Header.tsx) */
export const useHeaderHeight = () => {
  const insets = useSafeAreaInsets();
  return insets.top + HEADER_CONTENT_HEIGHT;
};
