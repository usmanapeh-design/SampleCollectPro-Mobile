# Expo Test Instructions

## Quick Start (No Build Required)

### Step 1: Install Expo Go on Your Phone
- **Android:** Download "Expo Go" from Google Play Store
- **iOS:** Download "Expo Go" from Apple App Store

### Step 2: Start the Development Server
```bash
cd /home/ubuntu/samplecollectpro-mobile
npm start
```

You'll see output like:
```
Expo Go
  ▄▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▄
  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
  ▌ Tunnel ready                         ▐
  ▌ URL: exp://xxx.exp.direct           ▐
  ▌ QR Code: [QR CODE]                  ▐
  ▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀
```

### Step 3: Scan QR Code
1. Open Expo Go app on your phone
2. Tap "Scan QR code"
3. Point camera at the QR code in terminal
4. App will load automatically

---

## Testing Firebase Integration

### Test 1: Create Sample (Online)
1. Make sure WiFi/mobile data is ON
2. Tap "New Sample" button
3. Fill in:
   - Sample ID: `TEST-001`
   - Sample Type: `Blood`
   - Collector Name: `Your Name`
4. Tap "Submit"
5. **Expected:** "Success" alert
6. **Verify:** Go to [Firebase Console](https://console.firebase.google.com) → samplecollectpro → Firestore → samples collection → See your data

### Test 2: Create Lab Result (Online)
1. Make sure WiFi/mobile data is ON
2. Tap "New Lab Result" button
3. Fill in:
   - Sample ID: `1`
   - Pathogen: `COVID-19`
   - Test Type: `PCR`
   - Result: `positive`
4. Tap "Submit"
5. **Expected:** "Success" alert
6. **Verify:** Go to [Firebase Console](https://console.firebase.google.com) → samplecollectpro → Firestore → labResults collection → See your data

### Test 3: Offline Mode
1. **Turn OFF WiFi and mobile data**
2. Tap "New Sample" button
3. Fill in:
   - Sample ID: `OFFLINE-001`
   - Sample Type: `Serum`
   - Collector Name: `Your Name`
4. Tap "Submit"
5. **Expected:** "Saved Offline" alert
6. **Turn ON WiFi/mobile data**
7. Wait 5 seconds
8. **Verify:** Go to [Firebase Console](https://console.firebase.google.com) → samplecollectpro → Firestore → samples collection → See OFFLINE-001

### Test 4: Real-time Updates
1. Open app on your phone
2. In another browser tab, open [Firebase Console](https://console.firebase.google.com)
3. Go to samplecollectpro → Firestore → samples collection
4. On your phone, tap "New Sample" and create one
5. **Expected:** New sample appears in Firebase Console within 1 second
6. In Firebase Console, manually add a new document to samples collection
7. On your phone, go to "Samples" screen
8. **Expected:** New sample appears instantly

---

## Troubleshooting

### Issue: App won't load
- **Solution:** Make sure you're on same WiFi as computer
- **Solution:** Restart Expo: Press `q` in terminal, then `npm start` again

### Issue: Data not saving to Firestore
- **Solution:** Check console logs in terminal for errors
- **Solution:** Verify Firebase config in `src/services/firebase.ts`
- **Solution:** Check Firestore security rules (should allow all reads/writes for testing)

### Issue: Offline mode not working
- **Solution:** Disable WiFi/mobile data completely
- **Solution:** Check `@react-native-community/netinfo` is installed: `npm list @react-native-community/netinfo`

### Issue: Real-time updates not showing
- **Solution:** Make sure you're on "Samples" or "Lab Results" screen
- **Solution:** Refresh the screen by pulling down
- **Solution:** Check browser console for errors

---

## Firebase Console Access

1. Go to https://console.firebase.google.com
2. Sign in with your Google account
3. Select project: **samplecollectpro**
4. Click **Firestore Database**
5. You should see two collections:
   - **samples** - Your sample data
   - **labResults** - Your lab result data

---

## Console Logs

Watch the terminal for debug messages:

```
[SyncContext] Added to queue: sample
[SyncContext] Successfully synced 1 items
Sample saved with ID: abc123def456
```

---

## Next: Build APK for Testing

When ready to test on multiple devices or without development server:

```bash
# Build APK
eas build --platform android --profile preview

# Or build for local testing
eas build --platform android --local
```

---

**Ready to test?** Run `npm start` and scan the QR code! 🚀
