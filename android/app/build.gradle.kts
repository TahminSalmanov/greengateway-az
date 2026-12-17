plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Version code follows the GitHub Actions run number so every build can install over the last one.
val runNumber = (System.getenv("GITHUB_RUN_NUMBER") ?: "1").toInt()

// A private key (from GitHub secrets) is used when present; otherwise the demo key in this folder.
val privateKeystore = System.getenv("ANDROID_KEYSTORE_PATH")?.let { file(it) }?.takeIf { it.exists() }

android {
    namespace = "az.greengateway.app"
    compileSdk = 35

    defaultConfig {
        applicationId = "az.greengateway.app"
        minSdk = 24
        targetSdk = 35
        versionCode = runNumber
        versionName = "1.0.$runNumber"
    }

    signingConfigs {
        create("release") {
            if (privateKeystore != null) {
                storeFile = privateKeystore
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("ANDROID_KEY_ALIAS")
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD")
            } else {
                storeFile = rootProject.file("demo-signing.jks")
                storePassword = "greengateway-demo"
                keyAlias = "greengateway"
                keyPassword = "greengateway-demo"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    lint {
        checkReleaseBuilds = false
        abortOnError = false
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.webkit:webkit:1.12.1")
}
