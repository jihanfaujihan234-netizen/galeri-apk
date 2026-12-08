import type { Album, AssetInfo } from 'expo-media-library';

export type MediaAsset = AssetInfo;

export interface AlbumItem {
  id: string;
  title: string;
  assetCount: number;
  album: Album;
  coverUri: string | null;
}

export type FilterTab = 'all' | 'photo' | 'video' | 'albums' | 'favorites';

export type SortOrder = 'desc' | 'asc';
