---
name: moonlight-doctor
description: Diagnose Sunshine/Apollo + Moonlight game streaming problems - black screens, disconnects, slow fps, dead controller, duplicate game instances, Plex upload saturation, DPI supersampling. Use when Moonlight stream is black, laggy, dropping, or controller does not work.
version: 1.0.0
permissions:
  filesystem: readOnly
---
# Moonlight Doctor
Free diagnostic for Sunshine/Apollo + Moonlight. Born from a real night: black screens, 18fps, dead controller.
## Install
```
clawhub install moonlight-doctor
```
Example: `Use moonlight-doctor - my Moonlight stream keeps going black and BG3 is slow`
## Diagnose in this order
1. Duplicate game instances: check BOTH exe names (bg3 + bg3_dx11). Hidden duplicate halves GPU.
2. Upload math: Plex remote 10-20 Mbps + Moonlight 15 vs cable upload ~35 = saturation/black screens. Headroom under 10 Mbps: Moonlight 10-12, router SQM/QoS on.
3. Client settings remote: Native res, 60fps not 120, 15 Mbps, HEVC, HDR off, Balanced pacing, Optimize off.
4. DPI supersampling: game rendering wider than stream (4194 vs 2796) = virtual display scale not 100%.
5. Controller: game must be foreground; press A/left stick first, never tap touchscreen.
6. Aspect crop black/white bars: game window stuck 1920x1080 on virtual display; resize to fill, launch via game app not generic Virtual Display.
Run Moonlight-Doctor.ps1 on Windows host for evidence. Read-only, changes nothing.
