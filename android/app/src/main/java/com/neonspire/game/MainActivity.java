package com.neonspire.game;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.JavascriptInterface;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedDispatcher;

import androidx.webkit.WebViewAssetLoader;

/**
 * Hosts the game (a WebGL page bundled in assets/www) full screen.
 * Everything is served locally through WebViewAssetLoader: the game works offline.
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView web;
    private WebViewAssetLoader loader;
    private Updater updater;
    private Lan lan;

    /**
     * The game's saved data, kept in the app's own preferences as well as in
     * localStorage: the WebView writes localStorage to disk only every few
     * seconds, so a choice made just before the app is swiped away was lost.
     * Preferences queued with apply() are written out when the activity pauses.
     */
    private static final class NativeStore {
        private final SharedPreferences prefs;
        NativeStore(SharedPreferences prefs) { this.prefs = prefs; }
        @JavascriptInterface public String get(String key) { return prefs.getString(key, null); }
        @JavascriptInterface public void set(String key, String value) { prefs.edit().putString(key, value).apply(); }
    }

    /** The support links: only https pages on these hosts, opened in the browser. */
    private static final java.util.Set<String> LINK_HOSTS = new java.util.HashSet<>(java.util.Arrays.asList(
            "ko-fi.com", "www.ko-fi.com", "revolut.me"));

    private final class Links {
        @JavascriptInterface public void open(String url) {
            Uri u;
            try { u = Uri.parse(url); } catch (Exception e) { return; }
            if (!"https".equals(u.getScheme()) || u.getHost() == null || !LINK_HOSTS.contains(u.getHost())) return;
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception ignored) { /* no browser */ }
            });
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }

        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(11, 2, 22));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setHapticFeedbackEnabled(false);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setSupportZoom(false);
        // the system font size must not blow up the game's menus; the game has its own "large text" option
        s.setTextZoom(100);
        s.setUserAgentString(s.getUserAgentString() + " NeonSpireApp/1.0");

        // (only the game's own pages are ever loaded: see shouldOverrideUrlLoading)
        web.addJavascriptInterface(new NativeStore(getSharedPreferences("game", MODE_PRIVATE)), "NativeStore");
        // new versions from the game's GitHub releases (the game asks the player first)
        updater = new Updater(this, web);
        web.addJavascriptInterface(updater, "AndroidUpdater");
        // multiplayer over Wi-Fi: one phone hosts the room, the others join it
        lan = new Lan(this, web);
        web.addJavascriptInterface(lan, "AndroidLan");
        // the support links (Ko-fi, Revolut): opened in the phone's browser, nothing else
        web.addJavascriptInterface(new Links(), "AndroidLinks");
        // sign in with Google (optional, for the game account): see GoogleSignIn
        web.addJavascriptInterface(new GoogleSignIn(this, web), "AndroidGoogle");

        loader = new WebViewAssetLoader.Builder()
                .setDomain(HOST)
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri u = request.getUrl();
                return !HOST.equals(u.getHost()); // never navigate away from the game
            }
        });

        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }

        if (savedInstanceState != null) web.restoreState(savedInstanceState);
        else web.loadUrl("https://" + HOST + "/assets/www/index.html");
        hideSystemUi();
    }

    private void handleBack() {
        web.evaluateJavascript("(window.__androidBack ? window.__androidBack() : 'exit')", value -> {
            if ("\"exit\"".equals(value)) finish();
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        // Only reached below Android 13; newer versions use the callback registered above.
        handleBack();
    }

    @SuppressWarnings("deprecation")
    private void hideSystemUi() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                c.hide(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
                c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                            | View.SYSTEM_UI_FLAG_FULLSCREEN);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.__appPause && window.__appPause()", null);
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        web.evaluateJavascript("window.__appResume && window.__appResume()", null);
        if (updater != null) updater.onResume();
        hideSystemUi();
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (lan != null) lan.shutdown();
        if (web != null) {
            web.stopLoading();
            web.destroy();
        }
        super.onDestroy();
    }
}
