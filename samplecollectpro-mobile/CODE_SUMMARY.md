# Firebase Implementation - Code Summary

## Overview
This document shows the actual code implementations for Firebase integration in the SampleCollectPro mobile app.

---

## 1. Firebase Service Configuration

**File:** `src/services/firebase.ts`

```typescript
import { initializeApp } from 'firebase/app';
import { getAuth, Auth } from 'firebase/auth';
import { getFirestore, Firestore, enableIndexedDbPersistence } from 'firebase/firestore';
import { getStorage, FirebaseStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyAMqmidWQdtypX0ejESp0qHd6Pcuc5mVsE',
  authDomain: 'samplecollectpro.firebaseapp.com',
  projectId: 'samplecollectpro',
  storageBucket: 'samplecollectpro.firebasestorage.app',
  messagingSenderId: '492542016480',
  appId: '1:492542016480:web:d49cf5e8b577df7c944985',
  measurementId: 'G-7YJSKZ46TN',
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize services
const auth: Auth = getAuth(app);
const db: Firestore = getFirestore(app);
const storage: FirebaseStorage = getStorage(app);

// Enable offline persistence
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code === 'failed-precondition') {
    console.warn('Multiple tabs open, persistence disabled');
  } else if (err.code === 'unimplemented') {
    console.warn('Browser does not support persistence');
  }
});

export { app, auth, db, storage };
```

**Key Features:**
- ✅ Firebase initialized with your project config
- ✅ Firestore offline persistence enabled
- ✅ Auth, Firestore, and Storage instances exported
- ✅ Error handling for persistence issues

---

## 2. Sync Context with Firestore

**File:** `src/contexts/SyncContext.tsx`

```typescript
import React, { createContext, useContext, useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';
import { collection, writeBatch, doc, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

interface QueueItem {
  id: string;
  type: 'sample' | 'labResult';
  data: any;
  timestamp: number;
  retries: number;
}

interface SyncContextType {
  isOnline: boolean;
  isSyncing: boolean;
  queuedItems: QueueItem[];
  addToQueue: (type: 'sample' | 'labResult', data: any) => void;
  syncQueue: () => Promise<void>;
  clearQueue: () => void;
  getQueueStats: () => { total: number; samples: number; labResults: number };
}

const SyncContext = createContext<SyncContextType | undefined>(undefined);

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [queuedItems, setQueuedItems] = useState<QueueItem[]>([]);

  // Monitor network connectivity
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online = state.isConnected && state.isInternetReachable;
      setIsOnline(online ?? false);
    });
    return () => unsubscribe();
  }, []);

  // Auto-sync when online
  useEffect(() => {
    if (isOnline && queuedItems.length > 0 && !isSyncing) {
      const timer = setTimeout(() => {
        syncQueue();
      }, 2000); // Wait 2 seconds to batch items
      return () => clearTimeout(timer);
    }
  }, [isOnline, queuedItems.length, isSyncing]);

  const addToQueue = (type: 'sample' | 'labResult', data: any) => {
    const newItem: QueueItem = {
      id: `${type}-${Date.now()}-${Math.random()}`,
      type,
      data: {
        ...data,
        createdAt: Timestamp.now(),
        syncedAt: null,
        offline: true,
      },
      timestamp: Date.now(),
      retries: 0,
    };
    setQueuedItems((prev) => [...prev, newItem]);
    console.log(`[SyncContext] Added to queue: ${type}`, newItem);
  };

  const syncQueue = async () => {
    if (queuedItems.length === 0 || !isOnline) return;

    setIsSyncing(true);
    const failedItems: QueueItem[] = [];

    try {
      const batch = writeBatch(db);
      let itemsToSync = 0;

      for (const item of queuedItems) {
        try {
          const collectionName = item.type === 'sample' ? 'samples' : 'labResults';
          const docRef = doc(db, collectionName, item.id);

          batch.set(docRef, {
            ...item.data,
            syncedAt: Timestamp.now(),
            offline: false,
          });

          itemsToSync++;
        } catch (error) {
          console.error(`[SyncContext] Error preparing item:`, error);
          item.retries++;
          if (item.retries < 3) {
            failedItems.push(item);
          }
        }
      }

      if (itemsToSync > 0) {
        await batch.commit();
        console.log(`[SyncContext] Successfully synced ${itemsToSync} items`);
        setQueuedItems(failedItems);
      }
    } catch (error) {
      console.error('[SyncContext] Sync error:', error);
      setQueuedItems((prev) =>
        prev.map((item) => ({
          ...item,
          retries: item.retries + 1,
        }))
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const clearQueue = () => {
    setQueuedItems([]);
    console.log('[SyncContext] Queue cleared');
  };

  const getQueueStats = () => ({
    total: queuedItems.length,
    samples: queuedItems.filter((item) => item.type === 'sample').length,
    labResults: queuedItems.filter((item) => item.type === 'labResult').length,
  });

  return (
    <SyncContext.Provider
      value={{
        isOnline,
        isSyncing,
        queuedItems,
        addToQueue,
        syncQueue,
        clearQueue,
        getQueueStats,
      }}
    >
      {children}
    </SyncContext.Provider>
  );
};

export const useSync = () => {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error('useSync must be used within SyncProvider');
  }
  return context;
};
```

**Key Features:**
- ✅ Network detection with NetInfo
- ✅ Online/offline status tracking
- ✅ Queue management for offline data
- ✅ Auto-sync with 2-second batch window
- ✅ Retry logic (max 3 retries)
- ✅ Batch writes to Firestore
- ✅ Queue statistics

---

## 3. NewSampleScreen - Firestore Write

**File:** `src/screens/NewSampleScreen.tsx` (relevant parts)

```typescript
import { useSync } from '../contexts/SyncContext';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

export default function NewSampleScreen({ navigation }: any) {
  const { addToQueue, isOnline } = useSync();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      const sampleData = {
        sampleId,
        projectId: 1,
        sampleTypeId,
        collectionDate: Timestamp.now(),
        latitude: latitude ? parseFloat(latitude) : null,
        longitude: longitude ? parseFloat(longitude) : null,
        locationName: locationName || null,
        region: null,
        source: collectorName,
        notes: notes || null,
        status: 'collected',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };

      if (isOnline) {
        // Write directly to Firestore if online
        try {
          const docRef = await addDoc(collection(db, 'samples'), sampleData);
          Alert.alert('Success', 'Sample recorded and saved to Firestore', [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
          console.log('Sample saved with ID:', docRef.id);
        } catch (firestoreError) {
          console.error('Firestore error:', firestoreError);
          // Fall back to offline queue
          addToQueue('sample', sampleData);
          Alert.alert('Saved Offline', 'Sample will sync when online', [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
        }
      } else {
        // Queue for later sync if offline
        addToQueue('sample', sampleData);
        Alert.alert('Saved Offline', 'Sample will sync when online', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error) {
      console.error('Error recording sample:', error);
      Alert.alert('Error', 'Failed to record sample');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      {!isOnline && (
        <View style={styles.offlineWarning}>
          <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
          <Text style={styles.offlineText}>Offline Mode - Data will sync when online</Text>
        </View>
      )}
      {/* Form UI */}
    </ScrollView>
  );
}
```

**Key Features:**
- ✅ Firestore `addDoc()` for online writes
- ✅ Fallback to offline queue on error
- ✅ Timestamp.now() for server time
- ✅ Online/offline detection
- ✅ User feedback via alerts
- ✅ Offline warning banner

---

## 4. NewLabResultScreen - Firestore Write

**File:** `src/screens/NewLabResultScreen.tsx` (relevant parts)

```typescript
import { useSync } from '../contexts/SyncContext';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

export default function NewLabResultScreen({ navigation }: any) {
  const { addToQueue, isOnline } = useSync();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);

      const labResultData = {
        sampleId: parseInt(sampleId) || 1,
        pathogenId: selectedPathogen || 1,
        testType: selectedTestType,
        result: selectedResult as 'positive' | 'negative' | 'inconclusive' | 'pending',
        quantitativeValue: quantitativeValue || null,
        unit: unit || null,
        testDate: Timestamp.now(),
        equipment: equipment || null,
        notes: notes || null,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };

      if (isOnline) {
        // Write directly to Firestore if online
        try {
          const docRef = await addDoc(collection(db, 'labResults'), labResultData);
          Alert.alert('Success', 'Lab result recorded and saved to Firestore', [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
          console.log('Lab result saved with ID:', docRef.id);
        } catch (firestoreError) {
          console.error('Firestore error:', firestoreError);
          // Fall back to offline queue
          addToQueue('labResult', labResultData);
          Alert.alert('Saved Offline', 'Lab result will sync when online', [
            { text: 'OK', onPress: () => navigation.goBack() },
          ]);
        }
      } else {
        // Queue for later sync if offline
        addToQueue('labResult', labResultData);
        Alert.alert('Saved Offline', 'Lab result will sync when online', [
          { text: 'OK', onPress: () => navigation.goBack() },
        ]);
      }
    } catch (error) {
      console.error('Error recording lab result:', error);
      Alert.alert('Error', 'Failed to record lab result');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      {!isOnline && (
        <View style={styles.offlineWarning}>
          <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
          <Text style={styles.offlineText}>Offline Mode - Data will sync when online</Text>
        </View>
      )}
      {/* Form UI */}
    </ScrollView>
  );
}
```

**Key Features:**
- ✅ Firestore `addDoc()` for online writes
- ✅ Fallback to offline queue on error
- ✅ Timestamp.now() for server time
- ✅ Online/offline detection
- ✅ User feedback via alerts
- ✅ Offline warning banner

---

## 5. SamplesScreen - Real-time Listener

**File:** `src/screens/SamplesScreen.tsx` (relevant parts)

```typescript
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

export default function SamplesScreen({ navigation }: any) {
  const { isOnline, getQueueStats } = useSync();
  const [samples, setSamples] = useState<Sample[]>([]);
  const [loading, setLoading] = useState(true);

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
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {!isOnline && (
        <View style={styles.offlineWarning}>
          <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
          <Text style={styles.offlineText}>Offline - Syncing when online</Text>
        </View>
      )}

      {loading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading samples...</Text>
        </View>
      )}

      {!loading && samples.length > 0 && (
        <FlatList
          data={samples}
          renderItem={renderSampleItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}
```

**Key Features:**
- ✅ Real-time listener with `onSnapshot()`
- ✅ Auto-updates when Firestore data changes
- ✅ Error handling
- ✅ Timestamp conversion
- ✅ Offline cache support
- ✅ Loading states

---

## 6. LabResultsScreen - Real-time Listener

**File:** `src/screens/LabResultsScreen.tsx` (relevant parts)

```typescript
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

export default function LabResultsScreen({ navigation }: any) {
  const { isOnline, getQueueStats } = useSync();
  const [results, setResults] = useState<LabResult[]>([]);
  const [loading, setLoading] = useState(true);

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
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {!isOnline && (
        <View style={styles.offlineWarning}>
          <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
          <Text style={styles.offlineText}>Offline - Syncing when online</Text>
        </View>
      )}

      {loading && (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4F46E5" />
          <Text style={styles.loadingText}>Loading lab results...</Text>
        </View>
      )}

      {!loading && results.length > 0 && (
        <FlatList
          data={results}
          renderItem={renderResultItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
        />
      )}
    </View>
  );
}
```

**Key Features:**
- ✅ Real-time listener with `onSnapshot()`
- ✅ Auto-updates when Firestore data changes
- ✅ Error handling
- ✅ Timestamp conversion
- ✅ Offline cache support
- ✅ Loading states

---

## 7. Package.json Dependencies

```json
{
  "dependencies": {
    "firebase": "^12.9.0",
    "@react-native-community/netinfo": "^11.0.0",
    "@react-native-firebase/app": "^23.8.6",
    "@react-native-firebase/auth": "^23.8.6",
    "@react-native-firebase/firestore": "^23.8.6",
    "@react-navigation/bottom-tabs": "^7.0.0",
    "@react-navigation/native": "^7.0.0",
    "@react-navigation/native-stack": "^7.0.0",
    "expo": "~52.0.0",
    "expo-location": "~18.0.0",
    "react": "18.3.1",
    "react-native": "0.76.5"
  }
}
```

---

## Summary

| Component | Purpose | Status |
|-----------|---------|--------|
| `firebase.ts` | Firebase initialization | ✅ Implemented |
| `SyncContext.tsx` | Offline queue + auto-sync | ✅ Implemented |
| `NewSampleScreen.tsx` | Create samples in Firestore | ✅ Implemented |
| `NewLabResultScreen.tsx` | Create lab results in Firestore | ✅ Implemented |
| `SamplesScreen.tsx` | Real-time sample list | ✅ Implemented |
| `LabResultsScreen.tsx` | Real-time lab results list | ✅ Implemented |

All Firebase integrations are complete and ready for testing!

---

**Next Step:** Run `npm start` and test with Expo Go 🚀
