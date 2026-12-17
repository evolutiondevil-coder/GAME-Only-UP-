# The page calls these methods by name (window.NativeStore.get / set):
# the shrinker must keep them in release builds.
-keepclassmembers class com.neonspire.game.MainActivity$NativeStore {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface
# The updater is called the same way (window.AndroidUpdater.*).
-keepclassmembers class com.neonspire.game.Updater {
    @android.webkit.JavascriptInterface <methods>;
}
# Every bridge the page calls by name (NativeStore, AndroidUpdater, AndroidLan,
# AndroidLinks, AndroidGoogle): all their @JavascriptInterface methods stay.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
# Names unchanged (stack traces read as they are; nothing found by reflection breaks)
-dontobfuscate
# Sign in with Google: the Play services part of Credential Manager is found by
# reflection (as Google's documentation asks)
-if class androidx.credentials.CredentialManager
-keep class androidx.credentials.playservices.** {
  *;
}
