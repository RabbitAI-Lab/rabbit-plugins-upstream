# Terraform — Detailed Architecture Guide (Terraform HCL >= 1.9 / Remote State Locking, KMS Encryption, Validation & Check Blocks)

## 1. Strict Version Pinning, Encrypted Remote State & Input Validation

- Pin `required_version` (`>= 1.9.0`) and pessimistic provider constraints (`~> 5.80`) inside `terraform {}`, committing `.terraform.lock.hcl` to version control so CI and workstations execute identical provider binaries.
- Store state exclusively in remote encrypted backends with native lockfile/locking enabled, bucket versioning, public access blocked on all four flags, and an explicit TLS-only bucket policy.
- Validate module input invariants early via `variable` `validation {}` blocks and assert live post-apply invariants via Terraform `check {}` blocks rather than discovering bad configs midway through apply.
- Mark credential outputs and variables with `sensitive = true` and prefer ephemeral/short-lived secrets or cloud secret references over persisting raw secret material into `terraform.tfstate`.
- Keep root environment states small and blast-radius isolated (networking, data tier, compute tier) so an application rollout never acquires locks on core VPC/IAM state.

## 2. Non-Destructive State Evolution & Deterministic Plan/Apply Gates

- Use declarative `moved {}` and `import {}` blocks when renaming modules or reorganizing `for_each` maps so stateful buckets, KMS keys, and databases never suffer unintended destroy-and-recreate plans.
- Always address collections with `for_each` keyed by stable semantic strings rather than `count` indices so removing an element in the middle does not cascade replacements.
- Require saved binary plans (`terraform plan -out=tfplan`) inspected in PR review and applied verbatim (`terraform apply tfplan`) inside locked CI runners, never ad-hoc `terraform apply -auto-approve`.
- Protect critical stateful resources with `lifecycle { prevent_destroy = true }` and schedule periodic read-only drift detection (`terraform plan -detailed-exitcode`) alerting on out-of-band console edits.
- Run `terraform fmt -check -recursive`, `terraform validate`, and `tflint` as mandatory fast pre-plan CI gates.
