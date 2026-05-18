import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet, Text, View, TouchableOpacity, ScrollView,
  TextInput, KeyboardAvoidingView, Platform, Modal, Switch, ActivityIndicator,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Animated, {
  FadeInDown, FadeInUp, LinearTransition,
  useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing,
} from 'react-native-reanimated';
import LandingScreen from './screens/LandingScreen';
import AuthScreen from './screens/AuthScreen';
import {
  requestNotificationPermission,
  scheduleCheckIn,
  cancelAllCheckIns,
} from './notifications';

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
export type RootStackParamList = {
  Landing: undefined;
  Auth: undefined;
  Chat: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type Message = {
  id: string;
  text: string;
  isUser: boolean;
};

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const MASCOTS = [
  { id: 'lumina', name: 'Lumina', source: require('./assets/background.mp4') },
  { id: 'nova',   name: 'Nova',   source: require('./assets/background2.mp4') },
];

const SONGS = [
  { id: 'cafe', title: 'Café at Two',           source: require('./assets/music/Café_at_Two.mp3') },
  { id: 'rain', title: 'Rain Against the Pane', source: require('./assets/music/Rain_Against_the_Pane.mp3') },
];

const THERAPY_ROLES = ['Friend', 'Partner', 'Therapist', 'Mentor', 'Tough Love', 'Custom'];

// Fixed user / conversation IDs for this single-user prototype
const USER_ID = 1;
const CONVERSATION_ID = 1;

// Persona descriptions sent to the backend as system-prompt context
const ROLE_DESCRIPTIONS: Record<string, string> = {
  Friend:      'You are a warm, casual best friend who listens without judgment and offers genuine support.',
  Partner:     'You are a loving, caring partner who is deeply empathetic and emotionally present.',
  Therapist:   'You are a professional therapist who uses evidence-based techniques and asks thoughtful questions.',
  Mentor:      'You are a wise mentor who offers perspective, encouragement, and practical guidance.',
  'Tough Love':'You are direct and honest, pushing the user to grow while still being supportive.',
};

// ---------------------------------------------------------------------------
// API helpers
// ---------------------------------------------------------------------------

// Single source of truth for the backend URL.
// To change it: edit EXPO_PUBLIC_API_URL in app/.env.local and restart Expo.
const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000';

// Headers required for every request:
// - ngrok-skip-browser-warning: bypasses the ngrok free-tier interstitial page
// - Content-Type: standard JSON header
const API_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'ngrok-skip-browser-warning': 'true',
};

type NotificationSignal = {
  title: string;
  body: string;
  delay_hours: number;
};

type ChatApiResponse = {
  reply: string;
  safety_triggered: boolean;
  notification: NotificationSignal | null;
};

async function sendMessage(
  message: string,
  role: string,
  customDesc: string,
): Promise<ChatApiResponse> {
  const description =
    role === 'Custom'
      ? customDesc || 'A supportive, empathetic AI companion.'
      : ROLE_DESCRIPTIONS[role] ?? ROLE_DESCRIPTIONS['Friend'];

  const body = {
    user_id: USER_ID,
    conversation_id: CONVERSATION_ID,
    message,
    metadata: { role, description },
  };

  const res = await fetch(`${BASE_URL}/chat`, {
    method: 'POST',
    headers: API_HEADERS,
    body: JSON.stringify(body),
  });

  if (!res.ok) throw new Error(`Backend error ${res.status}`);
  return res.json() as Promise<ChatApiResponse>;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
function ChatScreen() {
  const [inputText, setInputText]       = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isMusicOpen, setIsMusicOpen]   = useState(false);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [isSending, setIsSending]       = useState(false);

  // Persona
  const [showRoleOptions, setShowRoleOptions] = useState(false);
  const [therapyRole, setTherapyRole]         = useState('Friend');
  const [customRoleDesc, setCustomRoleDesc]   = useState('');

  // Mascot / song
  const [selectedMascotId, setSelectedMascotId] = useState('lumina');
  const [selectedSongId, setSelectedSongId]     = useState('cafe');

  const [messages, setMessages] = useState<Message[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    setMessages([
      { id: 'init', text: "Hey! I'm here for you. What's on your mind today?", isUser: false },
    ]);
    // Request notification permission on first load
    requestNotificationPermission().catch(() => {});
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages]);

  const currentMascot = MASCOTS.find(m => m.id === selectedMascotId) ?? MASCOTS[0];
  const currentSong   = SONGS.find(s => s.id === selectedSongId) ?? SONGS[0];

  // Background video
  const player = useVideoPlayer(currentMascot.source, p => {
    p.loop = true; p.muted = true; p.play();
  });

  // Settings preview video — re-created when mascot changes
  const previewPlayer = useVideoPlayer(currentMascot.source, p => {
    p.loop = true; p.muted = true; p.play();
  });

  // Audio
  const audioPlayer = useAudioPlayer(currentSong.source);
  useEffect(() => {
    if (musicEnabled) { audioPlayer.loop = true; audioPlayer.play(); }
    else              { audioPlayer.pause(); }
  }, [musicEnabled, selectedSongId, audioPlayer]);

  // Spinning disc animation
  const rotation = useSharedValue(0);
  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: 4000, easing: Easing.linear }), -1, false,
    );
  }, []);
  const animatedRotation = useAnimatedStyle(() => ({
    transform: [{ rotateZ: rotation.value + 'deg' }],
  }));

  // -------------------------------------------------------------------------
  // Send handler — calls the real backend
  // -------------------------------------------------------------------------
  const handleSend = async () => {
    if (!inputText.trim() || isSending) return;

    const text = inputText.trim();
    const userMessage: Message = { id: Date.now().toString(), text, isUser: true };
    setMessages(prev => [...prev, userMessage]);
    setInputText('');
    setIsSending(true);

    // User is here — cancel any pending check-in notifications
    cancelAllCheckIns().catch(() => {});
    // Also tell the backend to mark them cancelled
    fetch(`${BASE_URL}/notifications/cancel-pending/${USER_ID}`, {
      method: 'DELETE',
      headers: API_HEADERS,
    }).catch(() => {});

    try {
      const response = await sendMessage(text, therapyRole, customRoleDesc);
      const aiMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: response.reply,
        isUser: false,
      };
      setMessages(prev => [...prev, aiMessage]);

      // Schedule local notification if the agent requested one
      if (response.notification) {
        const { title, body, delay_hours } = response.notification;
        scheduleCheckIn(title, body, delay_hours).catch(() => {});
      }
    } catch (err) {
      const errMessage: Message = {
        id: (Date.now() + 1).toString(),
        text: "I'm having trouble connecting right now. Make sure the backend and ngrok are running.",
        isUser: false,
      };
      setMessages(prev => [...prev, errMessage]);
    } finally {
      setIsSending(false);
    }
  };

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------
  return (
    <SafeAreaProvider>
      <View style={styles.container}>
        {/* Background Video Mascot */}
        <VideoView player={player} style={styles.video} contentFit="cover" nativeControls={false} />

        {/* Overlay */}
        <LinearGradient colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.6)']} style={styles.overlay} />

        <SafeAreaView style={styles.safeArea}>

          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => setIsSettingsOpen(true)}
              style={styles.iconBtn}
              hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
            >
              <Feather name="sliders" size={22} color="rgba(255,255,255,0.8)" />
            </TouchableOpacity>

            <TouchableOpacity onPress={() => setIsMusicOpen(true)} activeOpacity={0.7}>
              <View style={styles.musicContainer}>
                <View style={styles.musicTextContainer}>
                  <Text style={styles.musicTitle}>{currentSong.title}</Text>
                  <Text style={styles.musicSubtitle}>{musicEnabled ? 'Playing now' : 'Paused'}</Text>
                </View>
                <Animated.View style={[styles.musicDisc, animatedRotation]}>
                  <LinearGradient
                    colors={musicEnabled ? ['#a18cd1', '#fbc2eb'] : ['#555', '#333']}
                    style={styles.discGradient}
                  >
                    <View style={styles.discCenter} />
                  </LinearGradient>
                </Animated.View>
              </View>
            </TouchableOpacity>
          </View>

          <KeyboardAvoidingView
            style={styles.keyboardView}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
            {/* Chat */}
            <ScrollView
              ref={scrollRef}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.scrollContent}
            >
              {messages.map(msg => (
                <Animated.View
                  key={msg.id}
                  entering={FadeInUp.duration(500)}
                  layout={LinearTransition.springify()}
                  style={[styles.messageWrapper, msg.isUser ? styles.messageUser : styles.messageAi]}
                >
                  <BlurView
                    intensity={msg.isUser ? 40 : 25}
                    tint={msg.isUser ? 'light' : 'dark'}
                    style={styles.messageBubble}
                  >
                    <Text style={[styles.messageText, msg.isUser ? styles.messageTextUser : styles.messageTextAi]}>
                      {msg.text}
                    </Text>
                  </BlurView>
                </Animated.View>
              ))}

              {/* Typing indicator */}
              {isSending && (
                <Animated.View entering={FadeInUp.duration(300)} style={[styles.messageWrapper, styles.messageAi]}>
                  <BlurView intensity={25} tint="dark" style={styles.messageBubble}>
                    <ActivityIndicator size="small" color="rgba(255,255,255,0.7)" />
                  </BlurView>
                </Animated.View>
              )}
            </ScrollView>

            {/* Input Dock */}
            <Animated.View entering={FadeInDown.delay(300).duration(800)} style={styles.inputContainer}>
              <BlurView intensity={50} tint="dark" style={styles.liquidGlassBar}>
                <LinearGradient
                  colors={['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.02)']}
                  start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  style={StyleSheet.absoluteFillObject}
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="Vent it out..."
                  placeholderTextColor="rgba(255,255,255,0.5)"
                  value={inputText}
                  onChangeText={setInputText}
                  multiline
                  maxLength={500}
                  editable={!isSending}
                  onSubmitEditing={handleSend}
                />
                <TouchableOpacity
                  style={[styles.sendButton, (!inputText.trim() || isSending) && styles.sendButtonDisabled]}
                  onPress={handleSend}
                  disabled={!inputText.trim() || isSending}
                >
                  <LinearGradient
                    colors={(inputText.trim() && !isSending) ? ['#a18cd1', '#fbc2eb'] : ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.1)']}
                    style={styles.sendGradient}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  >
                    <Feather name="arrow-up" size={20} color={(inputText.trim() && !isSending) ? '#fff' : 'rgba(255,255,255,0.3)'} />
                  </LinearGradient>
                </TouchableOpacity>
              </BlurView>
            </Animated.View>
          </KeyboardAvoidingView>

          {/* ----------------------------------------------------------------
              Music Modal
          ---------------------------------------------------------------- */}
          <Modal visible={isMusicOpen} transparent animationType="fade">
            <BlurView intensity={80} tint="dark" style={styles.modalContainer}>
              <SafeAreaView style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Soundtrack</Text>
                  <TouchableOpacity onPress={() => setIsMusicOpen(false)} hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}>
                    <Feather name="x" size={28} color="#fff" />
                  </TouchableOpacity>
                </View>
                <ScrollView showsVerticalScrollIndicator={false}>
                  {SONGS.map(song => (
                    <TouchableOpacity
                      key={song.id}
                      style={[styles.songRow, selectedSongId === song.id && styles.songRowActive]}
                      onPress={() => { setSelectedSongId(song.id); setMusicEnabled(true); }}
                    >
                      <View style={styles.songInfo}>
                        <Feather name="music" size={20} color={selectedSongId === song.id ? '#fbc2eb' : 'rgba(255,255,255,0.5)'} />
                        <Text style={[styles.songTitle, selectedSongId === song.id && styles.songTitleActive]}>
                          {song.title}
                        </Text>
                      </View>
                      {selectedSongId === song.id && <Feather name="play-circle" size={24} color="#fbc2eb" />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </SafeAreaView>
            </BlurView>
          </Modal>

          {/* ----------------------------------------------------------------
              Settings Modal ("Vibe Check")
          ---------------------------------------------------------------- */}
          <Modal visible={isSettingsOpen} transparent animationType="slide">
            <BlurView intensity={80} tint="dark" style={styles.modalContainer}>
              <SafeAreaView style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Vibe Check</Text>
                  <TouchableOpacity
                    onPress={() => { setIsSettingsOpen(false); setShowRoleOptions(false); }}
                    hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
                  >
                    <Feather name="x" size={28} color="#fff" />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false}>

                  {/* Mascot */}
                  <View style={styles.settingSection}>
                    <Text style={styles.settingSectionTitle}>Companion Mascot</Text>
                    <View style={styles.previewBoxContainer}>
                      <VideoView player={previewPlayer} style={styles.previewBoxVideo} contentFit="cover" nativeControls={false} />
                    </View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.mascotScroll}>
                      {MASCOTS.map(mascot => (
                        <TouchableOpacity
                          key={mascot.id}
                          onPress={() => setSelectedMascotId(mascot.id)}
                          style={[styles.mascotCard, selectedMascotId === mascot.id && styles.mascotCardActive]}
                        >
                          <LinearGradient
                            colors={selectedMascotId === mascot.id ? ['#a18cd1', '#fbc2eb'] : ['rgba(255,255,255,0.1)', 'rgba(255,255,255,0.05)']}
                            style={StyleSheet.absoluteFillObject}
                          />
                          <Feather
                            name={selectedMascotId === mascot.id ? 'check-circle' : 'circle'}
                            size={24}
                            color={selectedMascotId === mascot.id ? '#fff' : 'rgba(255,255,255,0.5)'}
                          />
                          <Text style={[styles.mascotName, selectedMascotId === mascot.id && styles.mascotNameActive]}>
                            {mascot.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>

                  {/* Music toggle */}
                  <View style={styles.settingRow}>
                    <View>
                      <Text style={styles.settingLabel}>Background Music</Text>
                      <Text style={styles.settingDesc}>Play soothing tracks while we talk</Text>
                    </View>
                    <Switch value={musicEnabled} onValueChange={setMusicEnabled} trackColor={{ false: '#3e3e3e', true: '#a18cd1' }} />
                  </View>

                  {/* Therapy Persona */}
                  <View style={styles.settingSectionBorderless}>
                    <View style={styles.settingRowNoBorder}>
                      <View>
                        <Text style={styles.settingLabel}>Therapy Persona</Text>
                        <Text style={styles.settingDesc}>How should I talk to you?</Text>
                      </View>
                      <TouchableOpacity style={styles.pillButton} onPress={() => setShowRoleOptions(!showRoleOptions)}>
                        <Text style={styles.pillText}>{therapyRole}</Text>
                        <Feather name={showRoleOptions ? 'chevron-up' : 'chevron-down'} size={16} color="#fff" />
                      </TouchableOpacity>
                    </View>

                    {showRoleOptions && (
                      <View style={styles.rolesContainer}>
                        {THERAPY_ROLES.map(role => (
                          <TouchableOpacity
                            key={role}
                            style={[styles.roleOption, therapyRole === role && styles.roleOptionActive]}
                            onPress={() => { setTherapyRole(role); if (role !== 'Custom') setShowRoleOptions(false); }}
                          >
                            <Text style={[styles.roleOptionText, therapyRole === role && styles.roleOptionTextActive]}>{role}</Text>
                            {therapyRole === role && <Feather name="check" size={16} color="#fff" />}
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}

                    {therapyRole === 'Custom' && (
                      <Animated.View entering={FadeInDown.duration(300)} style={styles.customRoleContainer}>
                        <TextInput
                          style={styles.customRoleInput}
                          placeholder="Describe the persona... (Max 50 words)"
                          placeholderTextColor="rgba(255,255,255,0.4)"
                          value={customRoleDesc}
                          onChangeText={setCustomRoleDesc}
                          multiline
                          maxLength={300}
                        />
                      </Animated.View>
                    )}
                  </View>

                  {/* Clear chat */}
                  <View style={styles.settingRow}>
                    <View>
                      <Text style={styles.settingLabel}>Clear Chat History</Text>
                      <Text style={styles.settingDesc}>Start fresh for a new session</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.dangerButton}
                      onPress={() => {
                        setMessages([{ id: 'init', text: "Chat cleared. What's on your mind?", isUser: false }]);
                        setIsSettingsOpen(false);
                      }}
                    >
                      <Text style={styles.dangerButtonText}>Reset</Text>
                    </TouchableOpacity>
                  </View>

                </ScrollView>
              </SafeAreaView>
            </BlurView>
          </Modal>

        </SafeAreaView>
      </View>
    </SafeAreaProvider>
  );
}

// ---------------------------------------------------------------------------
// Root app with navigation
// ---------------------------------------------------------------------------
export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Landing"
        screenOptions={{ headerShown: false, animation: 'fade' }}
      >
        <Stack.Screen name="Landing" component={LandingScreen} />
        <Stack.Screen
          name="Auth"
          component={AuthScreen}
          options={{ animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="Chat"
          component={ChatScreen}
          options={{ animation: 'fade' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#000' },
  video:            { ...StyleSheet.absoluteFillObject },
  overlay:          { ...StyleSheet.absoluteFillObject },
  safeArea:         { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingTop: 10, zIndex: 10,
  },
  iconBtn: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  musicContainer: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.4)',
    paddingVertical: 6, paddingHorizontal: 12,
    borderRadius: 30, borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  musicTextContainer: { marginRight: 10, alignItems: 'flex-end' },
  musicTitle:    { color: '#fff', fontSize: 12, fontWeight: '600' },
  musicSubtitle: { color: 'rgba(255,255,255,0.6)', fontSize: 10 },
  musicDisc:     { width: 28, height: 28, borderRadius: 14, overflow: 'hidden' },
  discGradient:  { flex: 1, justifyContent: 'center', alignItems: 'center' },
  discCenter: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: '#fff',
    shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 2,
  },
  keyboardView:  { flex: 1, justifyContent: 'space-between' },
  scrollContent: {
    paddingHorizontal: 20, paddingTop: 40, paddingBottom: 20,
    flexGrow: 1, justifyContent: 'flex-end',
  },
  messageWrapper: { marginBottom: 16, maxWidth: '85%' },
  messageUser:    { alignSelf: 'flex-end' },
  messageAi:      { alignSelf: 'flex-start' },
  messageBubble: {
    borderRadius: 24, paddingHorizontal: 20, paddingVertical: 14,
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },
  messageText:     { fontSize: 16, lineHeight: 24 },
  messageTextUser: { color: '#000', fontWeight: '500' },
  messageTextAi:   { color: '#fff', fontWeight: '400' },
  inputContainer: {
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === 'ios' ? 10 : 20,
    paddingTop: 10,
  },
  liquidGlassBar: {
    flexDirection: 'row', alignItems: 'flex-end',
    borderRadius: 32, paddingHorizontal: 16, paddingVertical: 12,
    overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
    minHeight: 60, maxHeight: 150,
  },
  textInput: {
    flex: 1, color: '#fff', fontSize: 16,
    paddingTop: 8, paddingBottom: 8, paddingRight: 16, maxHeight: 120,
  },
  sendButton:         { width: 40, height: 40, borderRadius: 20, overflow: 'hidden', justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  sendButtonDisabled: { opacity: 0.8 },
  sendGradient:       { width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center' },
  modalContainer:     { flex: 1 },
  modalContent:       { flex: 1, paddingHorizontal: 24, paddingTop: 20 },
  modalHeader:        { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  modalTitle:         { color: '#fff', fontSize: 28, fontWeight: '700' },
  songRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 20, paddingHorizontal: 16,
    borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  songRowActive:    { backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 16, borderBottomWidth: 0, marginBottom: 4 },
  songInfo:         { flexDirection: 'row', alignItems: 'center', gap: 12 },
  songTitle:        { color: 'rgba(255,255,255,0.8)', fontSize: 16, fontWeight: '500' },
  songTitleActive:  { color: '#fff', fontWeight: '700' },
  settingSection:   { marginBottom: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', paddingBottom: 24 },
  settingSectionTitle: { color: '#fff', fontSize: 18, fontWeight: '600', marginBottom: 24 },
  previewBoxContainer: {
    width: 140, aspectRatio: 9 / 16, borderRadius: 16, overflow: 'hidden',
    marginBottom: 24, borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.3, shadowRadius: 20, elevation: 10,
  },
  previewBoxVideo:  { ...StyleSheet.absoluteFillObject },
  mascotScroll:     { gap: 16 },
  mascotCard: {
    width: 120, height: 60, borderRadius: 12, overflow: 'hidden',
    borderWidth: 2, borderColor: 'rgba(255,255,255,0.1)',
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  mascotCardActive:     { borderColor: '#fbc2eb' },
  mascotName:           { color: 'rgba(255,255,255,0.5)', fontSize: 16, fontWeight: '600' },
  mascotNameActive:     { color: '#fff' },
  settingSectionBorderless: { borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)', paddingBottom: 16 },
  settingRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  settingRowNoBorder: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 20 },
  settingLabel:       { color: '#fff', fontSize: 18, fontWeight: '500', marginBottom: 4 },
  settingDesc:        { color: 'rgba(255,255,255,0.5)', fontSize: 14 },
  pillButton: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, gap: 8,
  },
  pillText:           { color: '#fff', fontSize: 14, fontWeight: '600' },
  rolesContainer: {
    backgroundColor: 'rgba(0,0,0,0.3)', borderRadius: 16, padding: 8, marginBottom: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
  },
  roleOption:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderRadius: 8 },
  roleOptionActive:   { backgroundColor: 'rgba(255,255,255,0.1)' },
  roleOptionText:     { color: 'rgba(255,255,255,0.6)', fontSize: 16 },
  roleOptionTextActive: { color: '#fff', fontWeight: '600' },
  customRoleContainer:  { marginBottom: 16 },
  customRoleInput: {
    backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 12, padding: 16, color: '#fff', fontSize: 16, minHeight: 80, textAlignVertical: 'top',
  },
  dangerButton: {
    backgroundColor: 'rgba(255,107,107,0.2)', paddingHorizontal: 16, paddingVertical: 8,
    borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,107,107,0.4)',
  },
  dangerButtonText: { color: '#ff6b6b', fontSize: 14, fontWeight: '600' },
});
