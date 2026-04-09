import * as React from "react";
import { StyleSheet, View, Text, ActivityIndicator } from "react-native";
import { FontFamily, FontSize, Border } from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import type { AISuggestItem } from "../services/aiService";

interface AIPredictionCardProps {
  items: AISuggestItem[];
  narrative: string | null;
  isLoading: boolean;
  isUnavailable: boolean;
  isInitial?: boolean;
  onGenerate?: () => void;
  onClose?: () => void;
}

/** Medals for top 3 */
const MEDALS = ["🥇", "🥈", "🥉"];

/** Render a horizontal probability bar */
export const ProbabilityBar: React.FC<{ value: number; color: string }> = ({
  value,
  color,
}) => (
  <View style={barStyles.track}>
    <View
      style={[
        barStyles.fill,
        { width: `${Math.round(value * 100)}%`, backgroundColor: color },
      ]}
    />
  </View>
);

const barStyles = StyleSheet.create({
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "rgba(255,255,255,0.1)",
    flex: 1,
    overflow: "hidden",
  },
  fill: {
    height: 4,
    borderRadius: 2,
  },
});

const AIPredictionCard: React.FC<AIPredictionCardProps> = ({
  items,
  narrative,
  isLoading,
  isUnavailable,
  isInitial = false,
  onGenerate,
  onClose,
}) => {
  // We need to import Ionicons if we want a close icon
  const { Ionicons } = require("@expo/vector-icons");
  const { colors } = useTheme();

  const dynamicStyles = React.useMemo(
    () => ({
      card: {
        backgroundColor: colors.colorGray200,
      },
      header: {
        backgroundColor: colors.colorGray300,
      },
      headerTitle: {
        color: colors.colorWhite,
      },
      badgeText: {
        color: colors.colorGold,
      },
      loadingText: {
        color: colors.colorWhitesmoke,
      },
      unavailableText: {
        color: colors.colorWhitesmoke,
      },
      driverName: {
        color: colors.colorWhite,
      },
      narrativeContainer: {
        borderLeftColor: colors.colorGold,
      },
      narrativeQuote: {
        color: colors.colorGold,
      },
      narrativeText: {
        color: colors.colorWhitesmoke,
      },
      initialText: {
        color: colors.colorWhitesmoke,
      },
      buttonWrapper: {
        backgroundColor: colors.colorGold,
        shadowColor: colors.colorGold,
      },
      generateButton: {
        color: colors.colorGray300,
      },
    }),
    [colors]
  );

  return (
    <View style={[styles.card, dynamicStyles.card]}>
      {/* ── Header ── */}
      <View style={[styles.header, dynamicStyles.header]}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerIcon}>🤖</Text>
          <Text style={[styles.headerTitle, dynamicStyles.headerTitle]}>Pronostic IA</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.badge}>
            <Text style={[styles.badgeText, dynamicStyles.badgeText]}>AVANT COURSE</Text>
          </View>
          {onClose && (
            <Ionicons
              name="close"
              size={20}
              color={colors.colorWhitesmoke}
              onPress={onClose}
              style={{ marginLeft: 8 }}
            />
          )}
        </View>

      </View>

      {/* ── Body ── */}
      {isInitial ? (
        <View style={styles.initialContainer}>
          <Text style={[styles.initialText, dynamicStyles.initialText]}>
            Prêt pour une analyse prédictive ?
          </Text>
          <View style={[styles.buttonWrapper, dynamicStyles.buttonWrapper]}>
            <Text
              style={[styles.generateButton, dynamicStyles.generateButton]}
              onPress={onGenerate}
            >
              Consulter le pronostic IA
            </Text>
          </View>
        </View>
      ) : isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="small" color={colors.colorGold} />
          <Text style={[styles.loadingText, dynamicStyles.loadingText]}>
            Génération du pronostic en cours…
          </Text>
        </View>
      ) : isUnavailable || items.length === 0 ? (
        <View style={styles.unavailableContainer}>
          <Text style={[styles.unavailableText, dynamicStyles.unavailableText]}>
            Pronostic IA non disponible
          </Text>
          <Text style={styles.unavailableSubText}>
            Le service IA est hors ligne ou les données de la course ne sont
            pas encore disponibles.
          </Text>
        </View>
      ) : (
        <>
          {/* ── Top 5 list ── */}
          <View style={styles.list}>
            {items.map((item, index) => {
              const podiumPct = Math.round(item.proba_podium * 100);
              const barColor =
                index === 0
                  ? colors.colorGold
                  : index === 1
                    ? "#C0C0C0"
                    : index === 2
                      ? "#CD7F32"
                      : colors.colorMediumseagreen;

              return (
                <View key={item.driver_id} style={styles.driverRow}>
                  {/* Position medal or number */}
                  <Text style={styles.medal}>
                    {index < 3 ? MEDALS[index] : `${index + 1}.`}
                  </Text>

                  <View style={styles.driverInfo}>
                    <View style={styles.driverNameRow}>
                      <Text style={[styles.driverName, dynamicStyles.driverName]}>
                        {item.driver_code || item.driver_name || item.driver_id.toUpperCase().replace(/_/g, " ")}
                      </Text>
                      <Text style={[styles.pct, { color: barColor }]}>
                        {podiumPct}%
                      </Text>
                    </View>
                    <ProbabilityBar value={item.proba_podium} color={barColor} />
                  </View>
                </View>
              );
            })}
          </View>

          {/* ── Narrative phrase ── */}
          {narrative ? (
            <View style={[styles.narrativeContainer, dynamicStyles.narrativeContainer]}>
              <Text style={[styles.narrativeQuote, dynamicStyles.narrativeQuote]}>"</Text>
              <Text style={[styles.narrativeText, dynamicStyles.narrativeText]}>{narrative}</Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: Border.br_20,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,204,0,0.25)",
    width: "100%",
  },

  /* Header */
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
  },

  headerIcon: {
    fontSize: 18,
  },
  headerTitle: {
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_16,
    letterSpacing: 0.5,
  },
  badge: {
    backgroundColor: "rgba(255,204,0,0.15)",
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: "rgba(255,204,0,0.3)",
  },
  badgeText: {
    fontFamily: FontFamily.interSemiBold,
    fontSize: 9,
    letterSpacing: 1,
  },

  /* Loading */
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 20,
    justifyContent: "center",
  },
  loadingText: {
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },

  /* Unavailable */
  unavailableContainer: {
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  unavailableText: {
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
  },
  unavailableSubText: {
    color: "rgba(255,255,255,0.35)",
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    textAlign: "center",
  },

  /* Driver list */
  list: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 8,
    gap: 14,
  },
  driverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  medal: {
    fontSize: 16,
    width: 26,
    textAlign: "center",
  },
  driverInfo: {
    flex: 1,
    gap: 5,
  },
  driverNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  driverName: {
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
    letterSpacing: 0.5,
  },
  pct: {
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_12,
  },

  /* Narrative */
  narrativeContainer: {
    marginHorizontal: 16,
    marginBottom: 16,
    marginTop: 4,
    backgroundColor: "rgba(255,204,0,0.06)",
    borderRadius: 10,
    borderLeftWidth: 3,
    // borderLeftColor set dynamically via useTheme
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 2,
  },
  narrativeQuote: {
    fontSize: 22,
    fontFamily: FontFamily.interBold,
    lineHeight: 14,
    opacity: 0.7,
  },
  narrativeText: {
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    fontStyle: "italic",
    lineHeight: 18,
  },

  /* Initial state */
  initialContainer: {
    padding: 24,
    alignItems: "center",
    gap: 16,
  },
  initialText: {
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    textAlign: "center",
    opacity: 0.8,
  },
  buttonWrapper: {
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 12,
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  generateButton: {
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_14,
    textAlign: "center",
  },
});

export default AIPredictionCard;
