import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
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

const MAX_RETRIES = 3;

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
      }, 2000); // Wait 2 seconds before syncing to batch multiple items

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
    if (queuedItems.length === 0 || !isOnline) {
      return;
    }

    setIsSyncing(true);
    const failedItems: QueueItem[] = [];

    try {
      const batch = writeBatch(db);
      let itemsToSync = 0;

      for (const item of queuedItems) {
        try {
          const collectionName = item.type === 'sample' ? 'samples' : 'labResults';
          const docRef = doc(db, collectionName, item.id);

          // Update data to mark as synced
          batch.set(docRef, {
            ...item.data,
            syncedAt: Timestamp.now(),
            offline: false,
          });

          itemsToSync++;
        } catch (error) {
          console.error(`[SyncContext] Error preparing item for sync:`, error);
          item.retries++;
          if (item.retries < MAX_RETRIES) {
            failedItems.push(item);
          }
        }
      }

      if (itemsToSync > 0) {
        await batch.commit();
        console.log(`[SyncContext] Successfully synced ${itemsToSync} items`);

        // Remove successfully synced items from queue
        setQueuedItems(failedItems);
      }
    } catch (error) {
      console.error('[SyncContext] Sync error:', error);
      // Keep items in queue for retry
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

  const getQueueStats = () => {
    return {
      total: queuedItems.length,
      samples: queuedItems.filter((item) => item.type === 'sample').length,
      labResults: queuedItems.filter((item) => item.type === 'labResult').length,
    };
  };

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
