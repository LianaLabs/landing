// Single source for service scope used by the guided consultation (chat.js)
// and, later, the AI context. Prices are intentionally absent: no amount is
// confirmed until the original quote sheet is reviewed. Fill `priceNote`
// per service with verified ranges at that point; until then every paid
// service says the final scope, cost and schedule are confirmed after a
// direct consultation. Budget/timeline answers below are the visitor's own
// preferences, not price claims.

/**
 * @typedef {'free-tools' | 'free-request' | 'custom-tool' | 'website' | 'app'} ServiceId
 * @typedef {{ id: ServiceId, kind: 'branch' | 'guided', project: string | null, href: string | null,
 *   name: { en: string, ko: string }, summary: { en: string, ko: string },
 *   includes: { en: string[], ko: string[] }, priceNote: { en: string, ko: string } }} ServiceDef
 */

export const PRICE_NOTE = {
  en: 'Final scope, cost and schedule are confirmed after a direct consultation.',
  ko: '최종 범위·비용·일정은 직접 상담 후 확정됩니다.',
};

/** @type {ServiceDef[]} */
export const SERVICES = [
  {
    id: 'free-tools',
    kind: 'branch',
    project: null,
    href: '/tools/',
    name: { en: 'Existing free browser tools', ko: '기존 무료 브라우저 도구' },
    summary: {
      en: 'Ready-to-use tools that run in your browser with no account.',
      ko: '계정 없이 브라우저에서 바로 쓰는 도구입니다.',
    },
    includes: {
      en: ['Runs locally in your browser', 'No sign-up needed'],
      ko: ['브라우저 안에서 실행', '가입 불필요'],
    },
    priceNote: { en: 'Free.', ko: '무료입니다.' },
  },
  {
    id: 'free-request',
    kind: 'branch',
    project: null,
    href: '/tools/requests/',
    name: { en: 'Request a new free tool', ko: '새 무료 도구 요청' },
    summary: {
      en: 'Suggest a simple browser tool. Your request is public and your email stays private.',
      ko: '간단한 브라우저 도구를 제안하세요. 요청은 공개되고 이메일은 비공개입니다.',
    },
    includes: {
      en: [
        'Simple tools that run without a server, database or external API',
        'More complex static tools are reviewed case by case',
        'Request title and text are public; your email stays private',
      ],
      ko: [
        '서버·DB·외부 API 없이 브라우저에서 실행되는 단순 도구 중심',
        '복잡한 정적 도구는 개별 검토',
        '요청 내용 공개, 이메일 비공개',
      ],
    },
    priceNote: {
      en: 'Free to request; building is not guaranteed.',
      ko: '요청은 무료이며 제작이 보장되지는 않습니다.',
    },
  },
  {
    id: 'custom-tool',
    kind: 'guided',
    project: 'automation',
    href: null,
    name: { en: 'Paid custom work tool', ko: '유료 맞춤 업무 도구' },
    summary: {
      en: 'A tool built around your own files and workflow, such as spreadsheet-to-PDF.',
      ko: '스프레드시트→PDF처럼 본인 파일과 업무 흐름에 맞춘 도구입니다.',
    },
    includes: {
      en: ['Scoped to the workflow we agree on', 'Extra features are quoted before work starts'],
      ko: ['합의한 업무 범위 내 제작', '추가 기능은 작업 전 별도 견적'],
    },
    priceNote: PRICE_NOTE,
  },
  {
    id: 'website',
    kind: 'guided',
    project: 'website',
    href: null,
    name: { en: 'Website', ko: '웹사이트' },
    summary: {
      en: 'A business website to showcase your work and receive inquiries.',
      ko: '작업 소개와 문의를 받는 비즈니스 웹사이트입니다.',
    },
    includes: {
      en: ['Pages and features agreed before launch', 'Server and domain setup when needed'],
      ko: ['런칭 전 합의한 페이지·기능', '필요 시 서버·도메인 세팅 포함'],
    },
    priceNote: PRICE_NOTE,
  },
  {
    id: 'app',
    kind: 'guided',
    project: 'app',
    href: null,
    name: { en: 'Web / mobile app', ko: '웹·모바일 앱' },
    summary: {
      en: 'An app for field records, photos, locations or reservations.',
      ko: '현장 기록·사진·위치·예약 등을 위한 앱입니다.',
    },
    includes: {
      en: ['Core flows agreed before build', 'Server and domain setup when needed'],
      ko: ['개발 전 핵심 흐름 합의', '필요 시 서버·도메인 세팅 포함'],
    },
    priceNote: PRICE_NOTE,
  },
];

/** Visitor-chosen budget preference bands. Numeric bands are filled in from the verified quote sheet later. */
export const BUDGET_OPTIONS = [
  { id: 'unsure', label: { en: 'Not sure yet', ko: '아직 모르겠어요' } },
  { id: 'small', label: { en: 'Start small', ko: '작은 범위부터 시작' } },
  { id: 'medium', label: { en: 'Mid-sized project', ko: '중간 규모' } },
  { id: 'discuss', label: { en: 'Decide together in consultation', ko: '상담으로 정하기' } },
];

/** Visitor-chosen timeline preference. Not a delivery promise. */
export const TIMELINE_OPTIONS = [
  { id: 'relaxed', label: { en: 'No rush', ko: '급하지 않아요' } },
  { id: 'soon', label: { en: 'Within about 1–3 months', ko: '1~3개월 이내' } },
  { id: 'later', label: { en: '3+ months is fine', ko: '3개월 이상 여유' } },
  { id: 'unsure', label: { en: 'Not sure yet', ko: '아직 모르겠어요' } },
];

/**
 * @param {ServiceId} id
 * @returns {ServiceDef | undefined}
 */
export function serviceById(id) {
  return SERVICES.find(service => service.id === id);
}
