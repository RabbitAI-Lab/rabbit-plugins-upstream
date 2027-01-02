# Terraform — Detailed Architecture Guide (Terraform HCL >= 1.9 / Remote State Locking, KMS Encryption, Validation & Check Blocks)

## 1. Strict Version Pinning, Encrypted Remote State & Input Validation

- Pin `required_version` (`>= 1.9.0`) and pessimistic provider constraints (`~> 5.80`) inside `terraform {}`, committing `.terraform.lock.hcl` to version control so CI and workstations execute identical provider binaries.
- Store state exclusively in remote encrypted backends with native lockfile/locking enabled, bucket versioning, public access blocked on all four flags, and an explicit TLS-only bucket policy.
- Validate module input invariants early via `variable` `validation {}` blocks and assert declarative infrastructure invariants via Terraform `check {}` blocks during `terraform validate` and `terraform plan -out=tfplan`.
- Mark credential outputs and variables with `sensitive = true` and prefer ephemeral/short-lived secrets or cloud secret references over persisting raw secret material into `terraform.tfstate`.
- Keep root environment states small and blast-radius isolated (networking, data tier, compute tier) so unrelated modules never share a single lock domain.

## 2. Non-Destructive State Evolution & Read-Only Plan/Validation Gates

- Use declarative `moved {}` and `import {}` blocks when renaming modules or reorganizing `for_each` maps so stateful buckets, KMS keys, and databases never show unintended destroy-and-recreate diffs in plans.
- Always address collections with `for_each` keyed by stable semantic strings rather than `count` indices so removing an element in the middle does not cascade replacements.
- Require read-only saved binary plans (`terraform plan -out=tfplan`), `terraform show -json tfplan` policy inspection, and `terraform validate` checks during PR review rather than running ad-hoc infrastructure mutations.
- Protect critical stateful resources with `lifecycle { prevent_destroy = true }` and schedule periodic read-only drift detection (`terraform plan -detailed-exitcode`) alerting on out-of-band console edits.
- Run `terraform fmt -check -recursive`, `terraform validate`, and `tflint` as mandatory fast local and CI pre-plan gates.
