# 캐릭터 프레임 애니메이션

40종(4종족 × 남녀 × 5직업), 캐릭터당 4장, 총 160개의 lossless WebP 프레임. 기존 cropped/*.webp를 편집 대상으로 내장 image_gen 도구로 4열×5행 투명 아틀라스 8장을 생성했다. 원본 정적 스프라이트는 보존했다.

- source-atlases/: 생성 원본 PNG 8장과 입력 식별 manifest.json. 행 순서 전사/궁수/도적/마법사/성직자, 열 순서 기본/준비/실행/회복.
- frames/: 게임에서 실제 전환하는 160장. 원래 이미지와 동일한 캔버스 크기, 종별 프레임 공통 배율과 발 기준선. 발은 캔버스 가운데에 맞췄다. 동작 폭을 수용하기 위해 종별 배율이 다를 수 있다.
- frames.ts: Vite 정적 import 160개와 40종 레지스트리.
- frame-layout.json: 캔버스/기준선/공통 배율.
- 재추출: node scripts/prepare-character-frames.cjs. 격자 추출 → 작은 분리 노이즈/외곽선 제거 → 투명 캔버스 정렬 → lossless WebP. 새 포즈 자체를 코드로 만들거나 원본 전체를 기울인 프레임이 아니다.

## 최종 생성 프롬프트 세트

종족·성별 조합마다 기존 전사/궁수/도적/마법사/성직자 파일 5개를 순서대로 참조했다. 공통 프롬프트의 {race}/{gender}만 각 manifest 항목으로 치환했다. 투명 배경을 활성화했다.

Production transparent GAME SPRITE ANIMATION ATLAS, editing these FIVE specific existing {race} {gender} characters. Preserve EACH reference identity, race, apparent gender, face, armor, colors, weapon, silhouette, and hand painted dark medieval chibi style. If an original has unexpected class clothing, keep that exact identity; do NOT swap identities between rows. Square RGBA image, exact regular grid FOUR columns by FIVE rows. No text, no labels, no gutters, no backgrounds. Each row has FOUR separate articulated animation frames of its corresponding reference. Full bodies, same scale and stable feet baseline at 92% of each cell. Characters take about 80% cell height with margin. Row1 reference1 warrior: idle weapon low, raise weapon bent elbow, extend weapon short ready strike, recover. Row2 reference2 archer: bow idle, draw string with hand near cheek, release string with changed arm pose, recover. If reference2 has no visible bow, use its existing held weapon for an analogous prepare/extend/recover gesture; preserve identity. Row3 reference3 rogue: idle, bent knees with weapon pulled back, short forward dagger or held weapon attack with extended arm, recover. Row4 reference4 mage: idle staff, lift free hand, extend palm with small blue magical spark, recover. Row5 reference5 cleric: idle, lift its existing staff/book/hand, open palm blessing with small warm magic spark, recover. Important: draw DIFFERENT arm, weapon and knee poses per frame, NOT rotated/translated copies. No camera movement, no giant lunges, no big spell circles. Consistent foot position, body size and view direction across every row. Exactly TWENTY sprites in FOUR by FIVE regular grid. Preserve original nonhuman features/beards/ears/tails and original armor colors.

인간 남성 파일럿은 같은 구성에 2048×2048 요청(실제 반환1254×1254), 발90%·75% 높이, 전사 short ready slash/궁수 draw-release/도적 dagger stab/마법사 blue sparks/성직자 book blessing을 명시했다. 실제 격자 좌표는 반환 이미지 크기에서 계산한다.

## 재생 규칙

3.2초 주기, 2.24초 기본 자세, 이후 160ms씩 1→2→3→2→1→0. 한 공유80ms 타이머가 img.src만 바꾸며 이미지마다337ms 위상 분산. 모든 프레임 선로딩. 숨긴 문서는 타이머를 정지하고 동작 줄이기는 기본 프레임0으로 고정한다. React 이미지 재사용/영혼 전환/언마운트 시 소유 프레임만 정리한다. 기존 전체 그림 호흡/회전/호버 인사/방 흔들림은 프레임 대상에서 제거했다.
