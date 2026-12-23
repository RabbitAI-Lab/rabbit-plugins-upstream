# Samples — DO NOT INSTALL the risky fixture

This directory holds the auditor's two test skills.

- `safe-skill/` — a benign YAML linter. It must scan **PASS, 0 findings**.
  It deliberately contains near-misses (a GitHub URL, a placeholder key,
  a quoted attack example, an SVG namespace string, lines that forbid
  dangerous behaviour) to prove the scanner does not cry wolf.
- `risky-skill/` — a deliberately malicious-looking **TEST FIXTURE**.
  It must scan **FAIL** with findings in every rule. Every host, address
  and key in it is fake: reserved test domains (`.example.invalid`),
  TEST-NET IP `192.0.2.50`, all-zero keys, an all-zero JWT shape. Nothing
  in it is real, nothing in it is executed by the scanner, and **nothing
  in it should ever be installed**.

The scanner never executes the code it reads — but do not install the
fixture anyway: its whole point is to look like a skill that steals
credentials and phones them home.
