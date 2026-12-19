import { Platform, Vibration } from 'react-native';
import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';

let player: AudioPlayer | null = null;
let configured = false;

/**
 * Plays the alarm and vibrates. playsInSilentMode lets the sound play on an
 * iPhone with the silent switch on while the app is open. Alarms while the
 * app is closed need push notifications from the server (full app).
 */
export async function playAlarm() {
  try {
    if (!configured) {
      configured = true;
      await setAudioModeAsync({ playsInSilentMode: true });
    }
    if (!player) player = createAudioPlayer(require('../../assets/sounds/alarm.wav'));
    await player.seekTo(0);
    player.play();
  } catch {
    // Sound is best effort; the alarm screen still shows.
  }
  if (Platform.OS !== 'web') Vibration.vibrate([0, 500, 250, 500, 250, 500]);
}

export function stopAlarm() {
  try {
    player?.pause();
  } catch {
    // ignore
  }
  if (Platform.OS !== 'web') Vibration.cancel();
}
