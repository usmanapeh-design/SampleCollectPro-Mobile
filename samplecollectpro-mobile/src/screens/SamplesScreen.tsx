import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSync } from '../contexts/SyncContext';
import { collection, query, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

interface Sample {
  id: string;
  sampleId: string;
  projectId: number;
  sampleTypeId: number;
  collectionDate: Timestamp;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  region?: string;
  source?: string;
  status: 'collected' | 'in_transit' | 'received' | 'tested' | 'archived';
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

const SAMPLE_TYPE_NAMES: Record<number, string> = {
  1: 'Blood',
  2: 'Serum',
  3: 'Respiratory',
  4: 'Animal Blood',
  5: 'Animal Tissue',
  6: 'Water',
  7: 'Soil',
  8: 'Mosquito',
  9: 'Tick',
};

const STATUS_COLORS: Record<string, string> = {
  collected: '#3B82F6',
  in_transit: '#F59E0B',
  received: '#8B5CF6',
  tested: '#22C55E',
  archived: '#6B7280',
};

export default function SamplesScreen({ navigation }: any) {
  const { isOnline, queuedItems, getQueueStats } = useSync();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadSamples();
  }, []);

  const loadSamples = () => {
    try {
      setError('');
      const q = query(collection(db, 'samples'));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const samplesData: Sample[] = [];
        snapshot.forEach((doc) => {
          samplesData.push({
            id: doc.id,
            ...doc.data(),
          } as Sample);
        });
        setSamples(samplesData);
        setLoading(false);
      }, (error) => {
        console.error('Error fetching samples:', error);
        setError('Failed to load samples');
        setLoading(false);
      });

      return unsubscribe;
    } catch (err) {
      console.error('Error setting up listener:', err);
      setError('Error loading samples');
      setLoading(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  const handleSamplePress = (sample: Sample) => {
    const date = sample.collectionDate instanceof Timestamp 
      ? sample.collectionDate.toDate().toLocaleDateString()
      : 'N/A';
    
    Alert.alert(
      sample.sampleId,
      `Type: ${SAMPLE_TYPE_NAMES[sample.sampleTypeId]}\nStatus: ${sample.status}\nCollected: ${date}`,
      [
        { text: 'Close', onPress: () => {} },
        {
          text: 'View Details',
          onPress: () => {
            navigation.navigate('SampleDetail', { sample });
          },
        },
      ]
    );
  };

  const renderSampleItem = ({ item }: { item: Sample }) => {
    const collectionDate = item.collectionDate instanceof Timestamp 
      ? item.collectionDate.toDate().toLocaleDateString()
      : 'N/A';

    return (
      <TouchableOpacity style={styles.sampleCard} onPress={() => handleSamplePress(item)}>
        <View style={styles.cardHeader}>
          <View style={styles.titleSection}>
            <Text style={styles.sampleId}>{item.sampleId}</Text>
            <Text style={styles.sampleType}>{SAMPLE_TYPE_NAMES[item.sampleTypeId]}</Text>
          </View>
          <View style={[styles.statusBadge, { backgroundColor: STATUS_COLORS[item.status] }]}>
            <Text style={styles.statusText}>{item.status}</Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{collectionDate}</Text>
          </View>

        {item.locationName && (
          <View style={styles.infoRow}>
            <Ionicons name="location" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.locationName}</Text>
          </View>
        )}

        {item.source && (
          <View style={styles.infoRow}>
            <Ionicons name="person" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.source}</Text>
          </View>
        )}

          {item.notes && (
            <View style={styles.notesBox}>
              <Text style={styles.notesText}>{item.notes}</Text>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const queueStats = getQueueStats();

  return (
    <View style={styles.container}>
      {/* Offline Warning */}
      {!isOnline && (
        <View style={styles.offlineWarning}>
          <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
          <Text style={styles.offlineText}>Offline - Syncing when online</Text>
        </View>
      )}

      {/* Queue Status */}
      {queueStats.total > 0 && (
        <View style={styles.queueWarning}>
          <Ionicons name="hourglass" size={16} color="#FFFFFF" />
          <Text style={styles.queueText}>{queueStats.samples} samples queued for sync</Text>
        </View>
      )}

      {/* Loading State */}
      {loading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading samples...</Text>
        </View>
      )}

      {/* Error State */}
      {error && !loading && (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle" size={48} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={onRefresh}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Empty State */}
      {!loading && !error && samples.length === 0 && (
        <View style={styles.centerContainer}>
          <Ionicons name="beaker-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>No samples yet</Text>
          <Text style={styles.emptySubtext}>Create a new sample to get started</Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => navigation.navigate('NewSample')}
          >
            <Ionicons name="add-circle" size={20} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create Sample</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Samples List */}
      {!loading && !error && samples.length > 0 && (
        <FlatList
          data={samples}
          renderItem={renderSampleItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Samples ({samples.length})</Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('NewSample')}
      >
        <Ionicons name="add" size={28} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  offlineWarning: {
    backgroundColor: '#F59E0B',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineText: { color: '#FFFFFF', fontSize: 13, fontWeight: '500', flex: 1 },
  queueWarning: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  queueText: { color: '#FFFFFF', fontSize: 13, fontWeight: '500', flex: 1 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 16 },
  loadingText: { marginTop: 12, fontSize: 14, color: '#6B7280' },
  errorText: { fontSize: 16, fontWeight: '600', color: '#EF4444', marginTop: 12, textAlign: 'center' },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#6B7280', marginTop: 12 },
  emptySubtext: { fontSize: 14, color: '#9CA3AF', marginTop: 4 },
  retryButton: {
    marginTop: 16,
    backgroundColor: '#EF4444',
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: { color: '#FFFFFF', fontWeight: '600' },
  createButton: {
    marginTop: 16,
    backgroundColor: '#4F46E5',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  createButtonText: { color: '#FFFFFF', fontWeight: '600' },
  listContent: { padding: 12 },
  listHeader: { paddingHorizontal: 4, paddingVertical: 8 },
  listTitle: { fontSize: 18, fontWeight: '700', color: '#1F2937' },
  sampleCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  titleSection: { flex: 1 },
  sampleId: { fontSize: 16, fontWeight: '700', color: '#1F2937' },
  sampleType: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginLeft: 8,
  },
  statusText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  cardContent: { padding: 12, gap: 8 },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { fontSize: 13, color: '#4B5563' },
  notesBox: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 8,
    marginTop: 4,
  },
  notesText: { fontSize: 12, color: '#6B7280', fontStyle: 'italic' },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#4F46E5',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
  },
});
