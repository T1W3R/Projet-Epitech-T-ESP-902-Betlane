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
  Alert,
  Image,
  useWindowDimensions,
  Modal,
} from "react-native";
import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import {
  FontFamily,
  FontSize,
  Height,
  Padding,
  Border,
} from "../../GlobalStyles";
import { useTheme } from "../store/theme/ThemeContext";
import Spinner from "./Spinner";
import { ChatMessage } from "../../src/data/mockData";
import {
  listTeamMessages,
  sendTeamMessage,
  subscribeTeamMessages,
  getProfilesByIds,
  updateTeamMessage,
  deleteTeamMessage,
  isAudioContent,
  isImageContent,
  parseAudioContent,
  parseImageContent,
  resolveAudioUrl,
  resolveImageUrl,
  uploadAudio,
  uploadImage,
} from "../services/chatService";
import { useAuth } from "../store/auth/AuthContext";

export type TeamChatProps = {
  messages: ChatMessage[];
  currentUserId?: string;
  teamId: string;
  currentUserName?: string;
};

const mapTeamMessageToChat = (r: {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  team_id: string;
}) => ({
  id: r.id,
  senderId: r.user_id,
  senderName: "",
  content: r.content,
  timestamp: new Date(r.created_at).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  }),
  type: (isAudioContent(r.content)
    ? "audio"
    : isImageContent(r.content)
    ? "image"
    : "text") as "text" | "audio" | "image",
  teamId: r.team_id,
});

const TeamChat: React.FC<TeamChatProps> = ({
  messages: initialMessages,
  currentUserId = "user1",
  teamId,
  currentUserName = "Vous",
}) => {
  const { user } = useAuth();
  const { colors } = useTheme();
  const selfId = user?.id || currentUserId;
  const [inputText, setInputText] = React.useState("");
  const [messages, setMessages] =
    React.useState<ChatMessage[]>(initialMessages);
  const scrollViewRef = React.useRef<ScrollView>(null);
  const [recording, setRecording] = React.useState<Audio.Recording | null>(
    null,
  );
  const [recordingDuration, setRecordingDuration] = React.useState(0);
  const recordingTimerRef = React.useRef<ReturnType<typeof setInterval> | null>(
    null,
  );
  const [sendingAudio, setSendingAudio] = React.useState(false);
  const [sendingImage, setSendingImage] = React.useState(false);
  const [playingId, setPlayingId] = React.useState<string | null>(null);
  const soundRef = React.useRef<Audio.Sound | null>(null);
  const [permission, requestPermission] = Audio.usePermissions();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [senderNames, setSenderNames] = React.useState<Record<string, string>>(
    {},
  );
  const [fullScreenImageUri, setFullScreenImageUri] = React.useState<
    string | null
  >(null);
  const [editingMessage, setEditingMessage] =
    React.useState<ChatMessage | null>(null);
  const [editText, setEditText] = React.useState("");

  const dynamicStyles = React.useMemo(() => ({
    container: {
      backgroundColor: colors.colorGray100,
    },
    avatar: {
      backgroundColor: colors.colorGray400,
    },
    avatarText: {
      color: colors.colorWhite,
    },
    senderName: {
      color: colors.colorGray500,
    },
    messageBubbleLeft: {
      backgroundColor: colors.colorGray400,
    },
    messageBubbleRight: {
      backgroundColor: colors.colorGray400,
    },
    messageText: {
      color: colors.colorWhite,
    },
    waveformBar: {
      backgroundColor: colors.colorWhite,
    },
    inputContainer: {
      backgroundColor: colors.colorGray200,
    },
    recordingIndicator: {
      backgroundColor: colors.colorCrimson,
    },
    recordingDuration: {
      color: colors.colorWhite,
    },
    stopRecordingBtn: {
      backgroundColor: colors.colorCrimson,
    },
    input: {
      color: colors.colorWhite,
      backgroundColor: colors.colorGray400,
    },
    editModalContent: {
      backgroundColor: colors.colorGray200,
    },
    editModalTitle: {
      color: colors.colorWhite,
    },
    editModalInput: {
      backgroundColor: colors.colorGray400,
      color: colors.colorWhite,
    },
    editModalButtonCancelText: {
      color: colors.colorGray500,
    },
    editModalButtonSave: {
      backgroundColor: colors.colorCrimson,
    },
    editModalButtonSaveText: {
      color: colors.colorWhite,
    },
  }), [colors]);

  const senderIdsKey = React.useMemo(
    () =>
      [...new Set(messages.map((m) => m.senderId))]
        .filter(Boolean)
        .sort()
        .join(","),
    [messages],
  );
  React.useEffect(() => {
    if (!senderIdsKey) return;
    getProfilesByIds(senderIdsKey.split(",")).then((map) => {
      setSenderNames((prev) => ({ ...prev, ...map }));
    });
  }, [senderIdsKey]);

  React.useEffect(() => {
    let active = true;
    listTeamMessages(teamId).then((rows) => {
      if (!active) return;
      setMessages(rows.map(mapTeamMessageToChat));
    });
    const unsubscribe = subscribeTeamMessages(teamId, (r) => {
      const mapped = mapTeamMessageToChat(r);
      setMessages((prev) => {
        if (prev.some((m) => m.id === mapped.id)) return prev;
        if (r.user_id === selfId) return prev;
        return [...prev, mapped];
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [teamId, selfId]);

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
    return now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleSendMessage = async () => {
    if (inputText.trim().length === 0) return;
    const text = inputText.trim();
    setInputText("");
    if (!selfId) return;
    try {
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
    } catch (e) {
      Alert.alert("Erreur", (e as Error)?.message || "Impossible d'envoyer");
    }
  };

  const startRecording = async () => {
    if (!permission?.granted) {
      const { granted } = await requestPermission();
      if (!granted) {
        Alert.alert(
          "Microphone",
          "L'accès au micro est nécessaire pour les messages vocaux.",
        );
        return;
      }
    }
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      const { recording: rec } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      setRecording(rec);
      setRecordingDuration(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((d) => d + 1);
      }, 1000);
    } catch (e) {
      Alert.alert(
        "Erreur",
        (e as Error)?.message || "Impossible de démarrer l'enregistrement",
      );
    }
  };

  const stopRecordingAndSend = async () => {
    if (!recording) return;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (recordingDuration < 1) {
      setRecording(null);
      setRecordingDuration(0);
      try {
        await recording.stopAndUnloadAsync();
      } catch {}
      return;
    }
    setRecording(null);
    setRecordingDuration(0);
    try {
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      const uri = recording.getURI();
      if (!uri || !selfId) return;
      setSendingAudio(true);
      const url = await uploadAudio(uri);
      const content = JSON.stringify({ type: "audio", url });
      const row = await sendTeamMessage(teamId, content, selfId);
      setMessages((prev) => [
        ...prev,
        {
          id: row.id,
          senderId: row.user_id,
          senderName: "",
          content,
          timestamp: getCurrentTime(),
          type: "audio",
          teamId: row.team_id,
        },
      ]);
      setTimeout(
        () => scrollViewRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (e) {
      Alert.alert(
        "Erreur",
        (e as Error)?.message || "Impossible d'envoyer le message vocal",
      );
    } finally {
      setSendingAudio(false);
    }
  };

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const handlePlayAudio = async (message: ChatMessage) => {
    const parsed = parseAudioContent(message.content);
    if (!parsed) return;
    const uri = parsed.url
      ? resolveAudioUrl(parsed.url)
      : parsed.data
      ? `data:audio/m4a;base64,${parsed.data}`
      : null;
    if (!uri) return;

    if (playingId === message.id) {
      try {
        if (soundRef.current) {
          await soundRef.current.stopAsync();
          await soundRef.current.unloadAsync();
          soundRef.current = null;
        }
      } catch {}
      setPlayingId(null);
      return;
    }

    try {
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true },
        (status) => {
          if (status.isLoaded && status.didJustFinish) {
            setPlayingId(null);
            soundRef.current = null;
            sound.unloadAsync();
          }
        },
      );
      soundRef.current = sound;
      setPlayingId(message.id);
    } catch (e) {
      Alert.alert("Erreur", "Impossible de lire le message vocal");
    }
  };

  const handlePickImage = () => {
    Alert.alert(
      "Envoyer une image",
      "Choisir une source",
      [
        {
          text: "Galerie",
          onPress: () => pickAndSendImage("library"),
        },
        {
          text: "Prendre une photo",
          onPress: () => pickAndSendImage("camera"),
        },
        { text: "Annuler", style: "cancel" },
      ],
      { cancelable: true },
    );
  };

  const pickAndSendImage = async (source: "library" | "camera") => {
    if (!selfId) return;
    try {
      const perm =
        source === "camera"
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Permission",
          source === "camera"
            ? "L'accès à la caméra est nécessaire pour prendre une photo."
            : "L'accès à la galerie est nécessaire pour envoyer une image.",
        );
        return;
      }
      const result =
        source === "camera"
          ? await ImagePicker.launchCameraAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              quality: 0.8,
            })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ImagePicker.MediaTypeOptions.Images,
              quality: 0.8,
            });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const { uri, width, height } = asset;
      if (!uri || !width || !height) return;
      setSendingImage(true);
      const url = await uploadImage(uri);
      const content = JSON.stringify({
        type: "image",
        url,
        width,
        height,
      });
      const row = await sendTeamMessage(teamId, content, selfId);
      setMessages((prev) => [
        ...prev,
        {
          id: row.id,
          senderId: row.user_id,
          senderName: "",
          content,
          timestamp: getCurrentTime(),
          type: "image",
          teamId: row.team_id,
        },
      ]);
      setTimeout(
        () => scrollViewRef.current?.scrollToEnd({ animated: true }),
        100,
      );
    } catch (e) {
      Alert.alert(
        "Erreur",
        (e as Error)?.message || "Impossible d'envoyer l'image",
      );
    } finally {
      setSendingImage(false);
    }
  };

  const getImageDisplaySize = (w: number, h: number) => {
    const maxWidth = screenWidth * 0.75 - 48;
    const maxHeight = 280;
    if (w <= maxWidth && h <= maxHeight) return { width: w, height: h };
    const scale = Math.min(maxWidth / w, maxHeight / h, 1);
    return { width: Math.round(w * scale), height: Math.round(h * scale) };
  };

  const getDisplayName = (msg: ChatMessage) => {
    if (msg.senderId === selfId) {
      return (
        currentUserName || senderNames[selfId] || user?.display_name || "Vous"
      );
    }
    return senderNames[msg.senderId] || msg.senderName || "?";
  };

  const handleLongPressMessage = (message: ChatMessage) => {
    if (message.senderId !== selfId) return;
    const isText = message.type === "text";
    const options: Array<{
      text: string;
      onPress?: () => void;
      style?: "cancel" | "destructive";
    }> = [
      {
        text: "Supprimer",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteTeamMessage(message.id);
            setMessages((prev) => prev.filter((m) => m.id !== message.id));
          } catch (e) {
            Alert.alert(
              "Erreur",
              (e as Error)?.message || "Impossible de supprimer",
            );
          }
        },
      },
      { text: "Annuler", style: "cancel" },
    ];
    if (isText) {
      options.unshift({
        text: "Modifier",
        onPress: () => {
          setEditText(message.content);
          setEditingMessage(message);
        },
      });
    }
    Alert.alert("Message", "Que voulez-vous faire ?", options);
  };

  const handleSaveEdit = async () => {
    if (!editingMessage || !editText.trim()) {
      setEditingMessage(null);
      setEditText("");
      return;
    }
    try {
      const row = await updateTeamMessage(editingMessage.id, editText.trim());
      setMessages((prev) =>
        prev.map((m) =>
          m.id === editingMessage.id
            ? {
                ...m,
                content: row.content,
                timestamp: new Date(row.created_at).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                }),
              }
            : m,
        ),
      );
    } catch (e) {
      Alert.alert("Erreur", (e as Error)?.message || "Impossible de modifier");
    } finally {
      setEditingMessage(null);
      setEditText("");
    }
  };

  const renderMessage = (message: ChatMessage, index: number) => {
    const isCurrentUser = message.senderId === selfId;
    const previousMessage = index > 0 ? messages[index - 1] : null;
    const showAvatar =
      !previousMessage || previousMessage.senderId !== message.senderId;
    const isAudio = message.type === "audio";
    const isImage = message.type === "image";
    const imageData = isImage ? parseImageContent(message.content) : null;
    const displayName = getDisplayName(message);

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
            <View style={[styles.avatar, dynamicStyles.avatar]}>
              <Text style={[styles.avatarText, dynamicStyles.avatarText]}>
                {displayName.charAt(0).toUpperCase()}
              </Text>
            </View>
          </View>
        ) : !isCurrentUser ? (
          <View style={styles.avatarPlaceholder} />
        ) : null}
        <View
          style={[
            styles.bubbleColumn,
            isCurrentUser ? styles.bubbleColumnRight : styles.bubbleColumnLeft,
          ]}
        >
          {showAvatar && (
            <Text
              style={[
                styles.senderName,
                dynamicStyles.senderName,
                isCurrentUser ? styles.senderNameRight : styles.senderNameLeft,
              ]}
            >
              {displayName}
            </Text>
          )}
          <Pressable
            style={[
              styles.messageBubble,
              isCurrentUser
                ? dynamicStyles.messageBubbleRight
                : dynamicStyles.messageBubbleLeft,
            ]}
            onLongPress={() => handleLongPressMessage(message)}
            delayLongPress={400}
          >
            {isAudio ? (
              <Pressable
                style={styles.audioContainer}
                onPress={() => handlePlayAudio(message)}
              >
                <Ionicons
                  name={playingId === message.id ? "pause" : "play"}
                  size={20}
                  color={colors.colorWhite}
                />
                <View style={styles.waveform}>
                  {[...Array(5)].map((_, i) => (
                    <View
                      key={i}
                      style={[styles.waveformBar, dynamicStyles.waveformBar, { height: 8 + (i % 3) * 6 }]}
                    />
                  ))}
                </View>
              </Pressable>
            ) : isImage && imageData ? (
              <Pressable
                onPress={() =>
                  setFullScreenImageUri(resolveImageUrl(imageData.url))
                }
                onLongPress={() => handleLongPressMessage(message)}
                delayLongPress={400}
              >
                <Image
                  source={{ uri: resolveImageUrl(imageData.url) }}
                  style={[
                    styles.messageImage,
                    getImageDisplaySize(imageData.width, imageData.height),
                  ]}
                  resizeMode="cover"
                />
              </Pressable>
            ) : (
              <Text style={[styles.messageText, dynamicStyles.messageText]}>{message.content}</Text>
            )}
          </Pressable>
        </View>
        {isCurrentUser && showAvatar ? (
          <View style={styles.avatarContainer}>
            <View style={[styles.avatar, dynamicStyles.avatar]}>
              <Text style={[styles.avatarText, dynamicStyles.avatarText]}>
                {displayName.charAt(0).toUpperCase()}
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
      style={[styles.container, dynamicStyles.container]}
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
      <Modal
        visible={!!fullScreenImageUri}
        transparent
        animationType="fade"
        onRequestClose={() => setFullScreenImageUri(null)}
      >
        <Pressable
          style={styles.fullScreenOverlay}
          onPress={() => setFullScreenImageUri(null)}
        >
          <View style={styles.fullScreenImageContainer}>
            {fullScreenImageUri && (
              <Image
                source={{ uri: fullScreenImageUri }}
                style={{
                  width: screenWidth,
                  height: screenHeight,
                }}
                resizeMode="contain"
              />
            )}
            <Pressable
              style={styles.closeImageButton}
              onPress={() => setFullScreenImageUri(null)}
            >
              <Ionicons name="close" size={28} color={colors.colorWhite} />
            </Pressable>
          </View>
        </Pressable>
      </Modal>
      <Modal
        visible={!!editingMessage}
        transparent
        animationType="fade"
        onRequestClose={() => {
          setEditingMessage(null);
          setEditText("");
        }}
      >
        <Pressable
          style={styles.fullScreenOverlay}
          onPress={() => {
            setEditingMessage(null);
            setEditText("");
          }}
        >
          <Pressable
            style={[styles.editModalContent, dynamicStyles.editModalContent]}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={[styles.editModalTitle, dynamicStyles.editModalTitle]}>Modifier le message</Text>
            <TextInput
              style={[styles.editModalInput, dynamicStyles.editModalInput]}
              value={editText}
              onChangeText={setEditText}
              placeholder="Message..."
              placeholderTextColor={colors.colorGray500}
              multiline
              autoFocus
            />
            <View style={styles.editModalButtons}>
              <Pressable
                style={styles.editModalButtonCancel}
                onPress={() => {
                  setEditingMessage(null);
                  setEditText("");
                }}
              >
                <Text style={[styles.editModalButtonCancelText, dynamicStyles.editModalButtonCancelText]}>Annuler</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.editModalButtonSave,
                  dynamicStyles.editModalButtonSave,
                  !editText.trim() && styles.editModalButtonDisabled,
                ]}
                onPress={handleSaveEdit}
                disabled={!editText.trim()}
              >
                <Text style={[styles.editModalButtonSaveText, dynamicStyles.editModalButtonSaveText]}>Enregistrer</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <View style={[styles.inputContainer, dynamicStyles.inputContainer]}>
        <Pressable
          style={styles.inputButton}
          onPress={handlePickImage}
          disabled={sendingImage}
        >
          {sendingImage ? (
            <Spinner size={24} />
          ) : (
            <Ionicons
              name="add-circle-outline"
              size={24}
              color={colors.colorWhite}
            />
          )}
        </Pressable>
        {recording ? (
          <View style={styles.recordingContainer}>
            <View style={[styles.recordingIndicator, dynamicStyles.recordingIndicator]} />
            <Text style={[styles.recordingDuration, dynamicStyles.recordingDuration]}>
              {formatDuration(recordingDuration)}
            </Text>
            <Pressable
              style={[styles.stopRecordingBtn, dynamicStyles.stopRecordingBtn]}
              onPress={stopRecordingAndSend}
              disabled={sendingAudio}
            >
              {sendingAudio ? (
                <Spinner size={24} />
              ) : (
                <Ionicons name="send" size={20} color={colors.colorWhite} />
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.inputButton} onPress={startRecording}>
            <Ionicons name="mic" size={24} color={colors.colorWhite} />
          </Pressable>
        )}
        <TextInput
          style={[styles.input, dynamicStyles.input]}
          placeholder="Écrire un message..."
          placeholderTextColor={colors.colorGray500}
          value={inputText}
          onChangeText={setInputText}
          multiline={false}
          onSubmitEditing={handleSendMessage}
          returnKeyType="send"
          blurOnSubmit={false}
          onFocus={() =>
            setTimeout(
              () => scrollViewRef.current?.scrollToEnd({ animated: true }),
              50,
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
                ? colors.colorWhite
                : colors.colorGray500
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
    width: "100%",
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
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interBold,
  },
  avatarPlaceholder: {
    width: 32,
    marginHorizontal: Padding.padding_8,
  },
  bubbleColumn: {
    maxWidth: "100%",
    alignItems: "flex-start",
  },
  bubbleColumnLeft: {
    alignItems: "flex-start",
  },
  bubbleColumnRight: {
    alignItems: "flex-end",
  },
  senderName: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interSemiBold,
    marginBottom: 2,
  },
  senderNameLeft: {
    alignSelf: "flex-start",
  },
  senderNameRight: {
    alignSelf: "flex-end",
  },
  messageBubble: {
    maxWidth: "100%",
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_10,
    borderRadius: Border.br_20,
  },
  messageText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    lineHeight: 20,
  },
  messageImage: {
    borderRadius: Border.br_20,
    overflow: "hidden",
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
    borderRadius: 1.5,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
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
  recordingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  recordingIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  recordingDuration: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    minWidth: 36,
  },
  stopRecordingBtn: {
    padding: 6,
    borderRadius: 16,
  },
  input: {
    flex: 1,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    minHeight: Height.height_36,
    paddingHorizontal: Padding.padding_12,
    paddingVertical: Padding.padding_6,
    borderRadius: Border.br_20,
  },
  sendButton: {
    padding: Padding.padding_4,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  fullScreenOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenImageContainer: {
    flex: 1,
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  closeImageButton: {
    position: "absolute",
    top: 50,
    right: 20,
    padding: 8,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 24,
  },
  editModalContent: {
    borderRadius: Border.br_20,
    padding: Padding.padding_24,
    margin: 24,
    minWidth: 280,
  },
  editModalTitle: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
    marginBottom: Padding.padding_12,
  },
  editModalInput: {
    borderRadius: Border.br_20,
    padding: Padding.padding_12,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    minHeight: 80,
    marginBottom: Padding.padding_16,
  },
  editModalButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: Padding.padding_8,
  },
  editModalButtonCancel: {
    padding: Padding.padding_10,
    paddingHorizontal: Padding.padding_16,
  },
  editModalButtonCancelText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
  },
  editModalButtonSave: {
    padding: Padding.padding_10,
    paddingHorizontal: Padding.padding_16,
    borderRadius: Border.br_20,
  },
  editModalButtonDisabled: {
    opacity: 0.5,
  },
  editModalButtonSaveText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
  },
});

export default TeamChat;
