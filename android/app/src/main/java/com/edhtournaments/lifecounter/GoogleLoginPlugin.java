package com.edhtournaments.lifecounter;

import android.os.CancellationSignal;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.credentials.exceptions.NoCredentialException;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

/** Abre el selector de cuentas de Google del teléfono y devuelve el token (src/lib/google.ts). */
@CapacitorPlugin(name = "GoogleLogin")
public class GoogleLoginPlugin extends Plugin {

    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = call.getString("clientId");
        String nonce = call.getString("nonce");
        if (clientId == null || nonce == null) {
            call.reject("Faltan datos", "FAILED");
            return;
        }
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(
                new GetSignInWithGoogleOption.Builder(clientId).setNonce(nonce).build()
            )
            .build();
        CredentialManager.create(getContext()).getCredentialAsync(
            getActivity(),
            request,
            new CancellationSignal(),
            ContextCompat.getMainExecutor(getContext()),
            new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse response) {
                    deliver(call, response.getCredential());
                }

                @Override
                public void onError(@NonNull GetCredentialException error) {
                    call.reject(String.valueOf(error.getMessage()), codeOf(error), error);
                }
            }
        );
    }

    private static void deliver(PluginCall call, Credential credential) {
        boolean isGoogle =
            credential instanceof CustomCredential &&
            GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType());
        if (!isGoogle) {
            call.reject("Credencial desconocida", "FAILED");
            return;
        }
        try {
            JSObject result = new JSObject();
            result.put("idToken", GoogleIdTokenCredential.createFrom(credential.getData()).getIdToken());
            call.resolve(result);
        } catch (Exception error) {
            call.reject("No se pudo leer la cuenta", "FAILED", error);
        }
    }

    /** Google también avisa como «cancelado» [16] cuando la app no está registrada: eso es un fallo. */
    private static String codeOf(GetCredentialException error) {
        String message = String.valueOf(error.getMessage());
        if (error instanceof GetCredentialCancellationException && !message.contains("[16]")) {
            return "CANCELLED";
        }
        return error instanceof NoCredentialException ? "NO_ACCOUNT" : "FAILED";
    }
}
