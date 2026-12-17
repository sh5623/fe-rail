# fe-rail — Claude 에이전트 컨텍스트

> **하네스 엔지니어링 원칙**: Agent = Model + Harness
> 이 저장소는 프론트엔드 프로젝트 전용 Claude Code 플러그인이다.
> 다른 프로젝트에 설치하여 사용하는 **하네스(Harness)** 이지, 그 자체가 애플리케이션 프로젝트가 아니다.

---

## 이 저장소의 목적

`fe-rail`은 프론트엔드 개발 워크플로우를 표준화하는 Claude Code 플러그인이다.
React + TypeScript 환경(Next.js App Router / Vite SPA 모두)을 대상으로 하며,
**spec → build → review → PR** 사이클을 강제하여 에이전트 출력 품질을 일관되게 유지한다.

---

## 하네스 구조 (Harness Layers)

```
fe-rail/
├── .claude/CLAUDE.md      ← 에이전트 컨텍스트 (이 파일 — 루트가 아닌 이유는 아래 «플러그인 트리와 레포 컨텍스트»)
├── agents/                ← 15개 서브에이전트 (spec·build·review·PR 단계별)
│   ├── fe-analyst.md      ← spec: 요구사항 갭 분석
│   ├── fe-deck-reader.md  ← spec: PPT 기획서 분해 (정책·화면·흐름)
│   ├── fe-vision.md       ← spec: 화면 분석 · verify: 시각 충실도 대조(visual-verdict)
│   ├── fe-researcher.md   ← spec: 외부 문서 조사
│   ├── fe-architect.md    ← spec: 아키텍처 자문
│   ├── fe-explorer.md     ← build: 코드베이스 탐색
│   ├── fe-test-author.md  ← build: BDD·TDD 테스트 작성
│   ├── fe-build-fixer.md  ← build: tsc·린터(ESLint/Biome/oxlint) 오류 수정
│   ├── fe-reviewer.md     ← review: 4축 코드 리뷰
│   ├── fe-a11y-auditor.md ← review: a11y 정밀 감사
│   ├── fe-perf-auditor.md ← review: 성능 정밀 감사
│   ├── fe-test-runner.md  ← review: 테스트 실행·분류
│   ├── fe-refactor-advisor.md ← review: 리팩토링 분석
│   ├── fe-git-operator.md ← PR: 커밋 분리·스테이징·커밋 본문 작성 (fix=증상·원인·해결 / feat=추가·핵심·영향)
│   └── fe-pr-author.md    ← PR: PR 본문 작성 (성격별 🐛/✨ 블록 + 리뷰 포인트) + 호스트 감지 PR 생성 (GitHub `gh` / CodeCommit `aws codecommit`)
├── hooks/                 ← SessionStart·Pre/PostToolUse·Stop·Notification 훅 (hooks.json 배선)
│   ├── session-init.sh    ← SessionStart: 원격 버전 체크(하루 1회, GitHub raw · 끄기 FE_RAIL_NO_UPDATE_CHECK=1) + 훅 프로파일 + 권장 권한 미설정 안내
│   ├── guard·write-guard·task-guard·config-protection ← 차단(exit 2): 위험명령·민감파일·인젝션·설정 약화
│   ├── read-guard·lint-fix·nextjs-guard·design-nudge·quality-gate·doc-sync-check ← 경고(stderr)
│   ├── test-verify-turn.sh·test-verify-stop.sh ← UserPromptSubmit·Stop: 회귀 테스트 확인(턴 기록 · 바뀐 테스트 · 바뀐 제품 코드(JS·TS)를 대조한 기록이 없으면 종료를 한 번 막음 · 생략 줄 인식 · 이름 test-verify)
│   ├── notify.sh          ← Notification(옵션): terminal-notifier 배너 (setup-notifier.sh 로 활성화, hooks.json 미배선)
│   └── scripts/           ← profile-lib(프로파일/토글)·setup-permissions(권장 Bash 권한 → settings.local.json)·setup-notifier(notify 활성화)
├── skills/
│   ├── fe-spec/           ← 기획 → 스펙 변환
│   ├── fe-build/          ← 스펙 → 코드 구현
│   ├── fe-review/         ← 4축 코드 리뷰
│   ├── fe-start/          ← 원스톱 자동화 (spec→PR) · scripts/gate-commands.mjs = 6-0 기본 build·E2E 명령 선택기(고르기만)
│   └── fe-doc-sync/       ← 설치된 사용자 프로젝트 스캔 → 그 프로젝트의 CLAUDE.md·README.md 동기화
├── bin/fe-rail(.mjs)       ← `fe-rail verify-test` 명령 (Claude Code 가 Bash 도구 PATH 에 올린다 · 일반 셸은 node bin/fe-rail.mjs · claude.ai 미지원을 감수하고 유지 — 아래 «bin/ 유지»)
├── lib/test-verify/       ← 실행기(격리본 · 분류 · 러너 실행 · 보고서 정규화 · 케이스 판정 · 기록 · 파일 단위 덮임 · report · 턴 · 훅) + Vitest 보고기 — node 단독(의존성 0)
├── eval/
│   ├── run.sh             ← 회귀 eval (훅 동작·프로파일·self-lint, 결정적·CI용 · H 절 = test-verify.mjs)
│   ├── test-verify.mjs    ← 회귀 테스트 확인 모델 없는 eval(가짜 러너 fixture · 실제 러너 보고서 견본 eval/fixtures/test-verify/)
│   └── runner.mjs         ← 회귀 테스트 확인 실제 러너 eval(검증된 조합 VERIFIED 전부 · 고정 버전 설치 · 네트워크 · CI 는 매번)
├── docs/ ← framework-rules.md · monorepo.md (이 파일이 @import · 소비자 세션에는 fe-build/fe-review/fe-start/fe-spec 스킬이 base directory 기준 `../../docs/` 로 Read 하고 에이전트 브리프에 절대경로로 넘긴다) · test-verify.md (회귀 테스트 확인 설명서 겸 해석 문서 — 실행기가 미검출 · 원인 미확인 · 측정 불가를 낼 때 절대경로를 출력)
└── .claude-plugin/ ← plugin.json · marketplace.json (플러그인 메타데이터)
```

> 권한(Bash 화이트리스트)은 **소비자 프로젝트의 `.claude/settings.json`** 에서 설정한다 — 이 플러그인은 권한 파일을 배포하지 않는다(아래 "권한 및 보안" 참조).

### 레이어별 역할

| 레이어 | 파일 | 역할 |
|--------|------|------|
| **CLAUDE.md** | `.claude/CLAUDE.md` (이 파일) | 기여자·에이전트가 이 레포를 이해하는 최우선 컨텍스트 — 소비자 세션에는 로드되지 않는다 |
| **Skills** | `skills/*/SKILL.md` | 작업 유형별 전문화된 지침 (도구 제한 포함) |
| **Agents** | `agents/*.md` | spec·build·review·PR 단계별 격리 서브에이전트 (15개) |
| **Hooks** | `hooks/hooks.json` | SessionStart·Pre/PostToolUse·Stop·Notification 이벤트 자동 실행 사이드이펙트 |
| **Permissions** | 소비자 `.claude/settings.json` | Bash 화이트리스트로 PR 단계 권한 프롬프트 축소 (플러그인엔 미포함) |

### 훅 프로파일 · 회귀 eval

- **프로파일**: `FE_RAIL_HOOK_PROFILE`(`minimal` | `standard`(기본) | `strict`) + `FE_RAIL_DISABLED_HOOKS="a,b"` 로 소비자 환경에서 훅 강도를 조절한다(플러그인 파일 수정 없이). `minimal`=안전 차단기만(guard·write-guard·task-guard·config-protection), `standard`=+품질 경고 전부. **프로파일 하향으로는 차단기가 꺼지지 않으며**, 끄려면 `DISABLED_HOOKS`에 이름을 명시해야 한다. 공유 로직: `hooks/scripts/profile-lib.sh`. 린터·타입체크(tsc) npx 폴백은 기본 꺼짐 — 로컬 바이너리만 쓰고, 필요 시 `FE_RAIL_ALLOW_NPX=1` 로 옵트인한다(자동 훅의 네트워크·미고정 최신버전 부작용 방지). 단 `package.json` 에 `typecheck` 스크립트가 있으면 프로젝트 자신의 lockfile 로 실행되므로 이 옵트인과 무관하게 항상 허용. 같은 원칙으로 fe-start Phase 6-0 의 Playwright 브라우저 자동 설치도 기본 꺼짐 — 필요 시 `FE_RAIL_ALLOW_PW_INSTALL=1` 로 옵트인한다(수백 MB 다운로드 + `--with-deps` 의 root 권한 요구를 무인 파이프라인이 무통보로 유발하지 않기 위함).
- **훅의 범위 규칙 (v1.17.0)**: `quality-gate`·`lint-fix`·`nextjs-guard` 는 **파일에서 가장 가까운 `package.json`(패키지 루트)** 을 기준으로 변경 파일을 패키지별로 묶어 돌린다(모노레포). 린터 설정 파일과 바이너리는 패키지 → 상위 순으로 Git 루트까지 찾는다(`lint-lib.sh` `fe_find_cfg`·`fe_find_bin` · 가까운 것 우선 · 저장소 바깥은 보지 않음 — 앱 로컬 설정과 루트에만 둔 설정 모두. 종전에는 설정을 패키지 루트에서만 찾아 루트 설정 모노레포의 앱 파일이 조용히 미검사였다). `lint-fix` 는 패키지 루트를 `pwd -P`(실제 경로)로 구한다 — `git rev-parse` 가 심볼릭 링크를 푼 경로를 내서, 논리 경로로 구하면 패키지 루트가 Git 루트 밖으로 보인다. oxlint 는 설정 파일 또는 `package.json` 의 의존성 선언을 사용 신호로 보고(바이너리만으로는 돌리지 않는다), `--type-aware` 는 붙이지 않는다(설정의 `options.typeAware` 몫). `typecheck` 스크립트는 `tsconfig.json` 이 없어도 실행되고, 소스 **삭제**도 타입체크 트리거다. 검사 범위는 20개에서 조용히 자르지 않는다(상한 200, 초과분은 «미검사» 로 명시). `guard.sh` 는 `git -C/-c/--git-dir …` 전역 옵션을 정규화한 뒤 검사하고 커밋 검사는 셸처럼 읽는 작은 파서(awk)로 한다(v1.21.3 — 따옴표 밖의 `;`·`|`·`&`·줄바꿈·주석으로 조각을 나누고(리다이렉션 제외 · 줄 끝 `\` 합침) 따옴표를 걷은 낱말을 git 처럼 읽는다: `git`·`commit` 첫 자리부터, 짧은 묶음의 n = 우회, c C F m t 뒤는 값, u S 는 붙은 값, `--` 뒤는 경로, `--no-veri*` = 우회, 값이 아닌 낱말에 공백 + git·commit 이 있으면 다시 읽음. v1.21.2 의 조각 정규식은 따옴표 · 리다이렉션 안에서 나누고 마지막 `git commit` 뒤만 봐 새 우회를 만들었다 — 보안 검토 지적. v1.21.4 은 2차 지적을 반영해 «모르면 막는다»: 값이 아닌 인수 자리(낱말 첫 글자 · 짧은 묶음의 플래그 자리 · 긴 옵션 이름)에 풀 수 없는 확장(`$` · 백틱 · `{` · `$'…'`)이 오면 막고, git 전역 옵션(`-Crepo` · `-c"k=v"`)을 건너뛰고 `commit` 을 찾고, 괄호(`(` `$(` `<(`) · 백틱 안에서는 조각을 나누지 않고, 다시 읽을 낱말이 16개를 넘으면 막는다. v1.21.5 3차: 조각 안의 «모든» `git … commit` 을 각각 읽고(첫 커밋의 `--` 가 둘째를 가리지 않게) 글롭 `*` `?` `[` 도 확장으로 보고 `$'…'` 은 `\'` 가 이스케이프인 따옴표로 읽으며, `-n` 없이 훅을 끄는 설정(`-c`·`--config-env` 의 `core.hooksPath`·`alias.*`·`include.path`·`includeIf.*.path`, `GIT_CONFIG_PARAMETERS`·`GIT_CONFIG_GLOBAL`·`GIT_CONFIG_SYSTEM`·`GIT_CONFIG`·`GIT_CONFIG_KEY_n`, `git config` 로 그 키에 값 쓰기)을 막는다. 파서는 앞단 정규화 전 원문(`CMD_RAW`)을 읽는다. v1.21.6 4차: git 호출의 `--` 앞 따옴표 없는 변수·명령 치환(낱말로 쪼개진다)을 막고, 하위 명령·전역 옵션 이름 자리의 확장 · `$(which git)` · 백틱 · 같은 명령 안 `G=git` 변수를 git 으로 읽는다. v1.21.7 5차: 복사한 git 변수도 git 으로 읽고 값에 전역 옵션을 품은 git 변수는 막으며, 명령 밖 변수 · 일부만 변수인 낱말은 뒤 하위 명령 자리가 `commit` · `config` 일 때만 git 처럼 읽는다(`"$PM" run build` 오탐을 피하려고 첫 낱말이 변수라는 이유만으로는 막지 않는다). v1.21.8 6차: 따옴표 밖 `$(…)` · 백틱은 한 낱말이고, git 변수를 첫 낱말로 쓴 값도 따라가며, 값 안의 명령 치환은 다시 읽는다(heredoc 은 데이터). v1.21.9 7차: 명령 치환은 글자 검사 없이 늘 다시 읽고 따옴표 밖 heredoc 본문만 걷으며, 나머지 낱말은 따옴표 · 역슬래시를 걷은 글자로 git 을 찾는다. 다시 읽을 낱말 상한은 64개. v1.21.10 8차: heredoc 본문은 `cat` 이 받고 뒤에 다른 명령이 없고 구분자 줄이 있을 때만 걷고, git 인지 모르는 첫 낱말 뒤의 훅 끄기 `-c` 도 막는다. v1.21.11 9차: heredoc 본문은 git commit 값 자리에서 구분자를 따옴표로 감쌌거나 본문에 치환이 없을 때만 걷고, 치환 안쪽은 따로 읽고 바깥 글의 치환 자리는 따옴표 없는 변수로 바꾸며, 다시 정한 변수는 옛 판정을 버리고, 대시 붙은 `git-commit` · `git-config` 도 git 으로 읽는다. v1.21.12 10차: heredoc 본문을 데이터로 걷는 판정을 없애 본문도 늘 명령으로 읽고(우회 꼴 글이 든 heredoc 메시지는 막히는 알려진 오탐 · `-F 파일`로), git 변수를 다시 정하면 «모르는 git» 으로 쓸 때 막는다. 막을 때 이유를 알린다. 알려진 한계: 큰따옴표 안 `$(…)` 속 따옴표 중첩 · `HOME`·`XDG_CONFIG_HOME`·`GIT_DIR` · `.git/config`·`.git/hooks` 직접 수정)(셸 래핑 `bash -c "git commit --no-verify …"` 도 잡는다). `config-protection.sh` 는 편집 조각이 아니라 **실파일의 편집 전 ↔ 후** 를 재구성해 비교한다(값만 바꾸는 Edit·strict 를 뺀 Write 차단). `hooks.json` 의 모든 command 는 `"${CLAUDE_PLUGIN_ROOT}/…"` 로 인용돼 공백이 든 설치 경로에서도 실행된다. `nextjs-guard` 는 `app/` 이 있는 App Router 프로젝트에서만 RSC 경고를 내고, 지시어 «추가 필요» 가 아니라 «import 경계 확인 필요» 로 알린다(클라이언트 경계 아래 자식은 지시어 불필요 — 확정 근거는 `next build`).
- **플러그인 트리와 레포 컨텍스트 (v1.18.0)**: 이 파일은 플러그인 루트가 아니라 `.claude/CLAUDE.md` 에 있다. 루트 `CLAUDE.md` 는 플러그인 설치 트리에 실리면서도 **소비자 세션에 로드되지 않으며**, `claude plugin validate --strict` 가 그 사실을 경고로 낸다(v1.17.0 까지는 eval 이 경고를 허용해 우회했다). `.claude/CLAUDE.md` 는 Claude Code 가 이 레포에서 열릴 때 동일하게 프로젝트 메모리로 로드되고 `@../docs/…` import 도 파일 기준 상대경로로 풀린다(실측). 같은 이유로 **`docs/framework-rules.md`·`docs/monorepo.md` 는 이 파일의 @import 만으로는 소비자에게 닿지 않는다** — fe-build·fe-review·fe-start·fe-spec 스킬이 스킬 로드 시 주어지는 base directory 기준 `../../docs/` 에서 **감지한 프레임워크 절만** Read 하고, 위임하는 에이전트(fe-architect·fe-reviewer·fe-build-fixer·fe-perf-auditor)에는 그 **절대경로를 브리프로 넘긴다**(에이전트는 플러그인 트리 위치를 모른다 — 경로가 없으면 `~/.claude/plugins/cache/*/fe-rail/*/docs/` Glob 폴백, 그것도 없으면 내장 규칙만으로 진행하고 보고 첫 줄에 «규칙 파일 미수신» 을 적는다). 소비자 프로젝트 CLAUDE.md 규칙이 항상 우선한다.
- **회귀 eval**: `bash eval/run.sh` — 라이브 모델 없이 훅 동작(차단 사유가 stdout이 아닌 stderr로 전달되는지, 비차단 훅 5개의 안내도 동일하게 stderr로 나가는지 포함)·프로파일·self-lint(agent `model` 별칭·skill frontmatter·frontmatter 평문 스칼라의 YAML 안전성(값에 `: `(콜론+공백) 등이 들어가면 파싱이 실패해 `tools`·`disallowedTools`·`model` 이 전부 조용히 드롭됨)·`hooks.json` 무결성·위임을 지시하는 스킬의 `allowed-tools`에 Task/Agent 포함 여부·bun `PX` 감지 일관성·`typecheck` 분기의 `references`(tsc -b) 폴백 동반 여부·바이너리+플래그 실행이 `$PM exec` 아닌 `$PX`인지·bare `$PM lint`/`$PM tsc` 금지(→`$PM run lint`/`$PX tsc`)·fe-researcher Context7 이중 접두사(plugin+직접))를 결정적으로 검증(실패 시 exit 1). v1.17.0 에 **F 절**이 추가됐다: git 전역 옵션·셸 래핑 차단, 실파일 편집 전후 비교, `hooks.json` command 를 공백 경로에서 실제 실행, 모노레포 앱 로컬·root-hoisted 도구 호출, typecheck 스크립트 단독·소스 삭제 트리거, 21개 파일 전달, `git commit --only` 격리 계약, 에이전트 범위(tracked ∪ untracked)·exit code 보존·`$PM run test`·검증 결과 객체·푸시 담당 self-lint, 그리고 ruby(Psych)·`claude plugin validate --strict` 가 있으면 실제 파서 검사. v1.18.0 은 `--strict` 를 복원하고(루트 CLAUDE.md 이동으로 경고 0 이 정상 상태) «플러그인 루트에 CLAUDE.md 없음»·«스킬 4종·에이전트 4종이 `framework-rules.md` 를 명시적으로 참조» self-lint 를 추가했다. v1.19.0 은 «build·E2E 실행 블록이 fe-start Phase 4.5 에 없고 6-0 에만 있으며 6-0 이 6-1 보다 앞» self-lint 와, `git rebase --autostash` 가 미커밋 변경 재적용 충돌에도 rc=0 을 낸다는 git 계약 fixture(동기화 충돌은 `--diff-filter=U` 로 판정)를 추가했다. v1.19.1 은 문서 스니펫을 꺼내 임시 저장소에서 실행하는 동작 검사 6개를 더했다: 검증 트리 id(untracked 포함 · 실제 index 불변 · 깨끗하면 `HEAD^{tree}`), 범위 밖 변경이 섞이면 커밋 트리 ≠ 검증 트리, 동기화의 staged 보존·untracked 경로 충돌 시 abort 없음·정상 경로. v1.20.0 은 fe-start 기본 게이트 명령 선택기(`gate-commands.mjs`)를 실제 소비 구성 꼴 fixture 14개로 고정하고(단일 앱·하위 폴더 설정·워크스페이스 합본·설정만 있는 `pnpm-workspace.yaml`·`"workspaces": ["e2e"]`·`"files": ["build"]`·Cypress·의존성 없는 설정·bun·설치 옵트인), «fe-vision 입력 부족 = unverified · fe-start 는 revise 만 수정 루프» 계약 검사와 session-init 검사(`curl` 목으로 새 버전 안내·옵트아웃·같은 버전 무소음·플러그인 경로 없음에도 프로파일 안내 유지)를 더했다. v1.21.0 은 **H 절**(회귀 테스트 확인 · `eval/test-verify.mjs` — 가짜 러너 fixture 로 분류 · 격리 실행의 작업 트리 · 스테이징 보존(실행 도중 동시 스테이징 포함) · 케이스 판정 · 기록 재사용 · 훅의 막기/침묵, 실제 Vitest 4.1.9 · Jest 30.2.0 보고서 견본으로 판정 경계, «기능 파일에 개인 경로 · 금지어(FE_RAIL_EVAL_FORBIDDEN — 공개 코드에 조직 · 소비 프로젝트 이름을 적지 않으려고 환경변수로 받는다) 없음» 자체 점검)을 더했고, 실제 러너 eval `node eval/runner.mjs` 를 따로 둔다(검증된 조합 전부를 고정 버전으로 설치해 돈다 · 도구가 없으면 실패 · 모든 시나리오 뒤 원본 `node_modules` 무변경 확인 · CI 는 pnpm 을 설치해 매번 돈다). v1.21.2 은 guard 3번 규칙(커밋 훅 우회)의 «명령 조각» 판정 사례 20개(뒤 명령의 `-n` 오탐 · 묶음 가운데 n 우회 · 줄 이어 쓰기 · 여러 줄 메시지 — JSON 은 jq 로 생성)를 A 절에 더했다. v1.21.3 은 같은 규칙을 파서로 바꾸고 보안 검토 지적 사례 19개(따옴표 · 리다이렉션 안의 구분자 · 첫 자리부터 읽기 · 따옴표로 감싼 플래그 · 축약 · 래핑)를 더했다. v1.21.4 은 보안 검토 2차 지적 사례 28개(ANSI-C 따옴표 · 변수 · 중괄호 · 치환 · 전역 옵션 · 프로세스 치환 · 대기열 상한 · 확장이 있어도 허용할 값 · 경로)를 더했다. v1.21.5 3차 지적 사례 29개(괄호 안 둘째 커밋 · 글롭 · `$'…'` 의 `\'` · 설정으로 훅 끄기 · 설정 파일 끌어오기 · 읽기와 `--unset` 은 통과)를 더했다. v1.21.6 4차 사례 31개(따옴표 없는 확장 분리 · git 이 확인되는 변수·치환 · `"$PM" run build` 같은 정상 명령 통과)를 더했고, test-verify eval 은 실행마다 전용 임시 폴더를 쓴다(동시 실행 안전). v1.21.7 5차 사례 12개(값에 전역 옵션을 품은 git 변수 · 변수 복사 · 명령 밖 변수 뒤의 commit 우회 · `$GIT commit -m x` 통과)를 더했다. v1.21.8 6차 사례 12개(한 낱말인 `$(…)` · 백틱 · git 변수를 첫 낱말로 쓴 값 · 값 안의 명령 치환)를 더했다. v1.21.9 7차 사례 10개(치환 안 따옴표 · heredoc 예외 · 상한 64)를 더했다. v1.21.10 8차 사례 6개(본문이 실행되는 heredoc · 확인 안 되는 첫 낱말 뒤 훅 끄기 설정)를 더했다. v1.21.11 9차 사례 12개를 더했다. v1.21.12 10차 사례 4개를 더하고 heredoc 메시지 사례 3개의 기대값을 바꿨다.
- **guard 3번 규칙의 보장 범위 · 재검토 기준 (2026-11-20 결정)**: 실제 실행 명령을 정적으로 식별할 수 있는 git 호출만 판정한다. 변수나 래퍼를 거쳐 실제 실행 명령을 정적으로 식별할 수 없는 경우(`C=$(echo git commit); $C -n` · `bash -c "$G commit -n"` · `$G $SUB -n`)는 보장 범위 밖이다 — commit · config 낱말만으로 실행 대상을 git 으로 볼 수 없고(`npm run config`), 첫 낱말이 변수라는 이유만으로 막으면 정상 FE 작업(`"$PM" exec head -n 5`)이 막힌다. 자동 보안 검토가 일부러 구성한 새 표현을 찾았다는 이유만으로 파서를 넓히지 않는다. 실제 사용 중 놓친 git 호출이나 정상 FE 작업이 막힌 사례가 생겼을 때 그 사례를 eval A 절에 고정하고 다시 검토한다. (보안 검토 1~10차는 반영, 11차 지적 3건 — 변수 값에 담은 git 명령 · 래핑 문자열 속 변수 git · 모르는 첫 낱말 뒤 `-n` 차단 제안 — 은 이 기준에 따라 반영하지 않았다.)
- **bin/ 유지 · claude.ai 미지원 (2026-12-11 결정 · v1.23.1)**: Claude Code 2.1.345 의 `claude plugin validate --strict` 는 «claude.ai 는 `bin/` 에 파일이 있는 플러그인을 받지 않는다» 경고를 낸다. fe-rail 은 Claude Code 전용이고 `bin/` 이 `fe-rail` 명령을 Bash 도구 PATH 에 올리므로 폴더를 옮기지 않는다(`cli/` 로 옮기는 안은 기각 — PR #56). eval 은 `--strict` 를 유지한 채 그 경고 하나만 줄 전체 일치로 허용하고(`pv_judge` · rc=1 · 경고만으로 실패 · 경고 수 일치일 때만), 다른 경고 · 오류는 그 줄들을 보여 주며 실패한다. 모르면 실패한다 — 디렉터리 점검 표시 앞 구간에 모르는 줄이 있거나 표시 뒤에 경고 · 오류 머리글이 오면 실패이고, CLI 문구가 바뀌면 견본을 새로 받아 판정을 다시 맞춘다. 판정 결과는 현재 셸에서 집계한다(`| pv_report` 는 서브셸이라 FAIL 이 사라진다 — stub `claude` 사례가 지킨다). 판정 경계는 CLI 출력 견본 `eval/fixtures/plugin-validate/` 로 CI 에서도 고정한다. claude.ai 배포가 필요해지면 다시 검토한다.

---

## 지원 MCP 플러그인

하네스가 최적으로 동작하려면 다음 MCP 플러그인이 설치되어 있어야 한다.
각 플러그인은 특정 에이전트의 `tools` 목록에 등록되어 있으며, 없으면 해당 에이전트가 fallback 동작으로 전환된다.

| MCP | 설치 형태 | 연결 에이전트 | 도구 접두사 | 없을 때 fallback |
|-----|----------|-------------|-----------|----------------|
| **Figma** | Figma 공식 플러그인 · claude.ai 계정 커넥터 · `claude mcp add`(이름 `figma`/`figma-desktop`) 중 하나 | `fe-vision` | `mcp__plugin_figma_figma__*`<br>`mcp__claude_ai_Figma__*`<br>`mcp__figma__*` · `mcp__figma-desktop__*`<br>(각 get_metadata·get_design_context·get_variable_defs·get_screenshot·create_session) | 로컬 스크린샷(PNG/JPG)만 분석 |
| **Context7** | Claude Code 플러그인 | `fe-researcher` | `mcp__plugin_context7_context7__resolve-library-id`<br>`mcp__plugin_context7_context7__query-docs`<br>(+ `.mcp.json` 등록 대비 `mcp__context7__*` 도 등록) | WebSearch + WebFetch로 문서 조회 |
| **Chrome DevTools** | Claude Code 플러그인 (`ChromeDevTools/chrome-devtools-mcp`) | `fe-perf-auditor`·`fe-a11y-auditor` | `mcp__plugin_chrome-devtools-mcp_chrome-devtools__performance_start_trace`<br>`mcp__plugin_chrome-devtools-mcp_chrome-devtools__lighthouse_audit` (외 performance_stop_trace·performance_analyze_insight·list_console_messages·list_network_requests·take_snapshot·navigate_page) | 정적 분석(grep 기반 추정치)만 수행 — `--live` 호출 시에만 실측 시도, 미설치면 정적 결과만 |

> Microsoft 365 (선택 보조): OneDrive/SharePoint 의 PPT 기획서를 가져오는 용도. 단 인터랙티브 OAuth 인증이 필요하고 슬라이드를 시각적으로 렌더해 주지 않을 수 있어, 화면 분석에는 PDF 변환이 더 안전하다. 특정 에이전트에 직접 연결하지 않으며, 가져온 파일은 부모 세션이 PDF/이미지로 변환해 fe-deck-reader 에 전달한다.

> 도구 접두사는 설치 형태에 따라 달라진다. 플러그인으로 설치하면 `mcp__plugin_<플러그인>_<서버>__*`, 사용자/프로젝트 `.mcp.json`으로 등록하면 `mcp__<서버>__*`, claude.ai 계정 커넥터(OAuth)는 `mcp__claude_ai_<서버>__*` 형식이다. 에이전트 `tools` 목록의 접두사가 실제 설치 형태와 일치해야 도구가 인식되며, 불일치 시 fallback으로만 동작한다. (실환경에서 직접 확인한 접두사: Figma 플러그인형·claude.ai 커넥터형 · Context7·Chrome DevTools 플러그인형. `.mcp.json`/`claude mcp add` 등록형(`mcp__figma__*`·`mcp__figma-desktop__*`·`mcp__context7__*`·`mcp__chrome-devtools__*`)은 명명 규칙 기반 예상 접두사라, 그 방식으로 설치했다면 최초 사용 시 실제 등록된 도구 이름과 대조 확인 권장.) 같은 URL 을 가리키는 서버가 둘 이상이면 Claude Code 는 하나만 노출한다(플러그인 서버가 있으면 같은 URL 의 claude.ai 커넥터는 숨김). 그래서 한 설치 형태만 등록한 에이전트는 사용자 환경에 따라 도구를 잃는다 — **한 MCP 의 도구를 쓰는 에이전트는 그 MCP 의 알려진 접두사 전부에 같은 도구를 등록한다**(eval «MCP 접두사 대칭» 이 강제 · 접두사 목록 `MCP_FAMILIES`).

### 설치

- **Context7** (플러그인): `/plugin install context7@<marketplace>` → `/reload-plugins`. 도구는 `mcp__plugin_context7_context7__*` 로 등록된다.
- **Figma** (셋 중 하나): ① Figma 공식 플러그인 — `/plugin` 에서 설치하고 `/mcp` 에서 그 서버에 로그인, 도구 `mcp__plugin_figma_figma__*` ② claude.ai 계정 커넥터 — `/mcp` → "claude.ai Figma" → OAuth, 도구 `mcp__claude_ai_Figma__*`(claude.ai 가 공식 Figma MCP `mcp.figma.com` 을 프록시) ③ 직접 등록 — `claude mcp add --transport http figma https://mcp.figma.com/mcp`(데스크톱 앱 서버는 이름 `figma-desktop` · `http://127.0.0.1:3845/mcp`), 도구 `mcp__figma__*`·`mcp__figma-desktop__*`. ①과 ②를 함께 켜면 같은 URL 이라 Claude Code 가 ②를 숨긴다(`/mcp` 에 «hidden — same URL as your server 'plugin:figma:figma'») — ②를 쓰려면 `/plugin` 에서 플러그인 서버를 끈다. 어느 쪽이든 `fe-vision` 은 네 접두사를 모두 등록해 그대로 쓴다. (Dev Mode 계열 도구는 Dev/Full seat 필요)
- **Chrome DevTools** (플러그인, 스킬 포함): `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp` → `/plugin install chrome-devtools-mcp@chrome-devtools-plugins`. MCP만 필요하면 `claude mcp add chrome-devtools --scope user npx chrome-devtools-mcp@latest` 로도 등록 가능(이 경우 접두사는 `mcp__chrome-devtools__*`). Chromium 기반 브라우저 실행 환경이 필요하다.

---

## 모델 티어 정책

각 에이전트의 `model`은 **별칭**(`opus`/`sonnet`/`haiku`)으로 지정한다. 풀 버전 ID를 고정하지 않는다.

| 티어 | 에이전트 | 기준 |
|------|---------|------|
| **opus** | fe-analyst · fe-architect · fe-reviewer · fe-refactor-advisor | 추론·판단 집약, 게이트 역할 (오탐/누락 비용 큼) |
| **sonnet** | 위·아래를 제외한 실행·도구 계열 전부 | 구현·수정·실행 등 |
| **haiku** | fe-explorer | 단순 코드 탐색, 비용 효율 우선 |

- **별칭의 의미**: 모델 패밀리 업데이트(예: Opus 4.8 → Opus 5) 시 자동으로 최신 티어를 사용한다. **단, 이 해상도는 provider에 따라 다르다** — Anthropic API 기준은 `opus`=Opus 5 · `sonnet`=Sonnet 5 · `haiku`=Haiku 4.5 이지만(2026-07 확인), Claude Platform on AWS·Amazon Bedrock·Google Cloud·Microsoft Foundry에서는 같은 별칭이 가리키는 실제 세대가 뒤처진다 — 같은 시점 기준 Claude Platform on AWS `sonnet`=Sonnet 4.6, Amazon Bedrock·Google Cloud `sonnet`=Sonnet 4.5, Microsoft Foundry `opus`=Opus 4.6·`sonnet`=Sonnet 4.5. 이 플러그인은 소비자가 어떤 provider를 쓰는지 알 수 없으므로, provider별 정확한 해상도는 Claude Code의 model-config 문서로 확인한다.
- **미채택 티어(`fable`)**: Claude Code 는 `fable`(Claude Fable 5) 별칭도 지원하지만 이 플러그인은 채택하지 않는다 — opus 티어 대비 2배 가격이고, **30일 데이터 보존을 요구**해 ZDR(zero data retention) 조직에서는 모든 요청이 400 으로 실패한다. 소비자 환경을 알 수 없는 플러그인의 기본값으로 부적합하며, 판단 게이트는 opus 로 충분하다. (소비자가 직접 상향하는 경우를 위해 self-lint 는 `fable` 을 유효 값으로 인정한다.)
- **재현성 점검**: 안정성이 중요한 경우 릴리스마다 현재 별칭 해상도 기준으로 회귀를 확인한다 (`bash eval/run.sh` 로 훅·self-lint 회귀를 자동 검사).
- **티어 변경 원칙**: "전부 opus화" 금지. 고판단 게이트만 선별 상향하고, 탐색·기계적 작업은 저비용 티어를 유지한다.

### Effort 정책

각 에이전트의 `effort`는 frontmatter에 명시적으로 고정한다 — 지정하지 않으면 서브에이전트가 **메인 세션의 effort를 상속**하므로(예: 소비자가 `/effort max`로 세션을 열면), 게이트·기계적 작업까지 불필요하게 높은 effort로 도는 것을 막기 위함이다.

| effort | 에이전트 | 기준 |
|--------|---------|------|
| **high** | fe-analyst · fe-architect · fe-reviewer · fe-refactor-advisor · fe-a11y-auditor · fe-perf-auditor · fe-vision | 정밀 판단 게이트·감사 — 오탐/누락 비용 큼 |
| **xhigh** | fe-build-fixer · fe-test-author | 코드 작성·수정 에이전틱 루프 |
| **medium** | fe-git-operator · fe-pr-author · fe-test-runner · fe-deck-reader · fe-researcher | 기계적 도구·조사 작업 |
| (미설정) | fe-explorer | haiku는 effort 미지원 — frontmatter에 추가하지 않는다 |

- **effort × provider 주의**: `xhigh` 는 Sonnet 5·Opus 4.7 이상에서만 유효한 값이다. 위 별칭 캐비어트 때문에 3P provider 에서는 `sonnet` 이 Sonnet 4.6(`xhigh` 미지원, `max` 까지만) 또는 Sonnet 4.5(`effort` 파라미터 자체 미지원)로 해상될 수 있고, 이때 `xhigh` 로 고정한 `fe-build-fixer`·`fe-test-author` 를 Claude Code 가 하향 클램프하는지 아니면 API 400 으로 실패하는지는 문서화돼 있지 않다. **Anthropic API 외 provider 에서 이 두 에이전트가 effort 관련 오류로 실패하면 `high` 로 낮춰 확인한다.** (self-lint 는 값이 유효 집합에 드는지만 보므로 이 provider 종속 문제는 잡지 못한다.)

---

## 워크플로우

```
사용자 요청
    │
    ▼
fe-spec  →  feature.md 생성 (사용자 승인 필요)
            └─ 에이전트: fe-analyst·fe-deck-reader·fe-vision·fe-researcher·fe-architect
    │
    ▼
fe-build →  타입 → 비즈니스 로직 분리 → 컴포넌트 → 테스트 순서로 구현
            └─ 에이전트: fe-explorer·fe-test-author·fe-build-fixer
    │
    ▼
fe-review → 4축 검토 (타입·성능·a11y·품질)
            └─ 에이전트: fe-reviewer·fe-a11y-auditor·fe-perf-auditor·fe-test-runner·fe-refactor-advisor
    │
    ▼
커밋 & PR  →  (승인 뒤) base 동기화 → build·E2E 1회 → 커밋·푸시 → PR (사용자 승인 필요)
            └─ 에이전트: fe-git-operator·fe-pr-author
```

**원스톱 자동화**: `fe-start` 스킬이 위 전체 흐름을 자동으로 처리한다.
사람 개입은 "구현할까요?"와 "커밋할까요?" 두 번뿐이다.

**무거운 게이트 시점 (v1.19.0)**: build·E2E 는 "커밋할까요?"(Phase 5 · STOP 2) 앞이 아니라 승인 뒤 커밋 직전(Phase 6-0)에 1회 돈다. STOP 2 는 사용자가 로컬에서 보고 수정을 요청하는 지점이라, 그 앞에서 돈 무거운 게이트는 수정·상류 전진(FF/rebase) 한 번에 무효가 된다(실측: 전체 E2E 3회 ≈40분이 상류 1커밋으로 무효 → 4회째). STOP 2 앞(Phase 4.5)은 가벼운 묶음(타입·린트·단위 전체 + 고증 화면의 시각 충실도)만, 6-0 은 fe-git-operator 동기화 모드(fetch → `rebase --autostash`, 충돌이면 STOP) → 소비자 CLAUDE.md·AGENTS.md 가 선언한 푸시 전 게이트(없으면 전체 build + 전체 E2E) 1회 → 빨강이면 fe-build-fixer(3회 상한) 후 같은 지점에서 재실행. 플러그인은 변경→spec 매핑을 모르므로 기본을 휴리스틱으로 좁히지 않고, 단위 테스트도 경로로 좁히지 않는다(전 앱을 glob 으로 읽는 대장 테스트를 못 본다). 6-0 결과는 **커밋 트리(`HEAD^{tree}`)가 검증 트리 id 와 같을 때만** 6-1 커밋 SHA 로 이어 붙여 PR `## 테스트` 근거가 된다(v1.19.1 — 범위 밖 변경이 섞이면 6-0 이 먼저 멈춰 묻는다 · 지문은 `git diff HEAD` 가 아니라 untracked 까지 담는 임시 index 트리 id).

**기본 게이트 명령 선택 (v1.20.0)**: 선언이 없을 때의 build·E2E 명령은 `skills/fe-start/scripts/gate-commands.mjs` 가 고르기만 하고, 실행·기록은 fe-start 가 한다. `package.json` 을 파싱해 `scripts` 키로 판정한다 — 루트 스크립트(`build` / `e2e` → `test:e2e`) → 워크스페이스 패키지 전부 → (E2E) 루트 `playwright.config.*` + 의존성 → 미실행(하위 설정 경로를 사유에). 이전의 `grep '"e2e"'` 판정은 `test:e2e` 를 놓쳐 설정 없는 `playwright test` 로 떨어졌고, 루트 설정이 없는 단일 앱에서는 단위 테스트 파일까지 읽어 E2E 가 실패로 끝나 수정 루프에 들어갔다. 선택 결과는 eval 이 실제 구성 꼴의 fixture 로 고정한다.
**시각 판정의 미검증 (v1.20.0)**: fe-vision 은 입력이 부족하면 `verdict: "unverified"`(점수 없음)를 내고, fe-start 는 `revise` 만 수정 루프에 넣는다(`unverified` = 미검증 기록 · `fail` = 힌트 재검토로 STOP).

**회귀 테스트 확인 (v1.21.0)**: 새로 쓴 회귀 테스트가 수정 전 코드에서 실제로 실패하는지 `fe-rail verify-test` 가 잰다. 작업 트리의 파일을 바꿨다 되돌리지 않는다 — 그 사이 다른 프로세스가 스테이징하면 복원 해시가 같아도 index 가 수정 전 내용으로 바뀐다(외부 검증 재현). 현재 작업 내용(추적 + 무시되지 않은 미추적)을 임시 폴더에 복사하고 `node_modules` 를 항목별로 이어 붙인 뒤(`@scope` 는 폴더를 만들고 안을 항목별로 · 최종 해석 경로가 격리본 안인지 확인) 그대로 복제해 **깨끗한 격리본 둘**을 만든다(한 격리본을 다시 쓰면 첫 실행이 남긴 상태 파일이 둘째 결과를 뒤집는다). 판정은 지정 케이스 단위 — 검출은 «현재 통과 · 대조에서 그 케이스의 본문 단언이 뒤집힘(+ `--expect`)» 이고, 본문 여부는 실패 스택에서 테스트 파일을 가리키는 가장 바깥 프레임이 케이스 선언 뒤 · 다음 선언 앞 · 사이에 훅 선언 없음으로 가린다. 단언 여부는 Vitest 는 플러그인 보고기(`lib/test-verify/vitest-reporter.mjs` — `AssertionError` · `expect.extend` · 스냅샷 불일치), Jest 는 `failureDetails[].matcherResult`. 파일 · 러너 수준 오류(`afterAll` 실패 · 미처리 오류)는 케이스가 «통과» 여도 측정 불가. 스냅샷은 읽기 전용, 빌드 결과물을 내보내는 워크스페이스 패키지는 `prepare` 선언 없으면 측정 불가. 격리본 안의 명령에서는 pnpm `verify-deps-before-run` 을 끈다(pnpm 11 이 원본 경로를 담은 상태 파일 때문에 스스로 install 을 시도 — 링크를 따라 원본에 쓸 수 있다). 기록(`.git/fe-rail/verify/records`)의 유효성은 종료 훅 · fe-start · `status` 가 같은 함수로 판정한다(트리 id + 선언 추가 입력 지문 · 기준 · 명령 · 준비 명령 · 전체 범위 · 새 케이스 전부 · `--expect` 는 저장 근거로 재판정). 종료 훅의 자동 차단은 `VERIFIED`(실제 러너 eval 통과 조합)에서만 — 판단할 수 없으면 막지 않는다. 새 케이스 추정(`--test` 생략)은 표 형식 테스트(`it.each` · `test.each` · `describe.each`)의 손대지 않은 행을 기존으로 본다(v1.23.2 · `each-title.mjs` — 기준 원문의 제목 템플릿을 정규식으로 · 값은 그 호출의 표에서 · 확인 못 하면 새 케이스 · 기록에 규칙 판 `newCaseRule`, 새 판 기록이 있으면 그 추정만 요구). 설명서 `docs/test-verify.md`.

**제품 코드 변경 확인 (v1.22.0)**: 종료 훅은 이번 턴에 **테스트 파일이 바뀐** 경우만 보던 것을 넘어, `/fe-start` 여부와 무관하게 이번 턴에 바뀐 제품 코드(JS·TS · `*.d.ts` 제외)를 파일마다 본다(`lib/test-verify/coverage.mjs`). 판정 단위는 파일 하나이고, 기록이 그 파일을 덮는 것은 ① 현재 트리와 같고(트리 id + `copy` 지문) ② 그 파일이 실제 대조 대상이었고(`base` 의 대조 소스 · `mutate` 의 변이 대상) ③ 대상 케이스가 1개 이상일 때뿐이다 — `guard.ts`·`price.ts` 를 함께 고치고 가드 변이만 돌리면 `guard.ts` 만 덮인다. `--intent` 는 사람이 읽을 설명이라 판정에 넣지 않는다(문구로 덮임을 주장할 수 없게). 소스 여러 개를 함께 되돌린 `base` 의 결과는 출력 · `report` 모두 «어느 수정 탓인지 가를 수 없음» 을 붙인다. 생략 줄은 Stop 훅 입력 `last_assistant_message` 로 읽어 첫 종료 전에도 인정한다(이유 없는 줄은 불인정). 훅이 TSX 안의 순수 표현 변경과 동작 변경을 가를 수 없어서, 그 판단은 생략 사유로 Claude 에게 맡긴다. 상세: `docs/test-verify.md` §6.1 · §10.

fe-spec → fe-start 핸드오프: fe-spec 의 "다음 단계" 게이트에서 "풀 자동"을 고르면 fe-start 로 이어진다. 이때 "구현할까요?"는 fe-spec 게이트가 대신하므로 fe-start 는 "커밋할까요?"만 묻는다(전체 승인 2회 유지).

---

## 다른 프로젝트에 적용하기

### 설치 방법

```bash
# Claude Code 내에서
/plugin marketplace add sh5623/fe-rail
/plugin install fe-rail@fe-rail-market
```

> `self-improvement`(sh5623/self-improvement)도 함께 쓴다면 통합 마켓 `sh5623/guardrail` 하나로 둘 다 설치 가능 — 자세한 내용은 README 참조.

### 스킬 호출

```bash
/fe-rail:fe-spec     # 기능 요구사항 → feature.md
/fe-rail:fe-build    # feature.md → 코드 구현
/fe-rail:fe-review   # 코드 리뷰
/fe-rail:fe-start feature.md  # 원스톱 자동화
/fe-rail:fe-doc-sync  # 설치된 프로젝트 스캔 → 그 프로젝트의 CLAUDE.md·README.md 동기화
```

### 설치 후 권장 설정 (소비자 프로젝트)

에이전트는 **소비자 프로젝트의 컨텍스트를 읽어** 추론한다. 설치 직후 아래를 갖추면 출력 품질이 크게 올라간다.

1. **프로젝트 CLAUDE.md 생성** — `fe-analyst`·`fe-architect`는 소비자 프로젝트의 CLAUDE.md에서 스택·규칙을 읽는다. 이 플러그인의 CLAUDE.md는 소비자 세션에 로드되지 않으므로, 소비자가 자체 CLAUDE.md를 두지 않으면 에이전트가 빈손으로 분석한다. → `/init` 또는 `/fe-rail:fe-doc-sync` 실행.
2. **Bash 권한 허용 (권장: 자동)** — 소비자 프로젝트 루트에서 `bash <fe-rail 설치경로>/hooks/scripts/setup-permissions.sh` 실행 → 호스트(GitHub/CodeCommit)를 감지해 `Bash(git *)`·PR 명령 권한을 `.claude/settings.local.json`의 `permissions.allow`에 병합한다(확인 1회, 기존 키·값 보존). 미설정이면 PR 단계 에이전트가 매번 권한 프롬프트를 띄운다. 세션 시작 시 미설정이면 안내가 뜬다(끄기: `FE_RAIL_SKIP_SETUP_NUDGE=1`). 수동으로는 `.claude/settings.json`의 `permissions.allow`에 직접 추가. (위험 git 명령은 `guard.sh`가 차단하는 백스톱이 있다 — 단 이는 LLM 이 흔히 쓰는 형태를 정규식으로 잡는 완화책이지 임의 셸 전체를 분석하는 완전한 보장이 아니다.)
3. **MCP (선택)** — Figma·Context7·Chrome DevTools 미설치 시 `fe-vision`·`fe-researcher`·`fe-perf-auditor`·`fe-a11y-auditor`는 각각 fallback(로컬 이미지·WebSearch·정적 분석)으로 동작한다. 미리 다 설치할 필요 없이, 각 에이전트가 폴백할 때 **그 자리에서 활성화 명령을 안내(JIT)**하므로 필요할 때 설치하면 된다. 위 "지원 MCP 플러그인" 참조.

### 대상 프로젝트 유형

이 플러그인은 다음 환경에서 동작한다:

| 환경 | 지원 여부 | 비고 |
|------|----------|------|
| Next.js + TypeScript | ✅ | `app/` 감지 시 App Router(RSC 최적화·RSC 경계 경고), `pages/` 만이면 Pages Router(RSC 규칙 미적용) — 의존성만으로 라우터를 단정하지 않는다 |
| Vite + React (TanStack Router) | ✅ | 라우트 loader·Zustand 규칙 내장 |
| Vite + React (React Router 7·8) | ✅ | v7 은 react-router/react-router-dom 둘 다 인식, v8 은 react-router 단일(+`react-router/dom`) · 라우팅/레이아웃 전용 — 서버 데이터는 TanStack Query 단독 소유 |
| Tailwind CSS v3 / v4 (직교) | ✅ | 디자인 토큰·`cn()`·`@apply` 정책·content/purge·대비 점검 — v4 는 CSS-first(`@theme`)·gradient rename·`@reference` 추가 분기 |
| shadcn/ui (직교) | ✅ | UI primitives 격리·`cva()` variant·래핑 패턴 — Tailwind 위에서 동작 |
| 모노레포 | ✅ | 아래 별도 섹션 참조 |

---

## 모노레포 지원

@../docs/monorepo.md

---

## 프레임워크별 코딩 규칙

@../docs/framework-rules.md

---

## 공통 품질 기준 (프레임워크 무관)

모든 구현은 다음 기준을 충족해야 커밋이 허용된다.

| 항목 | 기준 |
|------|------|
| TypeScript | `any` 타입 0개, strict mode |
| 린트 | 프로젝트 lint 명령 통과(종료 코드 기준 — 경고 상한은 프로젝트가 정한다) |
| 테스트 | Vitest + Testing Library, 주요 인터랙션 커버 |
| 접근성 | WCAG AA — `aria-label`, 키보드 네비게이션 |
| 반응형 | 화면이 지원하는 뷰포트(지정이 없으면 375px / 768px / 1280px 예시) |
| 성능 | 이미지 최적화, 불필요한 리렌더링 없음 |

### 검증 명령어

```bash
# lock 파일로 패키지 매니저를 먼저 감지한 뒤 아래 대응 명령어를 실행
# pnpm-lock.yaml → pnpm / yarn.lock → yarn / bun.lock(b) → bun / 없으면 → npm
#
# 타입 체크는 프로젝트 `typecheck` 스크립트가 있으면 그것을 우선 사용한다.
# (솔루션 스타일 tsconfig — files:[] + references — 에서는 bare `tsc --noEmit` 이
#  아무 파일도 검사하지 않으므로 `typecheck` 스크립트 또는 `tsc -b` 를 써야 한다.)

# 타입 체크
npx tsc --noEmit          # npm
pnpm tsc --noEmit         # pnpm
yarn tsc --noEmit         # yarn
bun tsc --noEmit          # bun

# 린트 (ESLint 또는 Biome — 프로젝트 설정에 따라)
npm run lint              # npm
pnpm lint                 # pnpm
yarn lint                 # yarn
bun run lint              # bun

# 테스트 (vitest 기준) — npm 은 스크립트 인수를 `--` 뒤에 둬야 전달된다(`npm test --run` 은 --run 을 npm 이 삼킨다)
npm run test -- --run     # npm
pnpm run test --run       # pnpm
yarn run test --run       # yarn
bun run test --run        # bun (bun test 는 Bun 내장 러너 — vitest 를 돌리려면 run 스크립트 경유)
```

### 실행 결과 캡처 규칙 (에이전트 공통)

검사 명령의 성공/실패는 **exit code** 로 판정한다. 로그를 자르거나 세는 것은 그다음이다:

```bash
LOG="${TMPDIR:-/tmp}/fe-rail-check.log"
<검사 명령> > "$LOG" 2>&1; RC=$?        # ① 실행 → ② exit code 저장
echo "exit=$RC"; tail -30 "$LOG"        # ③ 요약 (판정은 RC)
```

- `<검사 명령> 2>&1 | head -50` / `| tail -20` / `| grep -c "error"` 로 직결하지 않는다 — 파이프라인 종료 코드는 마지막 명령 것이라 exit 23 이 0 이 되고, `grep -c "error"` 는 "Type checking failed" 같은 실패를 0 으로 센다.
- `scripts.test` 는 `$PM run test` 로 실행한다 — `bun test` 는 Bun 내장 러너라 스크립트를 타지 않는다.

---

## 에이전트 행동 원칙

### 반드시 지킬 것

- **스펙 먼저** — `feature.md` 없이 코드 작성 시작 금지
- **사용자 승인 두 번** — 구현 시작 전, 커밋 전
- **타입 먼저** — 구현 순서: 타입 정의 → 훅/서비스 → 컴포넌트 → 테스트
- **검증 후 보고** — 자동 검증(`tsc`, `lint`, `test`) + 완료 기준 게이트(고증 화면이면 시각 충실도 대조 — fe-start Phase 4.5 · `build`/`e2e` 존재 시 커밋 직전 1회 — Phase 6-0) 통과 후 완료 선언. "완료"는 `feature.md` 의 완료 기준 충족이다 (리뷰 BLOCK 0 ≠ 완료)

### 하지 말 것

- `any` 타입 사용
- 스펙 없이 "대충 이런 방향으로" 구현
- 테스트 없이 완료 선언
- `console.log`를 코드에 남기기
- 패키지 경계를 무시한 직접 import (모노레포)
- 에이전트가 자신의 격리 범위(`disallowedTools`)를 벗어나 행동

---

## 권한 및 보안

이 플러그인은 권한 설정 파일을 배포하지 않는다. Bash 권한은 소비자 프로젝트에서 설정한다 — 권장은 `hooks/scripts/setup-permissions.sh`(호스트 감지 → `.claude/settings.local.json`의 `permissions.allow`에 병합, 확인 1회)이고, 수동으로는 `.claude/settings.json`에 직접 추가한다. `settings.local.json`을 쓰는 이유는 개인 로컬 설정이고 `.claude`가 `.gitignore` 대상일 수 있어 팀 공유 파일을 건드리지 않기 위함이다.

권장 허용 명령어 (PR 단계 에이전트가 매번 프롬프트 없이 동작):
- `Bash(git *)` — 버전 관리 전 범위 (위험 명령은 `guard.sh`가 exit 2 로 차단 — 광범위 allow 의 백스톱. 흔한 형태(전역 옵션·셸 래핑 포함)를 정규식으로 잡는 완화책이지 완전한 보장은 아니다)
- `Bash(gh pr *)` — PR 생성·조회 (fe-pr-author)

> 세션 시작 시 권장 권한이 없으면 `session-init.sh`가 1회 안내한다(끄기: 환경변수 `FE_RAIL_SKIP_SETUP_NUDGE=1`). MCP 는 훅에서 연결 여부를 알 수 없어 세션 안내에 넣지 않고, 각 에이전트가 사용 시점에 JIT 로 안내한다.

---

## 기반 레퍼런스

- [Harness Engineering for Coding Agents — Humanlayer](https://www.humanlayer.dev/blog/skill-issue-harness-engineering-for-coding-agents)
- [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills)
- [Chachamaru127/claude-code-harness](https://github.com/Chachamaru127/claude-code-harness)
- [garrytan/gstack](https://github.com/garrytan/gstack)
