import React, { useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../App';

const { width, height } = Dimensions.get('window');

type Props = {
  navigation: NativeStackNavigationProp<RootStackParamList, 'Landing'>;
};

export default function LandingScreen({ navigation }: Props) {
  const player = useVideoPlayer(require('../assets/background.mp4'), p => {
    p.loop = true;
    p.muted = true;
    p.play();
  });

  // Subtle pulse on the CTA button
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1.04, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(1.00, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, []);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <View style={styles.container}>
      {/* Background video */}
      <VideoView
        player={player}
        style={StyleSheet.absoluteFillObject}
        contentFit="cover"
        nativeControls={false}
      />

      {/* Dark gradient overlay — heavier at bottom for text legibility */}
      <LinearGradient
        colors={['rgba(0,0,0,0.15)', 'rgba(0,0,0,0.55)', 'rgba(0,0,0,0.85)']}
        locations={[0, 0.5, 1]}
        style={StyleSheet.absoluteFillObject}
      />

      <SafeAreaView style={styles.safeArea}>
        {/* Top badge */}
        <Animated.View entering={FadeIn.delay(300).duration(800)} style={styles.topBadge}>
          <BlurView intensity={30} tint="dark" style={styles.badgeBlur}>
            <Text style={styles.badgeText}>✦  AI Emotional Support</Text>
          </BlurView>
        </Animated.View>

        {/* Centre content */}
        <View style={styles.centre}>
          <Animated.Text entering={FadeInDown.delay(500).duration(900)} style={styles.logo}>
            Healio
          </Animated.Text>

          <Animated.Text entering={FadeInDown.delay(700).duration(900)} style={styles.tagline}>
            Your personal companion{'\n'}for the hard moments.
          </Animated.Text>
        </View>

        {/* Bottom CTA */}
        <Animated.View entering={FadeInUp.delay(900).duration(900)} style={styles.bottom}>
          <Animated.View style={pulseStyle}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => navigation.navigate('Auth')}
            >
              <LinearGradient
                colors={['#a18cd1', '#fbc2eb']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.ctaButton}
              >
                <Text style={styles.ctaText}>Get Started</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>

          <Text style={styles.legalText}>
            By continuing you agree to our{' '}
            <Text style={styles.legalLink}>Terms</Text> &{' '}
            <Text style={styles.legalLink}>Privacy Policy</Text>
          </Text>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: '#000' },
  safeArea:   { flex: 1, justifyContent: 'space-between', paddingHorizontal: 28 },

  topBadge: { alignSelf: 'center', marginTop: 16 },
  badgeBlur: {
    paddingHorizontal: 18, paddingVertical: 8,
    borderRadius: 20, overflow: 'hidden',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
  },
  badgeText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '500', letterSpacing: 0.5 },

  centre: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  logo: {
    fontSize: 72,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -2,
    textAlign: 'center',
    textShadowColor: 'rgba(161,140,209,0.6)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 30,
  },
  tagline: {
    marginTop: 20,
    fontSize: 20,
    color: 'rgba(255,255,255,0.7)',
    textAlign: 'center',
    lineHeight: 30,
    fontWeight: '300',
    letterSpacing: 0.3,
  },

  bottom: { paddingBottom: 24, alignItems: 'center', gap: 20 },

  ctaButton: {
    width: width - 56,
    paddingVertical: 18,
    borderRadius: 32,
    alignItems: 'center',
    shadowColor: '#a18cd1',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  ctaText: { color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 0.3 },

  legalText: { color: 'rgba(255,255,255,0.35)', fontSize: 12, textAlign: 'center' },
  legalLink: { color: 'rgba(255,255,255,0.6)', textDecorationLine: 'underline' },
});
