import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSync } from '../contexts/SyncContext';
import { collection, query, onSnapshot, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

interface LabResult {
  id: string;
  sampleId: number;
  pathogenId: number;
  testType: string;
  result: 'positive' | 'negative' | 'inconclusive' | 'pending';
  quantitativeValue?: number;
  unit?: string;
  testDate: Timestamp;
  equipment?: string;
  notes?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

const PATHOGEN_NAMES: Record<number, string> = {
  1: 'Influenza A',
  2: 'COVID-19',
  3: 'Dengue',
  4: 'Avian Flu',
  5: 'Brucellosis',
  6: 'Ebola',
  7: 'Malaria',
  8: 'Typhoid',
};

const RESULT_COLORS: Record<string, string> = {
  positive: '#EF4444',
  negative: '#22C55E',
  inconclusive: '#F59E0B',
  pending: '#6B7280',
};

const RESULT_ICONS: Record<string, string> = {
  positive: 'alert-circle',
  negative: 'checkmark-circle',
  inconclusive: 'help-circle',
  pending: 'hourglass',
};

export default function LabResultsScreen({ navigation }: any) {
  const { isOnline, queuedItems, getQueueStats } = useSync();
  const [results, setResults] = useState<LabResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadLabResults();
  }, []);

  const loadLabResults = () => {
    try {
      setError('');
      const q = query(collection(db, 'labResults'));
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const resultsData: LabResult[] = [];
        snapshot.forEach((doc) => {
          resultsData.push({
            id: doc.id,
            ...doc.data(),
          } as LabResult);
        });
        setResults(resultsData);
        setLoading(false);
      }, (error) => {
        console.error('Error fetching lab results:', error);
        setError('Failed to load lab results');
        setLoading(false);
      });

      return unsubscribe;
    } catch (err) {
      console.error('Error setting up listener:', err);
      setError('Error loading lab results');
      setLoading(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
    }, 1000);
  };

  const handleResultPress = (labResult: LabResult) => {
    const pathogenName = PATHOGEN_NAMES[labResult.pathogenId] || 'Unknown';
    const testDate = labResult.testDate instanceof Timestamp 
      ? labResult.testDate.toDate().toLocaleDateString()
      : 'N/A';
    let details = `Pathogen: ${pathogenName}\nTest Type: ${labResult.testType}\nResult: ${labResult.result}\nTested: ${testDate}`;

    if (labResult.quantitativeValue) {
      details += `\nValue: ${labResult.quantitativeValue}${labResult.unit ? ' ' + labResult.unit : ''}`;
    }

    Alert.alert('Lab Result', details, [
      { text: 'Close', onPress: () => {} },
      {
        text: 'View Details',
        onPress: () => {
          navigation.navigate('LabResultDetail', { result: labResult });
        },
      },
    ]);
  };

  const renderResultItem = ({ item }: { item: LabResult }) => {
    const testDate = item.testDate instanceof Timestamp 
      ? item.testDate.toDate().toLocaleDateString()
      : 'N/A';

    return (
      <TouchableOpacity style={styles.resultCard} onPress={() => handleResultPress(item)}>
        <View style={styles.cardHeader}>
          <View style={styles.titleSection}>
            <Text style={styles.sampleId}>Sample #{item.sampleId}</Text>
            <Text style={styles.pathogenName}>{PATHOGEN_NAMES[item.pathogenId]}</Text>
          </View>
          <View style={[styles.resultBadge, { backgroundColor: RESULT_COLORS[item.result] }]}>
            <Ionicons name={RESULT_ICONS[item.result] as any} size={16} color="#FFFFFF" />
            <Text style={styles.resultText}>{item.result}</Text>
          </View>
        </View>

        <View style={styles.cardContent}>
          <View style={styles.infoRow}>
            <Ionicons name="flask" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.testType}</Text>
          </View>

          <View style={styles.infoRow}>
            <Ionicons name="calendar" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{testDate}</Text>
          </View>

        {item.quantitativeValue && (
          <View style={styles.infoRow}>
            <Ionicons name="trending-up" size={16} color="#6B7280" />
            <Text style={styles.infoText}>
              {item.quantitativeValue}
              {item.unit ? ` ${item.unit}` : ''}
            </Text>
          </View>
        )}

        {item.equipment && (
          <View style={styles.infoRow}>
            <Ionicons name="settings" size={16} color="#6B7280" />
            <Text style={styles.infoText}>{item.equipment}</Text>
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
      {queueStats.labResults > 0 && (
        <View style={styles.queueWarning}>
          <Ionicons name="hourglass" size={16} color="#FFFFFF" />
          <Text style={styles.queueText}>{queueStats.labResults} lab results queued for sync</Text>
        </View>
      )}

      {/* Loading State */}
      {loading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading lab results...</Text>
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
      {!loading && !error && results.length === 0 && (
        <View style={styles.centerContainer}>
          <Ionicons name="flask-outline" size={48} color="#D1D5DB" />
          <Text style={styles.emptyText}>No lab results yet</Text>
          <Text style={styles.emptySubtext}>Create a lab result to get started</Text>
          <TouchableOpacity
            style={styles.createButton}
            onPress={() => navigation.navigate('NewLabResult')}
          >
            <Ionicons name="add-circle" size={20} color="#FFFFFF" />
            <Text style={styles.createButtonText}>Create Lab Result</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Results List */}
      {!loading && !error && results.length > 0 && (
        <FlatList
          data={results}
          renderItem={renderResultItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <View style={styles.listHeader}>
              <Text style={styles.listTitle}>Lab Results ({results.length})</Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => navigation.navigate('NewLabResult')}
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
  resultCard: {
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
  pathogenName: { fontSize: 13, color: '#6B7280', marginTop: 2 },
  resultBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    marginLeft: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  resultText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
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
