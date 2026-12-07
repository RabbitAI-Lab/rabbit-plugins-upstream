# Security

## Reporting a problem

If you find a way to make `repo-safety-check` run code from a scanned repository, write outside its temporary
folder, change anything on GitHub, print a secret or a complete email address, or send data somewhere it should
not, please report it privately: on GitHub, open the repository's **Security** tab and choose **Report a
vulnerability**. Please do not open a public issue for these.

For ordinary bugs (a false alarm, a missed pattern, a crash) a public issue is fine. Never paste a real secret,
or a report containing real findings about someone's repository, into an issue.

## What the tool is designed to guarantee

**Read-only.**
- Every request to GitHub goes through `gh api --method GET`. There is no code path that sends another method.
- Repositories on disk are never modified: a `--local` path is cloned into a temporary folder and only the
  copy is read.

**Nothing from a scanned repository is executed** (without `--deep`).
- Clones are bare (`git clone --bare`): no working files are written, so there is no checkout and no checkout
  hooks.
- Git runs with `GIT_CONFIG_GLOBAL` pointed at the null device and `GIT_CONFIG_NOSYSTEM=1`, so your own and the
  system git configuration are ignored, and with `core.hooksPath` set to the null device, `core.fsmonitor=false`,
  `core.symlinks=false`, `protocol.ext.allow=never`, `protocol.file.allow=never` (for remote clones),
  `submodule.recurse=false`, an empty `credential.helper`, the Git LFS filters blanked, `GIT_LFS_SKIP_SMUDGE=1`
  and `GIT_TERMINAL_PROMPT=0`. Inherited `GIT_*` environment variables are dropped.
- Programs are started with argument lists, never through a shell. Repository names are validated against a
  strict pattern. File names from a repository are never used as command arguments; object ids are passed to
  git on standard input. Nothing is `eval`ed.
- gitleaks is run on the bare clone, so a `.gitleaks.toml` or `.gitleaksignore` inside the repository cannot
  switch rules off.

**With `--deep`** files are written out (symbolic links as plain files) and npm is run with `--ignore-scripts`
for install and audit. Unless `--no-build` is given, the project's own `build` and `test` scripts are then run:
that is the repository's code running as you. They get a minimal environment (`PATH`, a temporary `HOME`, a
temporary npm cache) so they do not inherit tokens from your shell or your `~/.npmrc`, they are stopped after a
time limit, and any processes they leave behind are killed. This is damage limitation, not a sandbox.

**Output is masked.**
- Secret values are reduced to a rule name, a place, a date and at most the first 4 characters (and never more
  than a quarter of the value) as soon as they are read from gitleaks, and the values are dropped before the
  report is built. gitleaks output is read from a pipe; no report file is written.
- Email addresses are masked where they are found, and every string in the report passes through a second
  masking step before it is printed.
- Text that comes from a repository (file names, branch names) has control characters, terminal escape codes
  and text-direction characters escaped, and is length-limited.
- File contents, page titles and the output of builds are never copied into the report, apart from short
  pattern-limited fragments (a masked email address, the first two letters of a user name, a Python package
  name). This matters when an AI agent reads the report: a file cannot smuggle sentences of instructions into
  it through this tool. File names are shown and can contain arbitrary words, so the skill tells the agent to
  treat everything from a repository as data.
- When asking GitHub for open secret-scanning alerts, `hide_secret=true` is sent and only the number of alerts
  is used.

**Network.** The tool contacts: GitHub (via `gh`, and `git clone` over https from `github.com` /
`gist.github.com`); the GitHub Pages address GitHub reports for a repository; and the front page of each host
found in the code that ends in one of a fixed list of hosting domains. Those requests are `HEAD` or `GET`
only, with a 5 second limit, and redirects from hosting addresses are not followed. `localhost` addresses are
never contacted. `--no-network` turns the site checks off. With `--deep`, npm contacts the npm registry.
There is no telemetry.

**Temporary files.** One folder is created with `mkdtemp` under the system temporary directory, readable only
by you, and removed on normal exit, on error and on SIGINT / SIGTERM / SIGHUP. A hard kill (`kill -9`) or a
power cut can leave it behind; it is named `repo-safety-check-*`.

## Known weak spots

- The built-in secret patterns (used when gitleaks is missing) are few. Install gitleaks.
- `REPO_SAFETY_CHECK_MIRROR`, `GH_BIN` and `GITLEAKS_BIN` are environment variables that redirect where clones
  come from and which programs are run. They exist for testing and offline mirrors. Anyone who can set your
  environment variables can already do worse, but do not set them from untrusted input.
- The tool trusts `git`, `gh`, `gitleaks`, `npm` and `node` as found on your `PATH`.
- A secret hint shows up to 4 leading characters. For most key formats that is a fixed prefix (`AKIA`, `ghp_`),
  but for a free-form password it is real information about the value.
