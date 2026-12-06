# 고용 팝업 캐릭터 확대 — 2026-11-29
사용자: 고용 팝업 캐릭터가 너무 작아 보임. 현재 App.tsx previewArrival의320px 카드 안에 MercAvatar72px와13% inset이 적용되어 실제 전신 그림이 작다.
승인된 범위/구현 판단: 전용 큰 전신 래스터 표시(약150×200px, 기존getSprite/object-fit:contain), 폭420px 이내의 반응형 팝업, 이름/등급/직업 옆 정렬·긴글자 줄바꿈, 화면 높이보다 커지면 팝업 내부스크롤. 기존 화풍·스프라이트 자산·고용/거절/부족/한도/비용/급여·저장·NPC튜토리얼·패닝/로밍 유지. 전체 MercAvatar 크기는 변경하지 않음.
- [x] Claude: App 도착용병 팝업과 관련 index.css만 최소 변경, 새 라이브러리/그림/SVG 없음. 저위험 표시 변경이므로 구현을 복제하는 새 소스문자열 테스트는 만들지 않고 기존 검사와 실제화면으로 검증. (소스 전용 완료: `.gm-hire-preview/close/head/portrait`, 150×200 contain, 폭≤400px 세로 120×160, sticky 닫기)
- [x] Claude:149검사·빌드, GDD/기획/업데이트MD·HTML 및 next instruction 동기화, 기존 폰트/easing/문서 스타일 hook 경고는 범위밖으로 유지. 버전상승/패키징/원격작업 없음. (결과: `npm test` 149/149 pass, `npm run build` 성공·기존 500kB 청크 경고만. 실제 화면 미검증)
- [x] Claude (QA 후속, 소스 전용): Codex 실Chrome에서 프레임 내부 투명 여백으로 몸체가 작게 보임 확인 → `src/utils/hirePortrait.ts` 40개 정체성 4프레임 합집합 투명 경계(2px 여백, 소수4자리 내림, 미등록 `none`)를 팝업 이미지에만 `object-view-box`로 적용. 파일·칠해진 픽셀·프레임 전환기·contain 불변. 테스트 먼저 작성(RED 확인) 후 구현: `tests/hirePortrait.test.mjs` sharp 160프레임 실측+폴백. 결과 `npm test` 151/151, `npm run build` 성공.
- [x] Codex:1440/800/640 및 긴이름·낮은높이 실제화면, 실고용·저장복원 확인. 최종단일EXE에 반영·실행검수·문서/공통맥락 최신화.
learning_result=applied; rule_target=기존 작은창/긴글자/화풍보존; foundation_result=reused(기존getSprite/고용핸들러/모달).

Codex closeout:151/151 independent tests/build passed.5 web sizes including360x480/640x360,200-character popup name, actual free hire3→4, save→load3/4, gold/cap guards verified. Native minimum1200x700 retained; finalEXE supported object-view-box and displayed large frames, actual hire/save/restart verified. Own sessions closed, app errors0. Final1.4.6 SHA256 9ca32badac38dd5e1a1500f6436cd554628080b58e2f3d91646bad7fc097adcc. GDD/spec/changelog MD/HTML and next instruction/context synchronized. No foreground/global-volume/default-user-save changes; no commit/push.
