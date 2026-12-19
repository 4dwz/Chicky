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

// On the web preview the camera gives a data URL; keep it as is.
const webPhotoStore: PhotoStore = {
  async save(uri) {
    return uri;
  },
  async clear() {},
};

export function createLocalRepository() {
  return new LocalRepository(AsyncStorage, Platform.OS === 'web' ? webPhotoStore : nativePhotoStore);
}
