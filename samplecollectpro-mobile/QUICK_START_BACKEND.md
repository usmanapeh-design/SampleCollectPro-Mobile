# SampleCollectPro - Quick Start Backend Connection

Get your mobile app connected to the web dashboard in 5 minutes!

## Step 1: Identify Your Backend URL (1 minute)

### Option A: Local Development
If running backend on your machine:
http://localhost:3000

### Option B: Remote Server
If backend is deployed:
https://your-domain.com
https://your-app.herokuapp.com
https://your-app.manus.space

### Option C: Docker/Container
If using Docker:
http://docker-host:3000
http://192.168.1.100:3000

## Step 2: Configure Mobile App (2 minutes)

### Edit API Service File

Open: src/services/api.ts

Find this line (around line 11):
const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || 'http://localhost:3000';

Replace with your backend URL:

For development:
const BACKEND_URL = 'http://localhost:3000';

For production:
const BACKEND_URL = 'https://your-domain.com';

### Save the file

## Step 3: Start Backend (1 minute)

Open terminal and run:
cd /home/ubuntu/npo-data-platform
npm install
npm start

You should see:
Server running on http://localhost:3000

## Step 4: Start Mobile App (1 minute)

Open new terminal and run:
cd /home/ubuntu/samplecollectpro-mobile
npm install
npm start

You should see:
Expo DevTools is running at http://localhost:19002

Scan the QR code with Expo Go on your Android device.

## Step 5: Test Connection (Optional)

### Test Login
1. Open mobile app
2. Enter test credentials:
   - Email: test@example.com
   - Password: password123
3. Tap "Login"
4. Should navigate to Home screen

### Test Sample Creation
1. Tap "Samples" tab
2. Fill in sample form
3. Tap "Record Sample"
4. Should see success message
5. Check web dashboard - sample should appear

### Test Offline Sync
1. Disable WiFi/mobile data
2. Create another sample
3. Should see "Saved offline" message
4. Enable WiFi/mobile data
5. Wait 30 seconds
6. Sample should sync to backend

## Verification Checklist

- [ ] Backend running on http://localhost:3000
- [ ] Mobile app configured with correct backend URL
- [ ] Mobile app can login successfully
- [ ] Can create samples
- [ ] Samples appear in web dashboard
- [ ] Offline sync works
- [ ] No "API error" messages

## Common Issues & Fixes

### Issue: Cannot connect to backend
Solution:
1. Verify backend is running: npm start in npo-data-platform
2. Check backend URL in src/services/api.ts
3. Ensure mobile device can reach backend:
   - Same WiFi network for localhost
   - Correct domain for remote backend
4. Check firewall isn't blocking port 3000

### Issue: No authentication token
Solution:
1. Logout and login again
2. Verify backend OAuth is working
3. Check browser console for errors

### Issue: API error when creating sample
Solution:
1. Check backend is running
2. Verify sample form is filled correctly
3. Check mobile app console for error details
4. Ensure projectId is valid

### Issue: Data not syncing
Solution:
1. Enable "Auto Sync" in Profile tab
2. Check internet connection
3. Wait 30 seconds for auto-sync
4. Check web dashboard for data

## Environment Variables (Optional)

For Expo, you can set environment variables:

Create .env.local in mobile app root:
REACT_APP_BACKEND_URL=http://localhost:3000
REACT_APP_API_TIMEOUT=30000

Then restart Expo:
npm start

## What's Happening Behind the Scenes

When you create a sample:

1. Mobile App collects data (sample ID, type, GPS, etc.)
2. API Service formats data for backend
3. Sync Context queues data if offline
4. When online, data sent to backend via HTTPS
5. Backend validates and stores in database
6. Web Dashboard displays the data

## Next Steps

Once connected:
1. Test with multiple samples
2. Test offline mode thoroughly
3. Verify data appears in web dashboard
4. Check GPS coordinates are captured
5. Verify photos upload correctly
6. Test lab result creation

## Support

If you encounter issues:
1. Check BACKEND_INTEGRATION.md for detailed docs
2. Review browser console for error messages
3. Check backend logs: npm start output
4. Verify network connectivity
5. Try clearing app cache and restarting

## Production Deployment

When ready for production:

1. Deploy backend to production server
2. Update backend URL to production domain:
   const BACKEND_URL = 'https://your-production-domain.com';
3. Build APK for production:
   eas build --platform android --release-channel production
4. Upload to Google Play Store
5. Users download from Play Store
6. App automatically connects to production backend

---

That's it! Your mobile app is now connected to the backend.

For more details, see BACKEND_INTEGRATION.md
