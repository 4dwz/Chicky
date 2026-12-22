import React, { useEffect } from 'react';
import { View } from 'react-native';
import { ErrorBoundaryProps, Stack } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nProvider, useI18n } from '../i18n';
import { RepoProvider, useRepo } from '../data/RepoProvider';
import { DemoPanelProvider } from '../ui/DemoPanel';
import { AlarmCenter } from '../ui/AlarmCenter';
import { ErrorState } from '../ui/components';
import { colors, fonts, MAX_WIDTH } from '../ui/theme';

void SplashScreen.preventAutoHideAsync().catch(() => {});

function AppStack() {
  const { lang } = useI18n();
  const { initFailed, retry } = useRepo();
  if (initFailed) {
    return (
      <View style={{ flex: 1, padding: 24, backgroundColor: colors.bg }}>
        <ErrorState error={null} onRetry={retry} />
      </View>
    );
  }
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

/** Last resort: a screen crashed. Data is safe, so offer a way back in. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return (
    <SafeAreaProvider>
      <I18nProvider>
        <View style={{ flex: 1, padding: 24, backgroundColor: colors.bg }}>
          <ErrorState error={error} onRetry={() => void retry()} />
        </View>
      </I18nProvider>
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts({
    [fonts.regular]: require('@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf'),
    [fonts.medium]: require('@expo-google-fonts/ibm-plex-sans-arabic/500Medium/IBMPlexSansArabic_500Medium.ttf'),
    [fonts.semibold]: require('@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold/IBMPlexSansArabic_600SemiBold.ttf'),
    [fonts.bold]: require('@expo-google-fonts/ibm-plex-sans-arabic/700Bold/IBMPlexSansArabic_700Bold.ttf'),
    [fonts.display]: require('@expo-google-fonts/lalezar/400Regular/Lalezar_400Regular.ttf'),
  });

  useEffect(() => {
    if (loaded || error) void SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  if (!loaded && !error) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <I18nProvider>
        <RepoProvider>
          <DemoPanelProvider>
            <View style={{ flex: 1, backgroundColor: colors.primaryDark }}>
              <View style={{ flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' }}>
                <AppStack />
              </View>
            </View>
          </DemoPanelProvider>
        </RepoProvider>
      </I18nProvider>
    </SafeAreaProvider>
  );
}
