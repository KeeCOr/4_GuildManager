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

# GuildManager Next Improvement Instruction

<!-- gm-town-supply-market-1410:start -->
## 마을 보급창·장터 1.4.10 — 현재 구현 기준 (소스·테스트·웹 빌드 통과 · Codex 네이티브/EXE QA 대기)

이 절이 마을의 현재 기준이다. 아래 첫 순환 절의 `대장간 외 건물·보급소/시장 미구현`, `town v1`, `engine v1` 문구는 이 절로 대체된다. 최종 EXE(1.4.9)는 아직 이 변경을 포함하지 않는다. 수치는 `src/utils/townBattle.ts` 상수와 대조했다.

| 항목 | 현재 구현 |
|---|---|
| 범위 | 사용자 승인: 보급창·장터 부지 2곳 추가, 보급품 2종이 실제 자동 전투에 반영, 순찰 보상(마력 광석)으로 마을 성장. 기존 대장간·무기 연마·보급로 순찰 훈련·기존 계약/던전/원정·즉시 완료 유지. 새 화폐·유지비·시간 경과 재고 보충 없음. |
| 건설·증축 | 보급창 80G+광석1 / 60초, 장터 100G+광석1 / 60초, 2단계 증축은 둘 다 150G+광석3 / 60초, 최고 2단계. 대장간(120G/2분) 포함 공사 대기열 1개 — 동시에 하나만. 공사 중 취소 = 실제 지불한 금화·광석 전액 1회 환불(두 번째 취소는 환불 없음), 완공 시각이 지나면 취소 불가. 증축 중에도 1단계 기능 사용 가능. 오프라인·불러오기 시 현재 시각 기준 완공. |
| 광석 경로 | 마력 광석 = 기존 questMaterials.ore(새 화폐 아님). 보급로 순찰 성공 +2, 기존 불 속성·함정 계약 전리품. 첫 순찰 광석 2개로 보급창+장터 착공 가능(시작 380G 기준 금화 충분). 부족하면 화면에 부족량과 획득 경로를 표시. |
| 보급품 제작 | 보급창 1단계 이상. 응급 약낭·방호 장구 각 15G+광석1, 종류별 보관 한도 3개. 출정마다 1종 선택 또는 `보급 없이`. 재고 0인 종류는 선택 불가. |
| 응급 약낭 | 적 타격 직후 HP 40% 미만 생존 아군 중 비율 최저(동률 ID순) 1명을 전투당 1회 치료: 출정 시 보급창 1단계 +30 / 2단계 +45, 최대HP 초과 불가. 조건 미충족 시 미사용(소모, 환불 없음). |
| 방호 장구 | 전투 시작(라운드 0) 순찰대 전원 방어 +4 / +6(보급창 1/2단계), 전투 이벤트로 표시. |
| 소모·고정 | 출정이 받아들여질 때만 1개 소모(인원·상태·중복 출정 거부 시 소모 없음). 종류·단계·수치를 출정 스냅샷 `dispatch.supply`에 고정 — 이후 증축·제작·선택 변경은 진행 중 전투 불변. 귀환 후 환불 없음. 재고가 0이 되면 선택은 `보급 없이`로 돌아감. 보급은 난수를 쓰지 않아 보급 없는 엔진 v2 결과 = 엔진 v1. |
| 장터 | 마력 광석만 거래. 1단계 구입 45G / 판매 20G / 재고 한도 3, 2단계 40G / 22G / 5. 개장 시 재고 1. 구입 = 재고 −1, 판매 = 재고 +1(한도 도달 시 판매 불가). 구입가 > 판매가라 왕복은 항상 손해(1단계 −25G, 2단계 −18G) — 금화 생성 불가. 순찰 정산 1회마다(성공·실패 무관) 재고 +1(한도까지). 재열람·불러오기·다시 보기로는 보충 없음. |
| 표본 승률 | 시작 3인(무연마) seed 1~300: 보급 없음 205승(68.3%), 약낭 1단계 289(96.3%), 2단계 295(98.3%), 방호 1단계 260(86.7%), 2단계 279(93.0%). 보장값 아님, 약낭이 방호보다 강한 시제품 균형. |
| 화면 | 🏘 마을: 상단 금화·광석 보유, 부지 카드 4개(길드 본부·대장간·보급창·장터 — 기존 guild-hall/infirmary/merchant-caravan 배경, 화덕/무기대 소품 재사용; 빈 부지 점선·공사 중 회색+진행 바·완공 컬러), 공사 현황 띠(남은 시간·환불액·취소), 대장간/보급창/장터/계약 카드, 비활성 사유 문구. 광석 아이콘은 기존 UI/stone.png. 관전 창 `휴대 보급` 표시와 보급 사건 문구, 귀환 보고 🧰(보급)/🏪(장터 입고) 줄. 새 SVG/이모지 그림·유료 생성 없음. |
| 저장 | town version 2: depot, market, job{site,targetLevel,startedAt,completesAt,paidGold,paidOre}, supplies, selectedSupply, marketStock. version 1 → 2 자동 이관(새 필드 기본값, 진행 중·다시 보기 v1 파견은 engineVersion 1 유지, 결과 동일). 손상값: 단계 0~2 외 → 0, 재고·보유 범위 제한, 표와 다른 지불액·잘못된 단계·기간의 공사 폐기, 대장간 공사와 겹치는 공사 폐기, 수치가 표와 다른 보급 파견 폐기(다른 파견에 속하지 않은 파티만 대기중 복귀). 알 수 없는 버전 → 빈 마을. |
| 거래 연결 | App `runTownAction` 한 곳: 최신 마을·지갑 ref 읽기 → 음수 거부 → ref 동기 갱신 후 금화(state.gold)·광석(questMaterials.ore) 반영. 빠른 연속 클릭·오래된 값으로 중복 지불/환불 없음. 정산은 `settleTownDispatch` 한 곳, 공사 카운트다운 tick은 town.job 포함(Codex 수정 보존). |
| 검증 | Claude 실행: `npm test` 201/201 통과(신규 tests/townSupplyMarket.test.mjs 12개 — v1 지문 해시·v2 무보급 동일, 자원 순환, 가격차/재고, 제작 한도, 약낭·방호 실제 효과, 무효 출정 미소모·스냅샷 고정, 대기열/환불/증축, v1 이관, v2 왕복/손상, 1회 정산·입고, 화면 렌더, App 연결), `npm run build`(tsc+vite) 통과. 버전 root/electron package·잠금 파일 루트·index.html 제목 1.4.10(의존성 해석 변경 없음). |
| 대기·한계 | Codex 네이티브/브라우저 QA·EXE 패키징·실화면·실시간 대기·저장 재시작 **미수행(대기)**. 사람 재미·장기 경제 미검증. 릴리스 스크립트·커밋·푸시 없음. |
<!-- gm-town-supply-market-1410:end -->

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

## 2026-12-06 v1.4.8 출정 장면과 실제 귀환 보고

이 절이 현재 기준이며 아래 날짜별 기록은 각 작성 당시의 상태입니다.

| 항목 | 확인된 내용 |
|---|---|
| 동작 | 파견 확정 후 계약 창을 닫고 길드 입구에서 해당 용병의 기존 래스터 프레임을 이동시킨다. 이동은 바깥 요소에 적용해 원래 프레임 재생기의 이미지 보호 규칙을 유지한다. 실제 정산된 결과 페이지에만 참가자·HP·컨디션·부상/전사 상태를 연결하고, 사망자는 살아 귀환하는 것처럼 걷지 않는다. HP0 부상자를 전사로 바꾸지 않는다. 성공한 임무라도 부상/손실이 있으면 차분한 보고와 기존 손실 알림음을 사용한다. 기존 첫 파견의 가상 교체 비교는 계약 보기에서 다시 열며, 계약/확률/재화/급여/컨디션/저장/난수/자연 최소5분 규칙은 유지한다. |
| 검증 | 원래156개와 신규16개로 npm test172개 전체가 통과했다(작업 전155통과/1생략이던 숨김 프로필 검사를 작업 전용D TEMP에서 활성화). 원래 tsc/Vite 빌드와 Electron33.4.11 포장,373입력·11ASAR·73외부실행파일·기존214개 고유 인라인 이미지를 대조했다. 실제 후보/표준 파견은 각각308.0/308.2초였고, 실제 출정/귀환1회·완료 전 귀환0·참가자 상태·표시 수입과 실제 금화 변화·가상 교체 불변·결과 재열람/저장 콜드 복원시 재생0을 확인했다. 네이티브는 지원 범위3개 뷰포트의 경계를 검사했다. 별도 기존 Chrome158.0.8127.108 무창 브라우저에서는 같은 실제 패키지 서버의6개 파일 SHA를 대조하고 109.8px 이동과 기존 프레임 보호 규칙의 공존,360/640/1280 너비 실제 귀환 보고를 검증했다. 작은 화면 보고는 실제300초를 지난 변경 없는 네이티브 QA 저장을 불러온 통제된 오프라인 완료 사례이며 자연 새 계약 검증과 구분한다. |
| 실행본 | 표준 실행본 D:\CodexOutputs\GuildManager\GuildManager.exe; EXE SHA256 e29e7a02e09503d750003ffff7e347431bed82901313ccac2d2349be3ae6a5ea; ASAR SHA256 59782046b2fdfe29362cc8bd091968c196618728e3ca8a0f4aa93eb86f240046. 근거 D:/CodexBuilds/tasks/presentation-implementation-20261205/04. |
| 남은 확인 | 숨긴 네이티브 창의 합성 프레임이 정지/지연되어 네이티브 GPU 픽셀의 실제 움직임은 미검증이다. 실제 EXE 이벤트·DOM/CSSOM·정산 증거와 별도 Chrome의 렌더링 증거를 구분한다. 사람 청감·미적 선호·학습/재미·장기 캠페인과 기존 접수원 원본 느낌 미술 재평가 보류는 유지한다. 스크린샷 파일·신규 이미지/음원/의존성·설치·외부 게시/푸시는 없다. |


Scope: `C:\work\project-resume\games-latest\4_GM` only. Do not touch other projects. Do not revert unrelated dirty docs or worktree edits. This is an implementation-ready UX/system batch; build only when the full batch is complete and the user asks for a build.

## 1. Quest Risk Decision Preview

Improve the quest dispatch flow so players can understand why a party is safe or dangerous before launch.

- Add a quest risk summary to each selected quest: success rate, total death-risk band, highest-risk mercenary, expected condition drain, and the top 2 factors affecting the result.
- Make the risk explanation actionable: identify missing role, low effective power, weak element match, trap exposure, low survival, or poor condition/morale.
- Add a hard-to-miss warning state for parties below recommended power or with any mercenary above a high death-risk threshold.
- Acceptance: changing assigned mercenaries updates the risk copy immediately, and the same calculation source is reused by dispatch confirmation and quest card UI.

## 2. Mercenary And Equipment Recommendation

Add recommendation support that helps players choose the best available mercenary and equipment for a specific quest without auto-playing the game.

- On a quest, show the top 3 available mercenary candidates with reasons such as class fit, element advantage, trap ability, survival, morale, and equipment synergy.
- In the equipment modal or mercenary detail, show "recommended for current quest" item hints for the selected mercenary and explain the stat/passive tradeoff.
- Keep recommendations inspectable rather than mandatory: the player can ignore them, and manual assignment/equipment choices remain unchanged.
- Acceptance: recommendations are deterministic for the same state, handle empty inventory/roster gracefully, and avoid recommending busy or dead mercenaries.

## 3. Management Dashboard Clarity

Refine the management dashboard so the current guild situation is readable in one scan before the player opens detailed panels.

- Add a compact priority strip for immediate concerns: food runway, gold runway, idle mercenaries, wounded/low-condition mercenaries, active quests, and pending rewards.
- Group existing resource and guild stats by decision purpose: economy, roster health, quest pipeline, and progression.
- Add empty and overflow states for large rosters or no active quests so the layout stays stable at 100+ mercenaries and with 3x longer text.
- Acceptance: the dashboard identifies the next best management concern without requiring log reading, and no HUD/dashboard elements overlap at desktop widths.

## 2026-06-30 Completion Note
- Completed as v1.2.0: quest cards now expose shared risk summaries, warnings, top factors, candidate recommendations, equipment hints, and a compact management priority strip.
- Validation rerun in this batch: `npm test` passed 7 tests and `npm run build` passed.
- Next recommended batch: visual QA pass for the large dashboard and equipment modal at 100+ mercenaries and 3x Korean text.
## 2026-07-01 v1.4.1 Visual QA Recovery
- 장비 모달의 긴 장비명/추천 힌트/대량 인벤토리 상황에서 버튼이 줄바꿈되고 슬롯별 목록이 독립 스크롤되도록 레이아웃 방어를 추가했다.
- 신규 방 시설/업그레이드 자원 타입은 이전 저장 데이터와 호환되도록 optional 필드로 정리했다.
- 검증: `npm test` 9개 통과, `npm run build` 통과, Electron portable 재생성 및 루트/release/Drive 복사 완료.

## 2026-09-18 전체 프로젝트 공통 완료 조건

1. **첫 5분 핵심 루프**: 시작 10초 안에 목표가 읽히고, 5분 안에 첫 판단→실행→결과→보상/손실→다음 목표가 한 번 완결되어야 한다.
2. **판단 전후 피드백**: 선택 전 예상 이득·위험·비용, 실행 직후 성공·실패·상태 변화, 결과 화면의 원인·변화·다음 점검 행동을 같은 흐름으로 제공한다. 정답을 자동 추천하지 않는다.
3. **출시 증거 패키지**: 테스트·빌드·첫 5분 수동 확인·대표 실행 화면·로딩/빈 상태/오류/저장 복귀·버전과 검증 날짜를 기록한다. 수행하지 않은 항목은 미검증으로 표시한다.

공통 기준 원문: `C:\Development\_workspace_docs\전체_프로젝트_공통_개선기준_2026-09-18.md`

## 2026-09-18 프로젝트별 고유 개선 3개
> 아래 세 항목은 이 프로젝트의 고유 우선순위다. 구현 후에만 완료로 표시한다.

1. 퀘스트 요구 조건과 용병 조합의 대응 관계를 출발 전에 비교
2. 성공·부상·사망·부산물·퀘스트 아이템을 결과 화면에서 분리
3. 특별 보수·부활 요구·평판·충성·컨디션의 후속 비용 연결

## 2026-09-21 진행 상태

- [완료] 퀘스트 요구 조건과 용병 조합의 대응 관계를 출발 전에 비교: 전력·함정·핵심 역할·속성 4축, 충족 수, 우선 행동 힌트를 계약 카드에 구현했다.
- [검증 완료] `npm test` 26개, `npm run build` 통과.
- [미검증] 실제 실행 화면에서 데스크톱/좁은 폭/3배 긴 한국어의 시각적 겹침 확인.
- 다음 구현 후보: 성공·부상·사망·부산물·퀘스트 아이템을 결과 화면에서 명확히 분리한다.

## 2026-09-23 진행 상태

- [완료] 성공·부상·사망·부산물·퀘스트 아이템을 결과 화면에서 명확히 분리: 보상/성장부터 후속 영향까지 7개 고정 판단 순서로 구현했다.
- [완료] 실패 생존자의 부상 기록: 즉시 완료와 타이머 완료 양쪽에서 이름·HP -30·회복 전 파견 제한을 표시한다.
- [검증 완료] `npm test` 30개, `npm run build`, Impeccable 기계 검사 통과.
- [미검증] 실제 실행 화면 수동 시각 QA와 Electron 패키징.
- 다음 구현 후보: 특별 보수·부활 요구·평판·충성·컨디션의 후속 비용을 한 화면에서 연결한다.


## 2026-10-27 현재 작업 상태

- [구현·자동 QA 완료] 포트와 무관한 데스크톱 슬롯 파일, 저장 실패 안내, 특별보수 결정 전 저장과 슬롯별 대기열 복원, 지급/거절 후 실제 컨디션·파견 제한, 부상·소생 후 회복 횟수 안내.
- [검증 완료] npm test 59개, npm run build, git diff --check. 기존 웹 슬롯 불러오기는 로컬 Chrome에서 확인.
- [주의] 위 2026-09-23의 “다음 구현 후보”는 개별 규칙과 이번 안내 반영으로 대체됐다. 같은 기능을 다시 개발하지 않는다.
- [다음 검증] 실제 Electron 프로세스 재실행과 새 포트의 저장 복귀, 미결정 보수 저장→슬롯 전환→복원, 좁은 화면·대량·긴 텍스트, 참여자의 첫 경영 판단.
- [보류] 계약 시간·부상 회복 속도 재설계와 번들 분할은 이번 작업에서 변경하지 않았다. 신규 EXE 패키징·배포·push도 수행하지 않았다.


## 2026-10-27 초반 퀘스트 학습 반영

- [구현] 용병 상세→편성→첫 파견→결과 확인→상태 점검→재파견의 6단계. 창을 닫아도 완료 이력이 유지된다.
- [구현] 슬롯별 학습 진도와 첫 결과 스냅샷 저장·복원, 이전 저장 호환. 계약 창의 학습 안내/후보 선택과 편성 칸 키보드 조작. 기존 반복 체크 가이드는 교체했다.
- [자동 QA] 전체 69개 테스트·빌드·diff 검사 통과, 로컬 UI에서 5/6까지 및 중간 저장 복귀 확인. 기존 59개는 이전 배치의 검증 기록이다.
- [다음] 마지막 재파견 UI와 자연 완료 경로, 좁은 폭·긴 텍스트 및 실제 참여자의 설명 가능 여부를 관찰한다. 기능 통과를 재미 검증으로 집계하지 않는다.


## 2026-11-04 UI 배치 보정

- 공통 테두리/안전 여백, 실제 창 크기 UI, 줄바꿈 메뉴·이름·저장 정보, 세로 명부, 대화상자 스크롤, 카메라 밖 방 관리와 계약 전면 레이어를 구현했다.
- 640×600·800×600·1024×768·1440×900의 6개 영역 24회 기하 검사에서 글자 가로 넘침/컨트롤 겹침/문서 가로 스크롤 0건. 실제 화면과 수동 편성→파견→즉시 완료→결과→상태 확인, 장비 장착/해제, 웹 슬롯 저장/불러오기를 확인했다.
- 현재 자동 검사 79개·빌드·diff 검사 통과. 상세 범위와 한계는 GDD의 같은 날짜 항목 참조.
- 남은 검증: EXE 및 데스크톱 재실행 저장 복귀, 상인/던전/원정의 진행 중 상태, 대량 용병, 실제 참여자 이해도. 과거 좁은 화면 미검증 표기는 위에서 확인한 범위에 한해 갱신됐다.

## 2026-11-06 최종 EXE 전달 검증

- [검증 완료] npm test 83/83, npm run build. 현재 dist→electron/dist→공통 단일 배치기로 D:/CodexOutputs/GuildManager/GuildManager.exe 교체(1.4.2 유지, 87175192바이트, SHA256 42090a95…711f7). 추가 portable 없음.
- [검증 완료] 실제 최종 EXE 실행, 1440×900·1200×700 시각 확인, 격리 프로필 저장→불러오기, 완전 종료 후 재실행(새 포트) 슬롯 복귀. 위 2026-10-27·2026-11-04의 EXE/데스크톱 재실행 저장 복귀 항목은 이 범위에서 충족됐다.
- 남은 검증: 상인/던전/원정 진행 중 상태, 대량 용병, 학습 마지막 재파견, 미결정 보수 저장→슬롯 전환→복원, 실제 참여자 이해도. 번들·Browserslist·author 경고는 남아 있다. 상세는 GDD 같은 날짜 항목.

## 2026-11-06 장면 배치·캐릭터 크기 진단 (미수정)

- [결함·미수정] 배경(cover, center top)·방(뷰포트 % 행)·장면 용병(% 슬롯+고정 px)이 서로 다른 좌표를 쓴다. 배경 하단 잘림 1424×861 61.79px, 1184×661 127.84px, 일일 목표 펼침 시 205.79px. 같은 용병이 방 카드(68×84)와 장면(47.56×63.96)에 동시에 보인다. 식당 바닥 잘림·떠 보이는 거주자 시각 확인.
- 위 2026-11-04·2026-11-06 UI/화면 검증은 장면 기하·중복 스프라이트를 놓쳤다. 테스트·빌드·저장 복귀 결과는 기능 범위에서만 유효하다. CSS 호흡(최대 1.005×1.018)은 원인이 아니다.
- [다음·제안] 배경·방·용병 공용 단일 월드 좌표계, 거주자당 표시 하나(선택·상세·드래그 유지), 장면 비례 캐릭터 크기, UI 오버레이가 월드를 재축소·재고정하지 않게 한다.
- [대기·미구현] 사용자가 선택한 기존 그림 기반 직업별 모션은 배치 보정 이후 진행한다. 상세는 GDD 같은 날짜 진단 항목.


## 2026-11-06 장면 레이어·밀도 보정 완료 (소스)

- 기존 배치 진단의 미수정 상태를 소스 범위에서 갱신했다. 2752×1536 공통 월드 좌표에서 배경·세 방·용병·가구를 함께 변환하며 세 층 필수 영역을 보존한다. 용병당 장면 표현은 하나이며 이름은 상태/상세에서 확인한다.
- 배경0 → 방 영역 → 뒤 용병20 → 전경 가구30 → 앞 용병40 순서. 방 hover filter가 별도 중첩 맥락을 만드는 문제도 제거했다. 앞 용병은 가구의 큰 불투명 패치에 묻히지 않는다. 위치 변경에 전역 button transition이 적용돼 층 사이를 날아가는 현상도 막았다.
- 상단 HUD/메뉴 여백 축소, 메뉴 너비는 내용에 맞춤, 일일 목표는 펼침 오버레이로 변경. 1424×861 장면은 y91/높이770(기존 y128/높이733). 방 관리 창은 선택 시 표시한다. 입단 후보는 외부 장면과 접기 목록에서 접근 가능하다.
- 직접 검증: 1424×861, 1184×661, 1024×768, 800×600에서 안정화 후 세 용병 모두 화면 안/클릭 가능, 글자 가로 넘침0·문서 가로 스크롤0·깨진 이미지0. 긴 이름/세 방 배치 fixture 및 실제 화면 확인. 캐릭터 상세 전면 표시, 식당→훈련소 HTML 드래그 배치, 방 관리 열기, 일일 목표 펼침에도 장면 크기 불변 확인. UI 저장 추가 검증은 자동화 대기로 완료하지 못했으므로 이번 변경의 저장 회귀 검증으로 집계하지 않는다.
- 자동 검사87/87·TypeScript/production build·git diff --check 통과. 새 장면 기하 검사4개 포함. 대량 인원/모든 모달 조합/게임 재미는 미검증. 기존 번들 크기·Browserslist 경고 유지.
- 레퍼런스: Fallout Shelter 공식 Steam 스크린샷(https://store.steampowered.com/app/588430/Fallout_Shelter/)의 층별 거주자, Tiny Tower 공식 Google Play 홍보 화면(https://play.google.com/store/apps/details?id=com.nimblebit.tinytower)의 압축된 층/운영 UI만 검토. 직접 플레이 검증 또는 자산 차용 아님. 기존 화풍/게임 규칙 유지.
- Claude가 공통 좌표 유틸과 슬롯/초기 훅 일부를 작성한 뒤 세션 한도에 도달했다. 사용자 승인에 따라 Codex가 장면 JSX/CSS·검사·문서를 마무리했다. 직업별 기존 그림 모션은 별도 미구현 작업으로 남긴다.
- 이번 결과는 소스/dist이며 최종 EXE는 재생성하지 않았다. D:/CodexOutputs/GuildManager/GuildManager.exe는 앞선 저장 복귀 검증 당시 빌드이므로 이 장면 보정을 포함하지 않는다.


## 2026-11-06 기존 그림 직업 모션 구현 (소스)

기존 그림 기반 직업별 동작을 소스에 구현했다. 이전 장면 보정 항목의 “직업 모션 미구현”은 이번 구현 범위에 한해 대체한다. 새 팔·무기 프레임을 그린 애니메이션이 아니라 기존 전신 이미지를 발 근처 원점(50% 94%)에서 기울이거나 압축하는 표현이다. 방별 부모 활동과 클릭·드래그 컨테이너/월드 슬롯은 유지한다. 호버 인사는 기존대로 유지한다.

| 직업 | 동작 표현 |
|---|---|
| 전사 | 무기 준비를 표현하는 몸 기울임·짧은 되돌림 |
| 궁수 | 조준 유지·짧은 반동 |
| 도적 | 몸을 낮춘 좌우 경계 |
| 마법사 | 시전 준비·리듬 있는 반동 |
| 성직자 | 고개 숙임·완만한 축복 자세 |

- 적용: 인간·엘프·드워프·수인의 남녀 40종, 장면 거주자·입단 후보·용병 초상. 영혼 이미지는 제외하며 알 수 없는 일반 장식은 움직이지 않는다. 6.4초 주기 중 동작 뒤 휴지 구간을 둔다. 이미지별 시작 지연을 분산한다.
- 보존: 발 중심 원점, 고정 클릭 영역, 기존 방 활동·레이어·캐릭터 크기, 저장 형식과 게임 수치. 화면 숨김은 일시정지, prefers-reduced-motion은 제거하며 실행 중 설정 변경에도 반응한다.
- 구현: src/presentation/characterMotion.ts, characterMotionBootstrap.ts, characterMotion.css. 개발 파일명과 빌드의 data URL 모두 직업을 식별한다. 별도 패키지/아트 자산 추가 없음.
- 직접 검증: 격리 브라우저 5직업 fixture를 실제 저장 UI로 불러옴. 1424×861·1184×661·800×600에서 5명 전부 화면 안/클릭 가능, 가로 스크롤 없음. 동작 시 클릭 박스 고정 확인, 작은 창 캐릭터 상세 확인, 슬롯2 저장→불러오기 후 5직업 유지. 동작 줄이기 시 5명 애니메이션0. production preview에서 인라인 이미지 5종 모두 직업별 CSS 애니메이션 running 확인, 페이지 오류0.
- 자동 검사88/88·TypeScript/production build 통과. 빌드 대상 dist/assets/index-D6qFXl2d.js, index-CJy1f5aQ.css. 번들 크기·Browserslist 경고 유지. 모든 종족/성별의 실제 화면을 각각 검사한 것은 아니며, 40종 대응은 자동 검사로 확인했다.
- 담당: 앞선 Claude 세션 한도(04:50 KST 재설정 전)가 유지되는 시간이라 승인된 Codex 폴백으로 구현/검증/문서 동기화. 원본 PS source registry 검사는 서명 정책으로 차단되어 읽기 전용 Python 동등 검사로 경로·remote·branch·저장소 루트를 확인했다. 기존 dirty 변경 보존.
- 기존 승인 방향 및 방 활동 모션 패턴을 확장했다. 앞선 실제 게임 레퍼런스(Fallout Shelter/Tiny Tower)의 층별 거주자 가독성을 유지하며 자산을 복사하지 않았다. 신규 영상 또는 HyperFrames 프로젝트가 아닌 게임 런타임 모션이다.
- 미포함: 신규 관절/무기 프레임, 전투 시네마틱, EXE 재패키징. 기존 D:/CodexOutputs/GuildManager/GuildManager.exe는 이번 장면·직업 모션 소스 변경을 포함하지 않는다. 다음 단계는 요청 시 최신 소스 패키징과 EXE 회귀 확인이다.


## 2026-11-06 스프라이트 프레임 교체 완료 (소스·웹 빌드)

사용자 정정 “그림 전체가 아니라 스프라이트 스위칭”에 따라 앞선 전체 그림 변형 모션을 실제 그려진 프레임 교체로 대체했다. 기존 캐릭터를 참조한 투명 아틀라스8장/40종×4프레임=160장 WebP를 내장 image_gen으로 제작했다. 원래 정적 그림은 보존한다. 기존 복장과 무기가 직업명과 다를 때도 해당 캐릭터 정체성을 우선했다.

| 직업 | 4프레임 |
|---|---|
| 전사 | 무기 내림 → 준비 → 짧은 공격 → 회복 |
| 궁수 | 활 내림 → 시위 당김 → 발사 → 회복 |
| 도적 | 기본 → 웅크린 준비 → 찌르기 → 회복 |
| 마법사 | 기본 → 손 들기 → 파란 마법 시전 → 회복 |
| 성직자 | 기본 → 준비 → 빛 축복 → 회복 |

- 런타임: 3.2초 주기 중 기본 자세2.24초 후 160ms씩 1→2→3→2→1→0. 공유80ms 타이머, 이미지별337ms 위상 분산, 선로딩. img.src 교체만 수행하며 CSS/WAAPI 전체 그림 호흡·기울임·호버 인사와 프레임 대상 방 흔들림 제거. 위치·클릭·드래그·레이어·게임 수치·저장 형식 유지. 프레임별 캔버스/배율/발 기준선을 통일했고, 종별 동작 폭에 맞춰 배율이 달라질 수 있다.
- 숨김 문서는 타이머 정지, 동작 줄이기는 기본 프레임0 고정. React 이미지 재사용·영혼·제거·정리 시 현재 소유 중인 src만 복구하며 다른 이미지로 바뀐 src를 덮어쓰지 않는다.
- 제작물: src/assets/Character/animation/{source-atlases,frames,frames.ts,frame-layout.json,README.md}; 재추출 scripts/prepare-character-frames.cjs. 생성 프롬프트/출처/격자는 해당 README와 manifest에 기록. 외부 게임 자산 복사 없음. 앞서 검토한 Fallout Shelter/Tiny Tower의 층별 거주자 가독성을 유지하는 범위에서 기존 게임 내부 그림을 편집했다.
- 최종 검증 대상: dist/assets/index-CiOIm_aa.js / index-Z4Q9CXuO.css. production preview에서 8개 격리 페이지로 40종 각각4개 프레임 실제 전환, 고정 클릭 박스, 깨진 이미지0, CSS/WAAPI 변형0 확인. 최종 픽셀 보정 후 다시 검증했다. 1424×861·1184×661·800×600에서 5명 화면 안/클릭 가능·가로 스크롤0, 실제 화면 검토. 드래그로 수인 여성 전사를 훈련소로 이동→슬롯2 저장→불러오기 후 훈련소 배치 유지·상세 전면 표시 확인. 동작 줄이기400ms 관찰 중 src 고정, 페이지 오류0.
- npm test 89/89, TypeScript/production build 통과. 기존89개 통과 후 중단됐던 검수를 최종 산출물에서 재개해 마쳤다. 160장 모두 동일 캔버스·발 하단 오차1px 이내·준비/실행 픽셀 차이 검사 포함. 빌드 JS14,476.47KB로 프레임 자산이 늘었고 기존 번들 크기/Browserslist 경고는 유지된다. 실제 참여자 재미·모든 콘텐츠 조합은 미검증.
- 담당: Claude 세션 한도로 승인된 Codex 폴백. docs/CODEX-NAVIGATION-GUIDE.md는 이 정본 저장소에 없어 기존 AGENTS/기획/테스트를 사용했다. 기존 동시 변경 보존. 사용자 지침 갱신은 이번 구현 범위를 바꾸지 않는다.
- EXE 재패키징은 이번 요청 범위에서 수행하지 않았다. D:/CodexOutputs/GuildManager/GuildManager.exe는 이전 버전이며 이번 장면/프레임 전환을 포함하지 않는다. 다음 실행파일 요청 시 최신 소스로 패키징하고 EXE 저장 복귀를 재검증해야 한다.


## 2026-11-06 전체 누적 수정 최종 EXE 반영·검증 완료

- 사용자 “다 실행파일들에 반영” 요청에 따라 이 길드매니저의 누적 UI/저장/학습/장면 좌표/레이어/160프레임을 최신 소스에서 빌드·동기화·패키징했다. 최종본 D:/CodexOutputs/GuildManager/GuildManager.exe 하나, 버전1.4.2 유지, 88749929바이트, SHA256 cd067b6f212bc5666c481fa23725b41f1c5ba7eddefbae18b3495a5eed0812eb. 앞선 “EXE 미갱신/이번 변경 미포함”은 과거 상태이며 이번 배포본에서 대체됐다. 다른 게임 프로젝트 실행파일 변경 아님.
- 신선한 npm test89/89·npm run build 통과. dist의6개 파일과 electron/dist 대응 파일 해시 일치. 실제 최종 portable 실행의 HTTP 응답 JS assets/index-CiOIm_aa.js SHA256 8fd372c887ea30368c32dbc4d040f7323433e345a56bc63ba32e0d46644992ee가 소스 dist와 동일. staging app.asar SHA256 4286fa97561c854fa841e00752157477a7dd0b3e0ecae350391be078dbada193. 실행 진입점은 최신 JS/CSS이며, 삭제 차단으로 패키지에 과거 미사용 자산이 남아 있다.
- 실제 EXE1440×900/1200×700(콘텐츠1424×861/1184×661) 화면 확인. 작은 창 가로 스크롤0, 기본3용병 모두 화면 안/클릭 가능. 3명 각각프레임0·1·2·3을 관찰했고 클릭 박스 고정·CSS/WAAPI 전체 그림 변형0 확인. 40종 각각의 웹 빌드 검증과160장 자동검사는 이전 최종 소스 검증 범위이며 EXE에서40종 각각을 다시 띄운 것은 아니다.
- Electron main process에서 userData가 D:/CodexBuilds/current/GuildManager/qa-release-20261106임을 확인한 뒤 검사했다. UI 슬롯 저장→380G에서150G사용해230G→불러와380G. 앱/디버그 연결 완전 종료와 실제 프로세스 종료 확인 후 최종 EXE 재실행, 새 게임 포트52056→56706에서 슬롯 복귀 및230G→380G 복원·용병3명 확인. 재실행 load 전후 슬롯 파일4614바이트 동일. 사용자의 실제 저장 경로/파일을 수정하지 않았다.
- 최종 경로 portable 개수1 확인, 검수 창/해당 프로세스 종료 확인. 자동 승인 검토가 기존 빌드 자산 삭제 명령을 정책상 차단해 삭제를 우회하지 않았으며 기존 미사용 자산·검수 프로필은 보존했다. 새 복사/패키징/무결성/기능 검증은 완료했다. 이전부터 있던 author/Browserslist/번들 크기 경고 유지.
- 담당: 단일 실행파일 배치·검수는 사용자 직접 요청된 기존 Codex 패키징 절차로 진행. 기획/GDD/업데이트 MD·HTML/다음 지시/릴리스 메타데이터 동기화. 남은 범위는 대량/진행 콘텐츠 전체 조합과 실제 참여자 재미 검증이며, 미재패키징 상태는 해소됐다.


<!-- gm-choice-20261107:start -->
## 2026-11-07 비교 가능한 의뢰와 첫 결과·다음 편성 연결 — 최종 EXE 검증

| 항목 | 현재 구현·직접 검증 |
|---|---|
| 범위 | 사용자가 승인한 제안1·2만 구현. 의뢰 후속 세계 영향(제안3)은 미구현. 기존 화풍·방/레이어·160프레임·전투/보상/급여/회복·최소5분/수정1개 규칙 유지. |
| 의뢰 구성 | App과 구세이브 migration이 utils/quest.ts의 drawQuestPool 공통 함수를 사용. 홀1/2/3/4 이상 목록 상한5/7/9/12. 진행 중과 선행 미완료 의뢰 제외. 현재 명성 티어 상한 내에서 육성/전문 대응 후보를 서로 다른 기존 의뢰로 각1개 우선 확보하며 후보가 없으면 생략. 남은 칸의 상위 티어 후보20%, 하위 티어 일반 후보30% 개별 추첨 유지. 이미 저장된 questPool은 불러오기 때 임의 재추첨하지 않음. |
| 목적 분류 | 전문 대응 우선: trapFocus 또는 conditionDrain≥20 또는 기본 deathRisk≥0.12. 육성: 전문 대응이 아니고 기본 deathRisk≤0.03 및 conditionDrain≤10. 이외 무표시. 실제 편성 성공률/사망 위험을 보장하지 않는다는 문구 표시. 데이터·위험 공식 변경 없음. |
| 출발 기록 | 첫 실제 파견 시 id/이름/직업/속성/컨디션을 복사해 선택적 firstPartySnapshot에 저장. 이후 파견/결과가 첫 기록을 덮어쓰지 않음. 원본 firstPartyIds와 기존6단계 학습 보존. snapshot 최대32명, 복구 시 첫 참가ID 일치·유효 필드/컨디션0~100·중복 제거. |
| 다음 판단 | 학습6단계의 편성된 계약 카드에서 첫 성공/실패·원본 성과/손실 기록, 출발/현재 컨디션, 현재 부상/영혼/명단 부재, 유지/새 편성/제외 수, 이번 이름·직업·속성·컨디션 표시. 현재 상태는 귀환 후 조작으로도 달라질 수 있음을 안내하고 임의 인과를 주장하지 않음. |
| 판단 이유 | 컨디션 고려 / 역할·속성 고려 / 기존 편성 유지 중 선택 기록, 미선택도 허용. 학습/파견을 막지 않고 동일 편성도 완료 가능. 이유·첫 기록·첫 결과는 learningProgress에 함께 저장. 파견 전 임시 편성 슬롯은 기존처럼 load 시 초기화되므로 비교하려면 다시 수동 배치한다. |
| 구세이브 | firstPartySnapshot이 없으면 과거 수치를 현재 값으로 대체하지 않고 기록 없음 표시. 첫 용병이 해고/전사 등으로 명단에 없으면 현재 명단에 없음 표시. 실제 사망 원인은 원래 결과 기록으로 확인. 대체 용병으로 학습 진행 가능. |
| 자동 검증 | 신규 회귀13개 포함 npm test102/102, TypeScript/production build, git diff --check 통과. 의뢰 중복/잠김/진행중/고티어 육성/후보없음, snapshot 복사/구세이브/이유 JSON복원/같은편성/전멸후대체를 검사. |
| 실제 웹 화면 | 검사용 신규게임: 수동 용병 확인→배치→실제 파견→수정1개 완료→결과 읽기→현재 상태→동일/교대 비교. 출발90→현재82와 maintain 이유 저장→role로 변경→불러오기 후 maintain/90→82 복원. 동일 편성 재파견으로 학습 완료. 남은 시간5초 검사용 저장의 자연 완료에서 첫 결과q1·출발90 저장 확인. 실제5분을 기다린 신규 파견 전체 재생 검증은 아님. |
| 레이아웃 | 웹1440×900·800×600·640×600 실제 화면/DOM 확인. 비교 영역 긴 공백 없는 이름310자와 긴 결과 기록, 구세이브 첫 파티 부재/실패 fixture 검사. 안정화 후 가로 스크롤/비교 텍스트 가로 넘침/깨진 이미지0. 일시 로딩중 이미지는 안정화 후 재검사했다. 모든 콘텐츠/모달 조합은 미검증. |
| 최종 EXE | D:\CodexOutputs\GuildManager\GuildManager.exe · 버전1.4.2 유지 · SHA256 bafda8215b2fd5a39379b94bcee03dbc1054df22cb14cb46c6cc6c4ebb75b657 · 88763318bytes. JS ./assets/index-BwFzvzo2.js SHA256 245563271d1453dc7f601e531874e5f68a9b7f4ab4d6f0fe8a9e1de00e9d4a39를 live HTTP 응답과 dist에서 대조. payload SHA256 5d9e2c916cd33636e926afbeb8762d5e3818275b0b6f00faf017d18c35908ee4. dist 대응6파일 해시 일치, 최종 portable1개. |
| EXE 저장 복귀 | 격리 userData D:/CodexBuilds/current/GuildManager/qa-choice-20261107 확인 후 실제 EXE에서 비교·유지/교대·저장 변경/복원 검사. 완전 프로세스 종료→같은 최종 EXE/프로필 재실행, 포트 http://127.0.0.1:63965/index.html → http://127.0.0.1:59642/index.html, 저장 파일 유지·첫 출발/현재/이유 복원 확인. 사용자 저장 수정 없음. 창1440×900/1200×700, 오류0. 청음/장기밸런스/참여자 재미·대량인원·전체콘텐츠는 미검증. |
| 레퍼런스 | Battle Brothers 개발자 blog95: 의뢰 선택 의미, 세계 시뮬레이션은 제외. Darkest Dungeon Red Hook PSBlog2014: 귀환 상태와 교대 운영, 새 스트레스 시스템은 제외. Fallout Shelter Bethesda support34926: 실제 첫 임무 학습 연결, 중복 튜토리얼 제외. 공식 설명문 검토이며 직접 플레이/자산 차용 아님. |
| 담당·한계 | Claude가 의뢰 회귀 테스트를 작성한 뒤 세션 한도(04:30 KST 재설정)로 중단. 프로젝트 AGENTS의 사용자 승인 폴백에 따라 Codex가 구현·회귀·실제 화면/저장/EXE·MD/HTML 동기화 마무리. 원본 PS validator는 서명정책으로 실행 차단되어 정책 변경 없이 등록 경로/origin/branch/root/HEAD를 읽기 전용으로 별도 대조. 기존 dirty 작업 보존, 원격 push/업로드 없음. 기존 author/Browserslist/큰 번들 경고와 과거 미사용 패키지 자산은 유지. |

- https://battlebrothersgame.com/dev-blog-95-contract-changes/
- https://blog.playstation.com/2014/12/06/madness-awaits-youin-the-darkest-dungeon/
- https://help.bethesda.net/app/answers/detail/a_id/34926/

<!-- gm-choice-20261107:end -->


<!-- gm-followup-20261107:start -->
## 2026-11-07 계약 후속 영향 — 야간 경비 지원·소진·저장 복귀

| 항목 | 현재 구현·직접 검증 |
|---|---|
| 범위 | 제안3 사용자 적용 승인. 기존 어둠의 각성 연속 계약 중 야간 경비(q2) 첫 결과에만 제한적으로 적용. 중세 길드 화풍·모집·방/레이어·프레임 애니메이션·제안1/2와 기존 스토리를 보존. 월드 경제·새 화폐·전투 수치/확률/기본 보상·급여·시간은 변경하지 않음. |
| 첫 성공 | 정찰 기록: 독숲 정찰(q13) 성공 시 길드 추가30G 또는 야간 경비(q2) 재수주 성공 시 추가10G 중 하나. 새 지원이 의뢰 카드에 표시되며 플레이어가 고른 대상 계약에 출발할 때 자동으로 한 번만 적용된다. |
| 첫 실패 | 재정비 지원: 야간 경비(q2) 재도전 성공 시 길드 추가20G 한 번. 실패 자체로 독숲 정찰을 새로 해금하지 않음. 이미 과거에 성공하여 열린 계약은 그대로 유지. |
| 유효기간 | 발급 이후 일반 계약의 실제 출발3회 안에 택1. 다른 일반 계약 출발도3→2→1→0으로 차감. 세 번째 출발이 대상이면 적용하고, 다른 계약이면 만료. 시간·날짜·목록 갱신·단순 창 열기·저장/불러오기는 차감하지 않음. 던전/대회 원정은 일반 계약 출발 횟수에 포함하지 않음. |
| 소진·중첩 | 대상 출발 시 기회0과 고유 dispatchId 영수증을 함께 저장. 대상 실패 시 추가금0으로 소진. 성공 시 추가금은 급여·기본 보상과 별도로 길드 금고 지급. q2를 반복해도 새 지원이나 기간 갱신 없음. 캠페인당 첫 기록1회, 여러 파견·동시 정산에서 재사용/중첩 안 됨. |
| 보상 표시 | 기본 보상은 그대로 표시하고 별도 성공 시 +지원G 배지 제공. 편성 후 지원이 있는 경우 성공 시 길드 수입은 max(0, 기본보상-급여)+지원금으로 표시. 성공 보장이 아니며 실패/위험/선행조건은 기존 비교 정보를 함께 확인. 결과는 기본 수입과 추가 지원 수입을 분리한다. |
| 완료 경로 | 즉시/자연 완료 모두 동일한 순수 정산/발급 함수 사용. 공유 completion claim ref와 고유 dispatchId(구파견은 questId:completesAt)로 같은 완료 중복 처리를 막는다. 메모리 claim은 최근128개 제한, 명시적 슬롯 load시 초기화. 자연 완료가 실패 의뢰까지 선행 완료로 기록하던 기존 차이를 즉시 완료와 맞춰 성공한 ID만 해금하도록 수정. |
| 저장 호환 | 선택적 contractFollowup(resolved/outcome/remaining/receipt)과 ActiveQuest.dispatchId 추가. 대기/진행중/정산 완료 상태 및 지급액 저장. 복구는0~3횟수·대상과 성공/실패 분기별 정확한10/20/30G·영수증ID·정산값을 검증. 구세이브에 q2 완료 이력이 있으면 과거 결과를 추정하거나 지원을 소급 발급하지 않음. 과거 버전의 잘못된 완료 이력을 텍스트로 역추정해 제거하지 않는다. |
| 자동 검증 | 기존102+새11=113/113 테스트, TypeScript/production build, git diff --check 통과. 첫 결과·반복/중첩·세번째기회/만료·빈토큰·정확한 지급·실패0·중복정산·대기/진행/정산 JSON복원·구세이브/잘못된금액·두 완료경로 연결을 검사. |
| 실제 웹 확인 | 검사용 정상 난수로 실제3인 야간 경비 수동 출발→수정1개 완료→정찰지원3회 생성, 캐릭터 드래그로 야간경비 재수주→실제 성공 시 기본52G+지원10G 분리 지급 확인. 기존 연속 스토리 유지. 다른 계약 실제3건 출발 후2→1→만료 확인. 첫 결과/지원 규칙 실제화면1440×900·800×600·640×600에서 가로넘침0. |
| 통제 fixture 검사 | 남은 시간이 있는 저장과 통제 난수/검사용 능력치에서 독숲 자연 완료30G, 첫 야경 실패→재정비3회/선행q2미해금, 지원 재도전 실패→0G소진 확인. 과거q2완료/지원필드없는 구세이브에서 소급 지원없음 확인. 전체15분/일반 난수로 모든 분기를 반복 플레이한 검증은 아님. |
| 최종 EXE | D:\CodexOutputs\GuildManager\GuildManager.exe · 버전1.4.2 유지 · 88781971bytes · SHA256 95144ec4f58425188cf947a63818dfb3fca66e75195c4cbd8b4eab7d24399537. 실제 live JS ./assets/index-DyBQFARI.js SHA256 4758b076077b4ea76c9cbf9ce75cc3f26409c96a8968ce4040aefc611986ee9b와 소스 dist 일치, payload c04a15bc895bba903bc0f034699a7bd2eb4a1fa6978878e05da07837faba50bb, dist/electron 대응6파일 일치. 최종 portable1개. |
| EXE 저장/재실행 | 격리 D:/CodexBuilds/current/GuildManager/qa-followup-20261107에서 지원3회 저장→다른 파견으로2회→불러와3회, 대상 출발의 receipt와파견token 저장→완전종료/새포트 재실행 후진행 상태복원, 지원10G 정산→저장→다시 완전종료/재실행 후정산마커/금고유지·새 지원없음 확인. 연결URL http://127.0.0.1:52483/index.html, http://127.0.0.1:59538/index.html, http://127.0.0.1:52036/index.html. native1440×900/1200×700 실제 화면 및 오류0. 사용자의 저장 파일 수정 없음. |
| 참고·담당·한계 | Battle Brothers 개발자 blog95의 계약 결과가 다음 경제 판단에 영향을 주는 구조를 기존 길드에 한정 적용. Darkest Dungeon 귀환/교대와 Fallout Shelter 첫 임무 안내는 이전 검토 유지. 공식 텍스트 검토이며 직접 플레이/자산차용 아님. Claude 가용성 재확인에서04:30 KST 재설정 세션한도, 프로젝트 승인 폴백으로 Codex 구현/테스트/검수/문서 마무리. 기존 dirty 작업 보존, 원격 push/업로드 없음. 참여자 이해도/재미·장기 경제밸런스·대량/모든콘텐츠 미검증. 기존 author/Browserslist/큰번들 경고 유지. |

레퍼런스: https://battlebrothersgame.com/dev-blog-95-contract-changes/

<!-- gm-followup-20261107:end -->


<!-- gm-navigation-20261129:start -->
## 2026-11-29 장면 드래그 이동·고용 용병 방 안 이동

| 항목 | 구현·검증 |
|---|---|
| 사용자 요청 | 빈 공간 드래그로 화면 이동, 이미 고용한 캐릭터 중 이동하는 캐릭터 추가. 기존1.4.4의 오디오/결과FX/학습/계약후속/저장/레이아웃과 동시 추가된 NPC학습 안내를 보존. 게임 밸런스/화풍/원본 아트 변경 없음. |
| 화면 이동 | 왼쪽 버튼 또는 한 손가락으로 빈 바닥/배경을5px 이상 끌면 화면 좌표만 이동. 방 제목/용병/입단후보/버튼/입력/방관리UI는 시작 대상에서 제외. 카메라 translate는 화면 픽셀 기준이며 zoom scale과 분리. 실제 이동 후 클릭은 방 선택/확대로 처리하지 않음. 포인터 캡처·취소·창 밖 버튼 놓기 처리. |
| 경계·기존 확대 | 확대·원점·sceneFit를 반영한 전체 그림 경계로 clamp하여 이동으로 불필요한 빈 띠를 만들지 않음. 그림이 작은 축은 가운데 고정하므로 전체 보기에서는 이동 범위가 작거나0이고 확대하면 가로/세로 탐색 가능. 전체 보기/방 집중 시 pan0, resize/zoom시 경계 재계산. 휠/두 손가락 확대 유지. 연속 같은 배치의 touchmove가 이전 확대율로 덮어쓰던 것을 즉시 카메라 ref로 방지. |
| 입력 충돌 방지 | 터치의 암묵적 캡처가 방 표면에서 viewport로 넘어갈 때 자식의 lostpointercapture는 종료로 간주하지 않음. 실질 viewport 캡처 상실/취소는 종료. 마우스 버튼을 창 밖에서 놓은 뒤 재진입하면 이동하지 않음. world user-select:none으로 드래그가 HUD 문자 선택으로 이어지지 않게 함. 기존 방 배치 drop은 대상 방 집중 동작을 유지. |
| 고용 용병 이동 | deriveRoomAgents의 현재 대기중·미편성 용병만 대상. 각 고정 world 앵커 주변 최대70px 수평 왕복과 휴지,20~28초 개별 해시 위상. 실제 방 경계/110px 캐릭터 폭·같은 깊이 인접 앵커·후면 불투명 가구를 고려해 범위 축소. 밀집되거나 이동 공간이 없으면 정지. y/깊이/레이어/원래 방 배치는 변경하지 않음. |
| 그림과 클릭 | 실제 버튼 left와 그림/그림자가 함께 이동하며 방향에 맞춰 기존 facing만 반영. 기존40종×4 raster frame 전환 유지. 새 걷기 원화/발걸음 프레임을 만든 것은 아님. 이미지 전체를 기울이는 가짜 걷기나 새 게임 상태/게임 RNG는 도입하지 않음. |
| 정지와 성능 | hover/focus/active/선택 용병, 용병 편성 드래그 중 전체, 관련 모달에서 이동을 멈춰 조작 가능하게 함. 숨김 문서·동작 줄이기는 RAF 중지, 다시 가능해져도 누적 시간 점프 없음. 단일 presentation RAF가 DOM 좌표만 갱신하며 매 프레임 App state를 갱신하지 않음. 제거/앵커 변경/종료를 정리하고 자신이 쓴 위치만 복구. |
| 저장 범위 | 이동은 화면 표현이므로 방·능력치·골드·저장 형식은 변경하지 않음. 카메라와 동선 진행 시간은 저장 데이터가 아니며 재실행은 전체 보기에서 시작. 실제 드래그로 바꾼 방 배치는 기존 저장에 보존. 자동 이동 전후 mercs 전체 JSON 동일·골드380 유지 직접 확인. |
| 검증 | npm test144/144, TypeScript/production build, git diff --check 통과. 신규6개는 카메라 경계/작은축, 방·가구 안전 동선/휴지, 실제 DOM target 이동·hover/선택pause·숨김/동작줄이기·cleanup을 검사. 기존 title이1.4.3으로 남은 불일치를 수정. 최종 검수 중 동시 작업의1.4.5 숨김시작 옵션/명시적저장경로 수정을 보존하고 제목도1.4.5로 동기화,144/144 재검사. |
| 실제 웹 화면 | 1440×900·800×600·640×600에서 장면·4인·가로스크롤0·깨진이미지0 확인. 확대 후가로/세로 드래그, 이동후방창안열림, 방 짧은클릭 집중, 전체보기, 터치1손가락연속 이동/2손가락핀치 확인. 기존3명과 실제무료고용4번째 캐릭터 이동 확인. 약5.6초 샘플에서3명의 world x 변화 약30~50px, 프레임0~3전환 유지. hover/동작줄이기 정지, 캐릭터 실제드래그로훈련소배치 확인. 터치는CDP가상입력이며 실기기검증 아님. |
| 최종 EXE | D:\CodexOutputs\GuildManager\GuildManager.exe · 버전1.4.5 · 88878545bytes · SHA256 488001e463affa63692b30525f4e5ae132e6c4400338f770a973a3227f48c538. live JS ./assets/index-D3MlE71m.js SHA256 35a44f31396ba7387b5e463195e6bb438ba8498bdac8ba6df300acf71029c888와 source dist일치, payload c14b91227b16a73e3a10a9b2fc398bb992b3c65ac6d6836543ad113b715256d7. dist/electron 대응6파일 일치, 최종portable1개. |
| EXE 확인·한계 | 격리userData D:/CodexBuilds/current/GuildManager/qa-navigation-20261129의 화면 밖 비활성 창(-30000,-30000, showInactive, focused=false)에서 실제 렌더·입력·방배치·저장/불러오기·완전종료 후새포트 복원 확인: http://127.0.0.1:55689/index.html → http://127.0.0.1:64518/index.html. 앱 오류0. 숨김 창에서는 캡처가 정체되어 비활성 화면 밖 창으로 검수. 웹과 EXE에서 용병 이동을 직접 표본 확인, 최종 동일JS 해시 대조. 사용자 전경/기존저장/전역음량 변경 없음. 도구의 inspector 재접속400은 앱 오류와 구분. 모든 밀집인원/입력장치·장기재미·전체콘텐츠는 미검증. |
| 기준·담당 | 기존 Fallout Shelter/Tiny Tower의 층별 거주자 가독성 방향 유지, 자산차용/신규 직접플레이 주장 없음. Claude에 가용성 확인했으나 OAuth session expired/refreshed실패. 인증 설정을 바꾸지 않고 프로젝트 승인 폴백으로 Codex가 구현·검증·문서 마무리. 이전 writing-plans skill 경로는 없어 기존 프로젝트 지침을 사용. 기존 dirty 변경·최근학습/오디오 개선 보존, push/업로드 없음. 기존 author/Browserslist/큰번들/telemetry CJS 경고 유지. |

<!-- gm-navigation-20261129:end -->

## 2026-11-29 NPC 주도 초반 튜토리얼 — 다음 지시 (Codex 독립 QA)

<!-- gm-npc-led-20261129:start -->
상태: Claude가 소스·테스트·문서를 구현했다. `npm test` 149/149와 `npm run build`가 통과했다. 브라우저·네이티브·EXE 검증과 패키징은 미수행이다. 계획 `docs/superpowers/plans/2026-11-29-npc-led-tutorial.md`의 1~3항목만 완료로 표시했다.

| 확인 | 기대 결과 |
|---|---|
| 1440/800/640×600 신규 세이브 | 접수 담당 초상(인간_여_성직자)·말풍선 환영. `세계관과 운영 목표 (선택)` 펼침에 기존 2단계 내용 전부. 깨진 이미지 0, 가로 스크롤 0. |
| 환영 CTA / 메뉴 경로 | `용병 살펴보기`나 툴바 용병 메뉴로 목록을 열면 환영 창이 닫히고 목록 제목 아래 인라인 말풍선이 보인다. 실제 카드 클릭 → 상세 → 진도 1/6. 목록만 열고 닫으면 진도 0. |
| 계약 창 | 학습 2·3에서 헤더 말풍선, `자세한 설명` 펼침, 편성 select와 탭·목록 버튼이 640×600에서 가려지지 않는다(말풍선 높이 24% 스크롤). 플로팅 패널은 열려 있는 동안 숨는다. |
| 대기·결과 | 파견 후 계약 창에 `귀환 대기` 대사. 수정 즉시 완료는 선택 사항이며 자동 사용 없음. 결과 화면에 성공/실패 말풍선과 `내용 확인 · 다음 용병 점검`. 성공·실패 픽스처 둘 다 확인. |
| 저장 복원 | 대기/실패/성공/완료 세이브를 불러와 패널과 `?` 재열기 대사가 상태와 맞는지 확인. 진도는 초기화되지 않는다. |
| 접근성·모션 | 접기/안내 숨기기/도움말 다시 보기/× 키보드 조작. 숨기기 후 목록을 열고 닫아도 숨김이 유지된다. 동작 줄이기 설정에서 말풍선 페이드 없음. 긴 한국어 줄바꿈 확인. |
| 회귀 | 패닝, 방 안 이동, 스프라이트 애니메이션, BGM, 1.4.5, `--start-hidden` 격리 시작. 패키징은 기존 lock을 거쳐 순차로 하고, 최종 EXE는 하나만 둔다. |

알려진 위험: 신규 세이브의 HUD `?`는 이제 슬라이드가 아니라 같은 환영 창을 연다. 640px에서 학습 4·6의 계약 창 헤더(말풍선 + select)가 길어 목록 영역이 줄어든다. `CLAUDE.md`의 릴리스 빌드 규칙은 이번 지시(패키징 금지·1.4.5 유지)에 따라 실행하지 않았다.

### QA 후속 반영 후 재확인 (Codex)

| 확인 | 기대 결과 |
|---|---|
| 꼬리 | 패널·환영·인라인 말풍선 왼쪽에 CSS 꼬리가 보이고 테두리와 이어진다. 성공·실패 테두리색이 같다. 네트워크/DOM에 SVG 요청과 `<img>`가 없다. 초상은 래스터. |
| 목록 전환 | 환영 `용병 살펴보기` → 카드 클릭 → 진도 1/6. 목록에 축하 말풍선과 `계약 비교하기`가 남는다. 누르면 목록이 닫히고 계약 창만 열린다. 진도는 버튼으로 바뀌지 않는다. |
| 상태 점검 전환 | 결과 확인 후 귀환 용병 상세 → 학습 6. 목록에 `다음 계약 선택` → 계약 창만 열린다. |
| 결과 전환 | 계약 창을 연 채 첫 결과 도착(자연 완료나 선택적 즉시 완료) → `첫 계약 결과 읽기` → 계약 창이 닫히고 결과만 열린다. 학습 확인은 결과 화면의 기존 버튼으로만 진행된다. |
| 겹침 | 640×600에서 목록·계약·결과가 동시에 열리지 않는다. 인라인 CTA가 select, 탭, 닫기를 가리지 않는다. |
<!-- gm-npc-led-20261129:end -->


<!-- gm-npc-led-qa-20261129:start -->
## 2026-11-29 NPC 튜토리얼 독립 화면·저장·최종 실행파일 검증

| 항목 | 직접 확인·한계 |
|---|---|
| 담당·변경 | Claude 구현·회귀검사·GDD/기획/업데이트 MD·HTML 동기화, Codex 독립 웹/EXE 검수와 최종 기록. 기존 dirty 변경·최근 저장 읽기실패 보호·1.4.6 보존. 커밋/외부 공개 없음. |
| 실제 웹 실습 | 신규1440×900에서 NPC환영→실제 용병상세→계약비교CTA→m1 실제편성→q1 첫파견→수정1개 즉시완료를 직접 선택→성공결과읽기→상태상세→m2 두번째 실제파견→학습완료 확인. 첫5분 자연대기 완주는 이번에 검증하지 않았으며, 수정은 안내가 자동 소비하지 않음. |
| 실패·복원 | 실패 결과의 통제 저장 fixture를 실제 UI에서 불러와 실패 보고·학습 확인·상태 점검·다음 계약 CTA 확인. 기다림/성공/실패/완료는149회귀에도 포함. 초기 기획으로만 남기지 않고 실제 저장 진도로 이어짐. |
| 화면 | 1440×900·800×600·640×600 환영·학습·계약·결과 확인. 긴 한국어 연속문장에서도 가로넘침0. 좁은 실패 결과 말풍선 right559px/bottom374.625px, 다음 계약 안내 right602px/bottom316.53125px(640×600). 깨진 이미지0. 동작줄이기에서 등장 animation none. 새 페이지 reload 이후 pageerror0. 구현 중 HMR의 임시 참조오류는 최종 새 세션과 구분. |
| SVG·전환 | 현재 NPC는 기존 래스터 여성 인간 성직자 그림. 말풍선 꼬리는 CSS 가상요소, 런타임 speech-tail.svg import/img 없음. 목록 상세 확인 후 계약 비교/상태 확인 후 다음 계약 CTA, 결과 도착 후 결과 읽기 CTA는 기존 학습 진도를 진행시키지 않고 관련 창만 이동. 자동 즉시완료 결과 팝업은 기존 동작대로 계약 창을 배경에 남길 수 있으며 전면 결과/목록에서 조작 가능; NPC CTA로 이동하면 이전 학습 창은 닫는다. |
| 자동 검사 | Codex 독립 npm test149/149, npm run build(tsc/Vite), git diff --check 확인. 기존 author/Browserslist/큰 번들 경고는 범위 밖. 새 패키지·생성그림·새 걷기원화 없음. |
| 최종 EXE | D:\CodexOutputs\GuildManager\GuildManager.exe · 1.4.6 · SHA256 efaa6630cf1b40a08c7afb40b9b7018b993c318aeedadbb6509e2d77f1db831b. live JS ./assets/index-DK11TFNn.js SHA e1da274b61ce62f57e85d0fa704bc527ceec02a9a03c51da86b113cde6ea2c5a, payload 68aaf63bce2cfc8529bdc5f4946d91120875931cdbc044ab298e4e0da686f7f0. source dist/electron 6파일 일치. 최종 portable1개. |
| 실행·저장 | 격리 D:\CodexBuilds\current\GuildManager\qa-npc-led-20261129에서 최종 portable 직접 시작. NPC 환영/실제 상세/계약 CTA/실제 편성/학습 진도 저장,150G소비 후 불러오기 복원, 완전 종료→다른 포트 재실행→동일 진도/골드 복원. http://127.0.0.1:62130/index.html → http://127.0.0.1:55386/index.html. 화면 밖 비활성창(showInactive, focused=false)과 메모리 캡처로 확인. 사용자 기존 저장·전경·전역음량 변경 없음. 두 소유 세션 종료, 앱 오류0. |
| 한계·재사용 | 전체 콘텐츠·실제 터치기기·밀집 전체·참여자 이해도/재미는 미검증. 이전 Fallout Shelter 실습 목표 방향과 기존 학습 reducer/save/래스터 리졸버 재사용, 이번 신규 레퍼런스 플레이 주장 없음. learning_result=applied; rule_target=기존 초반 실제행동 학습; foundation_result=reused. |

<!-- gm-npc-led-qa-20261129:end -->

## 2026-11-29 고용 팝업 전신 그림 확대 — 다음 지시 (Codex 독립 QA)

상태: Claude가 `src/App.tsx` 도착 용병 미리보기와 `src/index.css` `.gm-hire-*` 규칙만 변경했다. `npm test` 149/149, `npm run build` 통과. 브라우저·네이티브·EXE 검증과 패키징은 미수행.

1. 1440/800/640 폭, 640×600 및 더 낮은 높이에서 팝업을 열어 전신 그림(150×200, 폭 400px 이하 120×160)·긴 한글/무공백 이름 줄바꿈·내부 스크롤로 거절/고용 도달·sticky 닫기를 확인.
2. 실고용/거절/골드 부족/식당 용량 초과 사유와 저장 복원 확인.
3. 최종 단일 EXE 반영·실행 검수 후 `docs/superpowers/plans/2026-11-29-hire-portrait.md` Codex 항목과 문서 갱신.

QA 후속(투명 여백 크롭): Claude가 `src/utils/hirePortrait.ts`(40개 정체성 4프레임 합집합 투명 경계, 미등록 `none`)와 팝업 이미지 `object-view-box` 바인딩, `tests/hirePortrait.test.mjs`(sharp 160프레임 실측·폴백)를 추가했다. `npm test` 151/151, `npm run build` 통과, 소스 전용.
4. Electron에서 `CSS.supports('object-view-box','inset(0%)')` 확인, 4프레임 전환 중 잘림/흔들림 없음·몸체 크기 확인(미지원 시 기존 contain 표시로 퇴행만 있음).


<!-- gm-hire-qa-20261129:start -->
## 2026-11-29 고용 팝업 캐릭터 확대 최종 화면·저장 검증

| 항목 | 직접 확인·한계 |
|---|---|
| 요청·크기 | 사용자: 고용 팝업 캐릭터가 너무 작아 보임. 기존72px MercAvatar/13% inset 대신 고용 팝업만150×200px 전신 이미지. 게임 폭400px 이하에서는120×160px로 세로 배치. 팝업 폭420px 이내/화면 여백, 높이 제한과 내부스크롤·상단 고정 닫기. 다른 MercAvatar/방 캐릭터 크기는 변경하지 않음. |
| 투명 여백 | 기존120×160래스터 40정체성×4프레임의 alpha>0 전체 경계를 실측, 정체성별4프레임 합집합에2px 여백을 유지한 object-view-box inset. 비율 소수4자리 내림으로 원화가 잘리는 반올림 방지. 전환 중 공통경계 유지, 미등록은 none. 원본 그림 파일·프레임 전환기·화풍·픽셀은 변경하지 않음. 최종Electron과Chrome 모두 CSS지원 직접 확인. 실행파일의 기존 최소창1200×700 유지, 그보다 작은 크기는 웹에서 검수. |
| 실제 웹 | 1440×900/800×600/640×600/360×480/640×360에서 팝업 경계/실제 크게 보이는 그림/가로넘침0/깨진그림0 확인. 좁거나 낮으면 내부스크롤로 고용 버튼 접근.200자 연속 한글 이름도 팝업 header scrollWidth=clientWidth376px, 화면 안 유지. 창밖 후보는 기존 입단희망자 메뉴로 열어 검수. |
| 기존 기능 | 실제 무료 후보 고용3→4명, 골드380유지, 후보 대기열에서 제거. 고용 전 저장을 불러오면3명, 고용 후 저장은4명. 금화부족·식당6명 한도 통제fixture 모두 고용 버튼 disabled 및 기존 이유 유지. 비용·급여·능력치·거절/고용 콜백·NPC실제학습·패닝/로밍·저장 형식 보존. |
| 검사·담당 | Claude 구현/소스 문서, Codex 독립151/151검사·tsc/Vite빌드·실제웹·EXE검수·최종기록. 새2검사는 전체160프레임 모든 칠해진 픽셀 보존/40정체성·미등록 폴백 확인. 기존 author/Browserslist/큰번들·범위밖 디자인hook 경고 유지. 새 패키지/SVG/생성그림 없음. |
| 최종 실행파일 | D:\CodexOutputs\GuildManager\GuildManager.exe · 1.4.6 · SHA256 9ca32badac38dd5e1a1500f6436cd554628080b58e2f3d91646bad7fc097adcc. liveJS ./assets/index-Cf2t4arj.js SHA d83f72bf715210231a65fc01db014f95703a6d7b2b97a576caed1f2ca5b671ee, payload a4c28febc2a106b01be8e5fe4e9a10b7063c2d8ae20d90f449495875723acbe8. root/electron dist 6파일 일치. 최종portable1개. |
| 실행·저장 | 격리 D:\CodexBuilds\current\GuildManager\qa-hire-20261129에서 새 portable 직접 실행. 화면밖 비활성창(showInactive/focused=false) 실제팝업·확대그림·고용·고용전후불러오기, 완전종료/재실행 후 고용·금고 복원. http://127.0.0.1:63801/index.html → http://127.0.0.1:63502/index.html. 두 소유세션 종료, 오류0. 메모리화면만 확인, 사용자 전경/기존저장/전역음량 변경 없음. |
| 한계·재사용 | 실제터치기기·모든160프레임 육안재생·장기게임플레이 미검증. 모든그림 경계는 자동 알파 실측으로 검증.200자 이름은 팝업 스트레스fixture이며 월드 대기열 표시까지 전면 개편한 것은 아님. 이전 캐릭터상세 참고의 초상강조 방향과 기존 getSprite/모달/고용핸들러를 재사용했으며 다른 디자인제안은 미구현. learning_result=applied; rule_target=기존 작은창/긴글자/화풍보존; foundation_result=reused. |

<!-- gm-hire-qa-20261129:end -->


<!-- gm-queue-no-labels-20261129:start -->
## 2026-11-29 입단 대기열 이름·비용 무표기

| 항목 | 구현·직접 확인 |
|---|---|
| 사용자 수정 | 대기열의 떠 있는 글자가 어색하며 이름·비용은 표시하지 않아도 된다는 요청. 월드 gateArrivals 버튼에서 이름·등급·비용 span과 native title 툴팁을 제거. 기존 전신 이미지/프레임 전환만 표시하며 이미지 alt는 빈값. 버튼 aria-label에 이름·직업·비용을 유지해 보조기기 식별 가능. |
| 정보·기능 | 큰 고용팝업과 입단희망자 펼침목록의 이름/직업/등급/가격은 유지. 클릭/키보드/고용/거절/금화·한도 규칙·저장 형식은 변경하지 않음. 그림 크기·슬롯 폭·화풍·방 안 캐릭터·NPC튜토리얼·패닝/로밍 유지. |
| 목록 가림 보완 | 작은창에서 펼친 후보목록을 학습 안내가 가리는 현상을 실제 확인. .gm-game-shell:has(.gm-arrivals-menu[open]) .gm-learning-panel에 visibility:hidden만 적용, 목록이 닫히면 원래 안내/접기 상태로 복귀. 진도나 저장은 변경하지 않음. |
| 직접 웹 검증 | 1440×900/800×600/640×600 가로넘침0/깨진이미지0. 모든 대기버튼 textContent/title은 빈값, 이미지1개/접근성 이름 유지. 실제 대기캐릭터 클릭→정보있는 확대 고용팝업→무료고용3→4, 고용전저장3/고용후저장4 불러오기 확인.640에서 안내 펼친 채 후보목록을 누를 수 있고 목록 닫힘 후 안내 복귀 확인. 새 세션 pageerror0. |
| 검사·담당 | Claude 우선 호출은5시간 사용한도로 중단(도구가05:30 KST 재설정 보고). 기존 승인된 프로젝트 폴백으로 Codex가 코드/문서/검수/EXE까지 마무리.151/151검사·tsc/Vite빌드·git diff --check 확인. 저위험 표시 제거라 구현을 복제하는 테스트는 추가하지 않음. 기존 경고 유지, 새 의존성/아트/버전상승/커밋/외부업로드 없음. |
| 최종 실행파일 | D:\CodexOutputs\GuildManager\GuildManager.exe · 1.4.6 · SHA256 b28793c8272fdaa0496bd1ab360875ec8934b8a6b3852b363e2f9d711e01652f. liveJS ./assets/index-J0ix1GCZ.js SHA c66c566666d1dbdb5ac7746e959dc7192c87c1dc1d50dd9949874c5b22ea37a1, payload 2b754b4fd2016aae302c3c7e43e0ac7d42d6a66510f3755d67b2ae5c350f4cbe. root/electron 대응6파일 일치, 최종portable1개. |
| EXE 확인 | 격리 D:\CodexBuilds\current\GuildManager\qa-queue-20261129에서 최종 portable 직접실행. 화면밖 비활성창(showInactive/focused=false)에서 무표기 대기열/실제클릭/확대팝업 상세/실고용·저장·불러오기, 완전종료/새포트재실행 후 고용·금화 복원. http://127.0.0.1:55726/index.html → http://127.0.0.1:62621/index.html. 소유세션 종료·앱오류0. 기존 사용자저장/전경/전역음량 변경 없음. |
| 한계·재사용 | 실제터치/모든콘텐츠/장기재미 재검증 아님. 기본 화면/실제 조작과 이번표시 범위 확인. 기존 게임 장면·후보버튼/고용팝업/접근성/학습안내 재사용. learning_result=applied; rule_target=기존 장면가독성/게임화풍; foundation_result=reused. |

<!-- gm-queue-no-labels-20261129:end -->


<!-- gm-reception-portrait-20261129:start -->
## 2026-11-29 사용자 참고사진 기반 접수 NPC 전용 초상

| 항목 | 구현·직접 확인 |
|---|---|
| 요청·제작 | 사용자가 지정한 로컬사진의 얼굴을 참고해 NPC를 만들도록 요청. 내장 image_gen/imagegen 스킬로 정면 참고사진1장+기존 게임 캐릭터 화풍 참고를 사용해 투명배경 중세 접수담당 상반신 초상1장 생성. 인물의 이름·사적 관계·원본경로/대화·원본사진을 제품 자산/기획기록에 포함하지 않음. 표시 호칭은 기존 길드 접수 담당 유지. |
| 자산 | src/assets/UI/tutorial/receptionist-portrait-v2.png ·1122×1402 RGBA PNG·1469938bytes·alpha0~255·EXIF없음·SHA256 f76ecb9c20706c231825ec9a687faf1d71808994c6f7b219c4ba035b01a00b8d. 생성결과를 비파괴 복사, 원본40종 용병그림은 유지. 프롬프트/참고역할/도구 기록 docs/design/receptionist-portrait-20261129.md. |
| 코드 | LearningQuestPanel이 전용 PNG를 직접 import, getSprite 성직자 조회를 제거. 공통 ReceptionSpeech를 쓰는 환영/플로팅/문맥 안내와 접힌 헤더 mini에 같은 초상. RECEPTION_NPC는 표시호칭만 관리. 전용PNG는 용병4프레임 전환 등록과 분리되어 안내 중 다른 용병그림으로 교체되지 않음. 기존 초상 틀 크기·말풍선·실제행동6단계·저장 형식·대사·패닝/로밍·고용확대/무표기대기열 유지. |
| 검사 | Codex 독립 npm test151/151·tsc/Vite build·git diff --check 확인. 이전 일반 성직자 자산 검사를 새 전용PNG의 해상도/실제투명alpha/EXIF없음 검사로 갱신. 기존 등록 기대 검사가 실패하는 전환을 확인한 뒤 새 자산 의미로 갱신. 기존 author/Browserslist/큰번들 경고 유지. 새 의존성 없음. |
| 실제 웹 | 1440×900/800×600/640×600에서 새 초상 자연크기1122×1402 로드·가로넘침0·깨진이미지0. 환영과 용병목록 인라인 초상src 동일,3.4초 이상 src안정·gm-motion속성 없음. 실제 용병상세→계약편성→진도변경 저장, 이전진도/편성진도 불러오기와 NPC대사 연결 확인. 새 페이지 app error0. |
| 최종 실행파일 | D:\CodexOutputs\GuildManager\GuildManager.exe · 1.4.6 · SHA256 25c7e290cc7d50b6d134f428242f86781f3fd8641d88f7e96c6a926b7b328617. liveJS ./assets/index-DTMyS7Mm.js SHA edcf7def2e7043b7913e1d8e44821917cf213f0a9edb28c2ab808031f8682dd4, payload 68ce53c03cd204efcdcf366d3e5ce92e4b72f37b43728932fc901d6a8fc2e435. root/electron dist 6파일 일치. 최종portable1개. 실제 런타임 PNG dataURI의 바이트SHA가 생성한 프로젝트 PNG와 일치(원본사진과의 얼굴인증/신원검증 아님). |
| EXE 확인 | 격리 D:\CodexBuilds\current\GuildManager\qa-reception-art-20261129에서 직접 최종portable 실행, 화면밖 비활성창(showInactive/focused=false) 실제 렌더 확인. 새 초상/목록 안내/실제 용병상세·편성/저장 진도 불러오기, 완전종료 후새포트 재실행에서 같은초상 바이트 및 편성진도/금화380복원. http://127.0.0.1:64947/index.html → http://127.0.0.1:61760/index.html. 소유세션2개 종료·앱오류0. 사용자 전경/기존저장/전역음량 변경 없음. |
| 담당·한계 | Claude 가용성 재확인은5시간 한도/05:30 KST재설정 보고. 승인된 프로젝트 폴백으로 Codex가 내장이미지생성·적용·검사·문서·EXE 마무리. 이번 원화는 사진참고 창작 초상이며 정확한 닮음의 사용자 평가·실제터치·모든 결과/6단계 완주 재검수는 미실시. 기존 실행확인 패턴/ReceptionSpeech/학습저장 재사용, 커밋/외부게시 없음. learning_result=applied; rule_target=사용자 NPC얼굴참고/게임화풍보존; foundation_result=reused. |

<!-- gm-reception-portrait-20261129:end -->

<!-- gm-style-v3-source-only:start -->
## 2026-11-29 NPC 화풍·전신 및 고용 지원서 UI — 소스 적용 완료 / EXE 보존

| 항목 | 현재 구현·검증 |
|---|---|
| 범위·상태 | 2026-11-29 사용자 화풍/하체 보완 요청과 전달된 대표 UI 개선 승인. NPC 안내·고용 팝업 2개만 수정. 정본 소스 반영 완료, 웹 화면·동작 검증 완료. 최신 범위 조정에 따라 EXE 패키징/교체/이번 변경의 EXE 실행 검증은 하지 않음. |
| NPC | 기존 v2 얼굴과 기존 인간 여성 성직자 몸체를 로컬 Sharp로 합성하고 저채도·64색·120×160 투명 PNG로 처리. 기본 안내는 발까지 보이는 전신, 인라인·미니는 같은 자산 얼굴 크롭. receptionist-fullbody-local-v3.png SHA256 5e1ac459a32a0a2f37112884318b29e7de4279017e6b9cca92bb15b88b9d409e. 사용자 원본사진·인물정보는 제품에 포함하지 않음. |
| 고용 UI | 입단 지원서 표제, 밝은 종이 능력/컨디션 카드와 짙은 글자, 기존 금색 고용 행동 구분. 비용 행 줄바꿈과 작은 화면 내부 스크롤 유지. 수치 대비 7.84:1, 컨디션 5.01:1. 안내 하단 여유를 확보해 입단 메뉴와 겹침 방지. 고용·거절 콜백/가격/급여/정원/저장 형식/튜토리얼 규칙 유지. |
| 검증 | 격리 웹에서 BGM OFF. 1440×900, 640×600, 360×480, 960×540 실제 렌더 열람. 가로 넘침/깨진 이미지/앱 오류 0. 긴 이름·큰 비용·잔액 부족·6명 정원·거절·실제 고용 3→4·금화 변화·저장/불러오기 확인. npm test 151/151 및 tsc/Vite 빌드 통과. 검증한 스테이징의 변경 소스 5개와 정본 해시 일치 확인. 신규 의존성 없음. 기존 번들 크기/Browserslist 경고 유지. |
| 비용·생성 제외 | 이번 이미지 생성 1건의 비용·크레딧 사용 여부는 확인할 수 없음. 해당 결과는 소스·빌드에서 제외했으며 추가 생성·구매 없음. 실제 적용본은 기존 프로젝트 에셋의 로컬 합성 및 CSS만 사용. 생성 원본 보관함은 수정하지 않음. |
| 실행파일 | 기존 D:/CodexOutputs/GuildManager/GuildManager.exe 1.4.6을 보존. SHA256 25c7e290cc7d50b6d134f428242f86781f3fd8641d88f7e96c6a926b7b328617 재확인. 이번 디자인 변경은 이 EXE와 기존 C dist/electron/dist에 아직 미반영. 새 portable 생성 없음. |
| 복구·한계 | C 여유 부족 확인으로 정본 적용 전 기존 빌드 경로 중단. 이번 작업 소유 임시 복사본/캐시만 정리해 약 5.3GiB 회복, 검증 스테이지는 D로 이동했다가 작업 종료 시 삭제. Chrome pipe/격리 localhost 문제는 검토 승인된 별도 격리 브라우저로 확인, 외부 폰트 요청은 차단하고 로컬 대체 폰트로 검수. 소유 브라우저/서버 종료. 실제 터치·전체 콘텐츠·장기 플레이·새 디자인 EXE는 미검증. 닮음/합성 경계의 미술 평가는 사용자 확인 여지 있음. |
| 담당·학습 | Claude 사용 한도(05:30 KST 재설정)로 승인된 Codex 폴백 구현/문서. 사용자 레퍼런스의 정보 위계만 채택, 원화/로고 복제 없음. learning_result=applied; rule_target=기존아트/가독성/생성비용경계; foundation_result=reused(ReceptionSpeech/고용모달). 자체평가: 기능·검증 근거 충족, EXE 범위 제외와 미술 한계 명시. |
<!-- gm-style-v3-source-only:end -->

<!-- gm-style-exe-20261202:start -->
## 2026-12-02 NPC·고용 UI 누적 수정 최종 EXE 반영 및 재실행 저장 복원

| 항목 | 직접 확인 결과 |
|---|---|
| 요청·완료 | 2026-12-02 사용자: 수정 내용을 기존 최종 경로의 실행파일 하나에 반영하고 실행 화면·저장/불러오기 확인. 11월29일 source-only/EXE 미반영 상태를 이번 납품이 대체함. 기존 게임 기능·저장 형식·아트 적용본 변경 없이 검증한 정본을 패키징. |
| 최종본 | D:\CodexOutputs\GuildManager\GuildManager.exe · v1.4.6 · 88856413 bytes · SHA256 695a9394e46a658f21218d87b10f65a2f1a3a4c22c0909359b39274f0aa60504. 최종 폴더 EXE 1개, current-release.json 일치. 새 ZIP/외부 업로드/푸시 없음. |
| 검증 | npm test 151/151, tsc/Vite build 통과. 기존 Browserslist/큰 번들 및 author 누락 경고. 변경 소스 체크포인트 동일, root dist와 electron/dist 6개 런타임 파일 해시 일치. 최종 실행파일 live JS ./assets/index-9r4mvt_7.js SHA256 84cb8a193c99ff84ab605c86d7cbf15c959fad97c4981d43e047e9d572eed83f가 root dist와 일치. app.asar SHA256 2496c88588a70f9d5b375c168bdb09f9d85957cc19a4babd039ef3715f9947cf. |
| 실제 화면 | 최종 portable 직접 실행, 화면 밖 비활성 격리 창에서 실제 렌더 육안 열람. NPC 전신·말풍선과 고용 팝업 종이 능력 카드/금색 고용 행동 확인. 기본/최소/다른 비율 창(1440×900,1200×700,1366×768; 초기 콘텐츠 영역1424×861 포함), 가로 넘침/깨진 이미지/앱 오류0. 실제 로드 NPC PNG SHA256 5e1ac459a32a0a2f37112884318b29e7de4279017e6b9cca92bb15b88b9d409e가 승인된 기존 에셋 로컬 합성본과 일치. |
| 저장·재실행 | 실제 UI로 고용 3→4, 비용 차감 후 금화380. 슬롯0/1 저장→3명/4명 불러오기, guild-saves.json 파일 저장 확인. 완전 종료 후 같은 격리 프로필로 재실행, 슬롯1의 용병 ID·금화380·NPC 자산 동일 복원. 무작위 localhost 포트 http://127.0.0.1:61985/index.html → http://127.0.0.1:54739/index.html. 사용자 기존 저장은 사용하지 않음. |
| 음소거·종료 | --start-hidden/--mute-audio 및 앱 BGM OFF 사용. 첫 실행·재실행 모두 GameBgm.getMuted()=true. 저장 검수2개와 추가 육안검수1개 소유 세션 종료 확인. 사용자 전역 음량/기존 실행 세션 변경 없음. |
| 복구·담당 | Codex가 기존 완료 소스의 빌드·패키징·독립 검증 수행(신규 기능 구현 없음). 최초 D 스테이징 package.json의 build 필드가 two-package 구성과 충돌하여 스테이징 manifest만 정리. 이후 설치 Electron dist에 electron.exe 없음 확인, 기존 로컬 캐시의 동일33.4.11 ZIP을 D 작업 공간에 풀어 사용. 실패 중 기존 최종본 보존, 공통 단일 배치기가 성공/해시 확인 후 교체. 소스 설치·보안 설정·의존성 변경 없음. |
| 자산·한계 | 신규 이미지 생성·구매 없음. 이전 비용/크레딧 불명 생성 결과는 계속 제외하고 기존 에셋 로컬 합성본만 사용. 실제 터치/전체 콘텐츠/장기 플레이/미술 닮음 평가는 이번 검증 범위 밖. 버전1.4.6 유지, 전달시각·해시로 이번 빌드 식별. learning_result=applied; rule_target=단일납품/실행검증/저장복원; foundation_result=reused(package-electron/game-release/격리 native QA). |
<!-- gm-style-exe-20261202:end -->

## 2026-12-02 원본 느낌 육안 재평가 (검토만)

사용자 제공 로컬 참고 사진의 얼굴이 보이는 컷과 v2 초상/현재 v3 전신을 직접 열람. 원본 느낌 보존은 충분하다고 판정하지 않음. 초상 단계의 해석 차이에 더해 120×160 전신 합성/64색 축소로 얼굴 세부·부드러운 인상이 약해짐. 게임 화풍 조화와 얼굴 느낌 보존은 별도 기준이며 이전 실행/저장 검수는 닮음 통과 근거가 아님. 제안: 참고 얼굴의 시각적 특징을 유지한 고해상도 얼굴 원화를 기준으로 전신 몸체와 통합하고 작은 크기에서도 재평가. 제안 미구현, 이미지 생성/소스/EXE 수정 없음. 원본 사진·인물정보·사적 내용/경로는 기록하지 않음. 사진 조명·촬영각 차이를 고려한 주관적 미술 평가이며 신원 판정 아님.


## 2026-12-06 최신 계약 패널 실행본 1.4.9 검증

이미 커밋한 계약 안내/계약 목록의 Tab 포커스 영역과 짧은 화면 헤더 스크롤을 최신 실행본에 반영했다. 후보와 실제 표준 실행본에서 Intro 닫기→계약 열기, Tab으로 두 영역 도달·포커스 표시, 신뢰된 휠 입력으로 독립 스크롤, 닫기/다시 열기, 3개 기존 렌더 크기와 짧은 높이 경계를 확인했다. ArrowDown 기본 스크롤은 명시적인 Windows 가상키와 포커스를 포함한 숨김 실행에서도 이동을 입증하지 못해 미검증으로 남긴다. 이 결과를 전체 키보드 사용성 통과로 해석하지 않는다. 기존 5분 파견·전체 게임 플레이는 재실행하지 않았으며 규칙/시간/아트는 추가 변경하지 않았다. 기존 고정 Windows esbuild로 소스 174개 통과/기존 1개 건너뜀, 실제 ASAR 11개·portable 외부 73개 및 기존 inline 이미지 214개 전체 해시를 확인했다. 숨김·음소거·격리 프로필이며 모든 소유 프로세스/리스너 종료와 비가시·비전경을 확인했다. npm audit은 루트 10건/전자 래퍼 25건의 기존 취약점을 보고했으며 설치·자동 수정·의존성 잠금 변경은 없다. 최종 D:/CodexOutputs/GuildManager/GuildManager.exe SHA-256 9342072345f4a74921bd64d1f9d3ace410f6558d2a2565a83cb49e5aa7c2808e. 사람의 미감/청감/터치/장기 플레이는 별도다. 근거: D:/CodexBuilds/tasks/presentation-implementation-20261205/git-drive-20261206/04-new/root-closeout-check.json.

## 마을 건설·완전 자동 전투 확장 설계 요청 — 제안/미구현

사용자는 길드 외 마을 건물 건설과 완전 자동 전투 관전의 설계를 요청했다. `docs/design/town-auto-battle-expansion-proposal.md`에 현행 코드 대조·건물/경제/실제 전투 엔진/관전/구세이브/검증 순서를 정리했다. 세부 설계는 제안이며 구현/승인 GDD/최종 실행본을 변경하지 않았다. 현재 완료 상태와 설계 요청을 혼동하지 않는다.

## 2026-12-23 마을 대장간 + 첫 자동 전투 계약 — 소스 구현(Claude), 실행본 미반영

승인된 첫 수직 슬라이스를 소스에 구현했다: `🏘 마을`(open-town) → 대장간 부지 착공 120G/2분/공사 중 전액 환불 → 무기 연마 40G(다음 출정 공격력 +6, 스냅샷 고정) → 보급로 순찰 훈련 2~3명·5분·실제 결정적 자동 전투(전사 보호, 성직자 치유, 실제 HP 이벤트) → completesAt 또는 수정1 즉시완료 때만 `settleTownDispatch` 1회 정산(성공 150G−급여·명성+3·광석+2 / 실패 명성−1, 신규 계약 전용 무사망 규칙) → 기존 귀환 연출·결과 로그·마을 귀환 보고·전투 다시 보기. SaveSlotData.town(v1) 저장/검증, 구세이브는 빈 부지. 상세 규칙은 GDD 2026-12-23 절.

- 파일: `src/utils/townBattle.ts`(신규), `src/components/TownPanel.tsx`(신규), `src/components/BattleViewer.tsx`(신규), `src/App.tsx`(상태·저장/불러오기·파견 집합·1초 틱·툴바 버튼·렌더 연결), `src/types.ts`(town 선택 필드), `tests/townBattle.test.mjs`(신규 14개).
- 검증: npm test 186개 중 177 통과, 8 실패는 작업 전과 동일한 esbuild 플랫폼 바이너리 불일치. tsc 통과. vite build는 같은 환경 오류로 미실행 — 웹 빌드·실행본·실화면·실제 5분 대기 검증은 Codex QA 대기.
- Codex QA 선택자: `[data-testid=open-town]`, `smithy-build`, `smithy-cancel`, `smithy-forge`, `town-launch`, `[data-merc=<id>]`(aria-pressed), `town-dispatch`, `town-watch`, `town-instant`, `town-report`, `town-replay`, `town-close`, `.gm-town-plot[data-smithy=empty|building|ready]`, `.gm-battle-viewer`, `.gm-battle-unit[data-unit]`, HP `role=meter`.
- 미구현/제안: 다른 건물·시장/보급소, 기존 계약/던전/원정 자동 전투화, 철수, 마법사·도적 전용 행동, XP, 전용 대장간/적 아트(현재 기존 래스터 합성·CSS 필터), 사람 재미 검증.

## 2026-12-23 마을 첫 루프 문서 동기화 — Codex 독립 테스트·웹 빌드 통과, 네이티브/EXE QA 대기

- 상태: 위 절의 검증 줄(186개 중 177 통과/8 실패, vite build 미실행)은 대체됨. Codex 독립 검증(보고) 결과 현재 소스 `npm test` 189/189 통과·`npm run build` 통과(작업 전용 `ESBUILD_BINARY_PATH`). `tests/townBattle.test.mjs` 14개. Codex가 TownPanel·BattleViewer에 최소 줄바꿈·사용자 문구 수정 반영(다른 변경은 되돌리지 않음).
- 범위: 부지 1곳(대장간 120G/2분, 공사 중 전액 환불) + 무기 연마 40G(다음 순찰 기본 공격력 +6, 1회분) + 정규 무사망 보급로 순찰 1종(5분, 2~3명, 컨디션 20 이상, 결정적 턴 시뮬레이션 최대 40라운드, 전사 보호/성직자 치유, 성공 150G−실제 등급 급여·명성+3·광석+2, 실패 명성−1·무사망 부상). 전체 마을 아님. `docs/design/town-auto-battle-expansion-proposal.md`의 광범위 설계는 계속 제안/미구현.
- 보존: 기존 계약·던전·원정 규칙 변경 없음. 저장은 선택 필드 town v1(구세이브 = 빈 부지). 리플레이는 최신 1건, 기록 최대 8건.
- 문서: GDD·기획서·업데이트 내역서 MD/HTML 6개 파일 최상단에 같은 표의 `2026-12-23 마을 첫 루프 현재 구현 기준` 절 추가. 과거 기록은 수정하지 않음.
- 남은 일(다음 한 단계): Codex 네이티브/EXE QA — 실제 2분 완공·5분 순찰·즉시 완료·저장 복원·좁은 화면 확인 후 패키징. 최종 EXE는 아직 빌드·검증되지 않았다. 소스/Electron 버전 1.4.9 유지, 릴리스 스크립트·커밋·푸시 없음.
