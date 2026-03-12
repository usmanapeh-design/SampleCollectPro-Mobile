# Firebase Migration Guide

## Overview

The SampleCollectPro mobile app has been successfully migrated from a REST API service layer to **Firebase Firestore** with real-time database and offline persistence capabilities.

**Migration Date:** February 2026  
**Status:** ✅ Complete  
**Compatibility:** React Native with Expo

---

## What Changed

### Before (REST API)
- REST API endpoints for samples and lab results
- AsyncStorage-based offline queue
- Manual sync management
- Separate API service layer (`src/services/api.ts`)

### After (Firebase)
- **Firestore database** for real-time data storage
- **Firestore offline persistence** built-in
- **Automatic sync** when online
- **Unified data layer** with Firebase SDK
- **Real-time listeners** for live data updates

---

## Firebase Configuration

Your Firebase project is configured with:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSyAMqmidWQdtypX0ejESp0qHd6Pcuc5mVsE",
  authDomain: "samplecollectpro.firebaseapp.com",
  projectId: "samplecollectpro",
  storageBucket: "samplecollectpro.firebasestorage.app",
  messagingSenderId: "492542016480",
  appId: "1:492542016480:web:d49cf5e8b577df7c944985",
  measurementId: "G-7YJSKZ46TN"
};
```

**Location:** `src/services/firebase.ts`

---

## Firestore Collections

### 1. **samples** Collection

Stores all collected samples with the following structure:

```json
{
  "sampleId": "SAMPLE-2024-001",
  "projectId": 1,
  "sampleTypeId": 1,
  "collectionDate": Timestamp,
  "latitude": 40.7128,
  "longitude": -74.0060,
  "locationName": "Hospital A",
  "region": "Region 1",
  "source": "John Doe",
  "status": "collected",
  "notes": "Sample notes here",
  "createdAt": Timestamp,
  "updatedAt": Timestamp,
  "offline": false,
  "syncedAt": Timestamp
}
```

**Indexes:** Consider creating an index on `(projectId, createdAt)` for efficient queries.

### 2. **labResults** Collection

Stores all laboratory test results:

```json
{
  "sampleId": 1,
  "pathogenId": 1,
  "testType": "PCR",
  "result": "positive",
  "quantitativeValue": 1000000,
  "unit": "copies/ml",
  "testDate": Timestamp,
  "equipment": "Roche cobas",
  "notes": "Test notes here",
  "createdAt": Timestamp,
  "updatedAt": Timestamp,
  "offline": false,
  "syncedAt": Timestamp
}
```

---

## Updated Components

### 1. **Firebase Service** (`src/services/firebase.ts`)
- Initializes Firebase app
- Enables Firestore offline persistence
- Exports `db`, `auth`, `storage` instances

### 2. **SyncContext** (`src/contexts/SyncContext.tsx`)
- Monitors online/offline status with `@react-native-community/netinfo`
- Manages offline queue in memory
- Auto-syncs queued items to Firestore when online
- Implements retry logic (max 3 attempts)
- Provides `useSync()` hook for components

### 3. **NewSampleScreen** (`src/screens/NewSampleScreen.tsx`)
- Writes samples directly to Firestore when online
- Falls back to offline queue when offline
- Shows sync status to user
- Uses Firestore Timestamps

### 4. **NewLabResultScreen** (`src/screens/NewLabResultScreen.tsx`)
- Writes lab results directly to Firestore when online
- Falls back to offline queue when offline
- Uses Firestore Timestamps

### 5. **SamplesScreen** (`src/screens/SamplesScreen.tsx`)
- Real-time listener on `samples` collection
- Auto-updates when data changes in Firestore
- Shows offline warning and queue status
- Displays samples from Firestore

### 6. **LabResultsScreen** (`src/screens/LabResultsScreen.tsx`)
- Real-time listener on `labResults` collection
- Auto-updates when data changes in Firestore
- Shows offline warning and queue status
- Displays lab results from Firestore

---

## Data Flow

### Online Mode
```
User Input → Validation → Firestore Write → Success Alert → Real-time Update
```

### Offline Mode
```
User Input → Validation → Queue in Memory → Success Alert → Auto-sync When Online
```

### Sync Process
```
1. Detect online status
2. Wait 2 seconds to batch items
3. Create Firestore batch write
4. Add all queued items to batch
5. Commit batch to Firestore
6. Remove from queue on success
7. Retry failed items (max 3 times)
```

---

## Offline Persistence

### How It Works
1. **Firestore SDK** automatically caches data locally
2. **SyncContext** queues new data in memory
3. **When online:** Data syncs automatically
4. **When offline:** Users see cached data + queued items

### Limitations
- Firestore cache is limited to available device storage
- Queued items are only in memory (not persisted to disk)
- For persistent offline queue, implement AsyncStorage backup

### Enabling Persistent Queue (Optional)

To persist the queue to disk, update `SyncContext.tsx`:

```typescript
import AsyncStorage from '@react-native-async-storage/async-storage';

// Save queue to AsyncStorage
const saveQueue = async (items: QueueItem[]) => {
  await AsyncStorage.setItem('sync_queue', JSON.stringify(items));
};

// Load queue on app start
useEffect(() => {
  const loadQueue = async () => {
    const saved = await AsyncStorage.getItem('sync_queue');
    if (saved) setQueuedItems(JSON.parse(saved));
  };
  loadQueue();
}, []);
```

---

## Testing Checklist

### ✅ Online Mode Tests
- [ ] Create sample while online → Saves to Firestore
- [ ] Create lab result while online → Saves to Firestore
- [ ] View samples list → Shows real-time data
- [ ] View lab results list → Shows real-time data
- [ ] Edit sample → Updates in Firestore
- [ ] Delete sample → Removes from Firestore

### ✅ Offline Mode Tests
- [ ] Disable WiFi/Mobile data
- [ ] Create sample → Queued for sync
- [ ] Create lab result → Queued for sync
- [ ] View samples → Shows cached data
- [ ] View lab results → Shows cached data
- [ ] Enable connection → Data syncs automatically
- [ ] Verify data in Firestore Console

### ✅ Sync Tests
- [ ] Create 5 samples offline
- [ ] Go online → All sync within 5 seconds
- [ ] Check Firestore Console → All 5 samples present
- [ ] Refresh app → Data persists
- [ ] Create sample with large notes → Syncs successfully

### ✅ Error Handling Tests
- [ ] Firestore rules deny write → Shows error
- [ ] Network timeout → Retries automatically
- [ ] Invalid data → Shows validation error
- [ ] Offline then online → Queue syncs

### ✅ Performance Tests
- [ ] Load 100 samples → Smooth scrolling
- [ ] Load 100 lab results → Smooth scrolling
- [ ] Real-time update → <1 second delay
- [ ] Offline queue with 50 items → Syncs in <10 seconds

---

## Firestore Security Rules

### Recommended Rules for Development

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow authenticated users to read/write their own data
    match /samples/{document=**} {
      allow read, write: if request.auth != null;
    }
    
    match /labResults/{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
```

### Production Rules

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Only allow reads/writes to user's own data
    match /samples/{sampleId} {
      allow read: if request.auth.uid == resource.data.userId;
      allow create: if request.auth.uid == request.resource.data.userId;
      allow update, delete: if request.auth.uid == resource.data.userId;
    }
    
    match /labResults/{resultId} {
      allow read: if request.auth.uid == resource.data.userId;
      allow create: if request.auth.uid == request.resource.data.userId;
      allow update, delete: if request.auth.uid == resource.data.userId;
    }
  }
}
```

---

## Troubleshooting

### Issue: Data not syncing
**Solution:**
1. Check online status: `useSync().isOnline`
2. Check queue: `useSync().getQueueStats()`
3. Check Firestore Console for errors
4. Verify Firestore rules allow writes

### Issue: Offline data not showing
**Solution:**
1. Firestore offline persistence is enabled by default
2. Check device storage space
3. Verify data was written before going offline
4. Clear app cache and try again

### Issue: Duplicate data in Firestore
**Solution:**
1. Check if sync completed before user retried
2. Implement idempotent writes (use document IDs)
3. Add `syncedAt` timestamp to prevent re-syncing

### Issue: App crashes on offline
**Solution:**
1. Ensure `@react-native-community/netinfo` is installed
2. Check console logs for Firebase errors
3. Verify Firestore is initialized before use
4. Test on physical device (emulator may have network issues)

---

## Performance Optimization

### 1. Add Indexes
In Firestore Console, create composite indexes:
- `samples`: (projectId, createdAt DESC)
- `labResults`: (sampleId, testDate DESC)

### 2. Implement Pagination
```typescript
const [lastDoc, setLastDoc] = useState(null);
const q = query(
  collection(db, 'samples'),
  orderBy('createdAt', 'desc'),
  limit(20),
  startAfter(lastDoc)
);
```

### 3. Use Subcollections
For large datasets, organize data hierarchically:
```
projects/{projectId}/samples/{sampleId}
projects/{projectId}/labResults/{resultId}
```

### 4. Implement Caching
```typescript
const [cache, setCache] = useState({});
const getCachedSamples = (projectId) => {
  if (cache[projectId]) return cache[projectId];
  // Fetch from Firestore
};
```

---

## Next Steps

1. **Test the migration** - Follow the testing checklist above
2. **Deploy to Play Store** - See `DEPLOYMENT_GUIDE.md`
3. **Monitor Firestore usage** - Check costs in Firebase Console
4. **Implement authentication** - Add user-specific data filtering
5. **Add real-time sync** - Implement cloud functions for data aggregation

---

## Resources

- [Firebase Firestore Documentation](https://firebase.google.com/docs/firestore)
- [React Native Firebase](https://rnfirebase.io/)
- [Firestore Offline Persistence](https://firebase.google.com/docs/firestore/manage-data/enable-offline)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/start)

---

**Last Updated:** February 2026  
**Migration Status:** ✅ Complete  
**Ready for Testing:** Yes
