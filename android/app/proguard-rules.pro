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
