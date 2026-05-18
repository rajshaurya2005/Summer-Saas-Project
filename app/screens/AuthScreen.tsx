import React, { useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  Dimensions, TextInput, KeyboardAvoidingView, Platform,
} from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp, FadeIn } from 'react-native-reanimated';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../App';

const { width } = Dimensions.get('window');

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Auth'>;
};

// ---------------------------------------------------------------------------
// Social provider config
// ---------------------------------------------------------------------------
const PROVIDERS = [
  {
    id: 'google',
    label: 'Continue with Google',
    // Google "G" rendered with brand colours via a small inline component
    icon: 'google' as const,
    bg: 'rgba(255,255,255,0.95)',
    textColor: '#1f1f1f',
    borderColor: 'rgba(255,255,255,0.3)',
  },
  {
    id: 'apple',
    label: 'Continue with Apple',
    icon: 'apple' as const,
    bg: 'rgba(0,0,0,0.75)',
    textColor: '#fff',
    borderColor: 'rgba(255,255,255,0.2)',
  },
  {
    id: 'twitter',
    label: 'Continue with X',
    icon: 'twitter' as const,
    bg: 'rgba(0,0,0,0.75)',
    textColor: '#fff',
    borderColor: 'rgba(255,255,255,0.2)',
  },
];

export default function AuthScreen({ navigation }: Props) {
  const player = useVideoPlayer(require('../assets/background2.mp4'), p => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  return (
    <View style={styles.container}>
      {/* Background video — Nova mascot */}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
        nativeControls={false}
      />

      <LinearGradient
        colors={['rgba(0,0,0,0.2)', 'rgba(0,0,0,0.65)', 'rgba(0,0,0,0.92)']}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Back button */}
          <Animated.View entering={FadeIn.delay(100).duration(500)}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => navigation.goBack()}
              hitSlop={{ top: 16, bottom: 16, left: 16, right: 16 }}
            >
              <BlurView intensity={30} tint="dark" style={styles.backBlur}>
                <Feather name="arrow-left" size={20} color="#fff" />
              </BlurView>
            </TouchableOpacity>
          </Animated.View>

          {/* Header */}
          <Animated.View entering={FadeInDown.delay(200).duration(700)} style={styles.header}>
            <Text style={styles.title}>Welcome back.</Text>
            <Text style={styles.subtitle}>Sign in to continue your journey.</Text>
          </Animated.View>

          {/* Social buttons */}
          <View style={styles.providersContainer}>
            {PROVIDERS.map((p, i) => (
              <Animated.View
                key={p.id}
                entering={FadeInDown.delay(300 + i * 100).duration(600)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => navigation.navigate('Chat')}
                  style={[styles.providerBtn, { backgroundColor: p.bg, borderColor: p.borderColor }]}
                >
                  <ProviderIcon id={p.id} color={p.textColor} />
                  <Text style={[styles.providerText, { color: p.textColor }]}>{p.label}</Text>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>

          {/* Divider */}
          <Animated.View entering={FadeInDown.delay(650).duration(600)} style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or</Text>
            <View style={styles.dividerLine} />
          </Animated.View>

          {/* Email input */}
          <Animated.View entering={FadeInDown.delay(750).duration(600)} style={styles.emailContainer}>
            <BlurView intensity={25} tint="dark" style={styles.emailBlur}>
              <LinearGradient
                colors={['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.02)']}
                style={StyleSheet.absoluteFillObject}
              />
              <Feather name="mail" size={18} color="rgba(255,255,255,0.5)" style={styles.emailIcon} />
              <TextInput
                style={styles.emailInput}
                placeholder="Enter your email"
                placeholderTextColor="rgba(255,255,255,0.4)"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </BlurView>
          </Animated.View>

          <Animated.View entering={FadeInUp.delay(850).duration(600)} style={styles.emailBtnWrapper}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Chat')}
            >
              <LinearGradient
                colors={['#a18cd1', '#fbc2eb']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emailBtn}
              >
                <Text style={styles.emailBtnText}>Continue with Email</Text>
                <Feather name="arrow-right" size={18} color="#fff" />
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          {/* Sign up nudge */}
          <Animated.View entering={FadeInUp.delay(950).duration(600)} style={styles.signupRow}>
            <Text style={styles.signupText}>Don't have an account? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Chat')}>
              <Text style={styles.signupLink}>Sign up free</Text>
            </TouchableOpacity>
          </Animated.View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Inline provider icons — uses @expo/vector-icons + brand colours
// ---------------------------------------------------------------------------
function ProviderIcon({ id, color }: { id: string; color: string }) {
  if (id === 'google') {
    // Google "G" — four-colour version using a small text trick
    return (
      <View style={iconStyles.googleWrapper}>
        <Text style={iconStyles.googleG}>G</Text>
      </View>
    );
  }
  if (id === 'apple') {
    return <Feather name="smartphone" size={22} color={color} style={iconStyles.icon} />;
  }
  // X / Twitter
  return (
    <View style={iconStyles.xWrapper}>
      <Text style={[iconStyles.xText, { color }]}>𝕏</Text>
    </View>
  );
}

const iconStyles = StyleSheet.create({
  icon:          { marginRight: 12 },
  googleWrapper: { marginRight: 12, width: 22, alignItems: 'center' },
  googleG: {
    fontSize: 18,
    fontWeight: '700',
    // Approximate Google brand colour gradient via a single dominant blue
    color: '#4285F4',
  },
  xWrapper:  { marginRight: 12, width: 22, alignItems: 'center' },
  xText:     { fontSize: 18, fontWeight: '700' },
});

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  safeArea:  { flex: 1, paddingHorizontal: 24 },

  backBtn:  { marginTop: 8, alignSelf: 'flex-start' },
  backBlur: {
    width: 40, height: 40, borderRadius: 20,
    overflow: 'hidden', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
  },

  header:   { marginTop: 32, marginBottom: 36 },
  title:    { fontSize: 38, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  subtitle: { marginTop: 8, fontSize: 16, color: 'rgba(255,255,255,0.55)', fontWeight: '300' },

  providersContainer: { gap: 12 },
  providerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 18,
    borderWidth: 1,
  },
  providerText: { fontSize: 16, fontWeight: '600', flex: 1, textAlign: 'center', marginRight: 34 },

  dividerRow:  { flexDirection: 'row', alignItems: 'center', marginVertical: 24, gap: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  dividerText: { color: 'rgba(255,255,255,0.35)', fontSize: 13 },

  emailContainer: { marginBottom: 12 },
  emailBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 16,
    height: 56,
  },
  emailIcon:  { marginRight: 12 },
  emailInput: { flex: 1, color: '#fff', fontSize: 16 },

  emailBtnWrapper: { marginBottom: 20 },
  emailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 17,
    borderRadius: 18,
    shadowColor: '#a18cd1',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 16,
    elevation: 8,
  },
  emailBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },

  signupRow:  { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  signupText: { color: 'rgba(255,255,255,0.4)', fontSize: 14 },
  signupLink: { color: '#fbc2eb', fontSize: 14, fontWeight: '600' },
});
