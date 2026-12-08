import type * as MediaLibrary from 'expo-media-library';

export type MediaAsset = MediaLibrary.Asset;

export interface AlbumItem {
  album: MediaLibrary.Album;
  coverUri: string | null;
}

export type FilterTab = 'all' | 'photo' | 'video' | 'albums' | 'favorites';

export type SortOrder = 'desc' | 'asc';
