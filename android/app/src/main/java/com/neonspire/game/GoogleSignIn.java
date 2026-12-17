package com.neonspire.game;

import android.app.Activity;
import android.os.CancellationSignal;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;

import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import org.json.JSONObject;

/**
 * Sign in with Google (the phone's own Google accounts, Credential Manager):
 * the game gets a Google ID token for its server, which checks it and keeps
 * only a hash of the account's number. Google does not allow its sign-in
 * page inside a WebView, so it is done here.
 *
 *   AndroidGoogle.signIn(clientId)  ->  window.__googleSignIn('{"idToken": ...}' | '{"error": "cancel" | "none" | "fail"}')
 */
final class GoogleSignIn {
    private final Activity act;
    private final WebView web;
    private CredentialManager cm;
    private volatile boolean busy;

    GoogleSignIn(Activity act, WebView web) {
        this.act = act;
        this.web = web;
    }

    @JavascriptInterface
    public void signIn(String clientId) {
        if (busy) return;
        if (clientId == null || !clientId.endsWith(".apps.googleusercontent.com")) { reply("fail", "client"); return; }
        busy = true;
        act.runOnUiThread(() -> {
            try {
                if (cm == null) cm = CredentialManager.create(act);
                GetSignInWithGoogleOption option = new GetSignInWithGoogleOption.Builder(clientId).build();
                GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
                cm.getCredentialAsync(act, request, new CancellationSignal(), act::runOnUiThread,
                        new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                            @Override
                            public void onResult(GetCredentialResponse result) {
                                Credential c = result.getCredential();
                                if (c instanceof CustomCredential
                                        && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                                    try {
                                        String token = GoogleIdTokenCredential.createFrom(c.getData()).getIdToken();
                                        JSONObject o = new JSONObject();
                                        o.put("idToken", token);
                                        send(o);
                                    } catch (Exception e) {
                                        reply("fail", "parse");
                                    }
                                } else {
                                    reply("fail", "type");
                                }
                            }

                            @Override
                            public void onError(GetCredentialException e) {
                                String why = e instanceof GetCredentialCancellationException ? "cancel"
                                        : e instanceof NoCredentialException ? "none" : "fail";
                                reply(why, e.getClass().getSimpleName());
                            }
                        });
            } catch (Exception e) {
                reply("fail", e.getClass().getSimpleName());
            }
        });
    }

    private void reply(String error, String detail) {
        try {
            JSONObject o = new JSONObject();
            o.put("error", error);
            o.put("detail", detail);
            send(o);
        } catch (Exception ignored) { busy = false; }
    }

    private void send(JSONObject o) {
        busy = false;
        String js = "window.__googleSignIn && window.__googleSignIn(" + JSONObject.quote(o.toString()) + ")";
        web.post(() -> web.evaluateJavascript(js, null));
    }
}
