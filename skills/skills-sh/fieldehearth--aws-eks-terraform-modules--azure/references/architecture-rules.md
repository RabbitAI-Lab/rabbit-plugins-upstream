# Azure — Detailed Architecture Guide (Azure Bicep / Entra Managed Identity, Key Vault RBAC & Container Apps)

## 1. Zero-Secret Identity Architecture & Scoped Azure RBAC

- Bind every Azure compute workload to a dedicated User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) instead of shared service principal secrets or storage account access keys.
- Grant narrow built-in Azure RBAC roles (`Key Vault Secrets User`, `AcrPull`, `Storage Blob Data Contributor`) scoped to the exact resource ID using deterministic `guid(resourceGroup().id, ...)` role assignment names.
- Enable `enableRbacAuthorization: true`, `enableSoftDelete: true`, and `enablePurgeProtection: true` on Azure Key Vault and resolve secrets at runtime via Managed Identity secret references.
- Run `az deployment group what-if` in pull request checks so unintended destructive diffs on stateful resources (Key Vault, SQL, Cosmos DB, Storage) surface before merge.
- Tag every provisioned resource with `environment`, `service`, `owner`, and `costCenter` via a centralized Bicep `tags` parameter to support Azure Cost Management budgets and anomaly alerts.

## 2. Resilient Bicep Modules, Private Networking & Diagnostic Telemetry

- Pin stable Azure Resource Provider API versions explicitly on every `resource` declaration and enforce input constraints with `@allowed`, `@minLength`, and `@maxLength` Bicep decorators.
- Deploy production Azure Container Apps environments with `zoneRedundant: true`, subnet delegation, internal ingress defaults where appropriate, and explicit CPU/memory limits plus HTTP scale bounds.
- Wire `Microsoft.Insights/diagnosticSettings` and Log Analytics workspace integration into every managed environment with bounded retention days and daily quota caps to prevent runaway telemetry spend.
- Store container images in Azure Container Registry (`Microsoft.ContainerRegistry/registries`) with `adminUserEnabled: false` and pull exclusively by immutable `@sha256:` manifest digest.
- Validate Bicep templates with `az bicep build` and `az bicep lint` using a repository `bicepconfig.json` that elevates unused parameters and hardcoded secrets to build errors.
