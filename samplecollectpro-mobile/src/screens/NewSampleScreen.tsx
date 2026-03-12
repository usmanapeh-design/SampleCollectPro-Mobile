import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert, FlatList } from 'react-native';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useSync } from '../contexts/SyncContext';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

const SAMPLE_TYPES = [
  { id: 1, name: 'Blood' },
  { id: 2, name: 'Serum' },
  { id: 3, name: 'Respiratory' },
  { id: 4, name: 'Animal Blood' },
  { id: 5, name: 'Animal Tissue' },
  { id: 6, name: 'Water' },
  { id: 7, name: 'Soil' },
  { id: 8, name: 'Mosquito' },
  { id: 9, name: 'Tick' },
];

export default function NewSampleScreen({ navigation }: any) {
  const { addToQueue, isOnline, isSyncing } = useSync();
  const [loading, setLoading] = useState(false);
  const [showTypeList, setShowTypeList] = useState(false);

  const [sampleId, setSampleId] = useState('');
  const [selectedType, setSelectedType] = useState<number | null>(null);
  const [collectorName, setCollectorName] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [locationName, setLocationName] = useState('');
  const [photoUri, setPhotoUri] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!sampleId.trim()) newErrors.sampleId = 'Sample ID is required';
    if (!selectedType) newErrors.type = 'Sample Type is required';
    if (!collectorName.trim()) newErrors.collector = 'Collector Name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const captureLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'Location permission is required');
        return;
      }

      setLoading(true);
      const location = await Location.getCurrentPositionAsync({});
      setLatitude(location.coords.latitude.toString());
      setLongitude(location.coords.longitude.toString());
      setLocationName(`${location.coords.latitude.toFixed(4)}, ${location.coords.longitude.toFixed(4)}`);
      Alert.alert('Success', 'Location captured successfully');
    } catch (error) {
      Alert.alert('Error', 'Failed to capture location');
    } finally {
      setLoading(false);
    }
  };

  const uploadPhoto = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled) {
        setPhotoUri(result.assets[0].uri);
        Alert.alert('Success', 'Photo selected successfully');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to select photo');
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) return;

    try {
      setLoading(true);
      const sampleTypeId = selectedType || 1;

      const sampleData = {
        sampleId,
        projectId: 1, // Default project ID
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

  const selectedTypeName = SAMPLE_TYPES.find((t) => t.id === selectedType)?.name;

  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        {/* Sync Status */}
        {!isOnline && (
          <View style={styles.offlineWarning}>
            <Ionicons name="cloud-offline" size={16} color="#FFFFFF" />
            <Text style={styles.offlineText}>Offline Mode - Data will sync when online</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sample Information</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Sample ID *</Text>
            <TextInput
              style={[styles.input, errors.sampleId && styles.inputError]}
              placeholder="e.g., SAMPLE-2024-001"
              value={sampleId}
              onChangeText={setSampleId}
              editable={!loading}
            />
            {errors.sampleId && <Text style={styles.errorText}>{errors.sampleId}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Sample Type *</Text>
            <TouchableOpacity
              style={[styles.dropdownButton, errors.type && styles.inputError]}
              onPress={() => setShowTypeList(!showTypeList)}
              disabled={loading}
            >
              <Text style={styles.dropdownText}>{selectedTypeName || 'Select sample type...'}</Text>
              <Ionicons name={showTypeList ? 'chevron-up' : 'chevron-down'} size={20} color="#6B7280" />
            </TouchableOpacity>
            {showTypeList && (
              <View style={styles.dropdownList}>
                {SAMPLE_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type.id}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedType(type.id);
                      setShowTypeList(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{type.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.type && <Text style={styles.errorText}>{errors.type}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Collector Name *</Text>
            <TextInput
              style={[styles.input, errors.collector && styles.inputError]}
              placeholder="Your name"
              value={collectorName}
              onChangeText={setCollectorName}
              editable={!loading}
            />
            {errors.collector && <Text style={styles.errorText}>{errors.collector}</Text>}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Location & Media</Text>

          <View style={styles.buttonRow}>
            <TouchableOpacity style={[styles.actionButton, loading && styles.buttonDisabled]} onPress={captureLocation} disabled={loading}>
              <Ionicons name="location" size={20} color="#4F46E5" />
              <Text style={styles.actionButtonText}>Capture GPS</Text>
            </TouchableOpacity>

            <TouchableOpacity style={[styles.actionButton, loading && styles.buttonDisabled]} onPress={uploadPhoto} disabled={loading}>
              <Ionicons name="camera" size={20} color="#4F46E5" />
              <Text style={styles.actionButtonText}>Upload Photo</Text>
            </TouchableOpacity>
          </View>

          {latitude && longitude && (
            <View style={styles.infoBox}>
              <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>GPS Captured</Text>
                <Text style={styles.infoValue}>
                  {latitude}, {longitude}
                </Text>
              </View>
            </View>
          )}

          {photoUri && (
            <View style={styles.infoBox}>
              <Ionicons name="checkmark-circle" size={20} color="#22C55E" />
              <View style={styles.infoText}>
                <Text style={styles.infoLabel}>Photo Selected</Text>
                <Text style={styles.infoValue}>{photoUri.split('/').pop()}</Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Information</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Location Name (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Hospital A, Ward 3"
              value={locationName}
              onChangeText={setLocationName}
              editable={!loading}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Notes (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Add any additional notes..."
              value={notes}
              onChangeText={setNotes}
              multiline
              numberOfLines={3}
              editable={!loading}
            />
          </View>
        </View>

        <View style={styles.buttonContainer}>
          <TouchableOpacity style={[styles.submitButton, loading && styles.submitButtonDisabled]} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                <Text style={styles.submitButtonText}>Record Sample</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6' },
  content: { padding: 16 },
  offlineWarning: {
    backgroundColor: '#F59E0B',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500', flex: 1 },
  section: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3, elevation: 3 },
  sectionTitle: { fontSize: 16, fontWeight: '600', color: '#1F2937', marginBottom: 12 },
  formGroup: { marginBottom: 12 },
  label: { fontSize: 14, fontWeight: '500', color: '#374151', marginBottom: 8 },
  input: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12, fontSize: 14, color: '#1F2937' },
  inputError: { borderColor: '#EF4444' },
  errorText: { color: '#EF4444', fontSize: 12, marginTop: 4 },
  dropdownButton: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, padding: 12 },
  dropdownText: { fontSize: 14, color: '#1F2937' },
  dropdownList: { borderWidth: 1, borderColor: '#D1D5DB', borderRadius: 8, marginTop: 8, backgroundColor: '#FFFFFF', maxHeight: 200 },
  dropdownItem: { padding: 12, borderBottomWidth: 1, borderBottomColor: '#E5E7EB' },
  dropdownItemText: { fontSize: 14, color: '#1F2937' },
  buttonRow: { flexDirection: 'row', gap: 8 },
  actionButton: { flex: 1, flexDirection: 'row', borderWidth: 2, borderColor: '#4F46E5', borderRadius: 8, padding: 12, alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonDisabled: { opacity: 0.6 },
  actionButtonText: { fontSize: 14, fontWeight: '600', color: '#4F46E5' },
  infoBox: { flexDirection: 'row', backgroundColor: '#ECFDF5', borderRadius: 8, padding: 12, marginTop: 8, alignItems: 'center', gap: 12 },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 12, fontWeight: '600', color: '#059669' },
  infoValue: { fontSize: 13, color: '#047857', marginTop: 2 },
  textArea: { textAlignVertical: 'top', paddingTop: 12 },
  buttonContainer: { marginBottom: 20 },
  submitButton: { flexDirection: 'row', backgroundColor: '#4F46E5', borderRadius: 8, padding: 16, alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
