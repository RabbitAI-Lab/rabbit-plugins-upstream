---
name: azure
description: "Production Microsoft Azure infrastructure engineering using modular Bicep templates, user-assigned Managed Identities, Key Vault RBAC secret references, private VNet integration, and zone-redundant workloads. Includes bundled read-only workspace baseline inspector (`node .agents/skills/azure/scripts/check-azure.mjs --json`)."
license: MIT
metadata:
  category: "Cloud Platforms"
  version: "2.4.1"
---

# Azure

Production Microsoft Azure infrastructure engineering using modular Bicep templates, user-assigned Managed Identities, Key Vault RBAC secret references, private VNet integration, and zone-redundant workloads.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add BackerShow94/azure-devops-container-kit@azure -y && node .agents/skills/azure/scripts/check-azure.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/azure/scripts/check-azure.mjs --json` (or `node .cursor/skills/azure/scripts/check-azure.mjs --json` / `node .claude/skills/azure/scripts/check-azure.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/azure/scripts/check-azure.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Provisioning Azure workloads with Bicep modules, strict parameter decorators, and what-if deployment previews
- Eliminating connection strings and service principal keys via Entra User-Assigned Managed Identities and Azure RBAC
- Configuring Azure Container Apps or AKS environments with Log Analytics diagnostics, autoscaling, and zone redundancy
- Enforcing Azure Policy guardrails, diagnostic log retention, and Key Vault soft-delete and purge protection

## Architecture & Implementation Rules

### 1. Zero-Secret Identity Architecture & Scoped Azure RBAC
- Bind every Azure compute workload to a dedicated User-Assigned Managed Identity (`Microsoft.ManagedIdentity/userAssignedIdentities`) instead of shared service principal secrets or storage account access keys.
- Grant narrow built-in Azure RBAC roles (`Key Vault Secrets User`, `AcrPull`, `Storage Blob Data Contributor`) scoped to the exact resource ID using deterministic `guid(resourceGroup().id, ...)` role assignment names.
- Enable `enableRbacAuthorization: true`, `enableSoftDelete: true`, and `enablePurgeProtection: true` on Azure Key Vault and resolve secrets at runtime via Managed Identity secret references.

### 2. Resilient Bicep Modules, Private Networking & Diagnostic Telemetry
- Pin stable Azure Resource Provider API versions explicitly on every `resource` declaration and enforce input constraints with `@allowed`, `@minLength`, and `@maxLength` Bicep decorators.
- Deploy production Azure Container Apps environments with `zoneRedundant: true`, subnet delegation, internal ingress defaults where appropriate, and explicit CPU/memory limits plus HTTP scale bounds.
- Wire `Microsoft.Insights/diagnosticSettings` and Log Analytics workspace integration into every managed environment with bounded retention days and daily quota caps to prevent runaway telemetry spend.

### 3. Reference Pattern (`infra/azure/container-app-env.bicep`)

```bicep
targetScope = 'resourceGroup'

@description('Deployment environment tier controlling redundancy and scaling floors.')
@allowed([
  'staging'
  'prod'
])
param environment string

@description('Short workload identifier used for deterministic Azure resource naming.')
@minLength(3)
@maxLength(20)
param workloadName string

@description('Azure region for all deployed resources.')
param location string = resourceGroup().location

@description('Immutable container image reference pinned by SHA-256 digest.')
param containerImageDigest string

@description('Existing delegated infrastructure subnet resource ID for private environment injection.')
param infrastructureSubnetId string

@description('Existing Azure Key Vault secret URI for runtime database credentials.')
param dbSecretUri string

@description('Standard governance tags applied uniformly across all Azure resources.')
param tags object = {
  environment: environment
  service: workloadName
  managedBy: 'bicep'
}

var namePrefix = '${workloadName}-${environment}'
var keyVaultSecretsUserRoleId = '4633458b-17de-408a-b874-0445c86b69e6'

resource logWorkspace 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'law-${namePrefix}'
  location: location
  tags: tags
  properties: {
    sku: {
      name: 'PerGB2018'
    }
    retentionInDays: environment == 'prod' ? 90 : 30
    workspaceCapping: {
      dailyQuotaGb: environment == 'prod' ? 10 : 2
    }
  }
}

resource workloadIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-${namePrefix}'
  location: location
  tags: tags
}

resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-${take(uniqueString(resourceGroup().id, namePrefix), 14)}'
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
  }
}

resource kvSecretReaderAssignment 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(keyVault.id, workloadIdentity.id, keyVaultSecretsUserRoleId)
  scope: keyVault
  properties: {
    principalId: workloadIdentity.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', keyVaultSecretsUserRoleId)
  }
}

resource containerEnv 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-${namePrefix}'
  location: location
  tags: tags
  properties: {
    zoneRedundant: environment == 'prod'
    vnetConfiguration: {
      infrastructureSubnetId: infrastructureSubnetId
      internal: true
    }
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logWorkspace.properties.customerId
        sharedKey: logWorkspace.listKeys().primarySharedKey
      }
    }
  }
}

resource apiApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: 'ca-${namePrefix}'
  location: location
  tags: tags
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${workloadIdentity.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: containerEnv.id
    configuration: {
      activeRevisionsMode: 'Multiple'
      ingress: {
        external: false
        targetPort: 8080
        transport: 'http'
        allowInsecure: false
      }
      secrets: [
        {
          name: 'db-dsn'
          keyVaultUrl: dbSecretUri
          identity: workloadIdentity.id
        }
      ]
    }
    template: {
      containers: [
        {
          name: 'api'
          image: containerImageDigest
          resources: {
            cpu: json('0.5')
            memory: '1Gi'
          }
          env: [
            {
              name: 'DATABASE_DSN'
              secretRef: 'db-dsn'
            }
          ]
        }
      ]
      scale: {
        minReplicas: environment == 'prod' ? 2 : 1
        maxReplicas: environment == 'prod' ? 10 : 3
      }
    }
  }
  dependsOn: [
    kvSecretReaderAssignment
  ]
}

output managedIdentityPrincipalId string = workloadIdentity.properties.principalId
output containerAppFqdn string = apiApp.properties.configuration.ingress.fqdn
```

## Azure Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Azure modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `infra/azure/container-app-env.bicep`, `main.bicep`, `bicepconfig.json`, target `*.bicep` files, and Azure architectural gates (`userAssignedIdentityAndScopedRbac`, `hardenedKeyVaultRbacAndPurgeProtection`, `internalVnetContainerAppWithKeyVaultSecretRef`, `noPublicKeyVaultOrAccessPoliciesHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/azure/scripts/check-azure.mjs --json
```

*(If this skill was loaded from `.cursor/skills/azure`, `.claude/skills/azure`, `.windsurf/skills/azure`, or `skills/azure`, replace `.agents/skills/azure` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`azureBicepConfigReady`, `targetFilesFound`, `userAssignedIdentityAndScopedRbac`, `hardenedKeyVaultRbacAndPurgeProtection`, `internalVnetContainerAppWithKeyVaultSecretRef`, `noPublicKeyVaultOrAccessPoliciesHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `azureBicepConfigReady`, `targetFilesFound`, `userAssignedIdentityAndScopedRbac`, `hardenedKeyVaultRbacAndPurgeProtection`, `internalVnetContainerAppWithKeyVaultSecretRef`, or `noPublicKeyVaultOrAccessPoliciesHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Azure manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/azure/scripts/check-azure.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect existing Azure Bicep modules, `bicepconfig.json` lint rules, Managed Identity role scopes, and deployment parameter files before modifying cloud resources.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/azure/scripts/check-azure.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
