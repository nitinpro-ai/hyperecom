# Hypercom / ApnaCee agent entry point

Work in `/Users/D073341/work/hyperecom`, not the retired planning clone.

Before making changes, read in order:
1. `docs/HANDOFF.md` — current implementation, known gaps, and safe next steps.
2. `docs/LIVE-STATUS.md` — last verified deployment and public routing.
3. `docs/INDEX.md` — complete documentation map.
4. Relevant source, tests and OpenSpec change proposals.

Documentation authority is concern-specific: LIVE-STATUS records deployment
observations; HANDOFF records implementation limitations; OpenSpec defines
intended behavior. A proposal or historical test count is not proof that a
feature is implemented, tested today, or production-ready.

Do not overwrite the dirty working tree, reset user changes, auto-commit secrets,
or assume deployed images correspond to a clean Git commit. Current work was
deployed from the local working tree; no release commit was established.

Preserve marketplace `/seller` and `/v1` tunnel path rules before the root rule.
Repeated hostnames with different paths are intentional, not duplicates.
Marketplace is `apnacee.rudicooli.com`; shop root is `rudicooli.com`.
Do not change either to `apnacee.com` or remove the existing wildcard on the
assumption it is unconfigured. Inspect complete path-aware routing first.

Read infrastructure credentials privately from the documented homelab files.
Never print tokens, kubeconfig key material, or SSH passwords. Public demo
credentials are not production credentials. Never replace the live environment
Secret from a template without reviewing the differences and preserving secrets.

After work, update HANDOFF and LIVE-STATUS as appropriate. Record exactly which
checks ran, which were blocked, and what remains. Do not mark HTTP 200 alone as
successful browser onboarding, security certification, or checkout completion.
