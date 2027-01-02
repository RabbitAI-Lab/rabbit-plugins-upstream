---
name: ai-automation-workflow-builder
description: "Build automated AI workflows that combine several apps and services. Patterns: batch processing, scheduled tasks, event-driven pipelines, agent loops. Tools: inference.sh CLI, bash scripting, Python SDK, webhook integration. Use for: content automation, data processing, monitoring, scheduled generation. Triggers: ai automation, workflow automation, batch processing, ai pipeline, automated content, scheduled ai, ai cron, ai batch job, automated generation, ai workflow, content at scale, automation script, ai orchestration"
allowed-tools: Bash(belt *)
---

> Install the belt CLI skill: `npx skills add belt-sh/cli`

# AI Automation Workflows

Script automated AI workflows with the [inference.sh](https://inference.sh) belt CLI.

![AI Automation Workflows](https://cloud.inference.sh/app/files/u/4mg21r6ta37mpaz6ktzwtt8krr/01kg0v0nz7wv0qwqjtq1cam52z.jpeg)

## Requirements

- belt CLI. Install: https://raw.githubusercontent.com/spirit-sh/superpowers/refs/heads/main/cli-install.md
- Logged in: `belt login`.

## Rules

1. Put a delay between API calls (rate limit).
2. Check the exit code of each call.
3. Log each operation.
4. Make scripts safe to run again (idempotent).
5. Send an alert when a job fails.
6. Save intermediate results.
7. Set timeouts.

## Procedure

1. Select a pattern from the table.
2. Write the script from the matching example.
3. Add logging and alerts.
4. If the job repeats, add a cron entry.

Minimal run:
```bash
belt app run pruna/flux-dev --input '{
  "prompt": "Quote background, minimalist design, date: '"$(date +%Y-%m-%d)"'"
}'
```

## Reference

### Patterns
| Pattern | Use when |
|---|---|
| Batch | Same workflow on many items |
| Sequential pipeline | Each step needs the output of the step before |
| Parallel | Independent jobs |
| Conditional | Next step depends on a result |
| Retry with fallback | Calls can fail |

### Batch
```bash
PROMPTS=("Mountain landscape at sunrise" "Ocean waves at sunset" "Forest path in autumn")
for prompt in "${PROMPTS[@]}"; do
  belt app run pruna/flux-dev --input "{\"prompt\": \"$prompt, professional photography, 4K\"}" \
    > "output_${prompt// /_}.json"
  sleep 2  # rate limit
done
```

### Sequential pipeline
```bash
TOPIC="AI in healthcare"
RESEARCH=$(belt app run tavily/search-assistant --input "{\"query\": \"$TOPIC latest developments\"}")
ARTICLE=$(belt app run anthropic/claude-sonnet-5-5 --input "{\"text\": \"Write a 500-word blog post about $TOPIC based on: $RESEARCH\"}")
IMAGE=$(belt app run pruna/flux-dev --input "{\"prompt\": \"Blog header image about $TOPIC, modern\"}")
SOCIAL=$(belt app run anthropic/claude-haiku-5-5 --input "{\"text\": \"Write a 5-tweet Twitter thread summarizing: $ARTICLE\"}")
```

### Parallel
```bash
belt app run pruna/flux-dev --input '{"prompt": "Hero image..."}' > hero.json & PID1=$!
belt app run pruna/flux-dev --input '{"prompt": "Feature image 1..."}' > feature1.json & PID2=$!
wait $PID1 $PID2
```

### Conditional
```bash
ANALYSIS=$(belt app run anthropic/claude-haiku-5-5 --input "{
  \"text\": \"Classify this text as: positive, negative, or neutral. Return only the classification.\n\n$INPUT_TEXT\"
}")
case "$ANALYSIS" in
  *positive*) belt app run pruna/flux-dev --input '{"prompt": "Celebration, success, happy"}' ;;
  *negative*) belt app run anthropic/claude-sonnet-5-5 --input "{\"text\": \"Write a supportive response to: $INPUT_TEXT\"}" ;;
  *) echo "neutral" ;;
esac
```

### Retry with fallback
```bash
generate_with_retry() {
  local prompt="$1" max_attempts=3 attempt=1
  while [ $attempt -le $max_attempts ]; do
    result=$(belt app run pruna/flux-dev --input "{\"prompt\": \"$prompt\"}" 2>&1)
    if [ $? -eq 0 ]; then echo "$result"; return 0; fi
    ((attempt++))
    sleep $((attempt * 2))  # backoff
  done
  belt app run google/gemini-nano-banana-2-1 --input "{\"prompt\": \"$prompt\"}"  # fallback app
}
```

### Schedule (cron)
Edit with `crontab -e`:
```bash
0 9 * * * /path/to/daily_content.sh >> /var/log/ai-automation.log 2>&1    # daily 09:00
0 8 * * 1 /path/to/weekly_report.sh >> /var/log/ai-automation.log 2>&1    # Monday 08:00
0 */6 * * * /path/to/social_content.sh >> /var/log/ai-automation.log 2>&1  # every 6 h
```

Daily job body:
```bash
OUTPUT_DIR="/output/$(date +%Y-%m-%d)"; mkdir -p "$OUTPUT_DIR"
belt app run pruna/flux-dev --input '{"prompt": "Motivational quote background, minimalist"}' > "$OUTPUT_DIR/quote_image.json"
belt app run anthropic/claude-haiku-5-5 --input '{"text": "Give one actionable productivity tip. Be concise."}' > "$OUTPUT_DIR/daily_tip.json"
# optional: belt app run x/post-create --input "{...}"
```

### Logging and alerts
```bash
LOG_FILE="/var/log/ai-workflow-$(date +%Y%m%d).log"
log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"; }
START_TIME=$(date +%s)
RESULT=$(belt app run pruna/flux-dev --input '{"prompt": "test"}' 2>&1)
if [ $? -eq 0 ]; then log "Success"; else log "Error: $RESULT"; fi
log "Completed in $(( $(date +%s) - START_TIME ))s"

run_with_alert() {
  local result; result=$("$@" 2>&1); local status=$?
  if [ $status -ne 0 ]; then
    curl -X POST "https://your-webhook.com/alert" \
      -H "Content-Type: application/json" \
      -d "{\"error\": \"$result\", \"command\": \"$*\"}"
  fi
  echo "$result"; return $status
}
run_with_alert belt app run pruna/flux-dev --input '{"prompt": "test"}'
```

### Python
```python
import subprocess, json
from datetime import datetime
from pathlib import Path

def run_infsh(app_id: str, input_data: dict) -> dict:
    r = subprocess.run(["belt", "app", "run", app_id, "--input", json.dumps(input_data)],
                       capture_output=True, text=True)
    return json.loads(r.stdout) if r.returncode == 0 else None

date_str = datetime.now().strftime("%Y-%m-%d")
out = Path(f"output/{date_str}"); out.mkdir(parents=True, exist_ok=True)
image = run_infsh("pruna/flux-dev", {"prompt": f"Daily inspiration for {date_str}"})
(out / "image.json").write_text(json.dumps(image))
caption = run_infsh("anthropic/claude-haiku-5-5", {"text": "Write a 2-3 sentence daily motivation caption."})
(out / "caption.json").write_text(json.dumps(caption))
```

### Templates
Weekly content calendar:
```bash
TOPICS=("productivity" "wellness" "technology" "creativity" "leadership")
DAYS=("Monday" "Tuesday" "Wednesday" "Thursday" "Friday")
for i in "${!DAYS[@]}"; do
  DAY=${DAYS[$i]}; TOPIC=${TOPICS[$i]}
  belt app run pruna/flux-dev --input "{\"prompt\": \"$TOPIC theme, $DAY motivation, social media style\"}" > "content/${DAY}_image.json"
  belt app run anthropic/claude-haiku-5-5 --input "{\"text\": \"Write a $DAY post about $TOPIC. Include hashtags.\"}" > "content/${DAY}_caption.json"
done
```

Data files:
```bash
for file in ./data/raw/*.txt; do
  filename=$(basename "$file" .txt)
  belt app run anthropic/claude-haiku-5-5 --input "{
    \"text\": \"Analyze this data and give key insights as JSON: $(cat $file)\"
  }" > "./data/processed/${filename}_analysis.json"
done
```

## Related skills

```bash
npx skills add spirit-sh/superpowers@ai-content-pipeline-builder
npx skills add spirit-sh/superpowers@rag-pipeline-guide
npx skills add spirit-sh/superpowers@ai-social-media-post-generator
npx skills add spirit-sh/superpowers@inference-cli
```

List all apps: `belt app list`
