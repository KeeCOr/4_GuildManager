# Town smithy and first automatic contract implementation plan

Goal: user-approved first complete town build → smithy preparation → one actual automatic combat contract → return/reward/save/restart loop, followed by one final portable at the existing path.
Spec: docs/design/town-auto-battle-expansion-proposal.md. Approved scope is one smithy and one regular contract. No full town economy, new paid media, destructive migration, unrelated changes, commits or pushes.
Architecture: keep legacy quests untouched; isolate versioned town/battle reducer, deterministic events and settlement. Add optional versioned save state. Use existing React/TypeScript/Electron/raster assets. Keep current 5min natural dispatch and crystal instant-complete semantics for the added contract.

- [x] Recheck original sources/HP/save rules and baseline tests. Record actual costs/time/reward choices as bounded first-loop values. (Claude 2026-12-23; baseline 172/163 pass/8 esbuild-env fail)
- [x] Pure town/battle state module + meaningful tests: build/cancel/finish/forge, seeded attack/guard/heal, failure/win, exactly-once resource settlement, offline completion and corrupt/legacy normalization. (`src/utils/townBattle.ts`, `tests/townBattle.test.mjs`)
- [x] Town screen with existing guild entry, smithy construction and one clear forge preparation; no duplicated legacy facility effects. (`TownPanel.tsx`; source only, real screen unverified)
- [x] One regular contract with real assigned available mercenaries and actual stats, at least warrior/archer/cleric roles supported; reserve party against other dispatches, apply results to real campaign and release party on return.
- [x] Viewer with actual event-based HP/actors, playback controls, no fabricated outcome, background/offline completion independent of viewing. Existing sprites preserved (static cropped sprites + outer-container motion; frame switcher untouched).
- [x] Save/load all town/forge/dispatch/history/settled data through existing save system. Freeze dispatch input against later equipment/forge changes.
- [x] Synchronize GDD/spec/update MD+HTML and existing next instruction with exact rules and implementation limits. No claim of QA not performed.
- [x] Independent tests/build and actual native/browser verification at min/default/other ratio; real construction, forge, dispatch, time-independent seeded outcomes, cost/reward/party state, mid-state save/load, complete restart, no duplicate rewards.
- [x] Package via existing shared single-output pipeline preserving previous EXE until successful replacement; verify final live bundle matches source build, repeat screen and disk save/restart; close all owned muted sessions. Update existing state and scoped shared context.

Ownership: Claude implementation/tests/product docs; Codex independent verification/QA/packaging/evidence. Shared dirty worktree: preserve others' edits and recheck before editing. New media generation/purchases forbidden for this scope. Usage/context remaining unknown unless provider reports it.

Baseline tooling observation (Codex): canonical node_modules is a pre-existing junction to older checkout; @esbuild Windows binary missing. Exact locked esbuild0.21.5 binary acquired in task-only D:/CodexBuilds/current/GuildManager/tooling-esbuild-0.21.5/package/esbuild.exe. Run npm test/build with process-local ESBUILD_BINARY_PATH pointing there; do not reinstall/change shared junction or package lock. With this override baseline175 tests:174pass/1skip/0fail (hidden startup test requires owned D TEMP). Codex log work/town-baseline-tests.log. Codex will handle environment in independent checks.

Codex baseline recheck with owned TEMP/TMP=D:/CodexBuilds/tasks/gm-town-first-loop/temp:175/175 pass, no skips. Use this environment for final verification.

<!-- gm-town-first-loop-final:start -->
## 마을 첫 순환 — 최종 EXE·실행·저장 검증 완료

| 항목 | 직접 확인 결과 |
|---|---|
| 최종 상태 | 사용자 승인 범위인 대장간 1곳·무기 연마 1종·일반 계약 1종의 건설→준비→자동 전투→귀환/보상→저장 복원 구현 완료. 아래 소스 전용/EXE 대기 기록은 해당 검증 전 시점이다. 전체 마을/다른 건물/기존 모든 계약의 전투 전환은 포함하지 않는다. |
| 최종 실행파일 | D:\CodexOutputs\GuildManager\GuildManager.exe · version 1.4.9 · 91720355 bytes · SHA256 abd4155d08eb76b67365da1e1ed6db95b1fb587277801fec056fd9ca29f982ee. 최종 폴더 EXE 1개와 current-release.json 해시 일치. 기존 단일 배치기로 성공 후 교체, 중간 실패 시 이전 파일 보존. |
| 실행 내용 | 마을 버튼→길드 외곽 부지/길드 본부 입장. 착공120G/2분·중간 취소 전액 환불. 연마40G/다음 순찰 기본공격+6, 최대1회 준비·출정 시 소모. 순찰2~3명/컨디션20 이상/5분. 실제 순서 기반 공격·보호·치유·전투불능 이벤트, 관전 배속/재생 제어와 정산 분리. 첫 계약은 무사망이며 전투불능은 부상으로 귀환. 기존 장비/패시브 중 새 엔진에 반영되는 항목과 미구현 전용 행동은 아래 현재 구현 표를 따른다. |
| 최종 소스 검사 | npm test 189/189 통과(새 townBattle 테스트14개 포함), tsc/Vite build 통과, git diff --check 이상 없음. 기존 Browserslist/큰 번들·author 경고 유지. 최종 소스 358파일 체크포인트 일치, root/electron/task dist 6파일 일치. 최종 live JS ./assets/index-BbvJ6hhh.js SHA 7fe6ceeeee2fc8b49a54ccc5f2cbcdcc03bdaf42e367bd10b71594900fa5c429, ASAR SHA 211c5e21dbc161c6f40c5dae331365efa35e4126a30e113d3fbbae5585ed916c. |
| 실시간 전체 순환 | 첫 후보 EXE a130ec40a8036f4d2386944166333dff1825d1962b3661cc5fba6ddf95c1b6dd에서 실제 착공 후 120598ms, 실제 순찰 후 300624ms에 완료. 시각 조작/검사용 즉시완료 없이 건설·출정 중 저장/완전 재실행·자연 귀환을 확인. 시작380G→건설120G→연마40G→수입132G=최종352G, 명성5→8, 광석0→2. 보상150−급여18 검산. 귀환3명 HP/컨디션·전투 이벤트 최종HP 일치, 재열람/재실행 중복 지급0. |
| 후보와 최종의 구분 | 실시간 전체 순환 후 변경한 게임 소스는 BattleViewer.tsx의 기존 알파 여백 보정 재사용뿐이며 전투/정산/저장 엔진은 해시 동일. 최종 EXE에서는 실제 만료된 원래 파견 저장을 불러와 동일 결과 1회 정산, 별도 실제 출정→수정1개 즉시 완료→디스크 저장→완전 재실행에서 동일 seed 승패·금화·수정 보존 확인. 최종 파일 자체에서 7분 자연 대기를 다시 수행한 것은 아니다. |
| 실제 화면 | 최종 native의 기본/최소/다른 비율(1440×900,1200×700,1366×768; 초기 콘텐츠1424×861 포함) 경계 확인. 기존 캐릭터 여백만 제거해 전투 인물 가시 크기 개선, 이미지/프레임 원본 보존. native 실제 렌더 육안 열람. 동일 최종 JS의 별도 브라우저 통제 저장으로 360×480/640×600/960×540/1440×900 긴 이름·마을/관전8개 레이아웃 가로 넘침0·깨진 이미지0·실제 자동 재생 HP 변화 확인. 통제 브라우저 시각 이동 사례와 native 실제 자연 완료는 구별한다. |
| 저장 호환·무음·종료 | 실제 이전 town 필드 없는 저장 파일을 격리 프로필에서 불러와 용병 ID·기존 시설·방 레벨 보존, 새 마을 빈 부지·파견 없음 확인. 모든 테스트는 --start-hidden/--mute-audio 및 GameBgm OFF. native 소유7세션 종료 확인, 별도 브라우저 종료 및 소유 preview5189/검수9490·9491 리스너 종료. 사용자 저장·전역 음량·기존 실행 세션 변경 없음. |
| 담당·복구 | Claude가 핵심 모듈/화면/App 연결/14검사·제품 문서 동기화, Codex가 긴 글자/작은 창·사용자 문구·알파 여백 보정과 독립 검사·패키징·실행 QA/최종 기록. 기존 node_modules는 다른 체크아웃의 junction이며 Windows esbuild/app-builder/7zip 실행 파일 일부가 없었다. 같은 버전 esbuild0.21.5와 기존 캐시 app-builder4.0.0/7zip5.2.0/엔진33.4.11을 D 작업 전용 경로에서 프로세스 한정으로 사용. 공유 설치·잠금·인증/신뢰·보안 설정은 바꾸지 않음. |
| 한계·학습 | 실제 자연/즉시 실행 파티는 전사·궁수·도적이며 성직자 치유는 자동회귀 검사로 확인. 모든 기존 계약/던전/원정의 실플레이, 실제 터치, 사람 재미/장기 경제·미술 선호는 미검증. 신규 생성/구매/의존성 추가/커밋/푸시/외부 게시 없음. learning_result=applied; rule_target=첫 폐쇄루프/동일결과/단일정산/저장호환; foundation_result=reused(기존 saveStore/파견상태/귀환연출/래스터/알파경계/package-electron). |
<!-- gm-town-first-loop-final:end -->

Self-evaluation (agent-self-evaluation): accuracy4/5 (candidate natural timing and final replay distinguished; human perception not measured), completeness4/5 (requested slice delivered, wider town intentionally future), clarity4/5 (GDD current table and bounded limits, old histories retained), actionability5/5 (one tested portable ready), conciseness4/5 (tool recovery made process longer). Average4.2. Improvements: future engine parity/party snapshot schema version discipline; real-player readability/economy evaluation. User likely agrees about functional delivery; taste remains their judgment.
