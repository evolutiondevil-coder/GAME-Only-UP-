package com.neonspire.game;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.Reader;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

/**
 * The relay of a Wi-Fi room, run by the phone that hosts it.
 *
 * The same room rules as src/mp/net/room.js (the online server and the tests
 * use that one): seats, the host, the host's room state for late arrivals,
 * the relay's clock, and every other message passed on to the others with
 * "from" added. Players on other phones connect over TCP, one JSON message
 * per line; the host's own game is an in-process connection (see local()).
 *
 * No Android classes here (only org.json): test/lanrelay runs it on a plain JVM.
 */
final class LanRelay {
    static final int PROTO = 11;   // the same as PROTO in src/mp/net/room.js
    static final int MAX = 4;
    static final long GRACE_MS = 20000;
    static final int MAX_LINE = 2 * 1024 * 1024;   // a shared ghost can be large
    static final int READ_TIMEOUT_MS = 25000;      // players ping every few seconds

    /** a player's connection: send must never block */
    interface Conn {
        void send(String line);
        void close();
    }

    /** where the host's own game gets its messages */
    interface Sink { void deliver(String line); }

    private static final class Seat {
        int id;
        String tok = "", name = "", hero = "";
        Conn conn;
        long awayAt;
    }

    private final ServerSocket server;
    private final Map<Integer, Seat> seats = new LinkedHashMap<>();
    private final Map<Conn, Seat> seatOf = new HashMap<>();
    private final ArrayList<TcpConn> tcp = new ArrayList<>();
    private int host = 0, nextId = 1;
    private JSONObject state = null;
    private volatile boolean running = true;

    LanRelay(int port) throws IOException {
        server = new ServerSocket();
        server.setReuseAddress(true);
        server.bind(new InetSocketAddress(port));
        Thread a = new Thread(this::acceptLoop, "lan-accept");
        a.setDaemon(true);
        a.start();
        Thread t = new Thread(() -> {
            while (running) {
                try { Thread.sleep(1000); } catch (InterruptedException e) { return; }
                tick();
            }
        }, "lan-tick");
        t.setDaemon(true);
        t.start();
    }

    int port() { return server.getLocalPort(); }

    /** the host's own game: a connection that lives inside the app */
    Conn local(Sink sink) {
        return new Conn() {
            @Override public void send(String line) { sink.deliver(line); }
            @Override public void close() { /* the host's own seat is closed with the relay */ }
        };
    }

    void stop() {
        running = false;
        try { server.close(); } catch (IOException ignored) { }
        ArrayList<TcpConn> all;
        synchronized (this) { all = new ArrayList<>(tcp); tcp.clear(); seats.clear(); seatOf.clear(); }
        for (TcpConn c : all) c.abort();
    }

    // ------------------------------------------------------------------ the room rules

    /** a message from a player (one line of JSON) */
    synchronized void message(Conn c, String line) {
        JSONObject m;
        try { m = new JSONObject(line); } catch (JSONException e) { return; }
        String t = m.optString("t", "");
        if (t.isEmpty() || !(m.opt("t") instanceof String)) return;
        if (t.equals("hello")) { hello(c, m); return; }
        Seat seat = seatOf.get(c);
        if (seat == null || seat.conn != c) return;
        try {
            switch (t) {
                case "ping": {
                    JSONObject p = new JSONObject();
                    p.put("t", "pong");
                    p.put("c", m.opt("c"));
                    p.put("s", now());
                    c.send(p.toString());
                    return;
                }
                case "bye":
                    free(seat);
                    seatOf.remove(c);
                    c.close();
                    return;
                case "room": {
                    if (seat.id != host) return;
                    m.remove("from");
                    m.remove("to");
                    state = new JSONObject(m.toString());
                    m.put("from", seat.id);
                    others(seat, m.toString());
                    return;
                }
                case "welcome": case "join": case "away": case "leave": case "host": case "pong": case "full": case "old": case "taken": case "none":
                    return;   // the relay's own words: never from a player
                default: {
                    m.put("from", seat.id);
                    Object to = m.opt("to");
                    if (to instanceof Integer || to instanceof Long) {
                        m.remove("to");
                        Seat s = seats.get(((Number) to).intValue());
                        if (s != null && s.conn != null) s.conn.send(m.toString());
                    } else others(seat, m.toString());
                }
            }
        } catch (JSONException ignored) { }
    }

    private void hello(Conn c, JSONObject m) {
        try {
            if (m.optInt("v", -1) != PROTO || !(m.opt("v") instanceof Integer)) {
                JSONObject o = new JSONObject();
                o.put("t", "old");
                o.put("v", PROTO);
                c.send(o.toString());
                c.close();
                return;
            }
            String tok = str(m.opt("tok"), 40);
            Seat seat = null;
            if (!tok.isEmpty()) for (Seat s : seats.values()) if (s.tok.equals(tok)) { seat = s; break; }
            if (seat == null) {
                // (a new room never lands in someone else's, a wrong number finds nobody)
                String want = m.optString("want", "");
                if (want.equals("new") && !seats.isEmpty()) { c.send("{\"t\":\"taken\"}"); c.close(); return; }
                if (want.equals("join") && seats.isEmpty()) { c.send("{\"t\":\"none\"}"); c.close(); return; }
                if (seats.size() >= MAX) {
                    c.send("{\"t\":\"full\"}");
                    c.close();
                    return;
                }
                seat = new Seat();
                seat.id = nextId++;
                seat.tok = tok;
                seats.put(seat.id, seat);
                if (host == 0) host = seat.id;
            }
            // the same player again (a reload, or a new connection after a drop)
            if (seat.conn != null && seat.conn != c) {
                Conn old = seat.conn;
                seatOf.remove(old);
                old.close();
            }
            Seat had = seatOf.get(c);
            if (had != null && had != seat) free(had);
            seat.conn = c;
            seat.awayAt = 0;
            String name = str(m.opt("name"), 16);
            seat.name = name.isEmpty() ? "Player " + seat.id : name;
            seat.hero = str(m.opt("hero"), 12);
            seatOf.put(c, seat);
            JSONObject w = new JSONObject();
            w.put("t", "welcome");
            w.put("id", seat.id);
            w.put("host", host);
            w.put("players", list());
            w.put("room", state != null ? state : JSONObject.NULL);
            w.put("s", now());
            c.send(w.toString());
            JSONObject j = new JSONObject();
            j.put("t", "join");
            j.put("p", info(seat));
            others(seat, j.toString());
        } catch (JSONException ignored) { }
    }

    /** the connection is gone (the seat waits for the player to come back) */
    synchronized void closed(Conn c) {
        if (c instanceof TcpConn) tcp.remove(c);
        Seat seat = seatOf.remove(c);
        if (seat == null || seat.conn != c) return;
        seat.conn = null;
        seat.awayAt = now();
        others(seat, "{\"t\":\"away\",\"id\":" + seat.id + "}");
    }

    synchronized void tick() {
        long now = now();
        for (Seat s : new ArrayList<>(seats.values())) if (s.conn == null && now - s.awayAt > GRACE_MS) free(s);
    }

    private void free(Seat seat) {
        if (seats.remove(seat.id) == null) return;
        others(seat, "{\"t\":\"leave\",\"id\":" + seat.id + "}");
        if (seat.id == host) {
            int next = 0;
            for (Seat s : seats.values()) if (s.conn != null && (next == 0 || s.id < next)) next = s.id;
            if (next == 0) for (Seat s : seats.values()) if (next == 0 || s.id < next) next = s.id;
            host = next;
            if (next != 0) others(null, "{\"t\":\"host\",\"id\":" + next + "}");
        }
        if (seats.isEmpty()) { state = null; host = 0; }
    }

    private JSONObject info(Seat s) throws JSONException {
        JSONObject p = new JSONObject();
        p.put("id", s.id);
        p.put("name", s.name);
        p.put("hero", s.hero);
        p.put("on", s.conn != null);
        return p;
    }

    private JSONArray list() throws JSONException {
        JSONArray a = new JSONArray();
        for (Seat s : seats.values()) a.put(info(s));
        return a;
    }

    private void others(Seat from, String line) {
        for (Seat s : seats.values()) if (s != from && s.conn != null) s.conn.send(line);
    }

    private static String str(Object v, int n) {
        if (!(v instanceof String)) return "";
        String s = (String) v;
        return s.length() > n ? s.substring(0, n) : s;
    }

    private static long now() { return System.currentTimeMillis(); }

    // ------------------------------------------------------------------ TCP players

    private void acceptLoop() {
        while (running) {
            Socket s;
            try { s = server.accept(); } catch (IOException e) { return; }
            try {
                s.setTcpNoDelay(true);
                s.setSoTimeout(READ_TIMEOUT_MS);
                TcpConn c = new TcpConn(s, this::message, this::closed);
                synchronized (this) {
                    if (!running) { c.close(); return; }
                    tcp.add(c);
                }
                c.start();
            } catch (IOException e) {
                try { s.close(); } catch (IOException ignored) { }
            }
        }
    }

    interface OnLine { void line(Conn c, String line); }
    interface OnClose { void closed(Conn c); }

    /**
     * One JSON message per line over a socket: a reader thread, and a writer
     * thread with a queue so that sending never blocks the room.
     * (Also the client side of a player who joins a room.)
     */
    static final class TcpConn implements Conn {
        private final Socket sock;
        private final OnLine onLine;
        private final OnClose onClose;
        private final LinkedBlockingQueue<String> out = new LinkedBlockingQueue<>();
        private volatile boolean open = true;
        private static final String END = "\u0000end";

        TcpConn(Socket sock, OnLine onLine, OnClose onClose) {
            this.sock = sock;
            this.onLine = onLine;
            this.onClose = onClose;
        }

        void start() {
            Thread r = new Thread(this::readLoop, "lan-read");
            r.setDaemon(true);
            r.start();
            Thread w = new Thread(this::writeLoop, "lan-write");
            w.setDaemon(true);
            w.start();
        }

        @Override public void send(String line) {
            if (!open) return;
            if (out.size() > 600) { abort(); return; }   // a player who stopped reading
            out.offer(line);
        }

        /** closes once what was sent before is written (a last "full" still arrives) */
        @Override public void close() {
            if (!open) return;
            open = false;
            out.offer(END);
            // (a writer stuck on a player who does not read: cut it off)
            Thread t = new Thread(() -> {
                try { Thread.sleep(2000); } catch (InterruptedException ignored) { }
                abort();
            }, "lan-close");
            t.setDaemon(true);
            t.start();
        }

        void abort() {
            open = false;
            out.offer(END);
            try { sock.close(); } catch (IOException ignored) { }
        }

        private void readLoop() {
            try {
                Reader in = new InputStreamReader(sock.getInputStream(), StandardCharsets.UTF_8);
                StringBuilder b = new StringBuilder();
                char[] buf = new char[8192];
                int n;
                // (reads on after close() until the writer has sent the rest and closed the socket)
                while ((n = in.read(buf)) >= 0) {
                    for (int i = 0; i < n; i++) {
                        char ch = buf[i];
                        if (ch == '\n') {
                            if (b.length() > 0 && open) onLine.line(this, b.toString());
                            b.setLength(0);
                        } else if (ch != '\r') {
                            if (b.length() >= MAX_LINE) throw new IOException("line too long");
                            b.append(ch);
                        }
                    }
                }
            } catch (SocketTimeoutException e) {
                // nothing heard for a long time: the player is gone
            } catch (IOException ignored) {
            } finally {
                abort();
                onClose.closed(this);
            }
        }

        private void writeLoop() {
            try {
                OutputStream os = sock.getOutputStream();
                while (true) {
                    String line = out.poll(30, TimeUnit.SECONDS);
                    if (line == null) { if (!open) { abort(); return; } continue; }
                    if (line == END) { abort(); return; }
                    os.write((line + "\n").getBytes(StandardCharsets.UTF_8));
                    os.flush();
                }
            } catch (IOException | InterruptedException e) {
                abort();
            }
        }
    }
}
