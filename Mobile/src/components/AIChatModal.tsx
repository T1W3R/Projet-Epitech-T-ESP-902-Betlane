import * as React from "react";
import {
  Modal,
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Animated,
  Dimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Color, FontFamily, FontSize } from "../../GlobalStyles";
import AIPredictionCard, { ProbabilityBar } from "./AIPredictionCard";
import { AISuggestItem } from "../services/aiService";


interface Message {
  id: string;
  type: "bot" | "user";
  text?: string;
  component?: React.ReactNode;
}

interface AIChatModalProps {
  visible: boolean;
  onClose: () => void;
  aiData: { items: AISuggestItem[]; narrative: string | null } | null;
  isLoading: boolean;
  isUnavailable: boolean;
  isInitial: boolean;
  onGenerate: () => void;
  raceName: string;
}

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

const AIChatModal: React.FC<AIChatModalProps> = ({
  visible,
  onClose,
  aiData,
  isLoading,
  isUnavailable,
  isInitial,
  onGenerate,
  raceName,
}) => {
  const [messages, setMessages] = React.useState<Message[]>([]);
  const scrollViewRef = React.useRef<ScrollView>(null);

  // Initial greeting
  React.useEffect(() => {
    if (visible && messages.length === 0) {
      setMessages([
        {
          id: "1",
          type: "bot",
          text: `Bonjour ! Je suis prêt à analyser le ${raceName}. Souhaitez-vous voir mon pronostic ?`,
        },
      ]);
    }
  }, [visible, raceName, messages.length]);

  // Handle generation start
  const handleGenerate = () => {
    setMessages((prev) => [
      ...prev,
      { id: "user-req", type: "user", text: "Oui, s'il te plaît !" },
    ]);
    onGenerate();
  };

  // React to loading/data changes
  React.useEffect(() => {
    if (isLoading) {
      // Show "Analyzing..." message if not already there
      setMessages((prev) => {
        if (prev.find((m) => m.id === "bot-loading")) return prev;
        return [
          ...prev,
          { id: "bot-loading", type: "bot", text: "Analyse en cours..." },
        ];
      });
    } else if (aiData) {
      // Replace loading or add data
      setMessages((prev) => {
        const filtered = prev.filter((m) => m.id !== "bot-loading" && m.id !== "bot-intro-btn");
        if (filtered.find((m) => m.id === "bot-result-list")) return filtered;
        
        const podiumMessages: Message[] = [
          { 
            id: "bot-intro-result", 
            type: "bot", 
            text: "Voici mon analyse de performance pour le podium :" 
          },
          {
            id: "bot-result-list",
            type: "bot",
            component: (
              <View style={styles.chatResultList}>
                {aiData.items.slice(0, 3).map((item, idx) => (
                  <View key={item.driver_id} style={styles.chatDriverRow}>
                    <Text style={styles.chatMedal}>{idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉"}</Text>
                    <View style={styles.chatDriverInfo}>
                      <View style={styles.chatDriverNameRow}>
                        <Text style={styles.chatDriverCode}>{item.driver_code}</Text>
                        <Text style={styles.chatPct}>{Math.round(item.proba_podium * 100)}%</Text>
                      </View>
                      <ProbabilityBar 
                        value={item.proba_podium} 
                        color={idx === 0 ? Color.colorGold : idx === 1 ? "#C0C0C0" : "#CD7F32"} 
                      />
                    </View>
                  </View>
                ))}
              </View>
            ),
          }
        ];

        if (aiData.narrative) {
          podiumMessages.push({
            id: "bot-narrative",
            type: "bot",
            text: aiData.narrative,
          });
        }

        podiumMessages.push({
          id: "bot-final",
          type: "bot",
          text: "J'espère que cela vous aidera pour vos pronostics ! Bonne course ! 🏎️",
        });

        return [...filtered, ...podiumMessages];
      });

    } else if (isUnavailable && !isInitial) {
       setMessages((prev) => {
        const filtered = prev.filter((m) => m.id !== "bot-loading");
        return [
          ...filtered,
          { id: "bot-error", type: "bot", text: "Désolé, je ne parviens pas à générer de pronostic pour le moment." },
        ];
      });
    }
  }, [isLoading, aiData, isUnavailable, isInitial]);

  // Scroll to end when messages update
  React.useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 200);
  }, [messages]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.aiIconContainer}>
                <Ionicons name="sparkles" size={16} color={Color.colorGray100} />
              </View>
              <Text style={styles.headerTitle}>Assistant IA</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color={Color.colorWhitesmoke} />
            </TouchableOpacity>
          </View>

          {/* Messages Area */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.messagesList}
            contentContainerStyle={styles.messagesContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg) => (
              <View
                key={msg.id}
                style={[
                  styles.messageWrapper,
                  msg.type === "user" ? styles.userWrapper : styles.botWrapper,
                ]}
              >
                {msg.type === "bot" && (
                  <View style={styles.botAvatar}>
                    <Text style={{ fontSize: 12 }}>🤖</Text>
                  </View>
                )}
                <View
                  style={[
                    styles.messageBubble,
                    msg.type === "user" ? styles.userBubble : styles.botBubble,
                    msg.component ? styles.componentBubble : null,
                  ]}
                >
                  {msg.text ? (
                    <Text
                      style={[
                        styles.messageText,
                        msg.type === "user" ? styles.userText : styles.botText,
                      ]}
                    >
                      {msg.text}
                    </Text>
                  ) : (
                    msg.component
                  )}
                </View>
              </View>
            ))}

            {isInitial && !isLoading && (
              <TouchableOpacity
                style={styles.actionButton}
                onPress={handleGenerate}
              >
                <Text style={styles.actionButtonText}>Consulter le pronostic</Text>
                <Ionicons name="chevron-forward" size={16} color={Color.colorGray100} />
              </TouchableOpacity>
            )}

            {isLoading && (
              <View style={styles.typingIndicator}>
                <ActivityIndicator size="small" color={Color.colorGold} />
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  container: {
    height: SCREEN_HEIGHT * 0.8,
    backgroundColor: Color.colorGray100,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.05)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  aiIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Color.colorWhite,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_16,
  },
  closeButton: {
    padding: 5,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    padding: 20,
    paddingBottom: 40,
  },
  messageWrapper: {
    flexDirection: "row",
    marginBottom: 16,
    maxWidth: "85%",
  },
  botWrapper: {
    alignSelf: "flex-start",
  },
  userWrapper: {
    alignSelf: "flex-end",
    flexDirection: "row-reverse",
  },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
    marginTop: 4,
  },
  messageBubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 18,
  },
  botBubble: {
    backgroundColor: Color.colorGray300,
    borderTopLeftRadius: 4,
  },
  userBubble: {
    backgroundColor: Color.colorGold,
    borderTopRightRadius: 4,
  },
  componentBubble: {
    backgroundColor: "transparent",
    paddingHorizontal: 0,
    paddingVertical: 0,
    width: Dimensions.get("window").width - 80,
  },
  messageText: {
    fontFamily: FontFamily.interRegular,
    fontSize: FontSize.fs_14,
    lineHeight: 20,
  },
  botText: {
    color: Color.colorWhite,
  },
  userText: {
    color: Color.colorGray100,
    fontFamily: FontFamily.interBold,
  },
  actionButton: {
    backgroundColor: Color.colorWhite,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 24,
    alignSelf: "center",
    marginTop: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.05)",
    elevation: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  actionButtonText: {
    color: Color.colorGray100,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_14,
  },
  typingIndicator: {
    paddingLeft: 40,
    marginTop: -8,
    marginBottom: 16,
    alignItems: "flex-start",
  },

  /* Chat Result List */
  chatResultList: {
    width: "100%",
    gap: 12,
    paddingVertical: 5,
  },
  chatDriverRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  chatMedal: {
    fontSize: 18,
    width: 24,
    textAlign: "center",
  },
  chatDriverInfo: {
    flex: 1,
    gap: 4,
  },
  chatDriverNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  chatDriverCode: {
    color: Color.colorWhite,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_14,
  },
  chatPct: {
    color: Color.colorWhitesmoke,
    fontFamily: FontFamily.interBold,
    fontSize: FontSize.fs_12,
  },
});

export default AIChatModal;
