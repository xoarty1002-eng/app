package dev.cloudcompanion.android;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class SecureTokenStore {
    private static final String KEY_ALIAS = "cloud-dev-companion-token";
    private static final String PREFERENCES = "secure_settings";
    private static final String TOKEN_KEY = "github_token";
    private static final int GCM_TAG_BITS = 128;

    private final SharedPreferences preferences;

    SecureTokenStore(Context context) {
        preferences = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
    }

    void save(String token) throws GeneralSecurityException {
        byte[] plaintext = token.getBytes(StandardCharsets.UTF_8);
        try {
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getOrCreateKey());
            byte[] encrypted = cipher.doFinal(plaintext);
            byte[] iv = cipher.getIV();
            byte[] payload = new byte[iv.length + encrypted.length];
            System.arraycopy(iv, 0, payload, 0, iv.length);
            System.arraycopy(encrypted, 0, payload, iv.length, encrypted.length);
            if (!preferences.edit().putString(
                    TOKEN_KEY, Base64.encodeToString(payload, Base64.NO_WRAP)).commit()) {
                throw new GeneralSecurityException("Could not save the encrypted token.");
            }
        } finally {
            Arrays.fill(plaintext, (byte) 0);
        }
    }

    String read() throws GeneralSecurityException {
        String encoded = preferences.getString(TOKEN_KEY, null);
        if (encoded == null) {
            return null;
        }
        byte[] payload;
        try {
            payload = Base64.decode(encoded, Base64.NO_WRAP);
        } catch (IllegalArgumentException exception) {
            throw new GeneralSecurityException("The saved token is corrupted.", exception);
        }
        if (payload.length <= 12) {
            throw new GeneralSecurityException("The saved token is corrupted.");
        }
        byte[] iv = Arrays.copyOfRange(payload, 0, 12);
        byte[] ciphertext = Arrays.copyOfRange(payload, 12, payload.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, getOrCreateKey(), new GCMParameterSpec(GCM_TAG_BITS, iv));
        byte[] plaintext = cipher.doFinal(ciphertext);
        try {
            return new String(plaintext, StandardCharsets.UTF_8);
        } finally {
            Arrays.fill(plaintext, (byte) 0);
            Arrays.fill(payload, (byte) 0);
            Arrays.fill(ciphertext, (byte) 0);
        }
    }

    void clear() {
        preferences.edit().remove(TOKEN_KEY).apply();
    }

    private static SecretKey getOrCreateKey() throws GeneralSecurityException {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        try {
            keyStore.load(null);
            if (keyStore.containsAlias(KEY_ALIAS)) {
                return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
            }
            KeyGenerator generator = KeyGenerator.getInstance(
                    KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build());
            return generator.generateKey();
        } catch (Exception exception) {
            if (exception instanceof GeneralSecurityException) {
                throw (GeneralSecurityException) exception;
            }
            throw new GeneralSecurityException("Could not access Android Keystore.", exception);
        }
    }
}
