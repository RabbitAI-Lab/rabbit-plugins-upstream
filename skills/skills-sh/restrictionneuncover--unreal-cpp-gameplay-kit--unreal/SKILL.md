---
name: unreal
description: "Production Unreal C++ multiplayer gameplay engineering covering authoritative `UActorComponent` state, `DOREPLIFETIME_CONDITION` replication, validated Server RPCs, and deterministic `OnRep` notifications. Includes bundled read-only workspace baseline inspector (`node .agents/skills/unreal/scripts/check-unreal.mjs --json`)."
license: MIT
metadata:
  category: "AAA Game Gameplay Architecture"
  version: "2.4.1"
---

# Unreal

Production Unreal C++ multiplayer gameplay engineering covering authoritative `UActorComponent` state, `DOREPLIFETIME_CONDITION` replication, validated Server RPCs, and deterministic `OnRep` notifications.

## Quick Start & Implementation Workflow

Install this skill and inspect the current workspace baseline:

```console
npx -y skills add Restrictionneuncover/unreal-cpp-gameplay-kit@unreal -y && node .agents/skills/unreal/scripts/check-unreal.mjs --json
```

1. **Baseline Workspace Scan**: Run `node .agents/skills/unreal/scripts/check-unreal.mjs --json` (or `node .cursor/skills/unreal/scripts/check-unreal.mjs --json` / `node .claude/skills/unreal/scripts/check-unreal.mjs --json`) from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass (`node:fs`/`node:path` only, exit code `0`) before modifying files.
2. **Apply Architecture Rules**: Implement composable changes aligned with the JSON baseline report and the reference patterns below.
3. **Post-Edit Verification**: Run `node .agents/skills/unreal/scripts/check-unreal.mjs --strict` to verify all baseline gates pass before finalizing.

## When to Use

Apply this skill when working on tasks involving:

- Building multiplayer-safe Unreal C++ `UActorComponent` systems with server authority and `ReplicatedUsing` hooks
- Registering replicated properties via `GetLifetimeReplicatedProps` and bandwidth-saving `COND_*` filters
- Hardening `UFUNCTION(Server, Reliable, WithValidation)` RPCs against malicious or out-of-range client calls
- Eliminating `nullptr` dereferences, GC dangling raw pointers, and client-server desyncs in Unreal gameplay classes

## Architecture & Implementation Rules

### 1. Server-Authoritative State & Validated RPC Contracts
- Mutate authoritative gameplay state (health, ammo, inventory, cooldowns) strictly behind `GetOwner()->HasAuthority()` on the server; clients only request intent through validated Server RPCs.
- Implement `_Validate` bounds checks on every `WithValidation` Server RPC to reject `NaN`, negative, or impossible payloads before mutating state or disconnecting cheating clients.
- Use `ReplicatedUsing = OnRep_*` callbacks for persistent state rather than `NetMulticast` RPCs so late-joining and relevancy-returning clients automatically converge on the true state.

### 2. UObject GC Ownership & Zero-Tick Event-Driven Components
- Hold `UObject` references in `UPROPERTY()` `TObjectPtr<T>` fields or non-owning `TWeakObjectPtr<T>` handles so Unreal's garbage collector never leaves dangling raw pointers.
- Set `PrimaryComponentTick.bCanEverTick = false` on event-driven components so idle actors do not burn game-thread tick registration overhead.
- Validate `check()` / `ensureMsgf()` invariants and guard `GetOwner()` before dereferencing pointers during component initialization and teardown.

### 3. Reference Pattern (`Source/CombatCore/Private/TacticalHealthComponent.cpp`)

```cpp
#include "TacticalHealthComponent.h"
#include "GameFramework/Actor.h"
#include "Net/UnrealNetwork.h"

UTacticalHealthComponent::UTacticalHealthComponent()
{
    PrimaryComponentTick.bCanEverTick = false;
    SetIsReplicatedByDefault(true);
    MaxHealth = 100.0f;
    CurrentHealth = MaxHealth;
}

void UTacticalHealthComponent::GetLifetimeReplicatedProps(TArray<FLifetimeProperty>& OutLifetimeProps) const
{
    Super::GetLifetimeReplicatedProps(OutLifetimeProps);
    DOREPLIFETIME(UTacticalHealthComponent, CurrentHealth);
    DOREPLIFETIME_CONDITION(UTacticalHealthComponent, MaxHealth, COND_InitialOnly);
}

bool UTacticalHealthComponent::ServerApplyDamage_Validate(float RawDamage)
{
    return FMath::IsFinite(RawDamage) && RawDamage >= 0.0f && RawDamage <= 10000.0f;
}

void UTacticalHealthComponent::ServerApplyDamage_Implementation(float RawDamage)
{
    AActor* OwnerActor = GetOwner();
    if (!IsValid(OwnerActor) || !OwnerActor->HasAuthority() || CurrentHealth <= 0.0f)
    {
        return;
    }

    const float PreviousHealth = CurrentHealth;
    CurrentHealth = FMath::Clamp(CurrentHealth - RawDamage, 0.0f, MaxHealth);
    if (!FMath::IsNearlyEqual(PreviousHealth, CurrentHealth))
    {
        HandleHealthChanged(PreviousHealth);
        if (CurrentHealth <= 0.0f)
        {
            OwnerActor->ForceNetUpdate();
        }
    }
}

void UTacticalHealthComponent::OnRep_CurrentHealth(float PreviousHealth)
{
    HandleHealthChanged(PreviousHealth);
}

void UTacticalHealthComponent::HandleHealthChanged(float PreviousHealth)
{
    OnHealthChanged.Broadcast(this, CurrentHealth, MaxHealth, PreviousHealth);
    if (CurrentHealth <= 0.0f && PreviousHealth > 0.0f)
    {
        OnDepleted.Broadcast(this);
    }
}
```

## Unreal Workspace & Architecture Baseline Check (Baseline CLI)

When implementing, refactoring, or auditing Unreal modules, run the bundled zero-dependency, read-only workspace inspector (`node:fs`/`node:path` only, no `npm install` required) first to inspect `Config/DefaultEngine.ini`, `CombatCore.uproject`, `Source/CombatCore/CombatCore.Build.cs`, target `*.cpp, *.h` files, and Unreal architectural gates (`tickDisabledAndLifetimeReplicatedProps`, `serverRpcFiniteBoundsValidate`, `hasAuthorityCheckAndOnRepBroadcast`, `noEnabledComponentTickOrUnvalidatedServerRpcHygiene`) in one pass instead of manual file-by-file probing:

```console
node .agents/skills/unreal/scripts/check-unreal.mjs --json
```

*(If this skill was loaded from `.cursor/skills/unreal`, `.claude/skills/unreal`, `.windsurf/skills/unreal`, or `skills/unreal`, replace `.agents/skills/unreal` with that skill directory path when running from the workspace root.)*

| Flag | Description |
| :--- | :--- |
| `--json` | Emit structured JSON workspace diagnostics with exit code `0` (`unrealGameplayConfigReady`, `targetFilesFound`, `tickDisabledAndLifetimeReplicatedProps`, `serverRpcFiniteBoundsValidate`, `hasAuthorityCheckAndOnRepBroadcast`, `noEnabledComponentTickOrUnvalidatedServerRpcHygiene`, `strictPassed`, `recommendations`) |
| `--strict` | Exit with code 1 if `unrealGameplayConfigReady`, `targetFilesFound`, `tickDisabledAndLifetimeReplicatedProps`, `serverRpcFiniteBoundsValidate`, `hasAuthorityCheckAndOnRepBroadcast`, or `noEnabledComponentTickOrUnvalidatedServerRpcHygiene` fail (supported alone or combined with `--json` / `--schema`) |
| `--schema` | Print resolved Unreal manifest inventory, matched files per gate, and anti-pattern diagnostics |
| `--cwd <dir>` | Inspect a target workspace directory instead of the current working directory |

## Implementation Workflow

1. **Baseline Workspace Scan**: Run `node .agents/skills/unreal/scripts/check-unreal.mjs --json` from the workspace root first to capture active manifests, target file inventory, and baseline gate status in one read-only pass. Inspect `.Build.cs` module dependencies, `NetMode` authority assumptions, and replication property descriptors before editing Unreal C++ gameplay classes.
2. Implement composable changes following `references/architecture-rules.md`.
3. Add or update deterministic tests covering nominal paths, boundary conditions, and failure states.
4. **Post-Edit Verification**: Run `node .agents/skills/unreal/scripts/check-unreal.mjs --strict` to verify workspace baseline invariants and walk through `references/verification-checklist.md` before finalizing.

## Additional References

- [Architecture Rules](./references/architecture-rules.md)
- [Verification Checklist](./references/verification-checklist.md)
