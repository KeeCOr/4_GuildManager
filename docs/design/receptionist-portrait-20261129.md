# 접수 NPC 전용 초상 — 2026-11-29

도구: 내장 image_gen(imagegen 스킬), transparent_background=true, 생성1장. 사용자 지정 로컬사진1장은 얼굴 참고 역할, 기존 인간 여성 성직자 래스터는 화풍/색상 참고 역할로 사용했다. 원본 참고사진·인물 이름·원본 경로·사적 내용은 프로젝트 자산과 이 문서에 포함하지 않는다. 사진 속 인물의 신원을 확인하거나 추정하는 작업은 하지 않았다. 플레이어 화면의 호칭은 기존 ‘길드 접수 담당’이다.

최종 자산: `src/assets/UI/tutorial/receptionist-portrait-v2.png` (1122×1402, PNG RGBA, alpha0~255, EXIF없음). 생성결과를 비파괴 복사, 원본 용병 그림은 유지. 상반신 초상으로 작은 UI에서도 얼굴이 보이게 하며 기존 UI규격은 유지한다.

SHA256: f76ecb9c20706c231825ec9a687faf1d71808994c6f7b219c4ba035b01a00b8d

적용: LearningQuestPanel의 공통 ReceptionSpeech 및 접힌 헤더의 mini 초상. 독립PNG이므로 40종 용병 프레임 전환 등록 대상이 아니며 화면에서3.4초 이상 동일src유지 확인. RECEPTION_NPC는 표시 호칭만 관리한다. 학습 reducer/저장/실제 NPC대사/세계캐릭터/고용 그림은 변경하지 않는다.

검증: 기존 성직자 프레임으로 향하던 자산 검사를 전용 PNG 해상도/alpha/EXIF 검사로 갱신했다. 실제 검수·실행파일 해시는 GDD/업데이트 문서의 이번 최종 검증 절을 기준으로 한다.

최종 생성 프롬프트:

```text
Create ONE production game NPC portrait asset for an existing medieval guild management game. Input1 is a private user-supplied facial likeness reference: use ONLY the adult woman's visible face and shoulder-length warm light-brown hair as the character identity reference; retain the recognizable face shape, eyes, brows, nose and lips, without copying the photo scene. Input2 is a STYLE/PALETTE reference only: established warm muted hand-painted pixel-RPG character art with dark outlines, brown leather, subdued brass/gold and medieval material shading. Make a dedicated friendly guild receptionist NPC, head-and-shoulders to upper chest portrait, softly confident welcoming closed-mouth expression, facing the viewer with only a slight three-quarter turn. Match the existing game art through clean painterly pixel-art clusters and readable silhouettes; facial likeness should remain recognizable rather than generic anime. Practical modest medieval clerk clothing: dark muted sage/brown cloth, simple leather collar and subtle brass trim. Both shoulders and all hair fully inside the canvas, face large and clear at tiny UI scale; close framing with minimal empty margin, centered head in upper area, upper chest ending naturally at bottom. Single character only, no frame, no words, no lettering, no UI, no modern scene elements, no weapon, no scenery. Truly transparent RGBA background, no checkerboard drawn into the art. Portrait orientation about4:5. This asset replaces the small generic receptionist sprite in tutorial speech bubbles; do not generate a screenshot or sprite sheet.
```

learning_result=applied; rule_target=기존 얼굴참고 요청/게임화풍 보존; foundation_result=reused(기존ReceptionSpeech/초상틀/학습저장).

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
