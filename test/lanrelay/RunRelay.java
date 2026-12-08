package com.neonspire.game;

/** Runs the Wi-Fi relay on a plain JVM for test/room.mjs (see test/lanrelay.mjs). */
public final class RunRelay {
    public static void main(String[] args) throws Exception {
        LanRelay r = new LanRelay(Integer.parseInt(args[0]));
        System.out.println("ready " + r.port());
        System.out.flush();
        Thread.sleep(Long.MAX_VALUE);
    }
}
