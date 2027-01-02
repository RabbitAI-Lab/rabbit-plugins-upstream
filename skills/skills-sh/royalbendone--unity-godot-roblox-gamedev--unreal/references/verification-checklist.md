# Unreal — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Component disables ticking (`bCanEverTick = false`), enables replication (`SetIsReplicatedByDefault(true)`), and registers properties in `GetLifetimeReplicatedProps`.
- [ ] Server RPC validates `FMath::IsFinite(RawDamage)` and numeric bounds inside `_Validate` and verifies `OwnerActor->HasAuthority()` before mutation.
- [ ] State convergence uses `OnRep_CurrentHealth` + multicast delegates rather than unreliable `NetMulticast` broadcasts.

## 2. Runtime & Reliability Verification

- [ ] 2-client PIE session under dedicated-server mode keeps health bars synchronized across damage, death, and late-join relevancy.
- [ ] Sending negative or `NaN` damage values from a test harness triggers `_Validate` rejection before modifying `CurrentHealth`.
- [ ] Dedicated server soak test confirms zero GC dangling-pointer assertions or tick-list overhead from inactive components.
