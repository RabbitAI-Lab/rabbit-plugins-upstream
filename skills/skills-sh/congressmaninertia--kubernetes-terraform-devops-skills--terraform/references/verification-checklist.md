# Terraform — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All root modules commit `.terraform.lock.hcl`, pin `required_version` and provider bounds, and store state in an encrypted locked remote backend.
- [ ] Every dynamic resource collection uses `for_each` over stable keys, and stateful resource refactors include declarative `moved {}` blocks.
- [ ] `terraform fmt -check -recursive`, `terraform validate`, and `tflint` pass with zero errors.

## 2. Runtime & Reliability Verification

- [ ] Read-only saved plan output (`terraform plan -out=tfplan`) confirms zero unexpected destroy/replace operations on stateful resources.
- [ ] Read-only `terraform validate` and `terraform plan -out=tfplan` checks confirm encryption, key rotation, and public-access-block `check {}` assertions pass cleanly.
- [ ] Scheduled read-only drift checks (`terraform plan -detailed-exitcode`) return exit code `0` cleanly.
