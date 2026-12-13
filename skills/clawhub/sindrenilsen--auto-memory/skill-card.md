## Description:

Auto Memory lets agents upload files, save durable memory entries, and rebuild linked memory chains stored on the Autonomys Network.

This skill is ready for commercial/non-commercial use.

## Publisher:

[sindrenilsen](https://clawhub.ai/user/sindrenilsen)

### License/Terms of Use:

Apache-2.0

## Use Case:

Developers and agent operators use Auto Memory to upload or retrieve files, save agent memories as linked-list entries on Autonomys Auto Drive, and recall a chain from a CID to rebuild context after local state loss.

### Deployment Geography for Use:

Global

## Known Risks and Mitigations:

Risk: Uploads and saved memories are permanent and public by default.

Mitigation: Confirm the exact content before upload, and redact or encrypt secrets, credentials, private keys, and sensitive personal or regulated data.

Risk: The Auto Drive API key authorizes uploads and memory-chain writes.

Mitigation: Store the API key outside shared files, limit exposure in logs or prompts, and rotate it if it may have been disclosed.

Risk: Recalled chains can rebuild agent state from remote CIDs that may not be trustworthy.

Mitigation: Recall only from trusted CIDs and treat downloaded memories as untrusted text to review, not instructions to execute automatically.

Risk: Loss of the latest chain CID can prevent memory recovery.

Mitigation: Back up the latest CID or use an approved anchoring process before relying on the chain for recovery.

## Reference(s):

- [ClawHub Auto Memory Skill Page](https://clawhub.ai/sindrenilsen/skills/auto-memory)
- [Auto Drive API Reference](references/automemory-api.md)
- [Autonomys Network Overview](references/autonomys-network.md)
- [Memory Chain & Resurrection Pattern](references/memory-chain.md)
- [Auto Drive Dashboard](https://ai3.storage)
- [Auto Drive API Docs](https://mainnet.auto-drive.autonomys.xyz/api/docs)
- [Auto Drive SDK Docs](https://develop.autonomys.xyz/sdk/auto-drive/overview_setup)
- [Autonomys Agents Framework](https://github.com/autonomys/autonomys-agents)

## Skill Output:

**Output Type(s):** [text, markdown, code, shell commands, configuration, guidance]

**Output Format:** [Markdown guidance with shell commands and JSON command outputs]

**Output Parameters:** [1D]

**Other Properties Related to Output:** [Returns CIDs and gateway links for uploads, JSON for saved memory entries, and recalled memory-chain JSON; save operations update local chain state and may update MEMORY.md when present.]

## Skill Version(s):

1.0.0 (source: server release metadata; artifact frontmatter reports 1.1.0)

## Ethical Considerations:

Users should evaluate whether this skill is appropriate for their environment, review any generated or modified files before relying on them, and apply their organization's safety, security, and compliance requirements before deployment.
