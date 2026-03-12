# SampleCollectPro - Backend Integration Guide

This guide explains how the React Native mobile app integrates with the web dashboard backend.

## Architecture Overview

Mobile App (React Native)
  ↓ (API Service Layer)
Sync Context (Queue & Auto-sync)
  ↓ (AsyncStorage)
Local Data Persistence
  ↓ (HTTPS)
Web Dashboard Backend (tRPC)
  ↓
MySQL Database

## Setup Instructions

### 1. Configure Backend URL

Edit src/services/api.ts:

For development (local machine):
const BACKEND_URL = 'http://localhost:3000';

For production (deployed backend):
const BACKEND_URL = 'https://your-domain.com';

Or use environment variable:
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3000';

### 2. Authentication

When user logs in:
1. Credentials sent to backend OAuth endpoint
2. Backend returns JWT token
3. Token stored in AsyncStorage
4. All API calls include token in Authorization header

## API Endpoints

### Create Sample
POST /api/trpc/samples.create
Authorization: Bearer {token}

{
  "sampleId": "SAMPLE-001",
  "projectId": 1,
  "sampleTypeId": 1,
  "collectionDate": "2024-02-07T10:30:00Z",
  "latitude": "37.7749",
  "longitude": "-122.4194",
  "locationName": "San Francisco",
  "region": "California",
  "source": "Human",
  "notes": "Sample collected from patient"
}

Response: { "id": 123 }

### Create Lab Result
POST /api/trpc/labResults.create
Authorization: Bearer {token}

{
  "sampleId": 123,
  "pathogenId": 1,
  "testType": "PCR",
  "result": "positive",
  "quantitativeValue": "1000000",
  "unit": "copies/ml",
  "testDate": "2024-02-07T14:00:00Z",
  "equipment": "Roche cobas",
  "notes": "High viral load detected"
}

Response: { "id": 456 }

### List Pathogens
GET /api/trpc/pathogens.list
Authorization: Bearer {token}

Response: [
  {
    "id": 1,
    "name": "COVID-19",
    "scientificName": "SARS-CoV-2",
    "type": "viral",
    "severity": "high"
  },
  ...
]

### List Sample Types
GET /api/trpc/sampleTypes.list
Authorization: Bearer {token}

Response: [
  {
    "id": 1,
    "name": "Blood",
    "description": "Whole blood sample",
    "storageRequirements": "2-8°C"
  },
  ...
]

## Data Sync Flow

### Offline Mode
1. User creates sample or lab result
2. Data queued in AsyncStorage
3. Success message shown to user
4. Data stored locally with sync status

### Online Mode
1. App detects online status (via health check)
2. Automatically syncs queued items
3. Each item sent to backend API
4. On success: item removed from queue
5. On failure: retry up to 3 times
6. Failed items kept in queue for manual retry

### Auto-Sync Configuration
Edit src/contexts/SyncContext.tsx:

const MAX_RETRIES = 3;           // Max retry attempts
const SYNC_INTERVAL = 30000;     // Check every 30 seconds

## Testing Backend Integration

### 1. Start Backend
cd /home/ubuntu/npo-data-platform
npm install
npm start
# Backend runs on http://localhost:3000

### 2. Configure Mobile App
Edit src/services/api.ts:
const BACKEND_URL = 'http://localhost:3000';

### 3. Start Mobile App
cd /home/ubuntu/samplecollectpro-mobile
npm install
npm start
# Scan QR code with Expo Go

### 4. Test Sample Creation
1. Login with test credentials
2. Go to Samples tab
3. Fill sample form
4. Tap "Record Sample"
5. Check web dashboard - sample should appear

### 5. Test Offline Sync
1. Disable WiFi/mobile data
2. Create sample (should queue)
3. Create lab result (should queue)
4. Enable WiFi/mobile data
5. Wait 30 seconds for auto-sync
6. Check web dashboard - data should sync

## Troubleshooting

### "No authentication token" error
Cause: User not logged in or token expired
Solution:
1. Go to Profile tab
2. Tap Logout
3. Login again
4. Token will be refreshed

### "API error" when creating sample
Cause: Backend URL incorrect or backend not running
Solution:
1. Check backend is running: npm start in npo-data-platform
2. Verify URL in src/services/api.ts
3. Check network connectivity
4. Review console for error details

### Data not syncing
Cause: Auto-sync disabled or network issues
Solution:
1. Go to Profile tab
2. Enable "Auto Sync" toggle
3. Check internet connection
4. Wait 30 seconds for sync
5. Check web dashboard for data

### "Unauthorized" error
Cause: Invalid token or authentication failed
Solution:
1. Logout and login again
2. Check backend is running
3. Verify credentials are correct
4. Check token storage in AsyncStorage

## API Service Methods

All methods in src/services/api.ts:

samplesApi.create(input)
samplesApi.getById(id)
samplesApi.listByProject(projectId)
samplesApi.listByCollector(collectorId)
samplesApi.updateStatus(id, status)

labResultsApi.create(input)
labResultsApi.getById(id)
labResultsApi.listBySample(sampleId)
labResultsApi.list()

pathogensApi.list()
pathogensApi.getById(id)

sampleTypesApi.list()

projectsApi.getById(id)
projectsApi.listByOrganization(organizationId)

## Next Steps

1. API service layer created
2. Sync context with backend integration
3. Update NewSampleScreen to use backend API
4. Update NewLabResultScreen to use backend API
5. Create sample list screen with backend data
6. Create lab results list screen with backend data
7. End-to-end testing
8. Deploy to production

Version: 1.0.0
Last Updated: February 2026
Status: Backend integration setup complete
