## LAI 05: release pruning could delete the current release (2026-11-29, `fix/deploy-prune-current-release`, `main` `1686abf9`)

Status: Development Complete on its branch, merged to `main` in #160 (`d10bc7e1`, 2026-11-29), not owner-accepted. Found by the flaky CI
failure on `main` `1686abf9` (run 46275025415,
`test_native_release.py::test_bootstrap_tasks_run_fixed_management_commands`).

- **Root cause:** both prune paths (`scripts/aws/native/lib-native.sh` `prune_releases` and
  `scripts/aws/prune-releases.sh`) checked the keep list with `printf '%s\n' "${keep[@]}" | grep
  -qx "$id"` under `set -o pipefail`. Bash's `printf` writes one line per `write`; `grep -q`
  exits at its first match, so a later write can hit a broken pipe. The pipeline then fails, the
  keep check reads as "not kept", and the release is deleted, including the current one. This is
  a timing race, so it shows up on loaded CI runners. It is not caused by timestamps or ordering.
- **Fix:** the keep check is now a plain loop over the array, with no pipe. The same pattern in
  the first-migration check of `deploy-native.sh` and `deploy-django.sh` is replaced the same way.
  It failed closed: a fresh-database deploy could be refused as destructive.
- **Tests:** a new test in each of `tests/deploy/test_native_release.py` and
  `tests/deploy/test_release_scripts.py` seeds a release history larger than the pipe buffer,
  which makes the broken pipe certain. Both failed every time on `main`'s scripts (3 of 3 runs)
  and pass with the fix. Both files: 133 passed.
- No live AWS calls; the tests use the existing fakes.
