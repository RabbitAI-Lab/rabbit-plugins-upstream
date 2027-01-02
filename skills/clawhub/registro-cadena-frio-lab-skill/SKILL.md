---
name: registro-cadena-frio-lab
description: Laboratory cold-chain log review - temperature excursion minutes, degree-minutes, longest excursion and compliance status against a storage band (2-8 C default).
homepage: https://www.peptidospty.com/
license: MIT
---

# Registro de Cadena de Frío — Laboratory Cold-Chain Review Skill

> **Disclaimer:** For laboratory research use only. Not medical advice.

## Purpose

Guide laboratory assistants and software agents through a structured review of
refrigerator/freezer temperature logs for research materials, producing
excursion metrics instead of eyeballing raw readings.

## When to use

- Reviewing a 2-8 °C refrigerator log after a shipment or storage period.
- Auditing cold-chain records attached to a Certificate of Analysis.
- Deciding whether an excursion was minor or major under lab SOP thresholds.

## Inputs

- Timestamped readings: minutes from log start and temperature in °C.
- Allowed storage band (default low 2 °C, high 8 °C).
- Optional minor-excursion thresholds (default 30 minutes out of range and
  60 degree-minutes).

## Procedure

1. **Sort and validate:** order readings by time; require at least two;
   reject duplicate timestamps and non-numeric temperatures.
2. **Interpolate:** treat temperature as linear between readings; split each
   segment where it crosses the low/high band bounds.
3. **Integrate:** sum in-range minutes, out-of-range minutes, and
   degree-minutes above/below the band (trapezoidal).
4. **Merge excursions:** join adjacent out-of-band spans; record excursion
   count and the longest continuous excursion.
5. **Classify:** `compliant` if never out of band; `minor-excursion` if out
   of range <= minor minutes and degree-minutes <= minor threshold; otherwise
   `major-excursion`.
6. **Report:** total/in/out minutes, percent in range, min/max/mean °C,
   degree-minutes above and below, longest excursion, status. State that
   usability decisions belong to the lab's own SOP and quality unit.

## Reference implementation

Maintained alongside resources for [péptidos en Panamá](https://www.peptidospty.com/):
npm/PyPI/crates/RubyGems/pub.dev packages named `registro-cadena-frio-lab`
(pub.dev: `registro_cadena_frio_lab`).

Homepage: https://www.peptidospty.com/
