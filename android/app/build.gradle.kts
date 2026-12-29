import org.gradle.api.tasks.Sync

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// Set by the release workflow. Without it, release builds are unsigned.
val keystore: String? = System.getenv("KEYSTORE_FILE")

android {
    namespace = "com.lanthanum89.binaryclock"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.lanthanum89.binaryclock"
        minSdk = 26
        targetSdk = 35
        versionCode = (System.getenv("VERSION_CODE") ?: "1").toInt()
        versionName = "1.0.$versionCode"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    signingConfigs {
        if (keystore != null) create("release") {
            storeFile = file(keystore)
            storePassword = System.getenv("KEYSTORE_PASSWORD")
            keyAlias = "binaryclock"
            keyPassword = System.getenv("KEYSTORE_PASSWORD")
        }
    }

    buildTypes {
        release {
            if (keystore != null) signingConfig = signingConfigs.getByName("release")
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}

val syncWebAssets by tasks.registering(Sync::class) {
    val sourceDir = file("../../web/dist")
    val targetDir = file("src/main/assets/web")

    from(sourceDir)
    into(targetDir)

    doFirst {
        if (!sourceDir.resolve("index.html").exists()) {
            throw GradleException("The web app has not been built. Run \"npm ci\" then \"npm run build\" in the web folder first.")
        }
    }
}

tasks.named("preBuild") {
    dependsOn(syncWebAssets)
}
