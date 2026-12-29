plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.santamartha.descargador"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.santamartha.descargador"
        minSdk = 29
        targetSdk = 34
        versionCode = 5
        versionName = "2.3"
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a") }
    }

    // Misma firma en cada compilación, para que las actualizaciones se instalen encima.
    signingConfigs {
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
    packaging { jniLibs { useLegacyPackaging = true } }
}

dependencies {
    implementation("io.github.junkfood02.youtubedl-android:library:0.18.1")
    implementation("io.github.junkfood02.youtubedl-android:ffmpeg:0.18.1")
}
