# Contract choice and next-dispatch comparison — Implementation Plan

User approved proposal 1 and 2 on 2026-11-07 in Guild Manager chat. Implement only these two, preserve existing medieval guild art, balance/formulas, room layout/layers and raster frame switching. No contract-world consequences (proposal3).

Acceptance: current canonical source verified against registry path/origin/branch; baseline is dirty and must be preserved. Claude owns implementation/tests and existing MD/HTML documentation. Codex owns independent browser/EXE QA, packaging and final delivery. Expectation checkpoint: no guaranteed-success claims, no forced party replacement, no fabricated legacy snapshot. Reject implementation if these fail, if prerequisites leak, or if original features/saves are lost.

## Task 1: Consistent contrasting offers
- [x] Test shared quest-pool generator before implementation: unique IDs/capacity, exclude active and locked prerequisites, normal low-level roster choice and specialist contrast when eligible, graceful missing categories, higher guilds still have training option, old saves with no pool use same generator.
- [x] Consolidate duplicate drawQuestPool in App.tsx and utils/quest.ts into one authoritative utility, retain computeGuildLevel/normal tier progression and original pool count. Update all callers, including migration, to pass completedQuestIds.
- [x] Reserve one existing growth/low-base-risk eligible contract and one distinct specialist eligible contract (trapFocus or existing role-based challenge) within unlocked tier ceiling when available. Preserve original random higher-tier admission for remaining slots. No new contracts/changed rewards/times/formulas. Specify actual category thresholds and fallbacks in docs. Low-risk is base comparison, not roster suitability/success guarantee.
- [x] Add compact readable purpose labels and one brief explanation to existing contract UI, no automatic assignment and no growing persistent screen overlay. Missing valid category may omit label; don't invent candidate.

## Task 2: Carry first-result judgment into next dispatch
- [x] Test first party snapshot capture by value; optional legacy-field restore without fabricated historical stats; replacement/retained/missing/spirits and result success/failure; saving pending comparison and restoring it; duplicated events don't overwrite first history.
- [x] Extend learning state with optional bounded snapshot on first real dispatch (id/name/class/element/condition; only needed fields), retaining firstPartyIds and existing six-step progression. Capture first result as existing result state does; use real current roster for availability and current condition. Old saves without snapshot must show explicit missing historical data.
- [x] Present first result plus previous/current selected roster changes and current availability in each selected contract's existing detail during redispatch learning. Distinguish changes in condition from outcome causes: don't claim RNG outcome was caused by a particular actor without evidence. Result text remains authoritative.
- [x] Allow retaining a party; optional short decision-reason choices (e.g. condition/role/maintain) persisted in learning state. Never require replacing someone to finish, never block normal dispatch for missing reason. Existing first party wipe/fire/dead spirits do not block learning. No new reward/failure clock.
- [x] Keep small-window/long-name wrapping, internal scroll, accessible labels. Reuse current frame/material styling.

## Task 3: Integration and synchronized records
- [x] npm test and npm run build. Review scoped diff. Update existing GDD MD+HTML, 기획서 MD+HTML, 업데이트 내역서 MD+HTML and next instruction: actual conditions, legacy handling and verification limitations. Preserve older records but supersede contradictory current claims. Record references from approved proposal: Battle Brothers devblog95 (contract consequences only comparison inspiration; no world sim), Red Hook PSBlog2014 (roster recovery), Bethesda support34926 (first quest onboarding). Official text inspected, not direct reference-game play. No new art/assets/dependencies.
- [x] Codex independently tests actual UI first dispatch→finish→read result→inspect→next roster comparison (changed and retained party), test profiles only; legacy save, long names, narrow/desktop. Save+mutate+load and complete EXE restart+load with same isolated userData.
- [x] Build and copy new dist runtime files into electron/dist without deleting preserved unused assets; package via electron npm run dist, final D:/CodexOutputs/GuildManager/GuildManager.exe only. Verify final metadata/hash and live payload matches new dist, rerun critical UI/save workflow in actual final EXE. Close owned test processes.
- [x] Claude completes synchronized documentation after fresh QA evidence, Codex verifies documentation doesn't change runtime hash. No push/upload/commit. User gets final EXE link and tested limits.

Reference official texts previously read in this chat:
- https://battlebrothersgame.com/dev-blog-95-contract-changes/
- https://blog.playstation.com/2014/12/06/madness-awaits-youin-the-darkest-dungeon/
- https://help.bethesda.net/app/answers/detail/a_id/34926/

Completion 2026-11-07: Claude authored questPool regression tests before session cap, Codex fallback completed remaining implementation/docs and independent QA. 102 tests pass, final live payload JS index-BwFzvzo2.js matched source. Final EXE SHA bafda8215b2fd5a39379b94bcee03dbc1054df22cb14cb46c6cc6c4ebb75b657. Existing shared-source dirty edits preserved; no new remote actions. See synchronized next_improvement_instruction.md for exact scope/limits.
