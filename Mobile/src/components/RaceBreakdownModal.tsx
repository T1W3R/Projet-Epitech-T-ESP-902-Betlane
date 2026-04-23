import React from "react";
import {
  Modal,
  View,
  Text,
  ScrollView,
  Pressable,
  StyleSheet,
  Image,
  ActivityIndicator,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  Color,
  FontFamily,
  FontSize,
  Border,
  Padding,
} from "../../GlobalStyles";
import {
  fetchRaceBreakdown,
  RaceBreakdown,
  RaceBreakdownBet,
  RaceBreakdownStanding,
} from "../services/predictionService";
import { resolveImageUrl } from "../services/chatService";
import type { RaceStage } from "../data/mockData";

type Props = {
  visible: boolean;
  onClose: () => void;
  raceId?: string;
  teamId?: string;
  stage?: string;
  raceName?: string;
};

const STAGE_LABELS_FR: Record<string, string> = {
  race: "course",
  sprint: "sprint",
  qualifying: "qualifications",
  sprint_qualifying: "qualifs sprint",
};

const BET_TYPE_LABELS: Record<string, string> = {
  winner: "Vainqueur",
  podium: "Podium (ordre exact)",
  top10: "Top 10",
  winner_exact: "Vainqueur exact",
  podium_exact_order: "Podium (ordre exact)",
  podium_any_order: "Podium (tout ordre)",
  top3_driver: "Pilote top 3",
  top5_driver: "Pilote top 5",
  top10_driver: "Pilote top 10",
  fastest_lap: "Meilleur tour",
  team_winner: "Écurie gagnante",
  number_of_dnfs_exact: "Nb d'abandons exact",
  number_of_dnfs_range: "Nb d'abandons (plage)",
  safety_car_yes_no: "Safety car",
  virtual_safety_car: "VSC",
  first_dnf: "Premier abandon",
  first_crash: "Premier crash",
  last_driver: "Dernier pilote",
  driver_penalty: "Pénalité pilote",
  most_positions_gained: "+ de places gagnées",
};

function formatDriverLabel(id: string | null | undefined): string {
  if (!id) return "—";
  const s = String(id).toLowerCase().trim();
  if (!s) return "—";
  if (s.length <= 3) return s.toUpperCase();
  const parts = s.split(/[_\s-]+/).filter(Boolean);
  const last = parts[parts.length - 1] || s;
  return last.charAt(0).toUpperCase() + last.slice(1);
}

const RaceBreakdownModal: React.FC<Props> = ({
  visible,
  onClose,
  raceId,
  teamId,
  stage,
  raceName,
}) => {
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [data, setData] = React.useState<RaceBreakdown | null>(null);
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(
    null,
  );

  React.useEffect(() => {
    if (!visible) return;
    if (!raceId || !teamId) {
      setError("Données manquantes pour charger le classement.");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setSelectedUserId(null);
    fetchRaceBreakdown(raceId, teamId, (stage as RaceStage) || "race")
      .then((r) => {
        if (!cancelled) setData(r);
      })
      .catch((e) => {
        if (!cancelled) setError(e?.message || "Erreur de chargement");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, raceId, teamId, stage]);

  const stageLabel =
    stage && STAGE_LABELS_FR[stage] ? STAGE_LABELS_FR[stage] : "course";
  const headerTitle = raceName
    ? `Classement — ${raceName}`
    : `Classement des paris`;

  const selectedUser: RaceBreakdownStanding | null = React.useMemo(() => {
    if (!data || !selectedUserId) return null;
    return data.standings.find((s) => s.userId === selectedUserId) || null;
  }, [data, selectedUserId]);

  const renderAvatar = (
    entry: { name: string; avatar_url: string | null },
    size: number,
  ) => {
    const letter = (entry.name || "?").charAt(0).toUpperCase();
    if (entry.avatar_url) {
      return (
        <Image
          source={{ uri: resolveImageUrl(entry.avatar_url) }}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: Color.colorGray400,
          }}
        />
      );
    }
    return (
      <View
        style={[
          styles.avatarFallback,
          { width: size, height: size, borderRadius: size / 2 },
        ]}
      >
        <Text style={[styles.avatarLetter, { fontSize: size * 0.4 }]}>
          {letter}
        </Text>
      </View>
    );
  };

  const renderStandingRow = (s: RaceBreakdownStanding) => {
    const medal = s.rank === 1 ? "🥇" : s.rank === 2 ? "🥈" : s.rank === 3 ? "🥉" : null;
    return (
      <Pressable
        key={s.userId}
        style={({ pressed }) => [
          styles.standingRow,
          pressed && { opacity: 0.6 },
        ]}
        onPress={() => setSelectedUserId(s.userId)}
      >
        <View style={styles.rankCol}>
          {medal ? (
            <Text style={styles.medalText}>{medal}</Text>
          ) : (
            <Text style={styles.rankText}>#{s.rank}</Text>
          )}
        </View>
        {renderAvatar(s, 40)}
        <View style={{ flex: 1, marginLeft: Padding.padding_12 }}>
          <Text style={styles.userName} numberOfLines={1}>
            {s.name}
          </Text>
          <Text style={styles.userSub}>
            {s.bets.length} pari{s.bets.length > 1 ? "s" : ""}
          </Text>
        </View>
        <View style={styles.pointsPill}>
          <Text style={styles.pointsPillText}>{s.totalPoints} pts</Text>
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={Color.colorWhitesmoke}
          style={{ marginLeft: 6 }}
        />
      </Pressable>
    );
  };

  const renderBetCard = (bet: RaceBreakdownBet, idx: number) => {
    const label =
      BET_TYPE_LABELS[bet.type] || bet.type.replace(/_/g, " ");
    const hasHits = bet.hits && bet.hits.length > 0;
    return (
      <View key={`${bet.kind}-${idx}`} style={styles.betCard}>
        <View style={styles.betHeader}>
          <Text style={styles.betTitle}>{label}</Text>
          <View
            style={[
              styles.betPointsPill,
              bet.points > 0 && styles.betPointsPillPositive,
            ]}
          >
            <Text
              style={[
                styles.betPointsText,
                bet.points > 0 && styles.betPointsTextPositive,
              ]}
            >
              {bet.points > 0 ? `+${bet.points}` : "0"} pts
            </Text>
          </View>
        </View>

        {hasHits ? (
          <View style={styles.hitsList}>
            {bet.hits.map((h, i) => (
              <View key={i} style={styles.hitRow}>
                <Text style={styles.hitPosition}>P{h.position}</Text>
                <View style={styles.hitPrediction}>
                  <Text
                    style={[
                      styles.hitDriver,
                      h.correct && styles.hitDriverCorrect,
                    ]}
                  >
                    {formatDriverLabel(h.predicted)}
                  </Text>
                  {!h.correct && h.actual ? (
                    <Text style={styles.hitExpected}>
                      (réel : {formatDriverLabel(h.actual)})
                    </Text>
                  ) : null}
                </View>
                {h.correct ? (
                  <View style={styles.hitBadgeOk}>
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color={Color.colorWhite}
                    />
                  </View>
                ) : (
                  <View style={styles.hitBadgeKo}>
                    <Ionicons
                      name="close"
                      size={14}
                      color={Color.colorWhite}
                    />
                  </View>
                )}
              </View>
            ))}
          </View>
        ) : (
          <View>
            {bet.selections.length > 0 ? (
              <Text style={styles.selectionsInline}>
                {bet.selections.map((s) => formatDriverLabel(s)).join(", ")}
              </Text>
            ) : null}
            {bet.status ? (
              <Text style={styles.betStatus}>statut : {bet.status}</Text>
            ) : null}
          </View>
        )}
      </View>
    );
  };

  const renderStandingsView = () => {
    if (loading) {
      return (
        <View style={styles.emptyBox}>
          <ActivityIndicator color={Color.colorGold} />
        </View>
      );
    }
    if (error) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      );
    }
    if (!data || data.standings.length === 0) {
      return (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>
            Aucun parieur pour cette course.
          </Text>
        </View>
      );
    }
    return (
      <ScrollView
        contentContainerStyle={{ paddingBottom: Padding.padding_24 }}
      >
        <Text style={styles.sectionHint}>
          Classement de la {stageLabel} — touchez un parieur pour voir ses paris.
        </Text>
        <View style={styles.standingsList}>
          {data.standings.map(renderStandingRow)}
        </View>
      </ScrollView>
    );
  };

  const renderUserDetailView = () => {
    if (!selectedUser) return null;
    return (
      <ScrollView
        contentContainerStyle={{ paddingBottom: Padding.padding_24 }}
      >
        <View style={styles.userHeader}>
          {renderAvatar(selectedUser, 56)}
          <View style={{ flex: 1, marginLeft: Padding.padding_12 }}>
            <Text style={styles.userHeaderName}>{selectedUser.name}</Text>
            <Text style={styles.userHeaderSub}>
              Rang #{selectedUser.rank} • {selectedUser.totalPoints} pts
            </Text>
          </View>
        </View>

        {selectedUser.bets.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              Aucun pari enregistré pour cette course.
            </Text>
          </View>
        ) : (
          selectedUser.bets.map(renderBetCard)
        )}
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View
          style={[
            styles.sheet,
            {
              paddingTop: insets.top + Padding.padding_8,
              paddingBottom: Math.max(insets.bottom, Padding.padding_16),
            },
          ]}
        >
          <View style={styles.headerRow}>
            {selectedUser ? (
              <Pressable
                onPress={() => setSelectedUserId(null)}
                hitSlop={10}
                style={styles.backBtn}
              >
                <Ionicons
                  name="chevron-back"
                  size={22}
                  color={Color.colorWhite}
                />
                <Text style={styles.backLabel}>Classement</Text>
              </Pressable>
            ) : (
              <View style={styles.backBtn}>
                <Ionicons name="trophy" size={22} color={Color.colorGold} />
                <Text style={styles.headerTitle} numberOfLines={1}>
                  {headerTitle}
                </Text>
              </View>
            )}
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={Color.colorWhite} />
            </Pressable>
          </View>

          <View style={styles.divider} />

          {selectedUser ? renderUserDetailView() : renderStandingsView()}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: Color.colorGray200,
    borderTopLeftRadius: Border.br_20,
    borderTopRightRadius: Border.br_20,
    maxHeight: "92%",
    paddingHorizontal: Padding.padding_16,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 40,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    flexShrink: 1,
  },
  backLabel: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
  },
  headerTitle: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_16,
    flexShrink: 1,
  },
  closeBtn: {
    padding: 4,
    borderRadius: 12,
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.08)",
    marginVertical: Padding.padding_12,
  },
  sectionHint: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    marginBottom: Padding.padding_12,
  },
  standingsList: {
    gap: Padding.padding_8,
  },
  standingRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Padding.padding_12,
    paddingHorizontal: Padding.padding_12,
    backgroundColor: Color.colorGray300,
    borderRadius: Border.br_16,
  },
  rankCol: {
    width: 36,
    alignItems: "center",
  },
  medalText: {
    fontSize: 20,
  },
  rankText: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_12,
  },
  avatarFallback: {
    backgroundColor: Color.colorGray400,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
  },
  userName: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
  },
  userSub: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_11,
    marginTop: 2,
  },
  pointsPill: {
    backgroundColor: "rgba(255,204,0,0.15)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,204,0,0.5)",
  },
  pointsPillText: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_12,
  },
  userHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: Padding.padding_12,
    marginBottom: Padding.padding_12,
    paddingHorizontal: Padding.padding_12,
    backgroundColor: Color.colorGray300,
    borderRadius: Border.br_16,
  },
  userHeaderName: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_16,
  },
  userHeaderSub: {
    color: Color.colorGold,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    marginTop: 3,
  },
  betCard: {
    backgroundColor: Color.colorGray300,
    borderRadius: Border.br_16,
    padding: Padding.padding_12,
    marginBottom: Padding.padding_8,
  },
  betHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: Padding.padding_8,
  },
  betTitle: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_14,
    flexShrink: 1,
  },
  betPointsPill: {
    backgroundColor: "rgba(255,255,255,0.05)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  betPointsPillPositive: {
    backgroundColor: "rgba(56, 161, 105, 0.2)",
  },
  betPointsText: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_11,
  },
  betPointsTextPositive: {
    color: Color.colorMediumseagreen,
  },
  hitsList: {
    gap: 6,
  },
  hitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
  },
  hitPosition: {
    width: 30,
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_11,
  },
  hitPrediction: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
  },
  hitDriver: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_12,
  },
  hitDriverCorrect: {
    color: Color.colorMediumseagreen,
  },
  hitExpected: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_11,
  },
  hitBadgeOk: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Color.colorMediumseagreen,
    alignItems: "center",
    justifyContent: "center",
  },
  hitBadgeKo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Color.colorCrimson,
    alignItems: "center",
    justifyContent: "center",
  },
  selectionsInline: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
  },
  betStatus: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_11,
    marginTop: 4,
  },
  emptyBox: {
    paddingVertical: Padding.padding_24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_12,
    textAlign: "center",
  },
});

export default RaceBreakdownModal;
