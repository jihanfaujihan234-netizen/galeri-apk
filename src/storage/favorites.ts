import AsyncStorage from '@react-native-async-storage/async-storage';

const FAVORITES_KEY = '@galeri_apk:favorites_v1';

export async function loadFavoriteIds(): Promise<Set<string>> {
  try {
    const raw = await AsyncStorage.getItem(FAVORITES_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

export async function saveFavoriteIds(ids: Set<string>): Promise<void> {
  try {
    await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // Non-fatal storage error
  }
}
