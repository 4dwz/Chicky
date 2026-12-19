import React, { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../i18n';
import { RepoProvider } from '../data/RepoProvider';
import { DemoPanelProvider } from '../ui/DemoPanel';
import { AlarmCenter } from '../ui/AlarmCenter';
import { colors, fonts } from '../ui/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function AppStack() {
  const { lang } = useI18n();
  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
          animation: lang === 'ar' ? 'slide_from_left' : 'slide_from_right',
        }}
      />
      <AlarmCenter />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.regular]: require('@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf'),
    [fonts.medium]: require('@expo-google-fonts/ibm-plex-sans-arabic/500Medium/IBMPlexSansArabic_500Medium.ttf'),
    [fonts.semibold]: require('@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold/IBMPlexSansArabic_600SemiBold.ttf'),
    [fonts.bold]: require('@expo-google-fonts/ibm-plex-sans-arabic/700Bold/IBMPlexSansArabic_700Bold.ttf'),
  });

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <I18nProvider>
        <RepoProvider>
          <DemoPanelProvider>
            <AppStack />
          </DemoPanelProvider>
        </RepoProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
