# Azure — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] All Azure workloads authenticate with User-Assigned Managed Identities and narrow resource-scoped RBAC roles rather than static keys.
- [ ] Key Vault declarations enable `enableRbacAuthorization`, `enableSoftDelete`, `enablePurgeProtection`, and disabled public network access.
- [ ] `az bicep build` and `az bicep lint` pass cleanly with pinned provider API versions and governance tags on every resource.

## 2. Runtime & Reliability Verification

- [ ] `az deployment group what-if` confirms zero unintended destructive modifications to stateful resources prior to rollout.
- [ ] Production Container Apps run zone-redundant across >= 2 minimum replicas pulling images exclusively by immutable SHA-256 digest.
- [ ] Log Analytics workspace retention and `dailyQuotaGb` caps are verified active with diagnostic logs flowing from deployed revisions.
