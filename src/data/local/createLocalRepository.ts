import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { LocalRepository, PhotoStore } from './LocalRepository';

// Camera photos land in a temporary cache folder. Copy them into the app's
// documents folder so they survive until the demo is reset.
const nativePhotoStore: PhotoStore = {
  async save(uri) {
    try {
      const dir = new Directory(Paths.document, 'photos');
      if (!dir.exists) dir.create({ intermediates: true });
      const dest = new File(dir, `photo_${Date.now()}.jpg`);
      new File(uri).copySync(dest);
      return dest.uri;
    } catch {
      return uri;
    }
  },
  async clear() {
    try {
      const dir = new Directory(Paths.document, 'photos');
      if (dir.exists) dir.delete();
    } catch {
      // nothing to clear
    }
  },
};

/** Browsers give an app about 5 MB. Full camera photos fill that in a few tasks, so keep them small. */
const WEB_PHOTO_MAX = 800;
async function shrinkForWeb(uri: string): Promise<string> {
  const img = new window.Image();
  img.src = uri;
  await img.decode();
  const scale = Math.min(1, WEB_PHOTO_MAX / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
  const small = canvas.toDataURL('image/jpeg', 0.6);
  return small.length < uri.length ? small : uri;
}

// On the web version the camera gives a data URL.
const webPhotoStore: PhotoStore = {
  async save(uri) {
    try {
      return await shrinkForWeb(uri);
    } catch {
      return uri;
    }
  },
  async clear() {},
};

export function createLocalRepository() {
  return new LocalRepository(AsyncStorage, Platform.OS === 'web' ? webPhotoStore : nativePhotoStore);
}
