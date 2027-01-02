# Contributing

Thanks for helping the jelly wobble better!

1. Fork, branch, and keep changes focused.
2. New presets: copy a file in `presets/`, keep the schema, and run
   `python3 softbody.py preset validate presets/<name>.json`.
3. Run tests before opening a PR:
   `python3 -m unittest discover -s tests -v`
4. Demo changes must stay single-file, zero-dependency and offline
   (no CDN, no network calls).
5. Keep content all-age and non-sexualized: blobs, cloth, hair,
   antennas and accessories.
6. Update both `README.md` and `README_CN.md` when behaviour changes.
