import * as React from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TextInput,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import {
  Color,
  FontFamily,
  FontSize,
  Width,
  Height,
  Padding,
  Border,
} from "../../GlobalStyles";
import { ChatMessage } from "../../src/data/mockData";
import {
  listTeamMessages,
  sendTeamMessage,
  subscribeTeamMessages,
} from "../services/chatService";
import { useAuth } from "../store/auth/AuthContext";

export type TeamChatProps = {
  messages: ChatMessage[];
  currentUserId?: string;
  teamId: string;
  currentUserName?: string;
};

const TeamChat: React.FC<TeamChatProps> = ({
  messages: initialMessages,
  currentUserId = "user1",
  teamId,
  currentUserName = "Vous",
}) => {
  const { user } = useAuth();
  const selfId = user?.id || currentUserId;
  const [inputText, setInputText] = React.useState("");
  const [messages, setMessages] =
    React.useState<ChatMessage[]>(initialMessages);
  const scrollViewRef = React.useRef<ScrollView>(null);

  React.useEffect(() => {
    let active = true;
    listTeamMessages(teamId).then((rows) => {
      if (!active) return;
      const mapped: ChatMessage[] = rows.map((r) => ({
        id: r.id,
        senderId: r.user_id,
        senderName: "",
        content: r.content,
        timestamp: new Date(r.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        type: "text",
        teamId: r.team_id,
      }));
      setMessages(mapped);
    });
    const unsubscribe = subscribeTeamMessages(teamId, (r) => {
      if (r.user_id === selfId) return;
      setMessages((prev) => [
        ...prev,
        {
          id: r.id,
          senderId: r.user_id,
          senderName: "",
          content: r.content,
          timestamp: new Date(r.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          type: "text",
          teamId: r.team_id,
        },
      ]);
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [teamId]);

  React.useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  React.useEffect(() => {
    const showSub = Keyboard.addListener("keyboardDidShow", () => {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 50);
    });
    return () => {
      showSub.remove();
    };
  }, []);

  const getCurrentTime = () => {
    const now = new Date();
    const hours = now.getHours().toString().padStart(2, "0");
    const minutes = now.getMinutes().toString().padStart(2, "0");
    return `${hours}:${minutes}`;
  };

  const generateMessageId = () => {
    return `msg_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  };

  const handleSendMessage = async () => {
    if (inputText.trim().length === 0) {
      return;
    }
    const text = inputText.trim();
    setInputText("");
    if (!selfId) return;
    const row = await sendTeamMessage(teamId, text, selfId);
    setMessages((prev) => [
      ...prev,
      {
        id: row.id,
        senderId: row.user_id,
        senderName: "",
        content: row.content,
        timestamp: new Date(row.created_at).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        type: "text",
        teamId: row.team_id,
      },
    ]);
  };

  const handleSendAudio = () => {
    const newMessage: ChatMessage = {
      id: generateMessageId(),
      senderId: currentUserId,
      senderName: currentUserName,
      content: "",
      timestamp: getCurrentTime(),
      type: "audio",
      teamId: teamId,
    };

    setMessages((prevMessages) => [...prevMessages, newMessage]);
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const renderMessage = (message: ChatMessage, index: number) => {
    const isCurrentUser = message.senderId === selfId;
    const previousMessage = index > 0 ? messages[index - 1] : null;
    const showAvatar =
      !previousMessage || previousMessage.senderId !== message.senderId;

    return (
      <View
        key={message.id}
        style={[
          styles.messageContainer,
          isCurrentUser
            ? styles.messageContainerRight
            : styles.messageContainerLeft,
        ]}
      >
        {!isCurrentUser && showAvatar ? (
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {message.senderName.charAt(0).toUpperCase()}
              </Text>
            </View>
          </View>
        ) : !isCurrentUser ? (
          <View style={styles.avatarPlaceholder} />
        ) : null}
        <View
          style={[
            styles.messageBubble,
            isCurrentUser
              ? styles.messageBubbleRight
              : styles.messageBubbleLeft,
          ]}
        >
          {message.type === "audio" ? (
            <View style={styles.audioContainer}>
              <Ionicons name="mic" size={16} color={Color.colorWhite} />
              <View style={styles.waveform}>
                {[...Array(5)].map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.waveformBar,
                      { height: Math.random() * 20 + 10 },
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : (
            <Text style={styles.messageText}>{message.content}</Text>
          )}
        </View>
        {isCurrentUser && showAvatar ? (
          <View style={styles.avatarContainer}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {message.senderName.charAt(0).toUpperCase()}
              </Text>
            </View>
          </View>
        ) : isCurrentUser ? (
          <View style={styles.avatarPlaceholder} />
        ) : null}
      </View>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 84 : 0}
    >
      <ScrollView
        ref={scrollViewRef}
        style={styles.messagesList}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() =>
          scrollViewRef.current?.scrollToEnd({ animated: true })
        }
        keyboardShouldPersistTaps="handled"
      >
        {messages.map((message, index) => renderMessage(message, index))}
      </ScrollView>
      <View style={styles.inputContainer}>
        <Pressable style={styles.inputButton}>
          <Ionicons
            name="add-circle-outline"
            size={24}
            color={Color.colorWhite}
          />
        </Pressable>
        <Pressable style={styles.inputButton} onPress={handleSendAudio}>
          <Ionicons name="mic-outline" size={24} color={Color.colorWhite} />
        </Pressable>
        <TextInput
          style={styles.input}
          placeholder="Type something..."
          placeholderTextColor={Color.colorGray500}
          value={inputText}
          onChangeText={setInputText}
          multiline={false}
          onSubmitEditing={handleSendMessage}
          returnKeyType="send"
          blurOnSubmit={false}
          onFocus={() =>
            setTimeout(
              () => scrollViewRef.current?.scrollToEnd({ animated: true }),
              50
            )
          }
        />
        <Pressable
          style={[
            styles.sendButton,
            inputText.trim().length === 0 && styles.sendButtonDisabled,
          ]}
          onPress={handleSendMessage}
          disabled={inputText.trim().length === 0}
        >
          <Ionicons
            name="send"
            size={20}
            color={
              inputText.trim().length > 0
                ? Color.colorWhite
                : Color.colorGray500
            }
          />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: Width.width_393,
    backgroundColor: Color.colorGray100,
  },
  messagesList: {
    flex: 1,
    paddingBottom: 16,
  },
  messagesContent: {
    paddingTop: Padding.padding_16,
    paddingBottom: Padding.padding_16,
  },
  messageContainer: {
    flexDirection: "row",
    marginBottom: Padding.padding_12,
    alignItems: "flex-end",
    width: "100%",
  },
  messageContainerLeft: {
    justifyContent: "flex-start",
  },
  messageContainerRight: {
    justifyContent: "flex-end",
  },
  avatarContainer: {
    marginHorizontal: Padding.padding_8,
    alignSelf: "flex-end",
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Color.colorGray400,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
  },
  avatarPlaceholder: {
    width: 32,
    marginHorizontal: Padding.padding_8,
  },
  messageBubble: {
    maxWidth: "75%",
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_10,
    borderRadius: Border.br_20,
  },
  messageBubbleLeft: {
    backgroundColor: Color.colorGray400,
  },
  messageBubbleRight: {
    backgroundColor: Color.colorGray400,
  },
  messageText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    lineHeight: 20,
  },
  audioContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
  },
  waveform: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    height: 20,
  },
  waveformBar: {
    width: 3,
    backgroundColor: Color.colorWhite,
    borderRadius: 1.5,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: Color.colorGray200,
    paddingHorizontal: Padding.padding_16,
    paddingVertical: Padding.padding_12,
    gap: Padding.padding_8,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: Border.br_20,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  inputButton: {
    padding: Padding.padding_4,
  },
  input: {
    flex: 1,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    minHeight: Height.height_36,
    // maxHeight: 100,
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_6,
    backgroundColor: Color.colorGray400,
    borderRadius: Border.br_20,
  },
  sendButton: {
    padding: Padding.padding_4,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
});

export default TeamChat;
