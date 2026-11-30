# 모노레포 지원

## 디렉토리 구조 관례

```
my-monorepo/
├── apps/
│   ├── web/          ← Next.js 앱
│   ├── admin/        ← React + Vite 앱
│   └── mobile-web/   ← React Native Web
├── packages/
│   ├── ui/           ← 공유 컴포넌트
│   ├── utils/        ← 공통 유틸
│   └── types/        ← 공유 타입 정의
└── CLAUDE.md         ← 루트 컨텍스트 (프로젝트별로 별도 작성 권장)
```

## 에이전트 행동 규칙

1. **작업 범위 확인 먼저** — 기능을 구현하기 전에 어느 `app` 또는 `package`에 속하는지 명시한다.
2. **공유 패키지 우선 탐색** — `packages/ui`, `packages/utils` 등 이미 존재하는 공통 모듈을 확인한 후 새 코드를 작성한다.
3. **패키지 경계 존중** — 앱 간 직접 import 금지. 공유 로직은 반드시 `packages/`로 분리한다.
4. **각 앱의 package.json 기준** — 기술 스택 확인 시 루트가 아닌 해당 앱의 `package.json`을 참조한다.
5. **커밋 직전 기본 게이트는 루트 합본을 먼저** — 프로젝트가 푸시 전 게이트를 선언하지 않았으면 fe-start 6-0 은 `skills/fe-start/scripts/gate-commands.mjs` 가 고른 명령을 쓴다: 루트 `package.json` 의 `scripts`(`build` · `e2e` → `test:e2e`)가 있으면 그것(합본을 루트가 소유하는 구성 보존), 없으면 그 스크립트가 있는 워크스페이스 패키지 전부. 변경한 앱으로 좁히지 않는다 — 공용 패키지 변경은 여러 앱에 닿는다. 앱 단위로 좁히려면 프로젝트가 게이트를 선언한다.

## feature.md 위치

```
apps/web/feature.md      ← 앱별로 분리 작성
apps/admin/feature.md
```

## 훅의 설정·도구 탐색

`lint-fix`(편집 직후)·`quality-gate`(응답 종료)는 파일에서 가장 가까운 `package.json` 이 있는 폴더(패키지 루트)에서 시작해 **설정 파일과 바이너리를 저장소(Git) 루트까지 위로** 찾는다 — 가까운 것이 이긴다. 그래서 앱마다 설정을 둔 구성과 루트에만 둔 구성 모두 앱 파일이 검사된다. 저장소 바깥의 설정은 줍지 않는다. 도구는 패키지 루트에서 실행하고, 각 도구가 스스로 상위 설정을 찾는다.

| 도구 | 사용 신호 |
|---|---|
| Biome | `biome.json` · `biome.jsonc` |
| ESLint | `eslint.config.*` · `.eslintrc*` |
| Prettier | `.prettierrc*` · `prettier.config.*` (Biome 가 감지되면 건너뜀) |
| oxlint | `.oxlintrc.json` · `.oxlintrc.jsonc` · `oxlint.config.ts`, 또는 `package.json` 의 `oxlint` 의존성 선언(설정 없이 기본 규칙으로 쓰는 것이 정상이라서). 바이너리만 있는 패키지(호이스팅)에서는 돌리지 않는다. 타입 정보 규칙은 설정의 `options.typeAware` 를 따른다(`--type-aware` 를 붙이지 않는다) |

바이너리는 `node_modules/.bin` 에서만 찾고, 없으면 검사를 건너뛰고 안내한다(`FE_RAIL_ALLOW_NPX=1` 이면 npx).
