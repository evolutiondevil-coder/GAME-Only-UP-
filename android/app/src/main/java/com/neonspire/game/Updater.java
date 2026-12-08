package com.neonspire.game;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.provider.Settings;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Обновления от GitHub. Проверява последното издание (release) на играта в
 * хранилището ѝ, сваля APK файла му и го подава на инсталатора на Android.
 * Играчът винаги е питан: прозорецът е в самата игра (src/updater.js), тук е
 * само работата. Събитията отиват към страницата като window.__upd({...}).
 *
 * Сигурност: сваля само файлове от изданията на това хранилище, а преди
 * инсталиране проверява, че файлът е същото приложение, по-нова версия и е
 * подписан със същия ключ. (Android и сам отказва обновление с друг подпис.)
 */
final class Updater {
    /** Хранилището в GitHub, от което идват обновленията. */
    static final String REPO = "evolutiondevil-coder/GAME-Only-UP-";
    private static final String API = "https://api.github.com/repos/" + REPO + "/releases/latest";
    private static final String FROM = "https://github.com/" + REPO + "/releases/download/";

    private final Activity act;
    private final WebView web;
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final Handler ui = new Handler(Looper.getMainLooper());
    private volatile boolean busy;        // проверява или сваля в момента
    private volatile boolean cancelled;   // играчът спря свалянето
    private volatile File ready;          // свален и проверен файл, чака инсталиране
    private boolean awaitingPermission;   // отворихме настройките за „непознати приложения“

    Updater(Activity act, WebView web) {
        this.act = act;
        this.web = web;
    }

    // ------------------------------------------------------------------ за страницата

    /** Версията на инсталираното приложение: {"name":"1.1.0","code":100}. */
    @JavascriptInterface
    public String version() {
        try {
            JSONObject o = new JSONObject();
            o.put("name", myName());
            o.put("code", myCode());
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    /** Провери за нова версия. manual: играчът натисна „Провери сега“. */
    @JavascriptInterface
    public void check(boolean manual) {
        if (busy) return;
        busy = true;
        io.execute(() -> {
            try { doCheck(manual); } finally { busy = false; }
        });
    }

    /** Свали APK файла на новата версия (адресът идва от събитието „found“). */
    @JavascriptInterface
    public void download(String url) {
        if (busy) return;
        busy = true;
        cancelled = false;
        io.execute(() -> {
            try { doDownload(url); } finally { busy = false; }
        });
    }

    /** Спри свалянето. */
    @JavascriptInterface
    public void cancel() { cancelled = true; }

    /** Отвори пак инсталатора (след като е дадено разрешение). */
    @JavascriptInterface
    public void install() { ui.post(this::installReady); }

    /** От MainActivity.onResume: връщане от настройките за разрешението. */
    void onResume() {
        if (awaitingPermission && ready != null && act.getPackageManager().canRequestPackageInstalls()) {
            awaitingPermission = false;
            installReady();
        }
    }

    // ------------------------------------------------------------------ проверка

    private void doCheck(boolean manual) {
        try {
            HttpURLConnection c = open(API);
            c.setRequestProperty("Accept", "application/vnd.github+json");
            int st = c.getResponseCode();
            if (st == 404) { emit(event("none").put("manual", manual)); return; }   // още няма издания
            if (st != 200) { error("check", "http", manual); return; }
            JSONObject j = new JSONObject(readAll(c.getInputStream()));
            c.disconnect();
            String ver = j.optString("tag_name", "").replaceFirst("^[vV]", "");
            if (compare(ver, myName()) <= 0) { emit(event("none").put("manual", manual)); return; }
            String url = null;
            long size = 0;
            JSONArray as = j.optJSONArray("assets");
            for (int i = 0; as != null && i < as.length(); i++) {
                JSONObject a = as.getJSONObject(i);
                String u = a.optString("browser_download_url", "");
                if (a.optString("name", "").endsWith(".apk") && u.startsWith(FROM)) {
                    url = u;
                    size = a.optLong("size", 0);
                    break;
                }
            }
            if (url == null) { error("check", "nofile", manual); return; }
            String notes = j.optString("body", "").trim();
            if (notes.length() > 1200) notes = notes.substring(0, 1200) + "…";
            emit(event("found").put("manual", manual).put("version", ver).put("current", myName())
                    .put("url", url).put("size", size).put("notes", notes));
        } catch (IOException e) {
            error("check", "net", manual);
        } catch (Exception e) {
            error("check", "bad", manual);
        }
    }

    // ------------------------------------------------------------------ сваляне

    private void doDownload(String url) {
        if (url == null || !url.startsWith(FROM)) { error("download", "bad", true); return; }
        File dir = new File(act.getCacheDir(), "updates");
        if (!dir.isDirectory() && !dir.mkdirs()) { error("download", "space", true); return; }
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) f.delete();
        File part = new File(dir, "update.part"), out = new File(dir, "update.apk");
        ready = null;
        try {
            HttpURLConnection c = open(url);   // GitHub пренасочва към сървъра с файловете (пак https)
            if (c.getResponseCode() != 200) { error("download", "http", true); return; }
            long total = c.getContentLengthLong(), done = 0, last = 0;
            try (InputStream in = new BufferedInputStream(c.getInputStream());
                 OutputStream os = new FileOutputStream(part)) {
                byte[] buf = new byte[64 * 1024];
                int n;
                while ((n = in.read(buf)) > 0) {
                    if (cancelled) {
                        os.close();
                        part.delete();
                        emit(event("cancelled"));
                        return;
                    }
                    os.write(buf, 0, n);
                    done += n;
                    long now = SystemClock.uptimeMillis();
                    if (now - last > 150) {
                        last = now;
                        emit(event("progress").put("done", done).put("total", total));
                    }
                }
            } finally {
                c.disconnect();
            }
            if (total > 0 && done != total) { part.delete(); error("download", "net", true); return; }
            if (!part.renameTo(out)) { part.delete(); error("download", "space", true); return; }
            emit(event("progress").put("done", done).put("total", done));
            String bad = verify(out);
            if (bad != null) { out.delete(); error("verify", bad, true); return; }
            ready = out;
            ui.post(this::installReady);
        } catch (IOException e) {
            part.delete();
            error("download", "net", true);
        } catch (Exception e) {
            part.delete();
            error("download", "bad", true);
        }
    }

    /** null, ако файлът е наред; иначе кратък код на проблема. */
    private String verify(File f) throws Exception {
        PackageManager pm = act.getPackageManager();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : getSignaturesFlag();
        PackageInfo a = pm.getPackageArchiveInfo(f.getPath(), flags);
        if (a == null || !act.getPackageName().equals(a.packageName)) return "bad";
        if (codeOf(a) <= myCode()) return "old";
        Set<String> mine = certs(pm.getPackageInfo(act.getPackageName(), flags)), theirs = certs(a);
        if (!mine.isEmpty() && !theirs.isEmpty() && !mine.equals(theirs)) return "sign";
        return null;
    }

    // ------------------------------------------------------------------ инсталиране

    private void installReady() {
        File f = ready;
        if (f == null || !f.exists()) return;
        try {
            if (!act.getPackageManager().canRequestPackageInstalls()) {
                // Android иска разрешение „Инсталиране на непознати приложения“ за играта
                awaitingPermission = true;
                emit(event("permission"));
                act.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + act.getPackageName())));
                return;
            }
            Uri uri = FileProvider.getUriForFile(act, act.getPackageName() + ".updates", f);
            Intent i = new Intent(Intent.ACTION_VIEW)
                    .setDataAndType(uri, "application/vnd.android.package-archive")
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            act.startActivity(i);
            emit(event("installing"));
        } catch (Exception e) {
            error("install", "install", true);
        }
    }

    // ------------------------------------------------------------------ помощни

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(12000);
        c.setReadTimeout(20000);
        c.setInstanceFollowRedirects(true);
        c.setRequestProperty("User-Agent", "TheClimbway-Updater");
        return c;
    }

    private static String readAll(InputStream in) throws IOException {
        try (InputStream s = in) {
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[16 * 1024];
            int n;
            while ((n = s.read(buf)) > 0) b.write(buf, 0, n);
            return b.toString(StandardCharsets.UTF_8.name());
        }
    }

    /** Сравнява версии като „1.1.12“ и „1.1.9“ число по число. */
    static int compare(String a, String b) {
        String[] x = a.split("[^0-9]+"), y = b.split("[^0-9]+");
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            long p = i < x.length && !x[i].isEmpty() ? Long.parseLong(x[i]) : 0;
            long q = i < y.length && !y[i].isEmpty() ? Long.parseLong(y[i]) : 0;
            if (p != q) return p < q ? -1 : 1;
        }
        return 0;
    }

    private String myName() {
        try {
            String n = act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName;
            return n != null ? n : "0";
        } catch (Exception e) {
            return "0";
        }
    }

    private long myCode() {
        try {
            return codeOf(act.getPackageManager().getPackageInfo(act.getPackageName(), 0));
        } catch (Exception e) {
            return 0;
        }
    }

    @SuppressWarnings("deprecation")
    private static long codeOf(PackageInfo p) {
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    @SuppressWarnings("deprecation")
    private static int getSignaturesFlag() { return PackageManager.GET_SIGNATURES; }

    @SuppressWarnings("deprecation")
    private static Set<String> certs(PackageInfo p) {
        Set<String> out = new HashSet<>();
        Signature[] sig = null;
        if (Build.VERSION.SDK_INT >= 28) {
            if (p.signingInfo != null) {
                sig = p.signingInfo.hasMultipleSigners() ? p.signingInfo.getApkContentsSigners()
                        : p.signingInfo.getSigningCertificateHistory();
            }
        } else {
            sig = p.signatures;
        }
        if (sig == null) return out;
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature s : sig) {
                StringBuilder h = new StringBuilder();
                for (byte b : md.digest(s.toByteArray())) h.append(String.format("%02x", b));
                out.add(h.toString());
            }
        } catch (Exception ignored) {
            // без проверка тук: Android и сам сравнява подписа при инсталиране
        }
        return out;
    }

    private static JSONObject event(String t) throws org.json.JSONException {
        return new JSONObject().put("t", t);
    }

    private void error(String stage, String code, boolean manual) {
        try {
            emit(event("error").put("stage", stage).put("code", code).put("manual", manual));
        } catch (Exception ignored) {
            // (JSON с прости стойности не може да се провали)
        }
    }

    private void emit(JSONObject o) {
        final String js = "window.__upd && window.__upd(" + o + ")";
        ui.post(() -> web.evaluateJavascript(js, null));
    }
}
