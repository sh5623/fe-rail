import { describe, expect, it } from 'vitest';

// 표 형식 테스트(each) 새 케이스 추정 고정 픽스처 — each.base(기준) ↔ each.head(현재). 실제 소비 저장소에서 오독된 꼴을 일반 이름으로 옮겼다.
const ok = () => true;

/** 진입 실패 재시도 — 표(라벨 · 켠 쪽 · 끈 쪽). 표를 위에 두고 제목 템플릿은 아래 호출에 있다. */
const CASES: [string, () => boolean, (() => boolean) | null][] = [
  [
    '주문 목록(`orderList` · 문서 POST)',
    () => ok(),
    () => ok(),
  ],
  [
    '주문 상세 창(`orderDetailPopup` · 새 창 · 열 때마다 새 문서)',
    () => ok(),
    null,
  ],
  [
    '정책 주문(`policyOrder` · 문서 POST)',
    () => ok(),
    () => ok(),
  ],
  ['설문 목록(`surveyList` · 문서 POST)', () => ok(), () => ok()],
];

describe('새 문서 진입 — 실패 재시도 0', () => {
  it.each(
    CASES,
  )('🔴 %s — 실패 1회 = 요청 1 · 대조군 앱 기본 재시도로 요청 2', (_name, on, off) => {
    expect(on()).toBe(true);
    if (off) expect(off()).toBe(true);
  });
});

describe('진입 실패 줄 계단 · 재시도 0', () => {
  it.each([
    ['본문 있는 5xx', 500, 'FAILED'],
    [
      '본문 없는 5xx(길이 머리 0)',
      500,
      'FAILED',
    ],
    ['사유 있는 4xx', 422, '화면을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.'],
    ['전송 불가', 503, 'FAILED'],
    ['빈 2xx(204) 는 진입 성공 그대로다', 404, 'FAILED'],
  ] as const)('%s → 실패 줄 계단 문구 · [확인] 잠금 · 요청 1', (_scenario, status, message) => {
    expect(status).toBeGreaterThan(399);
    expect(message).toBeTruthy();
  });

  it('빈 2xx(204) 는 진입 성공 그대로다', () => {
    expect(204).toBe(204);
  });
});

// $name 객체 표 — 긴 값은 Vitest 가 …으로 자른다
describe.each([
  { name: '내려받기', path: '/download' },
  { name: '아주 긴 이름의 내려받기 경로 — 보고서 양식 전체(가로 · 세로 · 합계)', path: '/download/full' },
  { name: '미리보기', path: '/preview' },
])('$name — 요청 계약', ({ path }) => {
  it('경로를 그대로 보낸다', () => {
    expect(path.startsWith('/')).toBe(true);
  });
});

// 태그드 템플릿 표
it.each`
  a    | b    | sum
  ${1} | ${1} | ${2}
  ${2} | ${3} | ${5}
`('$a + $b = $sum', ({ a, b, sum }) => {
  expect(a + b).toBe(sum);
});

// 백틱 제목 · 타입 인수
const UNIT = '원';
it.each<[string, number]>([
  ['정가', 1000],
  ['할인가', 900],
])(`%s 은 %i${UNIT} 입니다`, (_label, price) => {
  expect(price).toBeGreaterThan(0);
});

// 위치 번호뿐인 제목 — 행을 가를 수 없다
it.each([[1], [2]])('경우 %#', (n) => {
  expect(n).toBeGreaterThan(0);
});

it('평범한 케이스', () => {
  expect(1).toBe(1);
});

it('새 평범한 케이스', () => {
  expect(2).toBe(2);
});
