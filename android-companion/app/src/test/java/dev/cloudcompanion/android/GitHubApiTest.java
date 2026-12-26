package dev.cloudcompanion.android;

import org.json.JSONException;
import org.junit.Test;

import java.util.List;

import static org.junit.Assert.assertEquals;

public final class GitHubApiTest {
    @Test
    public void parsesCodespacesAndRepositoryDetails() throws JSONException {
        String response = "{\"codespaces\":[{\"name\":\"bright-space\",\"display_name\":\"Mobile beta\","
                + "\"state\":\"Available\",\"web_url\":\"https://github.com/codespaces/bright-space\","
                + "\"repository\":{\"full_name\":\"octo/example\"}}]}";

        List<Codespace> codespaces = GitHubApi.parseCodespaces(response);

        assertEquals(1, codespaces.size());
        assertEquals("Mobile beta", codespaces.get(0).name);
        assertEquals("octo/example", codespaces.get(0).repository);
        assertEquals("Available", codespaces.get(0).state);
        assertEquals("https://github.com/codespaces/bright-space", codespaces.get(0).webUrl);
    }

    @Test
    public void parsesAnEmptyCodespacesList() throws JSONException {
        assertEquals(0, GitHubApi.parseCodespaces("{\"codespaces\":[]}").size());
    }

    @Test(expected = JSONException.class)
    public void rejectsMalformedApiResponses() throws JSONException {
        GitHubApi.parseCodespaces("{\"message\":\"Not found\"}");
    }
}
