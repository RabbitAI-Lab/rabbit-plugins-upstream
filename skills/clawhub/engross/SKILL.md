---
name: engross
description: Typeset legal documents written in Markdown, such as agreements, NDAs, board consents, offer letters, and stock certificates, as PDFs ready to sign, with the engross CLI, which fills in [bracketed] placeholders, marks drafts, signs for a party, and attaches other PDFs. Use this skill when the user wants a contract or other company paperwork as a PDF, mentions engross, or has a Markdown draft with placeholders or signature blocks to make into a PDF.
license: Unlicense
compatibility: Requires shell access, and network access to install engross
---

# Engross

Engross typesets a legal document written in Markdown as a PDF in the style
of standard company paperwork: US Letter, a Times-like face, a centered
title, numbered clauses, signature blocks, and "Page 1 of 4" in the footer.
It fills in placeholders, marks a PDF as a draft while any is still open,
signs for a party, and attaches other PDFs. `engross --help` is the
authority on its options.

Engross lays out what a draft says; it doesn't check it. Whether a document
is fit for its purpose is for the user, and their counsel, to decide.

## Installation

```bash
engross --version
```

If it's missing, ask for the user's approval, then install it. Where the
user has Homebrew (`command -v brew`), on a Mac with Apple silicon or on
Linux, install it with Homebrew, which puts it on the `PATH`:

```bash
brew install artob/tap/engross
```

Otherwise, and on an Intel Mac, where Homebrew would build it from source,
install the latest release, which needs nothing else installed. On macOS
and Linux, this downloads the archive for the platform into a temporary
directory, checks its checksum, and installs the binary into
`~/.local/bin`:

```bash
(
  set -e
  case "$(uname -sm)" in
    "Darwin arm64")  target=aarch64-apple-darwin ;;
    "Darwin x86_64") target=x86_64-apple-darwin ;;
    "Linux aarch64") target=aarch64-unknown-linux-gnu ;;
    "Linux x86_64")  target=x86_64-unknown-linux-gnu ;;
    *) echo "no release for $(uname -sm)" >&2; exit 1 ;;
  esac
  url=https://github.com/artob/engross/releases/latest/download/engross-$target.tar.xz
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT; cd "$tmp"
  curl -LsSfO "$url"
  curl -LsSf "$url.sha256" | head -1 | shasum -a 256 -c -  # or sha256sum -c -
  tar -xJf "engross-$target.tar.xz"
  mkdir -p ~/.local/bin
  install "engross-$target/engross" ~/.local/bin/
)
```

Then check that `command -v engross` finds it. If `~/.local/bin` isn't on
the user's `PATH`, say so, and run engross by its full path meanwhile. The
archive's other files are licenses and credits; only the binary is needed.
The Linux builds need glibc 2.35 or newer (`ldd --version`).

On Windows (x86-64), download `engross-x86_64-pc-windows-msvc.zip` from the
same place, and check it against its `.zip.sha256` file with
`Get-FileHash`; `engross.exe` is at the root of the archive.

Engross can also be built from source, with Rust 1.100 or newer (Cargo,
as rustup installs it) and a C toolchain: `cargo install --locked engross`.
Built so, it runs the `qpdf` program to sign and attach, which has to be
installed, unless it's built with `--features libqpdf`, which takes a
C++20 compiler too.

## Workflow

1. Write the draft, or take the user's. Before writing or editing one, read
   [references/drafts.md](references/drafts.md): the Markdown conventions
   that make clauses, placeholders, and signature blocks.
2. List the placeholders that are still open:

   ```bash
   engross --check contract.md
   ```

   It prints each one, and exits with 65 if any is open.
3. Fill in the placeholders with values, from a YAML file or one by one:

   ```yaml
   # Each key is a placeholder's text, in any case, without its brackets.
   company name: The Poetical Science Company
   date of signing: December 10, 2026
   ```

   ```bash
   engross --check --fill values.yaml --set "purchaser name=Grace Hopper" contract.md
   ```

   `--set` overrides the file. Quote a value in the YAML file to fill it in
   as written: an unquoted `yes` or `no` fills in as `true` or `false`, and
   `--check` warns about it.
4. Make the PDF, `contract.pdf`, unless `-o` names another:

   ```bash
   engross --fill values.yaml contract.md -o contract.pdf
   ```

5. Read the report, a line on stderr such as `contract.pdf: draft, 2 open,
   2 to sign, 4 pages attached`:
   - `draft, N open`: N placeholders or drafting notes are still open. The
     PDF highlights them, and its footer reads "DRAFT", the count, and the
     draft's Git revision, or "not committed" if Git has no commit of it.
     `nothing open`: no placeholder is open in the draft.
   - `N to sign`: the PDF has N fields for an e-signature service, such as
     a signature and a date: fields, not signers.
   - `signed for NAME on DATE`, `not signed`, or `nothing to sign for NAME`:
     what came of `--sign`. `not signed` means that something is still open.
     After either of the last two, engross exits with 65, though it writes
     the PDF.
   - `N pages attached`: pages of other PDFs, after the document's own.
6. Look at the PDF if you can, and tell the user what's still open.

The input is always the Markdown draft: engross doesn't read PDFs, and it
won't overwrite its input. It attaches other PDFs without filling them in
or checking them, so what it reports covers the draft alone: look at the
attachments yourself, and tell the user if one is still a draft.

## Signing

`engross --sign NAME` signs the signature block whose `Name:` line is NAME
and whose `Signature:` is a placeholder: it draws NAME in handwriting over
the block's rule, writes the date on its `Date:` blank, and notes "Signed
electronically" and the date. `--date YYYY-MM-DD` gives the date, which is
otherwise today's. A run signs for one party; other blocks stay blank.
Nothing is signed while anything is open: fill in every placeholder, and
delete every drafting note, first.

```bash
engross --fill values.yaml --sign "Ada Lovelace" contract.md -o signed.pdf
```

A signature binds the party it names. Sign only for a party who has told
you, in so many words, to sign for them; never on your own initiative, nor
for anyone else. Then check that engross exits with 0, and that the report
says `signed for NAME`: if it signs nothing, it writes the PDF unsigned,
and exits with 65.

A signature block with `{{signature}}` fields is for an e-signature service
instead, which finds the invisible markers in the PDF and places its fields
there. Engross doesn't sign those.

## Reference

- Options: `-o FILE`, `--check`, `--fill FILE`, `--set NAME=VALUE` (which
  repeats), `--sign NAME`, `--date YYYY-MM-DD`, `--author NAME` (for the
  PDF's metadata), and `--font NAME` (by default, Times New Roman if it's
  installed, and otherwise the bundled Liberation Serif).
- `ENGROSS_FILL`, `ENGROSS_DATE`, `ENGROSS_AUTHOR`, and `ENGROSS_FONT` give
  the options of the same names. Engross reads them from a `.env` file in
  the working directory too.
- Exit statuses: 0, done; 2 or 64, bad usage; 65, bad input (open
  placeholders with `--check`, `--sign` signing nothing, invalid YAML in
  the values or the front matter, or wrong `{{markers}}`); 66, a missing
  input or attachment; 69, `qpdf` missing (in a build from source); 73,
  the PDF can't be written.
  The error on stderr says what's wrong.
