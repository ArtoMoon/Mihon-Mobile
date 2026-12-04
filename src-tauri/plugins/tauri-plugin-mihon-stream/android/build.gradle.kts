import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.mihon.stream"
    compileSdk = 36

    defaultConfig {
        minSdk = 26
        consumerProguardFiles("consumer-rules.pro")
    }

    compileOptions {
        // NewPipe Extractor, eski Android sürümlerinde java.time vb. için desugaring ister
        isCoreLibraryDesugaringEnabled = true
        sourceCompatibility = JavaVersion.VERSION_11
        targetCompatibility = JavaVersion.VERSION_11
    }
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_11
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    // Arka planda çalma: MediaSession + medya bildirimi
    implementation("androidx.media:media:1.7.0")
    implementation(project(":tauri-android"))

    // YouTube ses adresi çözümleme (JitPack üzerinden; uygulamanın depolarında jitpack.io olmalı)
    implementation("com.github.TeamNewPipe:NewPipeExtractor:v0.27.1")
    implementation("com.squareup.okhttp3:okhttp:4.12.0")

    coreLibraryDesugaring("com.android.tools:desugar_jdk_libs_nio:2.1.2")

    testImplementation("junit:junit:4.13.2")
}

// Canlı YouTube testi yalnızca -PmihonLiveTest=true verilirse çalışır
tasks.withType<Test>().configureEach {
    systemProperty("mihon.liveTest", project.findProperty("mihonLiveTest") ?: "false")
    testLogging { showStandardStreams = true; events("passed", "failed", "skipped") }
}
