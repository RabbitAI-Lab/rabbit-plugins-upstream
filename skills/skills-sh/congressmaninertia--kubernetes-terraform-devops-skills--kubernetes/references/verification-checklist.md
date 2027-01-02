# Kubernetes — Pre-Release Verification Checklist

## 1. Configuration & Baseline Gates

- [ ] Every pod spec satisfies Pod Security `restricted` (`runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`, `capabilities.drop: [ALL]`, `seccompProfile: RuntimeDefault`).
- [ ] All container images use immutable `@sha256:` digests, explicit resource `requests`/`limits`, and `automountServiceAccountToken: false` where Kubernetes API access is unneeded.
- [ ] Static validation (`kubeconform -strict`) and read-only `kubectl diff --server-dry-run -f` checks pass for `Deployment`, `PodDisruptionBudget`, and default-deny `NetworkPolicy` resources.

## 2. Runtime & Reliability Verification

- [ ] Read-only `kubectl diff --server-dry-run -f` confirms `RollingUpdate` sets `maxUnavailable: 0`, `preStop` sleep, and aligned `terminationGracePeriodSeconds`.
- [ ] Read-only `kubectl get pods -o wide` and `kubectl diff --server-dry-run -f` confirm pods spread evenly across availability zones while honoring `PodDisruptionBudget` floors without mutating nodes.
- [ ] Static `NetworkPolicy` audit (`kubectl diff --server-dry-run -f`) confirms unauthorized ingress/egress traffic is denied while permitting DNS and declared downstream ports.
