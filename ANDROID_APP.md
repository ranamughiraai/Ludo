# Apna Ludo Android app

This Android shell loads the live Apna Ludo website and keeps the web app's JavaScript, Supabase login/session storage, and realtime game connection enabled.

## Build and download

Every push that changes the Android app files starts **Build Android APK** in GitHub Actions. Open the repository's **Actions** tab, select the latest successful run, and download the **apna-ludo-android-debug** artifact. Extract the ZIP to get `app-debug.apk`, then install it on an Android phone. Allow installation from the browser or file manager if Android asks.

This debug APK is for direct testing and sharing. Play Store publishing needs a signed release build and a Play Console developer account.
