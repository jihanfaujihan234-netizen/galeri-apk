import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { MediaType } from 'expo-media-library';
import { Ionicons } from '@expo/vector-icons';
import type { MediaAsset } from '../types/gallery';
import { formatDuration } from '../utils/format';

interface MediaGridItemProps {
  item: MediaAsset;
  size: number;
  gap: number;
  isFavorite: boolean;
  selectionMode: boolean;
  isSelected: boolean;
  onPress: (item: MediaAsset) => void;
  onLongPress: (item: MediaAsset) => void;
}

export const MediaGridItem = memo(function MediaGridItem({
  item,
  size,
  gap,
  isFavorite,
  selectionMode,
  isSelected,
  onPress,
  onLongPress,
}: MediaGridItemProps) {
  const isVideo = item.mediaType === MediaType.VIDEO;

  return (
    <Pressable
      onPress={() => onPress(item)}
      onLongPress={() => onLongPress(item)}
      delayLongPress={250}
      style={[
        styles.wrapper,
        {
          width: size,
          height: size,
          marginRight: gap,
          marginBottom: gap,
        },
      ]}
    >
      <Image
        source={{ uri: item.uri }}
        style={styles.image}
        contentFit="cover"
        transition={150}
        recyclingKey={item.id}
      />

      {isVideo && (
        <View style={styles.videoBadge}>
          <Ionicons name="play" size={10} color="#FFFFFF" />
          <Text style={styles.videoDuration}>{formatDuration(item.duration)}</Text>
        </View>
      )}

      {isFavorite && !selectionMode && (
        <View style={styles.favoriteBadge}>
          <Ionicons name="heart" size={12} color="#F43F5E" />
        </View>
      )}

      {selectionMode && (
        <View style={[styles.selectionOverlay, isSelected && styles.selectionOverlayActive]}>
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <Ionicons name="checkmark" size={14} color="#0B0D12" />}
          </View>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: '#151923',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  videoBadge: {
    position: 'absolute',
    right: 5,
    bottom: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  videoDuration: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '600',
  },
  favoriteBadge: {
    position: 'absolute',
    left: 5,
    top: 5,
    backgroundColor: 'rgba(11, 13, 18, 0.65)',
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectionOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(11, 13, 18, 0.25)',
    padding: 6,
    alignItems: 'flex-end',
  },
  selectionOverlayActive: {
    backgroundColor: 'rgba(96, 165, 250, 0.28)',
    borderWidth: 2,
    borderColor: '#60A5FA',
    borderRadius: 6,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#60A5FA',
    borderColor: '#60A5FA',
  },
});
