# Ontology vocabulary and schema reference

Use this shared vocabulary with the unified CLI and schema format described in [contract.md](contract.md). These domain examples are illustrative, not enforced merely by appearing here. Validation enforces only constraints actually declared in the graph schema: required/forbidden properties, enum values, date ordering, and supported relation constraints. Property types, natural-language rules, URI formats, relation naming conventions, and examples below are not automatically enforced. No access-control policy should rely on this local graph.

A schema has top-level `types` and `relations`; it does not accept arbitrary inline property-type declarations as validation rules. Example schema:

```json
{
  "types": {
    "Person": {"required": ["name"]},
    "Project": {"required": ["name"]},
    "Task": {
      "required": ["title", "status"],
      "enum": {"status": ["open", "in_progress", "blocked", "done", "cancelled"]}
    },
    "Event": {
      "required": ["title", "start"],
      "datetime_order": [["start", "end"]]
    },
    "Credential": {"required": ["service", "secret_ref"], "forbidden": ["password", "secret", "token", "key", "api_key"]}
  },
  "relations": {
    "has_task": {"from": ["Project"], "to": ["Task"], "cardinality": "one_to_many"},
    "blocks": {"from": ["Task"], "to": ["Task"], "acyclic": true}
  }
}
```

JSON schemas are accepted by `init --schema`; YAML/YML is also accepted when PyYAML is installed. `schema-append --data JSON` and `schema-append --file JSON_OR_YAML` recursively merge dictionaries and add list entries, validate transactionally, and reject conflicting scalar changes.

## Domain vocabulary (illustrative)

Property names and suggested values below are useful for consistent records. Unless represented by supported schema fields, they are documentation only; there is no implicit type-checking for strings, dates, arrays, refs, or URLs.

- **People and organizations:** `Person` commonly has name, email, phone, organization, notes, tags. `Organization` has name, type (company/team/community/government/other), website, and member relationships.
- **Work:** `Project` has name, description, status (planning/active/paused/completed/archived), owner, team, goals, start/end dates, and tags. `Task` has title, description, status (open/in_progress/blocked/done/cancelled), priority (low/medium/high/urgent), assignee, project, due, estimate_hours, blockers, and tags. `Goal` has description, target_date, status, metrics, and key_results.
- **Events and places:** `Event` has title, description, start/end, location, attendees, recurrence (for example iCal RRULE), status, and reminders. `Location` has name, address, city, country, coordinates, and timezone.
- **Information:** `Document` has title, local path or remote URL, mime_type, summary, content_hash, and tags. `Message` has content, sender, recipients, thread, timestamp, platform (email, Slack, WhatsApp, etc.), and external_id. `Thread` has subject, participants, messages, status, and last_activity. `Note` has content, title, tags, entity refs, and created time.
- **Resources and integrations:** `Account` has service (for example GitHub, Gmail, AWS), username, URL, and optional credential reference. `Device` has name, type (computer/phone/tablet/server/IoT/other), OS, identifiers, and owner. For Kubernetes, use cluster-qualified authority plus immutable object UID as a source ref; a reusable path belongs in a locator property. AWS ARN may be an identity where stable, or a locator where identities can be reused.
- **Actions and policy:** `Action` can record type (create/update/delete/send), target, timestamp, actor, outcome (success/failure/pending), and details. `Policy` can describe scope, a natural-language or code rule, enforcement intent (block/warn/log), and enabled state. These records do not themselves enforce policy. Credentials should hold a secret-store reference (such as `keychain:github-token`), never the password, token, or key itself.

## Suggested relation vocabulary

These names and directions are conventions for query consistency, not built-in schema or application policy. Declare allowed endpoint types/cardinality in the schema when desired.

- Ownership and assignment: `owns` (person/organization to account, device, document, project), `has_owner` (project/task/document to person), `assigned_to` (task to person).
- Work hierarchy: `has_task` (project to task), `has_goal` (project to goal), `member_of` (person to organization), `part_of` (task/document/event to project).
- Dependencies: `blocks` (task to task), `depends_on` (task/project to task/project/event), `requires` (action to credential/policy). An `acyclic` declaration is enforced if present; otherwise the convention is advisory.
- Information links: `mentions` (document/message/note to person/project/task/event), `references` (document/note to document/note), `follows_up` (task/event to event/message).
- Calendar: `attendee_of` (person to event; edge properties may include accepted/declined/tentative/pending status), `located_at` (event/person/device to location).

## Rules worth documenting

Natural-language rules such as “tasks should have a project or explicit owner,” “status moves from open to in_progress to done or blocked,” “event end is not before start,” and “blocks relationships are acyclic” are advisory unless encoded in supported schema constraints. A `datetime_order` pair can enforce an event's start/end ordering. `acyclic` on a relation can enforce graph acyclicity. The schema does not implement arbitrary rule expressions, transitions, or authorization. Keep sensitive values outside the graph; a forbidden-property declaration is useful validation, but it is not secret storage or access control.
