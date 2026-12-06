# Scene drag and hired mercenary roaming

User requested drag-to-move scene and some hired characters moving. Preserve latest1.4.4 audio/results/UI/saves/frame-switching and all existing dirty changes. Claude availability check failed OAuth refresh; use existing project-authorized Codex fallback without changing authentication. Existing writing-plans skill path is unavailable; this plan follows verified project guidance.

Completion contract: empty room/background left-drag or one-touch pans in screen pixels, clamped so it never exposes avoidable empty bands; preserve click-to-focus, wheel/pinch, reset, mercenary drag/drop and UI scrolling. Clicks after actual pan must not activate rooms. Room titles/control/character actions never initiate pan. Reset restores camera/pan. Resize/focus clamps pan, camera is presentation only.

Idle hired mercenaries periodically move horizontally then pause inside current room/foreground-safe layer; stable individual phases, no gameplay RNG or save mutation. Existing raster frames remain. Hover/focus/selected character and all character dragging pause roaming; background/reduced-motion suspend. Roaming visual/button move together, actual world anchor and assigned room stay unchanged. Use a single presentation RAF, not re-render the whole App each frame. Respect dense neighbors and prevent back-layer movement into opaque foreground furniture. No new generated art or false claim of new walking frames.

- [x] Checkpoint current targeted files; test camera clamp and bounded deterministic room paths first.
- [x] Implement pure geometry plus pointer gesture/click gating; integrate isolated DOM roaming presentation with safe cleanup and reduced/hidden pause.
- [x] Run existing tests/build; actual browser blank drag vs click, zoom/reset/resize, character click/room drop, live positions/frame switching, pause/reduced motion, narrow/long text. Verify save/room state unchanged by roaming and restored on load.
- [x] Rebuild existing final EXE with latest audio intact, actual hidden EXE render and isolated save/restart check. No foreground disturbance or global sound changes.
- [x] Synchronize GDD/spec/changelog MD+HTML, next instruction and context with direct evidence/limits. No commit/push/upload. Existing reference direction Fallout Shelter/Tiny Tower floor readability retained, no new external-reference play claim.

Outcome: 144/144 tests, TypeScript/Vite build, web 1440x900/800x600/640x600, touch and reduced-motion, native offscreen 1440x900/1200x700, real room drag, save/spend/load and full process restart verified. Native moving button positions sampled. Final1.4.5 preserves concurrent hidden-startup/save-path and NPC guide work. No foreground/global-volume changes. Final SHA256 04638a72c279bd53c0d10c7784007c353c4499f6e49efb64780ce0a98fdc44dd. GDD/spec/changelog pairs and next instruction/context updated.

Final concurrent repackage verification: SHA256 488001e463affa63692b30525f4e5ae132e6c4400338f770a973a3227f48c538, payload c14b91227b16a73e3a10a9b2fc398bb992b3c65ac6d6836543ad113b715256d7. Packaged main/preload/saveStore/startupOptions/index/JS/CSS equal latest source. Final portable rechecked pan, load/save, complete restart and moving actors. Owned sessions closed.
