---
name: technical-blog-writer
description: "Write technical blog posts for developers: structure, code examples, audience conventions. Covers post types, code format, explanation depth, developer engagement patterns. Use for: engineering blogs, dev tutorials, technical writing, developer content, documentation posts. Triggers: technical blog, dev blog, engineering blog, technical writing, developer tutorial, tech post, code tutorial, programming blog, developer content, technical article, engineering post, coding tutorial, technical content"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# Technical Blog Writing

Write technical blog posts for developers, with research and visuals from [inference.sh](https://inference.sh) apps.

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put a 2-3 sentence TL;DR at the top. Reach the main point within 2-3 paragraphs.
2. State the assumed audience level at the start.
3. Every code block MUST run. Test each one before publishing. Broken examples destroy trust.
4. Show complete examples. Add the language identifier to fenced blocks. Show the output after the code.
5. Use realistic names (`calculateTotalRevenue`, not `foo`). Include error handling.
6. Pin versions ("Works with Node 20, React 18.2"). Note the date written.
7. Be direct ("Use connection pooling"), not "You might want to consider using...".
8. Give exact numbers ("reduced p99 from 800ms to 90ms"), not "significantly improved performance".
9. Cite sources and benchmarks. Mention alternatives.
10. Use "we" for team decisions.
11. Include a trade-offs section. Omitting it reads as biased marketing.
12. Use a diagram for each architecture. One diagram replaces 500 words.
13. DO NOT use filler or marketing tone. Remove: "In today's fast-paced world of technology...", "As we all know...", "Simply", "just", "easily", "It's easy to...", "Obviously...". DO NOT bury the lede under 3 paragraphs of context.
14. End with 3-5 "Further Reading" links.

## Procedure

1. Log in: `belt login`
2. Research the topic:
   ```bash
   belt app run exa/search --input '{"query": "Node.js REST API best practices 2024 tutorial"}'
   ```
3. Select the post type and its structure (see Reference).
4. Set depth from the audience signal.
5. Write with the post template. Keep the word count for the type.
6. Make the header image:
   ```bash
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:630px;background:linear-gradient(135deg,#0f172a,#1e293b);display:flex;align-items:center;padding:60px;font-family:system-ui;color:white\"><div><p style=\"font-size:18px;color:#38bdf8;font-family:monospace\">// engineering blog</p><h1 style=\"font-size:48px;font-weight:800\">How We Reduced API Latency by 90% with Edge Caching</h1><p style=\"font-size:20px;opacity:0.6\">A deep dive into our CDN architecture</p></div></div>"
   }'
   ```
7. Make diagrams and charts:
   ```bash
   # Architecture diagram
   belt app run infsh/html-to-image --input '{
     "html_content": "<div style=\"width:1200px;height:600px;background:#0f172a;display:flex;gap:40px;align-items:center;justify-content:center;font-family:system-ui;color:white;font-size:18px\"><div style=\"border:2px solid #334155;padding:24px\">React App</div>-&gt;<div style=\"border:2px solid #3b82f6;padding:24px\">CDN Cache</div>-&gt;<div style=\"border:2px solid #334155;padding:24px\">Node.js</div>-&gt;<div style=\"border:2px solid #334155;padding:24px\">PostgreSQL</div></div>"
   }'

   # Benchmark chart
   belt app run infsh/python-executor --input '{
     "code": "import matplotlib\nmatplotlib.use(\"Agg\")\nimport matplotlib.pyplot as plt\n\ntools = [\"Express\", \"Fastify\", \"Hono\", \"Elysia\"]\nrps = [15000, 45000, 62000, 78000]\nfig, ax = plt.subplots(figsize=(12, 6))\nax.barh(tools, rps, color=[\"#64748b\", \"#64748b\", \"#3b82f6\", \"#64748b\"], height=0.5)\nfor i, v in enumerate(rps):\n    ax.text(v + 1000, i, f\"{v:,} req/s\", va=\"center\")\nax.set_xlabel(\"Requests per second\")\nax.set_title(\"HTTP Framework Benchmark (Hello World)\")\nplt.tight_layout()\nplt.savefig(\"benchmark.png\", dpi=150)\nprint(\"Saved\")"
   }'
   ```
8. Publish on your blog. Cross-post with a canonical URL (see Distribution).
9. Optional: post a summary to X:
   ```bash
   belt app run x/post-create --input '{
     "text": "New blog post: How We Reduced API Latency by 90%\n\nShort version:\n- Moved computation to edge\n- Aggressive cache-control headers\n- Removed N+1 queries\n\np99: 800ms -> 90ms.\n\nFull deep dive with code: [link]"
   }'
   ```

## Reference

### Post types

| Type | Purpose | Structure |
|---|---|---|
| Tutorial / how-to | Reader builds something step by step | What we build (screenshot/demo); prerequisites; step 1 setup; step 2 core; more steps; complete code (GitHub link); next steps |
| Deep dive / explainer | One concept, technology or decision in depth | What it is and why care; simple mental model; detailed mechanics; real example; trade-offs and when NOT to use; further reading |
| Postmortem | What failed, why, what was fixed | Summary (impact, duration); timeline; root cause; fix; prevention; lessons |
| Benchmark | Data-based comparison | What and why; methodology (reproducible); results with charts/tables; analysis; recommendation with caveats; raw data |
| Architecture | How a system is built and why | Problem; constraints; options; chosen design (diagram); accepted trade-offs; results and lessons |

Tutorial rules: show the end result first. List prerequisites explicitly. Explain the "why", not only the "how"; such tutorials get shared. Link the complete code repo.

### Depth by audience signal

| Signal | Depth |
|---|---|
| "Getting started with X" | Explain everything, no prior knowledge |
| "Advanced X patterns" | Skip basics, go deep on details |
| "X vs Y" | Assume both are known, focus on differences |
| "How we built X" | Technical audience, skip fundamentals |

Audience statement example:
```
"This post assumes familiarity with Docker and basic Kubernetes concepts.
If you're new to containers, start with [our intro post]."
```

### Code block example

```python
# What this code does (one line)
def calculate_retry_delay(attempt: int, base_delay: float = 1.0) -> float:
    """Exponential backoff with jitter."""
    delay = base_delay * (2 ** attempt)
    jitter = random.uniform(0, delay * 0.1)
    return delay + jitter

# Usage
delay = calculate_retry_delay(attempt=3)  # ~8.0-8.8 seconds
```

### Post template

```markdown
# Title (contains primary keyword, states outcome)
[Hero image or diagram]
**TL;DR:** [2-3 sentence summary with key takeaway]

## The Problem / Why This Matters
## The Solution / How We Did It
### Step 1: [First thing]   (explanation + code + output)
### Step 2: [Second thing]
## Results                  (numbers, benchmarks)
## Trade-offs and Limitations
## Conclusion               (key takeaway + next step)
## Further Reading          (3-5 links)
```

### Word count

| Type | Words | Reason |
|---|---|---|
| Quick tip | 500-800 | One concept, one example |
| Tutorial | 1,500-3,000 | Steps need detail |
| Deep dive | 2,000-4,000 | Full exploration |
| Architecture | 2,000-3,500 | Diagrams carry part of the load |
| Benchmark | 1,500-2,500 | Data and charts carry the load |

### Diagram types

| Content | Diagram |
|---|---|
| Request flow | Sequence diagram |
| System architecture | Box-and-arrow |
| Decision logic | Flowchart |
| Data model | ER diagram |
| Performance comparison | Bar/line chart |
| Before/after | Side-by-side |

### Distribution

| Platform | Format | Method |
|---|---|---|
| Your blog | Full article | Primary; own the content |
| Dev.to | Cross-post, canonical URL to yours | Markdown import |
| Hashnode | Cross-post, canonical URL | Markdown import |
| Hacker News | Link | Show HN for projects, tell HN for stories |
| Reddit (r/programming, r/webdev, etc.) | Link or discussion | Follow subreddit rules |
| Twitter/X | Thread summary + link | twitter-thread-creation skill |
| LinkedIn | Adapted version + link | linkedin-content skill |

## Related skills

```bash
npx skills add spirit-sh/superpowers@seo-brief-writer
npx skills add spirit-sh/superpowers@content-repurposing-guide
npx skills add spirit-sh/superpowers@og-image-generator
```

List all apps: `belt app list`
