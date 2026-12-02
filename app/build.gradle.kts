plugins {
    id("com.android.application")
}
android {
    namespace = "com.apnaludo.app"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.apnaludo.app"
        minSdk = 23
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
