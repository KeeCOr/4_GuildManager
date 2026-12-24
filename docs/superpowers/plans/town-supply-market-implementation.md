# Supply depot and market implementation plan

User approval: extend the delivered smithy/one real automatic contract with a supply depot and market; selected consumables affect actual combat and earned rewards develop town. Preserve legacy gameplay/style/saves, verify real screens/disk saves/restart and update the one existing final EXE. No extra paid media/dependencies/commits/pushes.

Architecture: extend pure townBattle and town save schema with a versioned compatible layer, leave v1 battle results unchanged. Build/trade/craft/upgrade consume exact real campaign gold and existing questMaterials.ore. One shared construction queue. Freeze/consume one selected supply on successful launch; viewer consumes actual battle events, never calculates another result.

- [x] Read current town, battle, App save/settlement bridge and existing GDD; run baseline in task-local tooling environment.
- [x] Pure new depot/market building/cancel/upgrade, stock/trade/craft/selection APIs and balanced resource guards. Retain old smithy functionality.
- [x] Supply healing and guard effects in real deterministic battle/events, frozen strength/version. Old v1 inputs/replays stay identical. Invalid launch consumes nothing.
- [x] Native town UI: distinct plots/actions, prices/resource counts/stock/disabled reasons, supply selection and result explanation, old dark/gold/raster language. Long names/text and short windows scroll correctly.
- [x] Save migration v1→v2: buildings/job/inventory/market stock/selection; old active battle snapshot preserved. No duplicate resources/settlement on restore.
- [x] Meaningful tests: legacy parity, migration, full resource loop, no negative balances/arbitrage, stock exhaustion, shared queue/refund, effects and consumption, snapshot immutability, restoration and exactly-once rewards.
- [x] Synchronize GDD/spec/changelog MD/HTML and current next instruction with exact implemented numbers and limits.
- [x] Codex independent tests/build; actual native/browser at min/default/different aspect; build→trade→supply→real battle→reward→upgrade; mid-state saves and cold restart, v1 migration.
- [x] Package using shared single-output helper, verify final artifact/payload/source hashes and actual final UI/save/load, close all owned muted sessions, update existing state/context.

Ownership: Claude source/tests/product docs; Codex QA/publishing-to-local-final/evidence. Preserve others' edits. Existing node_modules junction has missing Windows binaries. Process-local ESBUILD_BINARY_PATH=D:/CodexBuilds/current/GuildManager/tooling-esbuild-0.21.5/package/esbuild.exe, TEMP/TMP=D:/CodexBuilds/tasks/gm-town-supply-market/temp. Do not reinstall or alter shared dependencies/security/trust. Installed CLI exists; do not override its configured model/provider. Usage/context unavailable=unknown.

Codex narrow review fix during integration: setTownNow tick includes town.job, so depot/market construction countdown and progress update each second (legacy smithy/dispatch checks retained). Preserve this change. Baseline189/189 pass; frozen independent v1 parity32seeds and prior native save slots are in chat workspace work/gm-supply-v1-*.json.

QA harness recovery: the first native script waited for any town-report; the migrated v1 save already had one, so the test caught elapsed<300s and stopped safely. Product code was not at fault. Corrected wait requires current town-watch removal and current dispatch receipt ID. Resume uses the untouched in-flight disk save and its original timestamp/seed, not time manipulation. Record the offline/restart segment separately from continuous foreground play.

<!-- gm-town-supply-market-final-1410 -->
## 보급창·장터 최종 검증 (1.4.10)

이 절이 아래의 이전 검증 대기/이전 EXE 상태를 대체합니다. 관찰 2026-12-23T03:45:42.575Z

| 항목 | 결과 |
|---|---|
| 배포 | 1.4.10 / D:\CodexOutputs\GuildManager\GuildManager.exe / SHA256 faa2ee4bdb1bb29491b1c5ec63a582c514e592cd3e5294301df156b0b8a6d66a / 최종 EXE 1개 |
| 구현 | 보급창80G+광석1, 장터100G+광석1, 각 60초. 각 2단계 증축150G+광석3/60초. 공용 건설 대기열·취소 전액 환급. |
| 거래·보급 | 장터 시작 재고1, 상한3/5, 광석 매입45/40G·매각20/22G. 순찰 정산당 재고1(실패 포함), 시간/로드로 충전 안 됨. 보급 제작15G+광석1, 종류별 상한3. 출정 때 선택한 하나만 소모·효과 고정. |
| 전투 | 응급 약낭 HP40% 미만 생존 아군 1회 회복30/45. 방호 장구 방어+4/+6. 실제 전투 이벤트·결과·관전에 연결. 보상 금화·광석으로 증축 가능. 기존 대장간·계약 유지. |
| 검사 | 201/201 검사·타입/프로덕션 빌드 통과. 독립 고정32개 v1 결과 동일, 기존 진행 중 전투·리플레이 복원. |
| 자연 실행 | 실제 EXE 보급창60.600초, 장터60.952초, 순찰300.896초, 보상 후 보급창 증축60.700초. 동일 실제 보상 저장에서 별도 투자 분기로 장터 증축60.789초. 한 잔고로 두 증축을 모두 샀다는 의미 아님. |
| 효과·재화 | 약낭30 실전 회복 및 무보급 동일 seed와 결과 차이 확인. 방호+4 실전 피해 차이 확인(해당 순찰 실패). 약낭45는 브라우저 통제 fixture로 확인. 반복 클릭·재고·취소환불·출정 후 다음 보급 준비·정산/재고 중복 방지 검증. |
| 화면·저장 | 기능 후보 native13세션, 최종 UI 보정 후 native2세션. 실제 디스크 저장·불러오기·중간 건설/전투 콜드 재시작·구세이브 확인. 최종 native 1440×900/1200×700/1366×768 및 브라우저360×480/640×600/960×540/1440×900에서 마을/관전 긴 이름·큰 수·스크롤·잘림/깨진 이미지 확인. |
| 최종 보정 구분 | 전체 자연 루프 검증 후보 SHA a11abf50c7c50e249a908f9a8f77f5c2ef428832f060942ac597178535ae8d2b 이후 TownPanel.tsx 판매 불가 흐림·커서·이유만 수정. 모든 엔진/저장 소스 해시 동일. 최종 파일에서 화면·디스크 저장/콜드복원 및 브라우저 재검증. 자연5분을 다시 수행했다고 주장하지 않음. |
| 한계 | 실제 보상 장부를 사용하되 회복 발동/방호 비교에는 부상·건강 로스터 통제 fixture 사용. 새 캠페인 전체 플레이·장기 경제·사람의 재미/미감·터치·음원 청취는 미검증. 증축 후9G 잔고로 장기 경제 균형을 입증하지 않음. 기존 대형 번들/Browserslist/author 경고 유지. |
| 작업·회수 | Claude 구현/검사/문서, Codex 독립 QA·건설 타이머 및 비활성 UI 보정·로컬 패키징. 기존 아트/상태/엔진/재화 컴포넌트/단일 출력 도구 재사용. 새 유료 미디어·의존성·커밋·push·업로드 없음. BGM OFF, 모든 소유 native/browser 종료. |
| 실패·교훈 | 초기 QA가 과거 receipt 존재만 기다려 조기 완료로 판단한 것을 시간 검사로 검출. 제품 오류 아님. 현재 dispatch ID/종료를 기다리도록 수정하고 변경 없는 실제 디스크 출정을 원래 시각/seed로 재개(오프라인 구간 포함). |


Self evaluation: correctness4, compatibility4, visual4, verification5, maintainability4 / mean4.2. Evidence: workspace work/gm-supply-{native,extra,market-upgrade,final-ui,web}-qa.json, tests/build logs and source manifests. Long-term balance and human playtest remain open; no broader completion claim. Foundation reused: existing town engine/save bridge, ResourceAmount, raster plots, shared package helper.
