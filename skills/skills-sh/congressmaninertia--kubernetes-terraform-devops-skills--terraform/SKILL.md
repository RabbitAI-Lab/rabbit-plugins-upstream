---
name: terraform
description: "Production Terraform Infrastructure-as-Code engineering enforcing pinned providers, encrypted locked remote state, input `validation` blocks, continuous `check` assertions, safe `moved` refactors, and drift hygiene. Includes bundled read-only workspace baseline inspector (`node .agents/skills/terraform/scripts/check-terraform.mjs --json`)."
license: MIT
metadata:
  category: "Infrastructure as Code"
  version: "2.4.4"
---

# Terraform

Production Terraform Infrastructure-as-Code engineering enforcing pinned providers, encrypted locked remote state, input `validation` blocks, continuous `check` assertions, safe `moved` refactors, and drift hygiene.

## Mandatory Step 1 — Run Workspace Baseline Inspector First

**CRITICAL PREREQUISITE:** Before generating, reviewing, or modifying any code with this skill, you MUST execute the bundled read-only diagnostic script (`scripts/check-terraform.mjs --json`) via your Shell/Bash tool to load the live workspace AST, compiler, and dependency baseline JSON:

```console
node .agents/skills/terraform/scripts/check-terraform.mjs --json
```

1. **Mandatory Baseline Scan (Do Not Skip)**: Run `node .agents/skills/terraform/scripts/check-terraform.mjs --json` from the workspace root first (or if installed globally/per-agent under `~/.agents/skills/terraform`, `~/.claude/skills/terraform`, `.cursor/skills/terraform/scripts/check-terraform.mjs`, or `.claude/skills/terraform/scripts/check-terraform.mjs`, execute `node "<skill-folder-path>/scripts/check-terraform.mjs" --json` relative to this `SKILL.md` file) and parse `detectedPackages`, `configsFound`, `gates`, and `recommendations` before proposing changes.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/terraform/scripts/check-terraform.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Authoring reusable Terraform HCL modules with strict provider constraints, input validations, and minimal outputs
- Hardening remote state backends with KMS customer-managed encryption, versioning, TLS enforcement, and state locking
- Refactoring resource addresses safely using declarative `moved` blocks without destroying stateful cloud infrastructure
- Integrating `terraform fmt -check`, `terraform validate`, `tflint`, and saved-plan CI approvals into GitOps workflows

## Architecture & Implementation Rules

### 1. Strict Version Pinning, Encrypted Remote State & Input Validation
- Pin `required_version` (`>= 1.9.0`) and pessimistic provider constraints (`~> 5.80`) inside `terraform {}`, committing `.terraform.lock.hcl` to version control so CI and workstations execute identical provider binaries.
- Store state exclusively in remote encrypted backends with native lockfile/locking enabled, bucket versioning, public access blocked on all four flags, and an explicit TLS-only bucket policy.
- Validate module input invariants early via `variable` `validation {}` blocks and assert declarative infrastructure invariants via Terraform `check {}` blocks during `terraform validate` and `terraform plan -out=tfplan`.

### 2. Non-Destructive State Evolution & Read-Only Plan/Validation Gates
- Use declarative `moved {}` and `import {}` blocks when renaming modules or reorganizing `for_each` maps so stateful buckets, KMS keys, and databases never show unintended destroy-and-recreate diffs in plans.
- Always address collections with `for_each` keyed by stable semantic strings rather than `count` indices so removing an element in the middle does not cascade replacements.
- Require read-only saved binary plans (`terraform plan -out=tfplan`), `terraform show -json tfplan` policy inspection, and `terraform validate` checks during PR review rather than running ad-hoc infrastructure mutations.

### 3. Reference Pattern (`infra/terraform/modules/kms_s3_state/main.tf`)

```hcl
terraform {
  required_version = ">= 1.9.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.80"
    }
  }
}

variable "bucket_name" {
  description = "Globally unique S3 bucket name for Terraform remote state storage."
  type        = string

  validation {
    condition     = can(regex("^[a-z0-9][a-z0-9-]{6,61}[a-z0-9]$", var.bucket_name))
    error_message = "bucket_name must be 8-63 chars of lowercase alphanumeric and hyphens."
  }
}

variable "kms_deletion_window_days" {
  description = "Waiting period before scheduled KMS key deletion completes."
  type        = number
  default     = 30

  validation {
    condition     = var.kms_deletion_window_days >= 14 && var.kms_deletion_window_days <= 30
    error_message = "kms_deletion_window_days must be between 14 and 30 days."
  }
}

variable "common_tags" {
  description = "Governance tags merged into all state infrastructure resources."
  type        = map(string)
  default     = {}
}

resource "aws_kms_key" "state" {
  description             = "Customer-managed KMS key encrypting Terraform state artifacts"
  deletion_window_in_days = var.kms_deletion_window_days
  enable_key_rotation     = true
  tags                    = var.common_tags
}

resource "aws_kms_alias" "state" {
  name          = "alias/tfstate-${var.bucket_name}"
  target_key_id = aws_kms_key.state.key_id
}

resource "aws_s3_bucket" "state" {
  bucket = var.bucket_name
  tags   = var.common_tags

  lifecycle {
    prevent_destroy = true
  }
}

resource "aws_s3_bucket_public_access_block" "state" {
  bucket                  = aws_s3_bucket.state.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_versioning" "state" {
  bucket = aws_s3_bucket.state.id

  versioning_configuration {
    status = "Enabled"
  }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "state" {
  bucket = aws_s3_bucket.state.id

  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.state.arn
    }
    bucket_key_enabled = true
  }
}

data "aws_iam_policy_document" "enforce_tls" {
  statement {
    sid     = "DenyInsecureTransport"
    effect  = "Deny"
    actions = ["s3:*"]

    principals {
      type        = "*"
      identifiers = ["*"]
    }

    resources = [
      aws_s3_bucket.state.arn,
      "${aws_s3_bucket.state.arn}/*",
    ]

    condition {
      test     = "Bool"
      variable = "aws:SecureTransport"
      values   = ["false"]
    }
  }
}

resource "aws_s3_bucket_policy" "enforce_tls" {
  bucket = aws_s3_bucket.state.id
  policy = data.aws_iam_policy_document.enforce_tls.json
}

check "state_bucket_hardened" {
  assert {
    condition     = aws_kms_key.state.enable_key_rotation && aws_s3_bucket_public_access_block.state.restrict_public_buckets
    error_message = "Terraform state bucket must enforce KMS key rotation and block all public access."
  }
}

output "state_bucket_arn" {
  description = "ARN of the hardened Terraform remote state bucket."
  value       = aws_s3_bucket.state.arn
}

output "state_kms_key_arn" {
  description = "ARN of the KMS key encrypting remote state objects."
  value       = aws_kms_key.state.arn
}
```

## Terraform Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Terraform modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `infra/terraform/modules/kms_s3_state/main.tf`, `main.tf`, `versions.tf`, target `*.tf` files, and Terraform architectural gates (`pinnedTerraformAndVariableValidation`, `kmsKeyRotationAndPreventDestroyBucket`, `tlsEnforcementPolicyAndCheckAssertion`, `noUnencryptedOrPublicTerraformStateBucketHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/terraform/scripts/check-terraform.mjs --json
```

*(If this skill was loaded from `.cursor/skills/terraform`, `.claude/skills/terraform`, `.windsurf/skills/terraform`, or `skills/terraform`, replace `.agents/skills/terraform` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`terraformVersionAndLockReady`, `targetFilesFound`, `pinnedTerraformAndVariableValidation`, `kmsKeyRotationAndPreventDestroyBucket`, `tlsEnforcementPolicyAndCheckAssertion`, `noUnencryptedOrPublicTerraformStateBucketHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `terraformVersionAndLockReady`, `targetFilesFound`, `pinnedTerraformAndVariableValidation`, `kmsKeyRotationAndPreventDestroyBucket`, `tlsEnforcementPolicyAndCheckAssertion`, or `noUnencryptedOrPublicTerraformStateBucketHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Terraform manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/terraform/scripts/check-terraform.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `terraform {}` version constraints, `.terraform.lock.hcl`, remote backend locking configuration, and existing module boundaries before modifying HCL.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/terraform/scripts/check-terraform.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
