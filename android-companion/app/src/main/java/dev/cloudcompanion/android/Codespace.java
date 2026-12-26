package dev.cloudcompanion.android;

final class Codespace {
    final String name;
    final String repository;
    final String state;
    final String webUrl;

    Codespace(String name, String repository, String state, String webUrl) {
        this.name = name;
        this.repository = repository;
        this.state = state;
        this.webUrl = webUrl;
    }
}
