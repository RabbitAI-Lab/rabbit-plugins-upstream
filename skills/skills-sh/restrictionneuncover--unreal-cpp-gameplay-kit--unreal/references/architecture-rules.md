# Unreal — Detailed Architecture Guide (C++ / Unreal Gameplay Framework, UActorComponent Replication, DOREPLIFETIME & Server RPCs)

## 1. Server-Authoritative State & Validated RPC Contracts

- Mutate authoritative gameplay state (health, ammo, inventory, cooldowns) strictly behind `GetOwner()->HasAuthority()` on the server; clients only request intent through validated Server RPCs.
- Implement `_Validate` bounds checks on every `WithValidation` Server RPC to reject `NaN`, negative, or impossible payloads before mutating state or disconnecting cheating clients.
- Use `ReplicatedUsing = OnRep_*` callbacks for persistent state rather than `NetMulticast` RPCs so late-joining and relevancy-returning clients automatically converge on the true state.
- Call `DOREPLIFETIME_CONDITION` (`COND_OwnerOnly`, `COND_InitialOnly`) whenever non-owning clients do not need a property, slashing replication graph bandwidth under high player counts.
- Always call `ForceNetUpdate()` sparingly only on latency-critical state flips like death or shield break, letting normal `NetUpdateFrequency` batch routine deltas.

## 2. UObject GC Ownership & Zero-Tick Event-Driven Components

- Hold `UObject` references in `UPROPERTY()` `TObjectPtr<T>` fields or non-owning `TWeakObjectPtr<T>` handles so Unreal's garbage collector never leaves dangling raw pointers.
- Set `PrimaryComponentTick.bCanEverTick = false` on event-driven components so idle actors do not burn game-thread tick registration overhead.
- Validate `check()` / `ensureMsgf()` invariants and guard `GetOwner()` before dereferencing pointers during component initialization and teardown.
- Expose dynamic multicast delegates (`UPROPERTY(BlueprintAssignable)`) so HUD widgets and Blueprint VFX bind reactively to `OnRep` changes without polling in `Event Tick`.
- Verify replication parity in Play-In-Editor with `Net Mode: Play As Client` and `Number of Players >= 2` plus artificial packet loss (`Net PktLoss=5`).
