package com.neonspire.game;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Откъде идват новите версии: от собствения сървър на играта (server/files.toml),
 * а не от хранилището с кода, което може да е частно. Там има два файла, качени
 * от release.yml при всяко издание (tools/files.mjs):
 *   latest.json      {"version":"1.2.114","file":"TheClimbway.apk","size":…,"notes":"…"}
 *   TheClimbway.apk  последната версия, винаги под същото име
 * (Без нищо от Android, за да се проверява и на компютър.)
 */
final class Feed {
    /** Адресът на файловете (release.yml проверява, че новата версия е наистина на него). */
    static final String BASE = "https://climbway-files.climbway-3913mv.workers.dev/";

    /** Сървърът отговори, но не с версия: "http" или "nofile". */
    static final class Bad extends Exception {
        Bad(String code) { super(code); }
    }

    /** Последната версия {version, url, size, notes}, или null, ако още няма качена. */
    static JSONObject latest(String base) throws Exception {
        HttpURLConnection c = open(base + "latest.json");
        try {
            int st = c.getResponseCode();
            if (st == 404) return null;
            if (st != 200) throw new Bad("http");
            JSONObject j = new JSONObject(readAll(c.getInputStream()));
            String ver = j.optString("version", ""), file = j.optString("file", "");
            if (!ver.matches("[0-9]+(\\.[0-9]+)+") || !file.matches("[A-Za-z0-9._-]+\\.apk")) throw new Bad("nofile");
            String notes = j.optString("notes", "").trim();
            if (notes.length() > 1200) notes = notes.substring(0, 1200) + "…";
            return new JSONObject().put("version", ver).put("url", base + file).put("size", j.optLong("size", 0)).put("notes", notes);
        } finally {
            c.disconnect();
        }
    }

    static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(12000);
        c.setReadTimeout(20000);
        c.setInstanceFollowRedirects(true);
        c.setUseCaches(false);
        c.setRequestProperty("User-Agent", "TheClimbway-Updater");
        // (as it is, so that the size it announces is the size that comes)
        c.setRequestProperty("Accept-Encoding", "identity");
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
}
