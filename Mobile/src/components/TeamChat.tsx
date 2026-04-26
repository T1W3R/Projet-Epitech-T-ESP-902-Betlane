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
  Animated,
  Easing,
} from "react-native";
import { Audio } from "expo-av";
import * as ImagePicker from "expo-image-picker";
import { Ionicons } from "@expo/vector-icons";
import {
  Color,
  FontFamily,
  FontSize,
  Height,
  Padding,
  Border,
} from "../../GlobalStyles";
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
  isPodiumContent,
  parseAudioContent,
  parseImageContent,
  parsePodiumContent,
  resolveAudioUrl,
  resolveImageUrl,
  uploadAudio,
  uploadImage,
  ChatProfile,
  PodiumEntry,
} from "../services/chatService";
import { useAuth } from "../store/auth/AuthContext";
import RaceBreakdownModal from "./RaceBreakdownModal";

export type TeamChatProps = {
  messages: ChatMessage[];
  currentUserId?: string;
  teamId: string;
  currentUserName?: string;
};

const STAGE_LABELS_FR: Record<string, string> = {
  race: "course",
  sprint: "sprint",
  qualifying: "qualifications",
  sprint_qualifying: "qualifs sprint",
};

type AudioProgress = {
  positionMs: number;
  durationMs: number;
};

const PodiumMessage: React.FC<{
  raceId?: string;
  raceName?: string;
  stage?: string;
  results: PodiumEntry[];
  onPress?: () => void;
}> = ({ raceId, raceName, stage, results, onPress }) => {
  const sorted = [...results].sort((a, b) => a.rank - b.rank).slice(0, 3);
  const [first, second, third] = [
    sorted.find((r) => r.rank === 1) || sorted[0],
    sorted.find((r) => r.rank === 2) || sorted[1],
    sorted.find((r) => r.rank === 3) || sorted[2],
  ];

  const stageLabel =
    stage && STAGE_LABELS_FR[stage] ? STAGE_LABELS_FR[stage] : "course";
  const title = raceName
    ? `Résultats des paris — ${raceName}`
    : `Résultats des paris`;
  const subtitle = `Top 3 parieurs de la ${stageLabel}${
    raceId && !raceName ? ` (${raceId})` : ""
  }`;

  const renderAvatar = (entry: PodiumEntry | undefined, size: number) => {
    if (!entry) return null;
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
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: Color.colorGray400,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={[styles.avatarText, { fontSize: size * 0.38 }]}>
          {letter}
        </Text>
      </View>
    );
  };

  const renderStep = (
    entry: PodiumEntry | undefined,
    opts: {
      height: number;
      avatarSize: number;
      medal: string;
      color: string;
    },
  ) => {
    if (!entry) {
      return <View style={[styles.podiumStepSlot, { opacity: 0 }]} />;
    }
    return (
      <View style={styles.podiumStepSlot}>
        <View style={styles.podiumCrown}>
          <Text style={styles.podiumCrownText}>{opts.medal}</Text>
        </View>
        {renderAvatar(entry, opts.avatarSize)}
        <Text style={styles.podiumName} numberOfLines={1} ellipsizeMode="tail">
          {entry.name}
        </Text>
        <Text style={styles.podiumPoints}>
          {entry.points} pts
          {typeof entry.race_points === "number"
            ? ` (+${entry.race_points})`
            : ""}
        </Text>
        <View
          style={[
            styles.podiumBlock,
            { height: opts.height, backgroundColor: opts.color },
          ]}
        >
          <Text style={styles.podiumRank}>{entry.rank}</Text>
        </View>
      </View>
    );
  };

  const content = (
    <>
      <View style={styles.podiumHeader}>
        <Ionicons name="trophy" size={20} color={Color.colorGold} />
        <Text style={styles.podiumTitle}>{title}</Text>
      </View>
      <Text style={styles.podiumSubtitle}>{subtitle}</Text>

      <View style={styles.podiumRow}>
        {renderStep(second, {
          height: 70,
          avatarSize: 48,
          medal: "🥈",
          color: "#C0C0C0",
        })}
        {renderStep(first, {
          height: 96,
          avatarSize: 64,
          medal: "🥇",
          color: Color.colorGold,
        })}
        {renderStep(third, {
          height: 52,
          avatarSize: 44,
          medal: "🥉",
          color: "#CD7F32",
        })}
      </View>
      {onPress ? (
        <View style={styles.podiumCta}>
          <Text style={styles.podiumCtaText}>Voir le classement complet</Text>
          <Ionicons name="chevron-forward" size={14} color={Color.colorGold} />
        </View>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.podiumContainer,
          pressed && { opacity: 0.8 },
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={styles.podiumContainer}>{content}</View>;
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
  createdAt: r.created_at,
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
  const [isAudioPlaying, setIsAudioPlaying] = React.useState(false);
  const [audioProgressByMessageId, setAudioProgressByMessageId] =
    React.useState<Record<string, AudioProgress>>({});
  const [recordingBars, setRecordingBars] = React.useState<number[]>([
    12, 8, 16, 10, 14, 9,
  ]);
  const recordingBarsTimerRef = React.useRef<ReturnType<
    typeof setInterval
  > | null>(null);
  const recordingPulseAnim = React.useRef(new Animated.Value(1)).current;
  const recordingPulseLoopRef =
    React.useRef<Animated.CompositeAnimation | null>(null);
  const soundRef = React.useRef<Audio.Sound | null>(null);
  const [permission, requestPermission] = Audio.usePermissions();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [senderProfiles, setSenderProfiles] = React.useState<
    Record<string, ChatProfile>
  >({});
  const [fullScreenImageUri, setFullScreenImageUri] = React.useState<
    string | null
  >(null);
  const [editingMessage, setEditingMessage] =
    React.useState<ChatMessage | null>(null);
  const [editText, setEditText] = React.useState("");
  const [podiumBreakdown, setPodiumBreakdown] = React.useState<{
    raceId?: string;
    teamId?: string;
    stage?: string;
    raceName?: string;
  } | null>(null);

  /**
   * Un seul message podium par (course, étape, équipe) : en base on peut encore avoir
   * plusieurs lignes (resultUpdatedAt différent à chaque règlement, ancien bug LIKE, etc.).
   * On garde le plus récent (createdAt), sinon le dernier dans la liste.
   */
  const displayMessages = React.useMemo(() => {
    const byId = new Set<string>();
    const unique = messages.filter((m) => {
      if (byId.has(m.id)) return false;
      byId.add(m.id);
      return true;
    });

    const podiumKey = (raw: string): string | null => {
      if (!isPodiumContent(raw)) return null;
      try {
        const p = JSON.parse(raw) as {
          raceId?: string;
          stage?: string;
          teamId?: string;
        };
        return [p.raceId ?? "", p.stage ?? "race", p.teamId ?? teamId].join(
          "\0",
        );
      } catch {
        return null;
      }
    };

    const scoreTime = (m: ChatMessage) => {
      if (m.createdAt) {
        const t = Date.parse(m.createdAt);
        if (!Number.isNaN(t)) return t;
      }
      return 0;
    };

    const bestPodium = new Map<string, ChatMessage>();
    const bestPodiumIndex = new Map<string, number>();
    for (let i = 0; i < unique.length; i++) {
      const m = unique[i];
      const key = podiumKey(m.content);
      if (key == null) continue;
      const cur = bestPodium.get(key);
      if (!cur) {
        bestPodium.set(key, m);
        bestPodiumIndex.set(key, i);
        continue;
      }
      const a = scoreTime(m);
      const b = scoreTime(cur);
      const prevI = bestPodiumIndex.get(key) ?? -1;
      if (a > b || (a === b && i > prevI)) {
        bestPodium.set(key, m);
        bestPodiumIndex.set(key, i);
      }
    }

    return unique.filter((m) => {
      const key = podiumKey(m.content);
      if (key == null) return true;
      return bestPodium.get(key)?.id === m.id;
    });
  }, [messages, teamId]);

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
      setSenderProfiles((prev) => ({ ...prev, ...map }));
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
        return [...prev, mapped];
      });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [teamId, selfId]);

  React.useEffect(() => {
    if (displayMessages.length > 0) {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [displayMessages.length]);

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

  React.useEffect(() => {
    return () => {
      if (recordingTimerRef.current) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      if (recordingBarsTimerRef.current) {
        clearInterval(recordingBarsTimerRef.current);
        recordingBarsTimerRef.current = null;
      }
      recordingPulseLoopRef.current?.stop();
      recordingPulseLoopRef.current = null;
      if (soundRef.current) {
        soundRef.current.unloadAsync();
        soundRef.current = null;
      }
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
          createdAt: row.created_at,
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
      await stopCurrentAudio();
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
      recordingPulseAnim.setValue(1);
      recordingPulseLoopRef.current?.stop();
      recordingPulseLoopRef.current = Animated.loop(
        Animated.sequence([
          Animated.timing(recordingPulseAnim, {
            toValue: 1.14,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(recordingPulseAnim, {
            toValue: 1,
            duration: 650,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ]),
      );
      recordingPulseLoopRef.current.start();
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration((d) => d + 1);
      }, 1000);
      recordingBarsTimerRef.current = setInterval(() => {
        setRecordingBars((prev) =>
          prev.map((_, i) => 6 + ((Date.now() + i * 127) % 16)),
        );
      }, 180);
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
    if (recordingBarsTimerRef.current) {
      clearInterval(recordingBarsTimerRef.current);
      recordingBarsTimerRef.current = null;
    }
    recordingPulseLoopRef.current?.stop();
    recordingPulseLoopRef.current = null;
    recordingPulseAnim.stopAnimation();
    recordingPulseAnim.setValue(1);
    if (recordingDuration < 1) {
      setRecording(null);
      setRecordingDuration(0);
      try {
        await recording.stopAndUnloadAsync();
        await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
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
      const content = JSON.stringify({
        type: "audio",
        url,
        durationMs: recordingDuration * 1000,
      });
      const row = await sendTeamMessage(teamId, content, selfId);
      setMessages((prev) => [
        ...prev,
        {
          id: row.id,
          senderId: row.user_id,
          senderName: "",
          content,
          createdAt: row.created_at,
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

  const formatDurationMs = (ms: number) => {
    const safeMs = Math.max(0, Math.floor(ms));
    const totalSec = Math.floor(safeMs / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  const stopCurrentAudio = async () => {
    if (!soundRef.current) return;
    try {
      await soundRef.current.stopAsync();
    } catch {}
    try {
      await soundRef.current.unloadAsync();
    } catch {}
    soundRef.current = null;
    setPlayingId(null);
    setIsAudioPlaying(false);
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

    if (playingId === message.id && soundRef.current) {
      try {
        const status = await soundRef.current.getStatusAsync();
        if (status.isLoaded) {
          if (status.isPlaying) {
            await soundRef.current.pauseAsync();
            setIsAudioPlaying(false);
          } else {
            await soundRef.current.playAsync();
            setIsAudioPlaying(true);
          }
        }
      } catch {
        await stopCurrentAudio();
      }
      return;
    }

    try {
      await stopCurrentAudio();
      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true },
        (status) => {
          if (!status.isLoaded) return;
          const durationMs = status.durationMillis ?? parsed.durationMs ?? 0;
          const positionMs = status.positionMillis ?? 0;
          setAudioProgressByMessageId((prev) => ({
            ...prev,
            [message.id]: {
              durationMs,
              positionMs,
            },
          }));
          setIsAudioPlaying(status.isPlaying);
          if (status.didJustFinish) {
            setIsAudioPlaying(false);
            setPlayingId(null);
            setAudioProgressByMessageId((prev) => ({
              ...prev,
              [message.id]: {
                durationMs,
                positionMs: 0,
              },
            }));
            sound.unloadAsync();
            soundRef.current = null;
          }
        },
      );
      soundRef.current = sound;
      setPlayingId(message.id);
      setIsAudioPlaying(true);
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
          createdAt: row.created_at,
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
        currentUserName ||
        senderProfiles[selfId]?.name ||
        user?.display_name ||
        "Vous"
      );
    }
    return senderProfiles[msg.senderId]?.name || msg.senderName || "?";
  };

  const getAvatarUrl = (msg: ChatMessage) => {
    if (msg.senderId === selfId) {
      return senderProfiles[selfId]?.avatar_url || user?.avatar_url;
    }
    return senderProfiles[msg.senderId]?.avatar_url;
  };

  const getAvatarInitial = (msg: ChatMessage) => {
    if (msg.senderId === selfId) {
      const selfName =
        senderProfiles[selfId]?.name || user?.display_name || currentUserName;
      return (selfName || "?").charAt(0).toUpperCase();
    }
    const otherName = senderProfiles[msg.senderId]?.name || msg.senderName;
    return (otherName || "?").charAt(0).toUpperCase();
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
    if (isPodiumContent(message.content)) {
      const data = parsePodiumContent(message.content);
      if (data && data.results.length > 0) {
        const resolvedTeamId = data.teamId || teamId;
        const canOpen = Boolean(data.raceId && resolvedTeamId);
        return (
          <PodiumMessage
            key={message.id}
            raceId={data.raceId}
            raceName={data.raceName}
            stage={data.stage}
            results={data.results}
            onPress={
              canOpen
                ? () =>
                    setPodiumBreakdown({
                      raceId: data.raceId,
                      teamId: resolvedTeamId,
                      stage: data.stage,
                      raceName: data.raceName,
                    })
                : undefined
            }
          />
        );
      }
    }
    const isCurrentUser = message.senderId === selfId;
    const previousMessage = index > 0 ? displayMessages[index - 1] : null;
    const showAvatar =
      !previousMessage || previousMessage.senderId !== message.senderId;
    const isAudio = message.type === "audio";
    const isImage = message.type === "image";
    const audioData = isAudio ? parseAudioContent(message.content) : null;
    const imageData = isImage ? parseImageContent(message.content) : null;
    const audioProgress =
      (isAudio && audioProgressByMessageId[message.id]) || undefined;
    const audioTotalMs =
      audioProgress?.durationMs || audioData?.durationMs || 0;
    const audioPositionMs = audioProgress?.positionMs || 0;
    const progressRatio =
      audioTotalMs > 0 ? Math.min(audioPositionMs / audioTotalMs, 1) : 0;

    const displayName = getDisplayName(message);
    const avatarUrl = getAvatarUrl(message);
    const avatarInitial = getAvatarInitial(message);

    const renderAvatar = () => (
      <View style={styles.avatarContainer}>
        {avatarUrl ? (
          <Image
            source={{ uri: resolveImageUrl(avatarUrl) }}
            style={styles.avatar}
          />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{avatarInitial}</Text>
          </View>
        )}
      </View>
    );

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
          renderAvatar()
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
                ? styles.messageBubbleRight
                : styles.messageBubbleLeft,
            ]}
            onLongPress={() => handleLongPressMessage(message)}
            delayLongPress={400}
          >
            {isAudio ? (
              <Pressable
                style={styles.audioContainer}
                onPress={() => handlePlayAudio(message)}
              >
                <View style={styles.audioPlayButton}>
                  <Ionicons
                    name={
                      playingId === message.id && isAudioPlaying
                        ? "pause"
                        : "play"
                    }
                    size={18}
                    color={Color.colorWhite}
                  />
                </View>
                <View style={styles.audioProgressBlock}>
                  <View style={styles.audioProgressTrack}>
                    <View
                      style={[
                        styles.audioProgressFill,
                        {
                          width: `${
                            audioTotalMs > 0
                              ? Math.max(progressRatio * 100, 4)
                              : 0
                          }%`,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.audioTimeRow}>
                    <Text style={styles.audioTimeText}>
                      {formatDurationMs(audioPositionMs)}
                    </Text>
                    <Text style={styles.audioTimeText}>
                      {formatDurationMs(audioTotalMs)}
                    </Text>
                  </View>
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
              <Text style={styles.messageText}>{message.content}</Text>
            )}
          </Pressable>
        </View>
        {isCurrentUser && showAvatar ? (
          renderAvatar()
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
        {displayMessages.map((message, index) => renderMessage(message, index))}
      </ScrollView>
      <RaceBreakdownModal
        visible={!!podiumBreakdown}
        onClose={() => setPodiumBreakdown(null)}
        raceId={podiumBreakdown?.raceId}
        teamId={podiumBreakdown?.teamId}
        stage={podiumBreakdown?.stage}
        raceName={podiumBreakdown?.raceName}
      />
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
              <Ionicons name="close" size={28} color={Color.colorWhite} />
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
            style={styles.editModalContent}
            onPress={(e) => e.stopPropagation()}
          >
            <Text style={styles.editModalTitle}>Modifier le message</Text>
            <TextInput
              style={styles.editModalInput}
              value={editText}
              onChangeText={setEditText}
              placeholder="Message..."
              placeholderTextColor={Color.colorGray500}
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
                <Text style={styles.editModalButtonCancelText}>Annuler</Text>
              </Pressable>
              <Pressable
                style={[
                  styles.editModalButtonSave,
                  !editText.trim() && styles.editModalButtonDisabled,
                ]}
                onPress={handleSaveEdit}
                disabled={!editText.trim()}
              >
                <Text style={styles.editModalButtonSaveText}>Enregistrer</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
      <View style={styles.inputContainer}>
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
              color={Color.colorWhite}
            />
          )}
        </Pressable>
        {recording ? (
          <View style={styles.recordingContainer}>
            <Animated.View
              style={[
                styles.recordingIndicatorWrap,
                { transform: [{ scale: recordingPulseAnim }] },
              ]}
            >
              <View style={styles.recordingIndicator} />
            </Animated.View>
            <View style={styles.recordingWaveform}>
              {recordingBars.map((bar, idx) => (
                <View
                  key={idx}
                  style={[styles.recordingWaveBar, { height: bar }]}
                />
              ))}
            </View>
            <Text style={styles.recordingDuration}>
              {formatDuration(recordingDuration)}
            </Text>
            <Pressable
              style={styles.stopRecordingBtn}
              onPress={stopRecordingAndSend}
              disabled={sendingAudio}
            >
              {sendingAudio ? (
                <Spinner size={24} />
              ) : (
                <Ionicons name="send" size={20} color={Color.colorWhite} />
              )}
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.inputButton} onPress={startRecording}>
            <Ionicons name="mic" size={24} color={Color.colorWhite} />
          </Pressable>
        )}
        <TextInput
          style={styles.input}
          placeholder="Écrire un message..."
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
    width: "100%",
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
    alignItems: "flex-start",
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
    width: 35,
    height: 35,
    borderRadius: 20,
    backgroundColor: Color.colorGray400,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interBold,
    color: Color.colorWhite,
    textAlign: "center",
    includeFontPadding: false,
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
    color: Color.colorGray500,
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
  messageImage: {
    borderRadius: Border.br_20,
    overflow: "hidden",
  },
  audioContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
    minWidth: 185,
    paddingVertical: 2,
  },
  audioPlayButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  audioProgressBlock: {
    flex: 1,
    gap: 4,
    minWidth: 120,
  },
  audioProgressTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.28)",
    overflow: "hidden",
  },
  audioProgressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: Color.colorGold,
  },
  audioTimeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  audioTimeText: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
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
  recordingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingLeft: 4,
  },
  recordingIndicatorWrap: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(239,68,68,0.16)",
  },
  recordingIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Color.colorCrimson,
  },
  recordingWaveform: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    height: 20,
    marginRight: 2,
  },
  recordingWaveBar: {
    width: 2,
    backgroundColor: Color.colorCrimson,
    borderRadius: 999,
  },
  recordingDuration: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
    minWidth: 36,
  },
  stopRecordingBtn: {
    padding: 6,
    backgroundColor: Color.colorCrimson,
    borderRadius: 16,
  },
  input: {
    flex: 1,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
    minHeight: Height.height_36,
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
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_20,
    padding: Padding.padding_24,
    margin: 24,
    minWidth: 280,
  },
  editModalTitle: {
    fontSize: FontSize.fs_16,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
    marginBottom: Padding.padding_12,
  },
  editModalInput: {
    backgroundColor: Color.colorGray400,
    borderRadius: Border.br_20,
    padding: Padding.padding_12,
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interRegular,
    color: Color.colorWhite,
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
    color: Color.colorGray500,
  },
  editModalButtonSave: {
    padding: Padding.padding_10,
    paddingHorizontal: Padding.padding_16,
    backgroundColor: Color.colorCrimson,
    borderRadius: Border.br_20,
  },
  editModalButtonDisabled: {
    opacity: 0.5,
  },
  editModalButtonSaveText: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
  },
  podiumContainer: {
    marginHorizontal: 16,
    marginBottom: Padding.padding_12,
    paddingHorizontal: Padding.padding_16,
    paddingTop: Padding.padding_16,
    paddingBottom: Padding.padding_12,
    backgroundColor: Color.colorGray200,
    borderRadius: Border.br_20,
    borderWidth: 1,
    borderColor: "rgba(212, 175, 55, 0.35)",
    alignSelf: "stretch",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 4,
  },
  podiumHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Padding.padding_8,
  },
  podiumTitle: {
    fontSize: FontSize.fs_14,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
    flexShrink: 1,
  },
  podiumSubtitle: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGray500,
    marginTop: 2,
    marginBottom: Padding.padding_16,
  },
  podiumRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: Padding.padding_8,
  },
  podiumStepSlot: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    maxWidth: 120,
  },
  podiumCrown: {
    marginBottom: 2,
  },
  podiumCrownText: {
    fontSize: 22,
  },
  podiumName: {
    fontSize: FontSize.fs_12,
    fontFamily: FontFamily.interSemiBold,
    color: Color.colorWhite,
    textAlign: "center",
    maxWidth: "100%",
  },
  podiumPoints: {
    fontSize: FontSize.fs_11,
    fontFamily: FontFamily.interRegular,
    color: Color.colorGold,
    marginBottom: 4,
  },
  podiumBlock: {
    width: "100%",
    minHeight: 40,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  podiumRank: {
    fontSize: FontSize.fs_20,
    fontFamily: FontFamily.interBold,
    color: Color.colorGray100,
  },
  podiumCta: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: Padding.padding_12,
    paddingTop: Padding.padding_8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,204,0,0.2)",
  },
  podiumCtaText: {
    color: Color.colorGold,
    fontFamily: FontFamily.interSemiBold,
    fontSize: FontSize.fs_12,
  },
});

export default TeamChat;
