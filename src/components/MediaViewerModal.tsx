import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  FlatList,
  Modal,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useVideoPlayer, VideoView } from 'expo-video';
import { MediaType } from 'expo-media-library';
import { Ionicons } from '@expo/vector-icons';
import type { MediaAsset } from '../types/gallery';
import { formatDate, formatDuration } from '../utils/format';

interface MediaViewerModalProps {
  visible: boolean;
  assets: MediaAsset[];
  initialIndex: number;
  favoriteIds: Set<string>;
  onClose: () => void;
  onToggleFavorite: (assetId: string) => void;
  onDelete: (asset: MediaAsset) => Promise<void>;
  onShare: (asset: MediaAsset) => Promise<void>;
}

interface VideoSlideProps {
  uri: string;
  isActive: boolean;
  width: number;
  height: number;
}

function VideoSlide({ uri, isActive, width, height }: VideoSlideProps) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });

  useEffect(() => {
    if (isActive) {
      player.play();
    } else {
      player.pause();
    }
  }, [isActive, player]);

  return (
    <View style={[styles.slideContainer, { width, height }]}>
      <View style={styles.videoWrapper}>
        <VideoView
          player={player}
          style={styles.videoView}
          contentFit="contain"
          nativeControls
          surfaceType="textureView"
        />
      </View>
    </View>
  );
}

interface PhotoSlideProps {
  uri: string;
  width: number;
  height: number;
  onSingleTap: () => void;
}

function PhotoSlide({ uri, width, height, onSingleTap }: PhotoSlideProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const isZoomedRef = useRef(false);
  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
    };
  }, []);

  const handlePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      const nextZoom = !isZoomedRef.current;
      isZoomedRef.current = nextZoom;
      Animated.spring(scaleAnim, {
        toValue: nextZoom ? 2.2 : 1,
        useNativeDriver: true,
        friction: 7,
      }).start();
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
      singleTapTimerRef.current = setTimeout(() => {
        onSingleTap();
      }, 270);
    }
  };

  return (
    <Pressable
      onPress={handlePress}
      style={[styles.slideContainer, { width, height }]}
    >
      <Animated.View
        style={[
          styles.photoAnimatedBox,
          { width, height, transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Image source={{ uri }} style={styles.photoImage} contentFit="contain" />
      </Animated.View>
    </Pressable>
  );
}

export function MediaViewerModal({
  visible,
  assets,
  initialIndex,
  favoriteIds,
  onClose,
  onToggleFavorite,
  onDelete,
  onShare,
}: MediaViewerModalProps) {
  const { width, height } = useWindowDimensions();
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [showControls, setShowControls] = useState(true);
  const [showInfo, setShowInfo] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const listRef = useRef<FlatList<MediaAsset>>(null);

  useEffect(() => {
    if (visible) {
      const clamped = Math.max(0, Math.min(initialIndex, Math.max(0, assets.length - 1)));
      setCurrentIndex(clamped);
      setShowControls(true);
      setShowInfo(false);
    }
  }, [visible, initialIndex, assets.length]);

  const currentAsset = assets[currentIndex];
  const isFavorite = currentAsset ? favoriteIds.has(currentAsset.id) : false;

  const handleMomentumScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const index = Math.round(event.nativeEvent.contentOffset.x / width);
      const clamped = Math.max(0, Math.min(index, Math.max(0, assets.length - 1)));
      setCurrentIndex(clamped);
    },
    [width, assets.length]
  );

  const toggleControls = useCallback(() => {
    setShowControls((prev) => !prev);
  }, []);

  const handleDeletePress = () => {
    if (!currentAsset || isDeleting) return;
    const label = currentAsset.mediaType === MediaType.VIDEO ? 'video' : 'foto';
    Alert.alert(
      `Hapus ${label}?`,
      `${currentAsset.filename} akan dihapus dari perangkat.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            setIsDeleting(true);
            try {
              await onDelete(currentAsset);
            } finally {
              setIsDeleting(false);
            }
          },
        },
      ]
    );
  };

  if (!visible || !currentAsset) {
    return null;
  }

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root}>
        <StatusBar hidden={!showControls} barStyle="light-content" />

        <FlatList
          ref={listRef}
          data={assets}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={Math.max(0, Math.min(initialIndex, Math.max(0, assets.length - 1)))}
          getItemLayout={(_, index) => ({
            length: width,
            offset: width * index,
            index,
          })}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          renderItem={({ item, index }) =>
            item.mediaType === MediaType.VIDEO ? (
              <VideoSlide
                uri={item.uri}
                isActive={visible && index === currentIndex}
                width={width}
                height={height}
              />
            ) : (
              <PhotoSlide
                uri={item.uri}
                width={width}
                height={height}
                onSingleTap={toggleControls}
              />
            )
          }
        />

        {(showControls || currentAsset.mediaType === MediaType.VIDEO) && (
          <SafeAreaView style={styles.topOverlay} edges={['top']}>
            <View style={styles.topBar}>
              <Pressable onPress={onClose} style={styles.iconBtn} hitSlop={10}>
                <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
              </Pressable>

              <View style={styles.titleBlock}>
                <Text style={styles.counterText} numberOfLines={1}>
                  {currentIndex + 1} / {assets.length}
                </Text>
                <Text style={styles.dateText} numberOfLines={1}>
                  {formatDate(currentAsset.creationTime)}
                </Text>
              </View>

              <View style={styles.topActions}>
                <Pressable
                  onPress={() => onToggleFavorite(currentAsset.id)}
                  style={styles.iconBtn}
                  hitSlop={10}
                >
                  <Ionicons
                    name={isFavorite ? 'heart' : 'heart-outline'}
                    size={22}
                    color={isFavorite ? '#F43F5E' : '#FFFFFF'}
                  />
                </Pressable>
                <Pressable onPress={() => setShowInfo(true)} style={styles.iconBtn} hitSlop={10}>
                  <Ionicons name="information-circle-outline" size={22} color="#FFFFFF" />
                </Pressable>
              </View>
            </View>
          </SafeAreaView>
        )}

        {(showControls || currentAsset.mediaType === MediaType.VIDEO) && (
          <SafeAreaView style={styles.bottomOverlay} edges={['bottom']}>
            <View style={styles.bottomBar}>
              <Pressable style={styles.bottomAction} onPress={() => onShare(currentAsset)}>
                <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
                <Text style={styles.bottomActionText}>Bagikan</Text>
              </Pressable>

              <Pressable
                style={styles.bottomAction}
                onPress={handleDeletePress}
                disabled={isDeleting}
              >
                <Ionicons name="trash-outline" size={22} color="#FCA5A5" />
                <Text style={[styles.bottomActionText, { color: '#FCA5A5' }]}>
                  {isDeleting ? 'Menghapus...' : 'Hapus'}
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        )}

        <Modal
          visible={showInfo}
          transparent
          animationType="slide"
          onRequestClose={() => setShowInfo(false)}
        >
          <Pressable style={styles.infoBackdrop} onPress={() => setShowInfo(false)}>
            <Pressable style={styles.infoSheet} onPress={() => undefined}>
              <View style={styles.infoHeader}>
                <Text style={styles.infoTitle}>Detail Media</Text>
                <Pressable onPress={() => setShowInfo(false)} hitSlop={10}>
                  <Ionicons name="close" size={22} color="#94A3B8" />
                </Pressable>
              </View>

              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Nama File</Text>
                <Text style={styles.infoValue}>{currentAsset.filename}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Tipe</Text>
                <Text style={styles.infoValue}>
                  {currentAsset.mediaType === MediaType.VIDEO ? 'Video' : 'Foto'}
                </Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Resolusi</Text>
                <Text style={styles.infoValue}>
                  {currentAsset.width} × {currentAsset.height} px
                </Text>
              </View>
              {currentAsset.mediaType === MediaType.VIDEO && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Durasi</Text>
                  <Text style={styles.infoValue}>{formatDuration(currentAsset.duration)}</Text>
                </View>
              )}
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Dibuat</Text>
                <Text style={styles.infoValue}>{formatDate(currentAsset.creationTime)}</Text>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  slideContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  photoAnimatedBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: {
    width: '100%',
    height: '100%',
  },
  videoWrapper: {
    width: '100%',
    height: '72%',
    justifyContent: 'center',
  },
  videoView: {
    width: '100%',
    height: '100%',
  },
  topOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  dateText: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 2,
  },
  topActions: {
    flexDirection: 'row',
    gap: 8,
  },
  bottomOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  bottomAction: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  bottomActionText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  infoBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  infoSheet: {
    backgroundColor: '#131722',
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  infoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  infoTitle: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  infoRow: {
    marginBottom: 12,
  },
  infoLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginBottom: 2,
  },
  infoValue: {
    color: '#F1F5F9',
    fontSize: 14,
    fontWeight: '500',
  },
});
