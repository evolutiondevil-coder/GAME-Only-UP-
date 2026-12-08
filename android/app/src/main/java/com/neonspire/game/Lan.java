package com.neonspire.game;

import android.app.Activity;
import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Multiplayer over Wi-Fi (or a phone's hotspot), without any server.
 *
 * The phone that creates a room runs the relay (LanRelay) and announces the
 * room on the local network (DNS-SD, "_climbway._tcp"); the others find it
 * there, or type the host's address, and connect over TCP. The game talks to
 * this class through window.AndroidLan; everything it hears arrives in
 * window.__lan({e: ...}):
 *   open                      connected (as host: the relay is up)
 *   msgs {list}               messages from the room
 *   close {why}               the connection is gone (net, refused)
 *   rooms {list}              rooms found nearby: {name, ip, port, map}
 *   err {code}                port (could not open a room), join (could not connect)
 *
 * The connection belongs to the app, not to the page: it survives the page
 * being reloaded (a new map in the lobby). The page asks status() then.
 */
final class Lan {
    static final String TYPE = "_climbway._tcp.";
    static final int PORT = 47827;

    private final Activity act;
    private final WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private final ExecutorService io = Executors.newSingleThreadExecutor();
    private final NsdManager nsd;
    private WifiManager.MulticastLock mlock;

    // the room this phone is in
    private volatile String role = "";            // "", "host", "join"
    private LanRelay relay;
    private LanRelay.Conn local;                 // the host's own game in its relay
    private LanRelay.TcpConn client;             // a player on another phone: the line to the host
    private String joinedIp = "";
    private int joinedPort = 0;
    private NsdManager.RegistrationListener reg;
    private String ownService = "";

    // rooms nearby
    private NsdManager.DiscoveryListener disc;
    private final Map<String, JSONObject> rooms = new LinkedHashMap<>();
    private final ArrayDeque<NsdServiceInfo> toResolve = new ArrayDeque<>();
    private boolean resolving = false;

    // messages for the page, handed over in batches (one call per frame or so)
    private final ArrayList<String> pending = new ArrayList<>();
    private boolean flushQueued = false;

    Lan(Activity act, WebView web) {
        this.act = act;
        this.web = web;
        this.nsd = (NsdManager) act.getSystemService(Context.NSD_SERVICE);
    }

    // ------------------------------------------------------------------ for the page

    /** {connected, role, ip, port}: after a page reload the game carries on with it */
    @JavascriptInterface
    public String status() {
        JSONObject o = new JSONObject();
        try {
            boolean on = "host".equals(role) ? relay != null : client != null;
            o.put("connected", !role.isEmpty() && on);
            o.put("role", role);
            if ("host".equals(role) && relay != null) { o.put("ip", localIp()); o.put("port", relay.port()); }
            else if ("join".equals(role)) { o.put("ip", joinedIp); o.put("port", joinedPort); }
        } catch (JSONException ignored) { }
        return o.toString();
    }

    /** this phone's address on the Wi-Fi: {ip, wifi} */
    @JavascriptInterface
    public String info() {
        JSONObject o = new JSONObject();
        try {
            String ip = localIp();
            o.put("ip", ip);
            o.put("wifi", !ip.isEmpty());
            o.put("port", PORT);
        } catch (JSONException ignored) { }
        return o.toString();
    }

    /** create a room: start the relay, announce it, and connect this phone's own game */
    @JavascriptInterface
    public void host(String name, String map) {
        io.execute(() -> {
            stopAll();
            LanRelay r = null;
            for (int p = PORT; p < PORT + 6 && r == null; p++) {
                try { r = new LanRelay(p); } catch (Exception ignored) { }
            }
            if (r == null) { emitErr("port"); return; }
            relay = r;
            local = r.local(this::deliver);
            role = "host";
            lock(true);
            announce(name, map, r.port());
            emit("{\"e\":\"open\"}");
        });
    }

    /** join a room on another phone */
    @JavascriptInterface
    public void join(String ip, int port) {
        final int pt = port > 0 ? port : PORT;
        io.execute(() -> {
            stopAll();
            try {
                Socket s = new Socket();
                s.connect(new InetSocketAddress(ip, pt), 5000);
                s.setTcpNoDelay(true);
                s.setSoTimeout(LanRelay.READ_TIMEOUT_MS);
                LanRelay.TcpConn c = new LanRelay.TcpConn(s, (conn, line) -> deliver(line), (conn) -> {
                    if (client == conn) {
                        client = null;
                        role = "";
                        emit("{\"e\":\"close\",\"why\":\"net\"}");
                    }
                });
                client = c;
                joinedIp = ip;
                joinedPort = pt;
                role = "join";
                c.start();
                emit("{\"e\":\"open\"}");
            } catch (Exception e) {
                emitErr("join");
            }
        });
    }

    /** a message to the room (one JSON object) */
    @JavascriptInterface
    public void send(String json) {
        if (json == null || json.length() > LanRelay.MAX_LINE) return;
        String line = json.replace('\n', ' ');
        if ("host".equals(role)) {
            LanRelay r = relay;
            if (r != null && local != null) r.message(local, line);
        } else if ("join".equals(role)) {
            LanRelay.TcpConn c = client;
            if (c != null) c.send(line);
        }
    }

    /** leave the room (the host's room ends for everyone) */
    @JavascriptInterface
    public void leave() { io.execute(this::stopAll); }

    /** look for rooms on this Wi-Fi (on) or stop looking (off) */
    @JavascriptInterface
    public void discover(boolean on) { ui.post(() -> { if (on) startDiscovery(); else stopDiscovery(); }); }

    void shutdown() {
        io.execute(this::stopAll);
        ui.post(this::stopDiscovery);
        io.shutdown();
    }

    // ------------------------------------------------------------------ the room

    private void stopAll() {
        if (reg != null) {
            NsdManager.RegistrationListener l = reg;
            reg = null;
            ui.post(() -> { try { nsd.unregisterService(l); } catch (Exception ignored) { } });
        }
        if (relay != null) { relay.stop(); relay = null; local = null; }
        if (client != null) { LanRelay.TcpConn c = client; client = null; c.close(); }
        role = "";
        ui.post(() -> { if (disc == null) lock(false); });
    }

    private void announce(String name, String map, int port) {
        String n = name == null || name.trim().isEmpty() ? "Climbway" : name.trim();
        if (n.getBytes(StandardCharsets.UTF_8).length > 60) n = n.substring(0, 20);
        final NsdServiceInfo si = new NsdServiceInfo();
        si.setServiceName(n);
        si.setServiceType(TYPE);
        si.setPort(port);
        try {
            si.setAttribute("map", map == null ? "" : map);
            si.setAttribute("v", String.valueOf(LanRelay.PROTO));
        } catch (IllegalArgumentException ignored) { }
        final String asked = n;
        ui.post(() -> {
            NsdManager.RegistrationListener l = new NsdManager.RegistrationListener() {
                @Override public void onServiceRegistered(NsdServiceInfo info) { ownService = info.getServiceName(); }
                @Override public void onRegistrationFailed(NsdServiceInfo info, int code) { /* players can still type the address */ }
                @Override public void onServiceUnregistered(NsdServiceInfo info) { }
                @Override public void onUnregistrationFailed(NsdServiceInfo info, int code) { }
            };
            ownService = asked;
            reg = l;
            try { nsd.registerService(si, NsdManager.PROTOCOL_DNS_SD, l); } catch (Exception ignored) { reg = null; }
        });
    }

    // ------------------------------------------------------------------ rooms nearby (UI thread)

    private void startDiscovery() {
        if (disc != null) { emitRooms(); return; }
        lock(true);
        rooms.clear();
        disc = new NsdManager.DiscoveryListener() {
            @Override public void onStartDiscoveryFailed(String type, int code) { ui.post(() -> { disc = null; emitErr("discover"); }); }
            @Override public void onStopDiscoveryFailed(String type, int code) { }
            @Override public void onDiscoveryStarted(String type) { }
            @Override public void onDiscoveryStopped(String type) { }
            @Override public void onServiceFound(NsdServiceInfo info) {
                ui.post(() -> {
                    if (disc == null) return;
                    toResolve.add(info);
                    resolveNext();
                });
            }
            @Override public void onServiceLost(NsdServiceInfo info) {
                ui.post(() -> { if (rooms.remove(info.getServiceName()) != null) emitRooms(); });
            }
        };
        try { nsd.discoverServices(TYPE, NsdManager.PROTOCOL_DNS_SD, disc); }
        catch (Exception e) { disc = null; emitErr("discover"); }
    }

    private void stopDiscovery() {
        if (disc != null) {
            try { nsd.stopServiceDiscovery(disc); } catch (Exception ignored) { }
            disc = null;
        }
        toResolve.clear();
        rooms.clear();
        if (!"host".equals(role)) lock(false);
    }

    // one at a time: older Android versions refuse a second resolve while one runs
    @SuppressWarnings("deprecation")
    private void resolveNext() {
        if (resolving || disc == null) return;
        final NsdServiceInfo info = toResolve.poll();
        if (info == null) return;
        resolving = true;
        try {
            nsd.resolveService(info, new NsdManager.ResolveListener() {
                @Override public void onResolveFailed(NsdServiceInfo i, int code) {
                    ui.post(() -> { resolving = false; resolveNext(); });
                }
                @Override public void onServiceResolved(NsdServiceInfo i) {
                    ui.post(() -> {
                        resolving = false;
                        found(i);
                        resolveNext();
                    });
                }
            });
        } catch (Exception e) {
            resolving = false;
        }
    }

    @SuppressWarnings("deprecation")
    private void found(NsdServiceInfo i) {
        if (disc == null) return;
        InetAddress a = null;
        if (Build.VERSION.SDK_INT >= 34) {
            for (InetAddress x : i.getHostAddresses()) if (x instanceof Inet4Address) { a = x; break; }
            if (a == null && !i.getHostAddresses().isEmpty()) a = i.getHostAddresses().get(0);
        } else a = i.getHost();
        if (a == null) return;
        String name = i.getServiceName();
        if ("host".equals(role) && name.equals(ownService)) return;   // our own room
        try {
            JSONObject r = new JSONObject();
            r.put("name", name);
            r.put("ip", a.getHostAddress());
            r.put("port", i.getPort());
            Map<String, byte[]> at = i.getAttributes();
            byte[] m = at != null ? at.get("map") : null;
            r.put("map", m != null ? new String(m, StandardCharsets.UTF_8) : "");
            byte[] v = at != null ? at.get("v") : null;
            r.put("v", v != null ? new String(v, StandardCharsets.UTF_8) : "");
            rooms.put(name, r);
            emitRooms();
        } catch (JSONException ignored) { }
    }

    private void emitRooms() {
        JSONArray a = new JSONArray();
        for (JSONObject r : rooms.values()) a.put(r);
        emit("{\"e\":\"rooms\",\"list\":" + a + "}");
    }

    // ------------------------------------------------------------------ helpers

    /** mDNS needs multicast packets, which some phones drop unless asked for */
    private void lock(boolean on) {
        try {
            if (on) {
                if (mlock == null) {
                    WifiManager wm = (WifiManager) act.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                    if (wm == null) return;
                    mlock = wm.createMulticastLock("climbway");
                    mlock.setReferenceCounted(false);
                }
                if (!mlock.isHeld()) mlock.acquire();
            } else if (mlock != null && mlock.isHeld()) mlock.release();
        } catch (Exception ignored) { }
    }

    /** the phone's IPv4 address on the Wi-Fi (or on its own hotspot) */
    static String localIp() {
        try {
            String best = "";
            int bestRank = 99;
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String n = ni.getName();
                int rank = n.startsWith("wlan") ? 0 : n.startsWith("swlan") || n.startsWith("ap") ? 1 : n.startsWith("eth") ? 2 : 9;
                if (rank >= 9) continue;   // (mobile data cannot reach the phones around you)
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress() && a.isSiteLocalAddress() && rank < bestRank) {
                        best = a.getHostAddress();
                        bestRank = rank;
                    }
                }
            }
            return best;
        } catch (Exception e) {
            return "";
        }
    }

    /** a message from the room (always a JSON object: checked before it reaches the page) */
    private void deliver(String line) {
        try {
            JSONObject m = new JSONObject(line);
            String s = m.toString();
            synchronized (pending) {
                pending.add(s);
                if (flushQueued) return;
                flushQueued = true;
            }
            ui.postDelayed(this::flush, 8);
        } catch (JSONException ignored) { }
    }

    private void flush() {
        StringBuilder b = new StringBuilder("{\"e\":\"msgs\",\"list\":[");
        synchronized (pending) {
            for (int i = 0; i < pending.size(); i++) { if (i > 0) b.append(','); b.append(pending.get(i)); }
            pending.clear();
            flushQueued = false;
        }
        b.append("]}");
        call(b.toString());
    }

    private void emit(String ev) {
        // (in order with the messages: what is waiting goes first)
        ui.post(() -> { flush(); call(ev); });
    }

    private void emitErr(String code) { emit("{\"e\":\"err\",\"code\":\"" + code + "\"}"); }

    private void call(String ev) {
        if (ev.endsWith("\"list\":[]}") && ev.startsWith("{\"e\":\"msgs\"")) return;
        web.evaluateJavascript("window.__lan&&window.__lan(" + ev + ")", null);
    }
}
