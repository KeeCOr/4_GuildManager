

## 실행파일 단일 배치 — 2026-11-03 사용자 요청
- 빌드 스크립트 수정과 기존 실행파일 정리는 사용자가 Codex에 직접 요청한 범위다. 게임 로직·저장 데이터·GDD는 변경하지 않는다.
- 패키징 진입점: `npm run dist`. 이 체크아웃의 소스에서 기존 전처리를 수행한 뒤 공통 배치기를 사용한다.
- 최종 배포본은 `D:/CodexOutputs/GuildManager/GuildManager.exe` 한 곳에 하나만 둔다. 버전·채널·해시는 같은 폴더의 `current-release.json`에 기록한다.
- 빌드 작업 위치는 `D:/CodexBuilds/current/GuildManager`다. 성공·해시 확인 후 최종본 교체와 임시 portable 제거를 수행한다. 실패 시 기존 최종본을 보존한다.
- 공통 도구는 `C:/work/project-resume/tools/game-release.cjs`와 `package-electron.cjs`다. 기존 테스트/전처리/리소스 제한과 엔진별 복구 처리를 유지한다.
- 프로젝트 루트/release/날짜별 폴더/Drive 자동 복사·자동 업로드·빌드 전 최종본 삭제를 하지 않는다. 과거 C:/Development 배치/중복 보관 지시보다 이 절이 우선한다.
- 단순 검사에는 개발 모드나 기존 검증본을 사용한다. 엔진 unpacked 런타임·보조 EXE와 저장 데이터는 중복 portable로 취급하지 않는다.
