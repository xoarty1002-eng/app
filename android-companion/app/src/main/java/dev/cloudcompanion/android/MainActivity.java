package dev.cloudcompanion.android;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

import org.json.JSONException;

import java.io.IOException;
import java.security.GeneralSecurityException;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final int COLOR_INK = Color.rgb(31, 35, 40);
    private static final int COLOR_MUTED = Color.rgb(89, 99, 110);
    private static final int COLOR_ACCENT = Color.rgb(9, 105, 218);

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final GitHubApi api = new GitHubApi();
    private SecureTokenStore tokenStore;
    private EditText tokenInput;
    private LinearLayout codespaceList;
    private TextView statusView;
    private Button connectButton;
    private String activeToken;
    private int requestGeneration;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        tokenStore = new SecureTokenStore(this);
        buildScreen();
        loadSavedToken();
    }

    @Override
    protected void onDestroy() {
        executor.shutdownNow();
        super.onDestroy();
    }

    private void buildScreen() {
        ScrollView scrollView = new ScrollView(this);
        scrollView.setFillViewport(true);
        scrollView.setBackgroundColor(Color.rgb(246, 248, 250));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setPadding(dp(22), dp(28), dp(22), dp(28));
        scrollView.addView(content);

        TextView title = text("Cloud Dev Companion", 26, COLOR_INK, true);
        content.addView(title);
        TextView beta = text("ANDROID BETA 0.1.0", 12, COLOR_ACCENT, true);
        beta.setPadding(0, dp(5), 0, dp(14));
        content.addView(beta);
        content.addView(text(
                "A small, independent companion for viewing your GitHub Codespaces and opening them in your browser.",
                16, COLOR_MUTED, false));

        TextView tokenLabel = text("GitHub personal access token (classic)", 15, COLOR_INK, true);
        tokenLabel.setPadding(0, dp(24), 0, dp(8));
        content.addView(tokenLabel);
        tokenInput = new EditText(this);
        tokenInput.setSingleLine(true);
        tokenInput.setHint("ghp_…");
        tokenInput.setInputType(129);
        tokenInput.setTextColor(COLOR_INK);
        tokenInput.setBackgroundColor(Color.WHITE);
        content.addView(tokenInput, matchWrap());

        connectButton = button("Connect to GitHub");
        connectButton.setOnClickListener(view -> connect());
        content.addView(connectButton, matchWrap());

        statusView = text("Your token stays encrypted on this device.", 14, COLOR_MUTED, false);
        statusView.setPadding(0, dp(12), 0, dp(16));
        content.addView(statusView);

        LinearLayout sessionActions = new LinearLayout(this);
        sessionActions.setOrientation(LinearLayout.HORIZONTAL);
        Button refreshButton = button("Refresh");
        refreshButton.setOnClickListener(view -> refreshCodespaces());
        Button disconnectButton = button("Disconnect");
        disconnectButton.setOnClickListener(view -> disconnect());
        sessionActions.addView(refreshButton, new LinearLayout.LayoutParams(0, dp(48), 1));
        LinearLayout.LayoutParams disconnectParams = new LinearLayout.LayoutParams(0, dp(48), 1);
        disconnectParams.setMargins(dp(10), 0, 0, 0);
        sessionActions.addView(disconnectButton, disconnectParams);
        content.addView(sessionActions);

        TextView section = text("Your Codespaces", 20, COLOR_INK, true);
        section.setPadding(0, dp(28), 0, dp(10));
        content.addView(section);
        codespaceList = new LinearLayout(this);
        codespaceList.setOrientation(LinearLayout.VERTICAL);
        content.addView(codespaceList);

        TextView privacy = text(
                "This unofficial beta talks directly to api.github.com. It has no companion server, analytics, or token collection.",
                12, COLOR_MUTED, false);
        privacy.setPadding(0, dp(28), 0, 0);
        content.addView(privacy);
        setContentView(scrollView);
    }

    private void loadSavedToken() {
        try {
            String savedToken = tokenStore.read();
            if (savedToken != null) {
                tokenInput.setText("");
                loadCodespaces(savedToken, false);
            }
        } catch (GeneralSecurityException exception) {
            statusView.setText("Could not decrypt the saved token. Disconnect and connect again.");
            tokenStore.clear();
        }
    }

    private void connect() {
        String token = tokenInput.getText().toString().trim();
        if (token.isEmpty()) {
            statusView.setText("Enter a token with the codespace scope to connect.");
            return;
        }
        tokenInput.setText("");
        tokenStore.clear();
        activeToken = null;
        loadCodespaces(token, true);
    }

    private void refreshCodespaces() {
        if (activeToken == null) {
            statusView.setText("Connect with a GitHub token before refreshing.");
            return;
        }
        loadCodespaces(activeToken, false);
    }

    private void loadCodespaces(String token, boolean saveToken) {
        final int generation = ++requestGeneration;
        setLoading(true);
        statusView.setText("Contacting GitHub…");
        executor.execute(() -> {
            try {
                List<Codespace> codespaces = api.listCodespaces(token);
                mainHandler.post(() -> {
                    if (generation != requestGeneration || isFinishing()) {
                        return;
                    }
                    try {
                        if (saveToken) {
                            tokenStore.save(token);
                        }
                    } catch (GeneralSecurityException exception) {
                        setLoading(false);
                        statusView.setText("Could not securely save the token: " + exception.getMessage());
                        return;
                    }
                    activeToken = token;
                    setLoading(false);
                    statusView.setText(codespaces.isEmpty()
                            ? "Connected. No Codespaces were found for this account."
                            : "Connected. Found " + codespaces.size() + " Codespace(s).");
                    showCodespaces(codespaces);
                });
            } catch (IOException | JSONException exception) {
                mainHandler.post(() -> {
                    if (generation != requestGeneration || isFinishing()) {
                        return;
                    }
                    setLoading(false);
                    statusView.setText("Could not load Codespaces: " + exception.getMessage());
                });
            }
        });
    }

    private void showCodespaces(List<Codespace> codespaces) {
        codespaceList.removeAllViews();
        for (Codespace codespace : codespaces) {
            LinearLayout card = new LinearLayout(this);
            card.setOrientation(LinearLayout.VERTICAL);
            card.setPadding(dp(16), dp(12), dp(16), dp(12));
            card.setBackgroundColor(Color.WHITE);
            LinearLayout.LayoutParams cardParams = matchWrap();
            cardParams.setMargins(0, 0, 0, dp(10));
            codespaceList.addView(card, cardParams);

            card.addView(text(codespace.name, 17, COLOR_INK, true));
            card.addView(text(codespace.repository + " · " + codespace.state,
                    13, COLOR_MUTED, false));
            Button open = button("Open in browser");
            open.setOnClickListener(view -> openCodespace(codespace));
            card.addView(open, matchWrap());
        }
    }

    private void openCodespace(Codespace codespace) {
        String url = codespace.webUrl;
        if (url.isEmpty()) {
            url = "https://github.com/codespaces/" + Uri.encode(codespace.name);
        }
        Uri uri = Uri.parse(url);
        if (!"https".equals(uri.getScheme()) || !"github.com".equals(uri.getHost())) {
            statusView.setText("GitHub returned an unexpected Codespace link.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_VIEW, uri);
        if (intent.resolveActivity(getPackageManager()) == null) {
            statusView.setText("No browser is available to open this Codespace.");
            return;
        }
        startActivity(intent);
    }

    private void disconnect() {
        requestGeneration++;
        tokenStore.clear();
        activeToken = null;
        setLoading(false);
        codespaceList.removeAllViews();
        statusView.setText("Disconnected. The saved token was removed.");
    }

    private void setLoading(boolean loading) {
        connectButton.setEnabled(!loading);
        connectButton.setText(loading ? "Connecting…" : "Connect to GitHub");
    }

    private TextView text(String value, int sizeSp, int color, boolean bold) {
        TextView text = new TextView(this);
        text.setText(value);
        text.setTextSize(sizeSp);
        text.setTextColor(color);
        if (bold) {
            text.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        }
        return text;
    }

    private Button button(String label) {
        Button button = new Button(this);
        button.setText(label);
        button.setTextColor(COLOR_ACCENT);
        button.setGravity(Gravity.CENTER);
        return button;
    }

    private LinearLayout.LayoutParams matchWrap() {
        return new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
    }

    private int dp(int value) {
        return (int) (value * getResources().getDisplayMetrics().density + 0.5f);
    }
}
