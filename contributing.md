# Contribution Guidelines

Thanks for helping keep this list alive — literally.

## Proposing a server

Open a pull request that adds one line to the right section of the readme, in this exact format:

```
- [Name](https://github.com/owner/repo) - What the server does, ending in a dot.
```

Link to the project's own repository. Keep the description short, factual, and free of superlatives — say what the server does or connects to, not how great it is.

## Acceptance criteria

- **It answers a live MCP connection.** Every listed server is checked daily against a real Model Context Protocol handshake. A server that cannot answer one will not be added.
- **The repository is open, maintained, and not archived.**
- **The description is honest.** One line, objective, grounded in what the project actually does.
- **It earns its spot.** This is a curation of the most useful servers per section, not a catalog of everything that exists.

## Removal

Entries that fail the daily live check are removed. If your server was removed because it stopped answering, fix it and open a pull request to re-add it.

## Full snapshot

The complete, machine-generated daily snapshot of live-checked servers lives in [data/live-index.md](data/live-index.md) — the readme itself stays hand-curated.
