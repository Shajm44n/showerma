plugins {
    id("com.android.application")
}

fun prop(name: String): String = providers.gradleProperty(name).get()
val host = prop("fiteat.host").trim().removePrefix("https://").removeSuffix("/")
if (host.isEmpty() || host.contains("/")) {
    throw GradleException("Set fiteat.host in android/gradle.properties (or -Pfiteat.host=...) to FitEat's production domain, e.g. fiteat.in")
}
// Vercel per-deployment URLs (project-<9 chars>-team.vercel.app) are frozen snapshots and usually login-protected.
if (Regex("^[a-z0-9-]+-[a-z0-9]{9}-[a-z0-9-]+\\.vercel\\.app$").matches(host)) {
    throw GradleException("'$host' is a single Vercel deployment, not the production domain. Use the domain from Vercel > Settings > Domains.")
}
val launchUrl = "https://$host${prop("fiteat.startPath")}"
// Digital Asset Links statement: this app may open https://<host> full-screen.
val assetStatements = """[{ \"relation\": [\"delegate_permission/common.handle_all_urls\"], \"target\": { \"namespace\": \"web\", \"site\": \"https://$host\" } }]"""

android {
    namespace = "app.fiteat.twa"
    compileSdk = 36

    defaultConfig {
        applicationId = prop("fiteat.applicationId")
        minSdk = 24
        targetSdk = 36
        versionCode = prop("fiteat.versionCode").toInt()
        versionName = prop("fiteat.versionName")

        manifestPlaceholders["hostName"] = host
        resValue("string", "launch_url", launchUrl)
        resValue("string", "asset_statements", assetStatements)
        resValue("string", "provider_authority", "${prop("fiteat.applicationId")}.fileprovider")
    }

    signingConfigs {
        // Release signing comes from environment variables so no key is ever committed.
        // See android/README.md. Without them, the release bundle is built unsigned.
        create("release") {
            val ks = System.getenv("FITEAT_KEYSTORE")
            if (ks != null) {
                storeFile = file(ks)
                storePassword = System.getenv("FITEAT_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("FITEAT_KEY_ALIAS")
                keyPassword = System.getenv("FITEAT_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (System.getenv("FITEAT_KEYSTORE") != null) signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        resValues = true
    }

    lint {
        // The app's content is the web app; keep lint strict on the Android shell.
        abortOnError = true
        checkReleaseBuilds = true
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.8.0")
}
