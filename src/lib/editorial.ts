// Original concise senses for common technology/reading terms with weak or misleading source entries.
// These entries describe common meanings, not context-specific translations.
export const editorial: Record<string, { pos: string; gloss: string }[]> = {
  touchscreen: [
    { pos: "noun", gloss: "손가락이나 펜으로 눌러 조작하는 화면, 터치스크린" },
  ],
  mindfulness: [
    { pos: "noun", gloss: "현재의 경험을 의식적으로 알아차리는 마음챙김" },
  ],
  geolocation: [
    { pos: "noun", gloss: "기기나 대상의 지리적 위치를 알아내는 일" },
  ],
  refactor: [
    {
      pos: "verb",
      gloss: "겉으로 보이는 동작을 유지하면서 코드의 내부 구조를 개선하다",
    },
  ],
  overfitting: [
    {
      pos: "noun",
      gloss:
        "모델이 훈련 데이터에 지나치게 맞춰져 새 데이터에서 성능이 떨어지는 현상, 과적합",
    },
  ],
  tokenizer: [
    { pos: "noun", gloss: "텍스트를 처리 단위인 토큰으로 나누는 프로그램" },
  ],
  onboarding: [
    {
      pos: "noun",
      gloss: "새 직원이나 사용자가 조직 또는 서비스에 적응하도록 돕는 과정",
    },
  ],
  doomscrolling: [
    {
      pos: "noun",
      gloss: "나쁜 소식을 멈추기 어려울 만큼 계속 찾아 읽는 행동",
    },
  ],
  microplastic: [{ pos: "noun", gloss: "미세 플라스틱 입자" }],
  subreddit: [
    { pos: "noun", gloss: "레딧에서 특정 주제를 중심으로 모인 개별 커뮤니티" },
  ],
  cytoskeleton: [
    {
      pos: "noun",
      gloss: "세포의 모양과 내부 구조를 지탱하는 단백질 섬유망, 세포골격",
    },
  ],
  immunosuppressant: [
    { pos: "noun", gloss: "면역 반응을 억제하는 약물, 면역억제제" },
  ],
  component: [{ pos: "noun", gloss: "구성 요소, 부품" }],
  derive: [{ pos: "verb", gloss: "얻다, 끌어내다; 유래하다, 파생되다" }],
  discriminate: [{ pos: "verb", gloss: "차별하다; 차이를 식별하다, 구별하다" }],
  enhance: [{ pos: "verb", gloss: "향상시키다, 강화하다" }],
  evaluate: [{ pos: "verb", gloss: "가치나 성과를 평가하다" }],
  framework: [{ pos: "noun", gloss: "틀, 체계; 개발에 사용하는 기본 구조" }],
  fundamental: [
    { pos: "adj", gloss: "근본적인, 기초적인, 핵심적인" },
    { pos: "noun", gloss: "기본 원리, 기초 사항" },
  ],
  incentive: [{ pos: "noun", gloss: "동기, 유인책; 행동을 장려하는 보상" }],
  ongoing: [{ pos: "adj", gloss: "진행 중인, 계속되는" }],
  quantify: [{ pos: "verb", gloss: "수량화하다, 양을 측정해 나타내다" }],
  straightforward: [{ pos: "adj", gloss: "간단명료한, 이해하기 쉬운; 솔직한" }],
  thereby: [{ pos: "adv", gloss: "그렇게 함으로써, 그 결과로" }],
  deficiency: [{ pos: "noun", gloss: "결핍, 부족; 결함" }],
  governance: [
    { pos: "noun", gloss: "통치, 지배 구조; 조직을 운영하고 감독하는 체계" },
  ],
  endpoint: [
    { pos: "noun", gloss: "끝점, 종점; 요청을 받는 서비스의 접속 지점" },
  ],
  regression: [
    {
      pos: "noun",
      gloss: "퇴행, 후퇴; 통계의 회귀; 변경 후 이전 기능에 생긴 오류",
    },
  ],
  evidence: [
    { pos: "noun", gloss: "증거, 근거" },
    { pos: "verb", gloss: "입증하다, 증거가 되다" },
  ],
  initiative: [
    { pos: "noun", gloss: "주도권; 자발적으로 일을 시작하는 능력" },
    { pos: "noun", gloss: "새로운 계획, 발의, 추진 활동" },
  ],
  adversarial: [
    { pos: "adj", gloss: "적대적인, 대립하는; 상대를 공격하거나 시험하는" },
  ],
  feasible: [{ pos: "adj", gloss: "실행 가능한, 실현 가능한" }],
  ubiquitous: [{ pos: "adj", gloss: "어디에나 있는, 널리 퍼진" }],
  infrastructure: [
    { pos: "noun", gloss: "기반 시설, 사회 시스템을 뒷받침하는 설비" },
  ],
  implementation: [{ pos: "noun", gloss: "구현; 계획이나 정책의 실행, 이행" }],
  resilient: [
    { pos: "adj", gloss: "회복력이 있는; 충격 뒤 원래 상태로 돌아오는" },
  ],
  robust: [{ pos: "adj", gloss: "튼튼한, 견고한; 변화나 오류에도 잘 견디는" }],
  cohesive: [{ pos: "adj", gloss: "결속력 있는, 잘 짜인, 서로 긴밀히 연결된" }],
  asynchronous: [{ pos: "adj", gloss: "비동기의; 동시에 일어나지 않는" }],
  algorithm: [
    { pos: "noun", gloss: "알고리즘; 문제를 해결하기 위한 단계별 절차" },
  ],
  better: [
    { pos: "adj", gloss: "더 좋은, 더 나은" },
    { pos: "adv", gloss: "더 잘, 더 낫게" },
    { pos: "verb", gloss: "개선하다; 능가하다" },
  ],
  best: [
    { pos: "adj", gloss: "가장 좋은, 최상의" },
    { pos: "adv", gloss: "가장 잘" },
  ],
  worse: [
    { pos: "adj", gloss: "더 나쁜, 더 심한" },
    { pos: "adv", gloss: "더 나쁘게" },
  ],
  worst: [{ pos: "adj", gloss: "가장 나쁜, 최악의" }],
  running: [
    { pos: "noun", gloss: "달리기; 운영, 작동" },
    { pos: "adj", gloss: "작동 중인; 계속되는" },
  ],
  compatibility: [{ pos: "noun", gloss: "호환성; 서로 잘 맞음" }],
  scalability: [
    { pos: "noun", gloss: "확장성; 규모 증가에 대응할 수 있는 능력" },
  ],
  latency: [
    { pos: "noun", gloss: "지연 시간; 반응이 나타날 때까지 걸리는 시간" },
  ],
  throughput: [{ pos: "noun", gloss: "처리량; 일정 시간 동안 처리하는 양" }],
  vulnerability: [{ pos: "noun", gloss: "취약성; 보안상의 취약점" }],
  authentication: [
    { pos: "noun", gloss: "인증; 사용자나 정보의 진위를 확인하는 과정" },
  ],
  authorization: [{ pos: "noun", gloss: "권한 부여, 허가" }],
  encryption: [{ pos: "noun", gloss: "암호화" }],
  decryption: [
    { pos: "noun", gloss: "복호화; 암호화된 정보를 원래 형태로 되돌림" },
  ],
  deployment: [{ pos: "noun", gloss: "배치; 소프트웨어의 배포" }],
  repository: [{ pos: "noun", gloss: "저장소; 자료나 코드 등을 모아 두는 곳" }],
  callback: [
    { pos: "noun", gloss: "콜백; 나중에 다시 호출하도록 전달하는 함수" },
  ],
  deprecated: [
    { pos: "adj", gloss: "사용이 권장되지 않는, 단계적으로 폐지될 예정인" },
  ],
  deterministic: [
    { pos: "adj", gloss: "결정적인; 같은 입력에서 같은 결과를 내는" },
  ],
  heuristic: [
    { pos: "adj", gloss: "경험적 방법에 따른, 발견을 돕는" },
    { pos: "noun", gloss: "경험에 바탕을 둔 문제 해결 방법" },
  ],
  tradeoff: [
    {
      pos: "noun",
      gloss: "상충 관계; 한쪽을 얻으면 다른 쪽을 포기해야 하는 관계",
    },
  ],
  "trade-off": [
    {
      pos: "noun",
      gloss: "상충 관계; 한쪽을 얻으면 다른 쪽을 포기해야 하는 관계",
    },
  ],
};
