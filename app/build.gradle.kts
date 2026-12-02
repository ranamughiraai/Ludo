import org.gradle.api.tasks.Copy

plugins {
    id("com.android.application")
}

val prepareLudoLauncherLogo by tasks.registering(Copy::class) {
    from(rootProject.file("ludo-logo.png"))
    into(layout.projectDirectory.dir("src/main/res/drawable-nodpi"))
    rename { "ludo_logo.png" }
}

tasks.named("preBuild").configure {
    dependsOn(prepareLudoLauncherLogo)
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
