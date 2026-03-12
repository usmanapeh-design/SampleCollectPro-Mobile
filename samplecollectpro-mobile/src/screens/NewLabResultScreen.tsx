import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSync } from '../contexts/SyncContext';
import { collection, addDoc, Timestamp } from 'firebase/firestore';
import { db } from '../services/firebase';

const PATHOGENS = [
  { id: 1, name: 'Influenza A' },
  { id: 2, name: 'COVID-19' },
  { id: 3, name: 'Dengue' },
  { id: 4, name: 'Avian Flu' },
  { id: 5, name: 'Brucellosis' },
  { id: 6, name: 'Ebola' },
  { id: 7, name: 'Malaria' },
  { id: 8, name: 'Typhoid' },
];

const TEST_TYPES = ['PCR', 'ELISA', 'Rapid Antigen', 'Culture', 'Serology', 'Microscopy'];
const RESULTS = ['positive', 'negative', 'inconclusive', 'pending'];

export default function NewLabResultScreen({ navigation }: any) {
  const { addToQueue, isOnline } = useSync();
  const [loading, setLoading] = useState(false);
  const [showPathogenList, setShowPathogenList] = useState(false);
  const [showTestTypeList, setShowTestTypeList] = useState(false);
  const [showResultList, setShowResultList] = useState(false);

  const [sampleId, setSampleId] = useState('');
  const [selectedPathogen, setSelectedPathogen] = useState<number | null>(null);
  const [selectedTestType, setSelectedTestType] = useState('');
  const [selectedResult, setSelectedResult] = useState('');
  const [quantitativeValue, setQuantitativeValue] = useState('');
  const [unit, setUnit] = useState('');
  const [equipment, setEquipment] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!sampleId.trim()) newErrors.sampleId = 'Sample ID is required';
    if (!selectedPathogen) newErrors.pathogen = 'Pathogen is required';
    if (!selectedTestType) newErrors.testType = 'Test Type is required';
    if (!selectedResult) newErrors.result = 'Result is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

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

  const selectedPathogenName = PATHOGENS.find((p) => p.id === selectedPathogen)?.name;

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
          <Text style={styles.sectionTitle}>Test Information</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Sample ID *</Text>
            <TextInput
              style={[styles.input, errors.sampleId && styles.inputError]}
              placeholder="e.g., 123"
              value={sampleId}
              onChangeText={setSampleId}
              keyboardType="number-pad"
              editable={!loading}
            />
            {errors.sampleId && <Text style={styles.errorText}>{errors.sampleId}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Pathogen *</Text>
            <TouchableOpacity
              style={[styles.dropdownButton, errors.pathogen && styles.inputError]}
              onPress={() => setShowPathogenList(!showPathogenList)}
              disabled={loading}
            >
              <Text style={styles.dropdownText}>{selectedPathogenName || 'Select pathogen...'}</Text>
              <Ionicons name={showPathogenList ? 'chevron-up' : 'chevron-down'} size={20} color="#6B7280" />
            </TouchableOpacity>
            {showPathogenList && (
              <View style={styles.dropdownList}>
                {PATHOGENS.map((pathogen) => (
                  <TouchableOpacity
                    key={pathogen.id}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedPathogen(pathogen.id);
                      setShowPathogenList(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{pathogen.name}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.pathogen && <Text style={styles.errorText}>{errors.pathogen}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Test Type *</Text>
            <TouchableOpacity
              style={[styles.dropdownButton, errors.testType && styles.inputError]}
              onPress={() => setShowTestTypeList(!showTestTypeList)}
              disabled={loading}
            >
              <Text style={styles.dropdownText}>{selectedTestType || 'Select test type...'}</Text>
              <Ionicons name={showTestTypeList ? 'chevron-up' : 'chevron-down'} size={20} color="#6B7280" />
            </TouchableOpacity>
            {showTestTypeList && (
              <View style={styles.dropdownList}>
                {TEST_TYPES.map((testType) => (
                  <TouchableOpacity
                    key={testType}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedTestType(testType);
                      setShowTestTypeList(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{testType}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.testType && <Text style={styles.errorText}>{errors.testType}</Text>}
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Result *</Text>
            <TouchableOpacity
              style={[styles.dropdownButton, errors.result && styles.inputError]}
              onPress={() => setShowResultList(!showResultList)}
              disabled={loading}
            >
              <Text style={styles.dropdownText}>{selectedResult || 'Select result...'}</Text>
              <Ionicons name={showResultList ? 'chevron-up' : 'chevron-down'} size={20} color="#6B7280" />
            </TouchableOpacity>
            {showResultList && (
              <View style={styles.dropdownList}>
                {RESULTS.map((result) => (
                  <TouchableOpacity
                    key={result}
                    style={styles.dropdownItem}
                    onPress={() => {
                      setSelectedResult(result);
                      setShowResultList(false);
                    }}
                  >
                    <Text style={styles.dropdownItemText}>{result}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
            {errors.result && <Text style={styles.errorText}>{errors.result}</Text>}
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quantitative Data (Optional)</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Quantitative Value</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., 1000000"
              value={quantitativeValue}
              onChangeText={setQuantitativeValue}
              keyboardType="decimal-pad"
              editable={!loading}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Unit</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., copies/ml, IU/ml"
              value={unit}
              onChangeText={setUnit}
              editable={!loading}
            />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Additional Information</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Equipment (Optional)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Roche cobas, Abbott"
              value={equipment}
              onChangeText={setEquipment}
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
                <Text style={styles.submitButtonText}>Record Lab Result</Text>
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
  textArea: { textAlignVertical: 'top', paddingTop: 12 },
  buttonContainer: { marginBottom: 20 },
  submitButton: { flexDirection: 'row', backgroundColor: '#4F46E5', borderRadius: 8, padding: 16, alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
});
