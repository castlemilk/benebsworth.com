# Indexing the knowledge graph

The graph at `/knowledge/` combines published blog posts, Lab entries, ML Systems packets and research packets with public study routes. The index uses the site’s publication rules. Each preview uses existing cover art when available, then the first local image in the document. The reader shows the extracted text, headings and code alongside a link to the full page for diagrams and interactive content.

| Command | When to run it |
| --- | --- |
| `task knowledge:index` | Refresh the search index and previews after editing, publishing or removing content. The regular site build already runs this step. |
| `task knowledge:reindex` | Ask the model to summarize and identify concepts in new or changed documents, then refresh the index. |
| `task knowledge:check` | Verify that generated assets exactly match the current source and enrichment cache. |

Set `KNOWLEDGE_MODEL` and `OPENAI_API_KEY` in `.env` for model enrichment. A Responses-compatible endpoint can use `KNOWLEDGE_OPENAI_BASE_URL` and its own `KNOWLEDGE_API_KEY`. To enrich a single document, pass its graph ID.

```sh
task knowledge:reindex -- --only study:research/kolibri
```

Review and commit changes to `content/knowledge/enrichment.json` to carry model output into offline builds. The cache key includes the source digest, model and prompt version. A failed model run keeps the previous complete public index and preserves successful responses for the next run. A regular build uses only fresh cached responses and falls back to authored descriptions or excerpts. Model links in the graph are marked as model-extracted.

Loom provides the model adapter and document preparation in `loom-core/knowledge-index` and the browser search engine in `loom-core/knowledge`. This checkout pins a Loom package archive in `vendor/` so `npm ci` works without a sibling checkout. When updating it, build and pack Loom, put the new archive under a new filename in `vendor/`, and install it with `npm install ./vendor/<archive>` to refresh the lockfile.

Search ranks titles, tags and concepts, headings, summaries and body text. It matches every query word and completes the last word by prefix. The browser loads the index when the search field is first used and checks the active graph layers before limiting results. The preview JSON and search index are content-addressed under `public/knowledge-data/` and generated for each build.
