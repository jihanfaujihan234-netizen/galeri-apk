import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { AlbumItem } from '../types/gallery';

interface AlbumCardProps {
  item: AlbumItem;
  cardWidth: number;
  onPress: (item: AlbumItem) => void;
}

export const AlbumCard = memo(function AlbumCard({ item, cardWidth, onPress }: AlbumCardProps) {
  return (
    <Pressable style={[styles.card, { width: cardWidth }]} onPress={() => onPress(item)}>
      <View style={[styles.coverBox, { height: cardWidth * 0.88 }]}>
        {item.coverUri ? (
          <Image
            source={{ uri: item.coverUri }}
            style={styles.coverImage}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <View style={styles.emptyCover}>
            <Ionicons name="folder-outline" size={34} color="#64748B" />
          </View>
        )}
      </View>
      <Text style={styles.title} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.count}>{item.assetCount} item</Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    marginBottom: 16,
  },
  coverBox: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#151923',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  emptyCover: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  count: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
});
