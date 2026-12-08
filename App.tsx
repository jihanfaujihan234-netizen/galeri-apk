import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  Album,
  Asset,
  AssetField,
  MediaType,
  Query,
  usePermissions,
} from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { AlbumCard } from './src/components/AlbumCard';
import { MediaGridItem } from './src/components/MediaGridItem';
import { MediaViewerModal } from './src/components/MediaViewerModal';
import { PermissionView } from './src/components/PermissionView';
import { loadFavoriteIds, saveFavoriteIds } from './src/storage/favorites';
import type { AlbumItem, FilterTab, MediaAsset, SortOrder } from './src/types/gallery';

const PAGE_SIZE = 45;
const GRID_COLUMNS = 3;
const GRID_GAP = 2;

const TABS: { key: FilterTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'all', label: 'Semua', icon: 'grid-outline' },
  { key: 'photo', label: 'Foto', icon: 'image-outline' },
  { key: 'video', label: 'Video', icon: 'videocam-outline' },
  { key: 'albums', label: 'Album', icon: 'folder-outline' },
  { key: 'favorites', label: 'Favorit', icon: 'heart-outline' },
];

function GalleryApp() {
  const { width } = useWindowDimensions();
  const [permissionResponse, requestPermission] = usePermissions({
    granularPermissions: ['photo', 'video'],
  });

  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('desc');
  const [selectedAlbum, setSelectedAlbum] = useState<AlbumItem | null>(null);

  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [albums, setAlbums] = useState<AlbumItem[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const [loadingInitial, setLoadingInitial] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [viewerVisible, setViewerVisible] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);

  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const offsetRef = useRef(0);
  const isFetchingRef = useRef(false);

  const itemSize = Math.floor((width - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS);
  const albumCardWidth = Math.floor((width - 48) / 2);

  useEffect(() => {
    loadFavoriteIds().then(setFavoriteIds);
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selectionMode) {
        setSelectionMode(false);
        setSelectedIds(new Set());
        return true;
      }
      if (selectedAlbum) {
        setSelectedAlbum(null);
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [selectionMode, selectedAlbum]);

  const buildMediaQuery = useCallback(
    (offset: number, limit: number) => {
      const query = new Query();
      if (selectedAlbum) {
        query.album(selectedAlbum.album);
      }

      if (activeTab === 'photo') {
        query.eq(AssetField.MEDIA_TYPE, MediaType.IMAGE);
      } else if (activeTab === 'video') {
        query.eq(AssetField.MEDIA_TYPE, MediaType.VIDEO);
      } else {
        query.within(AssetField.MEDIA_TYPE, [MediaType.IMAGE, MediaType.VIDEO]);
      }

      query
        .orderBy({ key: AssetField.CREATION_TIME, ascending: sortOrder === 'asc' })
        .offset(offset)
        .limit(limit);

      return query;
    },
    [activeTab, selectedAlbum, sortOrder]
  );

  const fetchMediaPage = useCallback(
    async (reset: boolean) => {
      if (!permissionResponse?.granted) return;
      if (isFetchingRef.current && !reset) return;

      isFetchingRef.current = true;
      setErrorMessage(null);

      if (reset) {
        offsetRef.current = 0;
        setHasMore(true);
      }

      try {
        const currentOffset = offsetRef.current;
        const pageAssets = await buildMediaQuery(currentOffset, PAGE_SIZE).exe();
        const infos = await Promise.all(pageAssets.map((asset) => asset.getInfo()));

        offsetRef.current = currentOffset + pageAssets.length;
        setHasMore(pageAssets.length === PAGE_SIZE);

        setAssets((prev) => {
          if (reset) return infos;
          const seen = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const info of infos) {
            if (!seen.has(info.id)) {
              merged.push(info);
            }
          }
          return merged;
        });
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat media');
      } finally {
        isFetchingRef.current = false;
        setLoadingInitial(false);
        setLoadingMore(false);
        setRefreshing(false);
      }
    },
    [permissionResponse?.granted, buildMediaQuery]
  );

  const fetchAlbums = useCallback(async () => {
    if (!permissionResponse?.granted) return;
    setErrorMessage(null);
    try {
      const rawAlbums = await Album.getAll();
      const loaded = await Promise.all(
        rawAlbums.map(async (album): Promise<AlbumItem | null> => {
          const [title, assetCount, coverList] = await Promise.all([
            album.getTitle(),
            album.getAssetCount(),
            new Query()
              .album(album)
              .within(AssetField.MEDIA_TYPE, [MediaType.IMAGE, MediaType.VIDEO])
              .orderBy({ key: AssetField.CREATION_TIME, ascending: false })
              .limit(1)
              .exe(),
          ]);

          if (assetCount <= 0 || coverList.length === 0) {
            return null;
          }

          const coverUri = await coverList[0].getUri().catch(() => null);
          return {
            id: album.id,
            title,
            assetCount,
            album,
            coverUri,
          };
        })
      );

      const nonEmpty = loaded
        .filter((item): item is AlbumItem => item !== null)
        .sort((a, b) => b.assetCount - a.assetCount);
      setAlbums(nonEmpty);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Gagal memuat album');
    } finally {
      setLoadingInitial(false);
      setRefreshing(false);
    }
  }, [permissionResponse?.granted]);

  useEffect(() => {
    if (!permissionResponse?.granted) return;

    setSelectionMode(false);
    setSelectedIds(new Set());
    setLoadingInitial(true);

    if (activeTab === 'albums' && !selectedAlbum) {
      fetchAlbums();
    } else {
      fetchMediaPage(true);
    }
  }, [permissionResponse?.granted, activeTab, selectedAlbum, sortOrder, fetchAlbums, fetchMediaPage]);

  const displayedAssets = useMemo(() => {
    if (activeTab === 'favorites' && !selectedAlbum) {
      return assets.filter((item) => favoriteIds.has(item.id));
    }
    return assets;
  }, [activeTab, selectedAlbum, assets, favoriteIds]);

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    if (activeTab === 'albums' && !selectedAlbum) {
      fetchAlbums();
    } else {
      fetchMediaPage(true);
    }
  }, [activeTab, selectedAlbum, fetchAlbums, fetchMediaPage]);

  const handleLoadMore = useCallback(() => {
    if (!hasMore || loadingMore || loadingInitial || isFetchingRef.current) return;
    if (activeTab === 'albums' && !selectedAlbum) return;
    setLoadingMore(true);
    fetchMediaPage(false);
  }, [hasMore, loadingMore, loadingInitial, activeTab, selectedAlbum, fetchMediaPage]);

  const handleToggleFavorite = useCallback((assetId: string) => {
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (next.has(assetId)) {
        next.delete(assetId);
      } else {
        next.add(assetId);
      }
      saveFavoriteIds(next);
      return next;
    });
  }, []);

  const handleItemPress = useCallback(
    (item: MediaAsset) => {
      if (selectionMode) {
        setSelectedIds((prev) => {
          const next = new Set(prev);
          if (next.has(item.id)) {
            next.delete(item.id);
          } else {
            next.add(item.id);
          }
          if (next.size === 0) {
            setSelectionMode(false);
          }
          return next;
        });
        return;
      }

      const idx = displayedAssets.findIndex((a) => a.id === item.id);
      if (idx >= 0) {
        setViewerIndex(idx);
        setViewerVisible(true);
      }
    },
    [selectionMode, displayedAssets]
  );

  const handleItemLongPress = useCallback((item: MediaAsset) => {
    setSelectionMode(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.add(item.id);
      return next;
    });
  }, []);

  const handleShareAsset = useCallback(async (asset: MediaAsset) => {
    try {
      const available = await Sharing.isAvailableAsync();
      if (!available) {
        Alert.alert('Tidak Didukung', 'Fitur berbagi tidak tersedia di perangkat ini.');
        return;
      }
      await Sharing.shareAsync(asset.uri);
    } catch {
      Alert.alert('Gagal Berbagi', 'Tidak dapat membagikan file ini.');
    }
  }, []);

  const handleDeleteSingle = useCallback(
    async (asset: MediaAsset) => {
      try {
        await new Asset(asset.id).delete();
        setAssets((prev) => prev.filter((item) => item.id !== asset.id));
        setFavoriteIds((prev) => {
          if (!prev.has(asset.id)) return prev;
          const next = new Set(prev);
          next.delete(asset.id);
          saveFavoriteIds(next);
          return next;
        });
        if (displayedAssets.length <= 1) {
          setViewerVisible(false);
        }
      } catch {
        Alert.alert('Gagal Menghapus', 'Izin penghapusan ditolak atau file tidak ditemukan.');
      }
    },
    [displayedAssets.length]
  );

  const handleDeleteSelected = useCallback(() => {
    const count = selectedIds.size;
    if (count === 0) return;

    Alert.alert('Hapus Media?', `${count} item terpilih akan dihapus dari perangkat.`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            const toDelete = Array.from(selectedIds).map((id) => new Asset(id));
            await Asset.delete(toDelete);
            setAssets((prev) => prev.filter((item) => !selectedIds.has(item.id)));
            setFavoriteIds((prev) => {
              const next = new Set(prev);
              selectedIds.forEach((id) => next.delete(id));
              saveFavoriteIds(next);
              return next;
            });
            setSelectionMode(false);
            setSelectedIds(new Set());
          } catch {
            Alert.alert('Gagal Menghapus', 'Sebagian atau seluruh item gagal dihapus.');
          }
        },
      },
    ]);
  }, [selectedIds]);

  const handleShareSelected = useCallback(async () => {
    const firstSelected = displayedAssets.find((item) => selectedIds.has(item.id));
    if (!firstSelected) return;
    await handleShareAsset(firstSelected);
  }, [displayedAssets, selectedIds, handleShareAsset]);

  const handleSelectAll = useCallback(() => {
    if (selectedIds.size === displayedAssets.length) {
      setSelectedIds(new Set());
      setSelectionMode(false);
    } else {
      setSelectedIds(new Set(displayedAssets.map((item) => item.id)));
    }
  }, [selectedIds.size, displayedAssets]);

  const handleTabPress = (tab: FilterTab) => {
    setSelectedAlbum(null);
    setActiveTab(tab);
  };

  if (!permissionResponse) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <StatusBar style="light" />
        <ActivityIndicator size="large" color="#60A5FA" />
      </SafeAreaView>
    );
  }

  if (!permissionResponse.granted) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <PermissionView
          canAskAgain={permissionResponse.canAskAgain}
          onRequestPermission={requestPermission}
        />
      </SafeAreaView>
    );
  }

  const showingAlbumsList = activeTab === 'albums' && !selectedAlbum;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {selectionMode ? (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => {
                setSelectionMode(false);
                setSelectedIds(new Set());
              }}
              style={styles.headerBtn}
            >
              <Ionicons name="close" size={22} color="#F8FAFC" />
            </Pressable>
            <Text style={styles.headerTitle}>{selectedIds.size} dipilih</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable onPress={handleSelectAll} style={styles.headerBtn}>
              <Ionicons name="checkmark-done-outline" size={22} color="#F8FAFC" />
            </Pressable>
            {selectedIds.size === 1 && (
              <Pressable onPress={handleShareSelected} style={styles.headerBtn}>
                <Ionicons name="share-social-outline" size={21} color="#F8FAFC" />
              </Pressable>
            )}
            <Pressable onPress={handleDeleteSelected} style={styles.headerBtn}>
              <Ionicons name="trash-outline" size={21} color="#FCA5A5" />
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            {selectedAlbum ? (
              <Pressable onPress={() => setSelectedAlbum(null)} style={styles.headerBtn}>
                <Ionicons name="arrow-back" size={22} color="#F8FAFC" />
              </Pressable>
            ) : (
              <View style={styles.logoDot}>
                <Ionicons name="images" size={18} color="#0B0D12" />
              </View>
            )}
            <View>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {selectedAlbum ? selectedAlbum.title : 'GaleriKu'}
              </Text>
              {!showingAlbumsList && (
                <Text style={styles.headerSubtitle}>
                  {displayedAssets.length} item{hasMore ? '+' : ''}
                </Text>
              )}
            </View>
          </View>

          {!showingAlbumsList && (
            <Pressable
              style={styles.sortPill}
              onPress={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            >
              <Ionicons
                name={sortOrder === 'desc' ? 'arrow-down-outline' : 'arrow-up-outline'}
                size={15}
                color="#60A5FA"
              />
              <Text style={styles.sortPillText}>
                {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {!selectedAlbum && (
        <View style={styles.tabsWrapper}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabsContent}
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  style={[styles.tabPill, active && styles.tabPillActive]}
                  onPress={() => handleTabPress(tab.key)}
                >
                  <Ionicons
                    name={tab.icon}
                    size={15}
                    color={active ? '#0B0D12' : '#94A3B8'}
                  />
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {errorMessage && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      )}

      {loadingInitial ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#60A5FA" />
          <Text style={styles.stateText}>Memuat media...</Text>
        </View>
      ) : showingAlbumsList ? (
        <FlatList
          key="albums-grid"
          data={albums}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={styles.albumRow}
          contentContainerStyle={styles.albumListContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#60A5FA"
            />
          }
          renderItem={({ item }) => (
            <AlbumCard
              item={item}
              cardWidth={albumCardWidth}
              onPress={(albumItem) => setSelectedAlbum(albumItem)}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons name="folder-open-outline" size={44} color="#475569" />
              <Text style={styles.stateText}>Belum ada album ditemukan</Text>
            </View>
          }
        />
      ) : (
        <FlatList
          key="media-grid"
          data={displayedAssets}
          keyExtractor={(item) => item.id}
          numColumns={GRID_COLUMNS}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor="#60A5FA"
            />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.45}
          removeClippedSubviews
          initialNumToRender={24}
          maxToRenderPerBatch={24}
          windowSize={9}
          renderItem={({ item }) => (
            <MediaGridItem
              item={item}
              size={itemSize}
              gap={GRID_GAP}
              isFavorite={favoriteIds.has(item.id)}
              selectionMode={selectionMode}
              isSelected={selectedIds.has(item.id)}
              onPress={handleItemPress}
              onLongPress={handleItemLongPress}
            />
          )}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color="#60A5FA" />
              </View>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons
                name={activeTab === 'video' ? 'videocam-off-outline' : 'images-outline'}
                size={44}
                color="#475569"
              />
              <Text style={styles.stateText}>
                {activeTab === 'favorites'
                  ? 'Belum ada foto atau video favorit'
                  : 'Tidak ada foto atau video'}
              </Text>
            </View>
          }
        />
      )}

      <MediaViewerModal
        visible={viewerVisible}
        assets={displayedAssets}
        initialIndex={viewerIndex}
        favoriteIds={favoriteIds}
        onClose={() => setViewerVisible(false)}
        onToggleFavorite={handleToggleFavorite}
        onDelete={handleDeleteSingle}
        onShare={handleShareAsset}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <GalleryApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0D12',
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: '#0B0D12',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  logoDot: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#60A5FA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: 20,
    fontWeight: '700',
  },
  headerSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#151923',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#151923',
    borderWidth: 1,
    borderColor: 'rgba(96, 165, 250, 0.25)',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
  },
  sortPillText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  tabsWrapper: {
    marginBottom: 10,
  },
  tabsContent: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#151923',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  tabPillActive: {
    backgroundColor: '#60A5FA',
    borderColor: '#60A5FA',
  },
  tabText: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#0B0D12',
  },
  albumListContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 24,
  },
  albumRow: {
    justifyContent: 'space-between',
  },
  centerState: {
    flex: 1,
    minHeight: 320,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
  },
  stateText: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: 18,
    alignItems: 'center',
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 12,
  },
});
