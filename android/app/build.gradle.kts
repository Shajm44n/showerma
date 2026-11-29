plugins {
    id("com.android.application")
}

fun prop(name: String): String = providers.gradleProperty(name).get()
fun hostOf(name: String): String {
    val h = prop(name).trim().removePrefix("https://").removeSuffix("/")
    if (h.isEmpty() || h.contains("/")) {
        throw GradleException("Set $name in android/gradle.properties (or -P$name=...) to the production domain, e.g. fiteat.in")
    }
    // Vercel per-deployment URLs (project-<9 chars>-team.vercel.app) are frozen snapshots and usually login-protected.
    if (Regex("^[a-z0-9-]+-[a-z0-9]{9}-[a-z0-9-]+\\.vercel\\.app$").matches(h)) {
        throw GradleException("'$h' is a single Vercel deployment, not the production domain. Use the domain from Vercel > Settings > Domains.")
    }
    return h
}
// Digital Asset Links statement: this app may open https://<host> full-screen.
fun assetStatements(host: String) =
    """[{ \"relation\": [\"delegate_permission/common.handle_all_urls\"], \"target\": { \"namespace\": \"web\", \"site\": \"https://$host\" } }]"""

android {
    namespace = "app.fiteat.twa"
    compileSdk = 36

    defaultConfig {
        minSdk = 24
        targetSdk = 36
        versionCode = prop("fiteat.versionCode").toInt()
        versionName = prop("fiteat.versionName")

    }

    // Two apps from one project: FitEat for everyone, and FitEat Admin for the team.
    flavorDimensions += "app"
    productFlavors {
        create("fiteat") {
            dimension = "app"
            val host = hostOf("fiteat.host")
            applicationId = prop("fiteat.applicationId")
            manifestPlaceholders["hostName"] = host
            resValue("string", "launch_url", "https://$host${prop("fiteat.startPath")}")
            resValue("string", "asset_statements", assetStatements(host))
            resValue("string", "provider_authority", "${prop("fiteat.applicationId")}.fileprovider")
        }
        create("admin") {
            dimension = "app"
            val host = hostOf("fiteat.adminHost")
            applicationId = prop("fiteat.adminApplicationId")
            versionCode = prop("fiteat.adminVersionCode").toInt()
            versionName = prop("fiteat.adminVersionName")
            manifestPlaceholders["hostName"] = host
            resValue("string", "launch_url", "https://$host/")
            resValue("string", "asset_statements", assetStatements(host))
            resValue("string", "provider_authority", "${prop("fiteat.adminApplicationId")}.fileprovider")
        }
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
