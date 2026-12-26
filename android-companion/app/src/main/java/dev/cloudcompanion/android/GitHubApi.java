package dev.cloudcompanion.android;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

final class GitHubApi {
    private static final String CODESPACES_URL =
            "https://api.github.com/user/codespaces?per_page=100";

    List<Codespace> listCodespaces(String token) throws IOException, JSONException {
        HttpURLConnection connection = (HttpURLConnection) new URL(CODESPACES_URL).openConnection();
        connection.setRequestMethod("GET");
        connection.setConnectTimeout(15000);
        connection.setReadTimeout(15000);
        connection.setInstanceFollowRedirects(false);
        connection.setRequestProperty("Accept", "application/vnd.github+json");
        connection.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
        connection.setRequestProperty("Authorization", "Bearer " + token);

        try {
            int status = connection.getResponseCode();
            InputStream responseStream = status >= 200 && status < 300
                    ? connection.getInputStream()
                    : connection.getErrorStream();
            String response = readResponse(responseStream);
            if (status < 200 || status >= 300) {
                String message = "GitHub API returned HTTP " + status;
                try {
                    message += ": " + new JSONObject(response).optString("message", "Request failed");
                } catch (JSONException ignored) {
                    message += ". Check your token and its codespace scope.";
                }
                throw new IOException(message);
            }

            return parseCodespaces(response);
        } finally {
            connection.disconnect();
        }
    }

    static List<Codespace> parseCodespaces(String response) throws JSONException {
        JSONArray codespaces = new JSONObject(response).getJSONArray("codespaces");
        List<Codespace> result = new ArrayList<>();
        for (int i = 0; i < codespaces.length(); i++) {
            JSONObject entry = codespaces.getJSONObject(i);
            JSONObject repository = entry.getJSONObject("repository");
            result.add(new Codespace(
                    entry.optString("display_name", entry.optString("name", "Codespace")),
                    repository.optString("full_name", "Repository unavailable"),
                    entry.optString("state", "unknown"),
                    entry.optString("web_url", "")
            ));
        }
        return result;
    }

    private static String readResponse(InputStream stream) throws IOException {
        if (stream == null) {
            return "";
        }
        try (BufferedReader reader = new BufferedReader(
                new InputStreamReader(stream, StandardCharsets.UTF_8))) {
            StringBuilder response = new StringBuilder();
            String line;
            while ((line = reader.readLine()) != null) {
                response.append(line);
            }
            return response.toString();
        }
    }
}
