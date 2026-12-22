import type { Locale } from './types';
import type { SourceId } from './sources';

type Portion = '0' | '1/4' | '1/3' | '1/2' | '3/4' | '1';

export type ComparisonDrink = {
  slug: string;
  espresso: Portion;
  water: Portion;
  milk: Portion;
  foam: 'none' | 'third' | 'thin' | null;
};

export const espressoDrinks: ComparisonDrink[] = [
  {
    slug: 'espresso',
    espresso: '1',
    water: '0',
    milk: '0',
    foam: 'none',
  },
  {
    slug: 'americano',
    espresso: '1/4',
    water: '3/4',
    milk: '0',
    foam: null,
  },
  {
    slug: 'macchiato',
    espresso: '1/4',
    water: '0',
    milk: '0',
    foam: 'thin',
  },
  {
    slug: 'cortado',
    espresso: '1/2',
    water: '0',
    milk: '1/2',
    foam: 'none',
  },
  {
    slug: 'flat-white',
    espresso: '1/4',
    water: '0',
    milk: '3/4',
    foam: 'none',
  },
  {
    slug: 'cappuccino',
    espresso: '1/3',
    water: '0',
    milk: '1/3',
    foam: 'third',
  },
  {
    slug: 'cafe-latte',
    espresso: '1/4',
    water: '0',
    milk: '1/2',
    foam: 'thin',
  },
];

export type DatedEvent = {
  /** Position on the timeline. Approximate dates use the start or midpoint on the label. */
  timelineYear: number;
  /** Shown as written: a year, a decade, or a range. */
  when: Record<Locale, string>;
  slug: string;
  text: Record<Locale, string>;
  sources: SourceId[];
};

/*
  Only what a source dates. Each line links to the page that explains it; none of them
  is presented as the cause of the next.
*/
export const datedEvents: DatedEvent[] = [
  {
    timelineYear: 1550,
    when: { en: '1550s', ko: '1550년대' },
    slug: 'turkish-coffee',
    text: {
      en: 'Istanbul’s first coffee houses open; chroniclers give 1553 and 1554–55.',
      ko: '이스탄불에 첫 커피하우스가 문을 엽니다. 연대기에 따라 1553년, 1554~55년으로 기록됩니다.',
    },
    sources: ['tdv-kahvehane'],
  },
  {
    timelineYear: 1826,
    when: { en: '1826', ko: '1826' },
    slug: 'siphon',
    text: {
      en: 'Johann Nörremberg builds a steam-driven brewer to demonstrate steam to his students.',
      ko: '요한 뇌렘베르크가 학생들에게 증기의 힘을 보여 주려고 증기식 추출기를 만듭니다.',
    },
    sources: ['bh-syphon-history'],
  },
  {
    timelineYear: 1884,
    when: { en: '1884', ko: '1884' },
    slug: 'espresso',
    text: {
      en: 'Angelo Moriondo of Turin patents a steam machine for making coffee on demand.',
      ko: '토리노의 안젤로 모리온도가 주문 즉시 커피를 만드는 증기 머신으로 특허를 받습니다.',
    },
    sources: ['smithsonian-espresso'],
  },
  {
    timelineYear: 1906,
    when: { en: '1906', ko: '1906' },
    slug: 'espresso',
    text: {
      en: 'Luigi Bezzera and Desiderio Pavoni present “caffè espresso” at the Milan Fair.',
      ko: '루이지 베체라와 데시데리오 파보니가 밀라노 박람회에서 ‘카페 에스프레소’를 선보입니다.',
    },
    sources: ['smithsonian-espresso'],
  },
  {
    timelineYear: 1908,
    when: { en: '1908', ko: '1908' },
    slug: 'pour-over',
    text: {
      en: 'Melitta Bentz registers her paper coffee filter in Berlin.',
      ko: '멜리타 벤츠가 베를린에 종이 커피 필터를 등록합니다.',
    },
    sources: ['dpma-melitta'],
  },
  {
    timelineYear: 1928,
    when: { en: '1928', ko: '1928' },
    slug: 'french-press',
    text: {
      en: 'Ugo Paolini files the plunger design most French presses still follow.',
      ko: '우고 파올리니가 지금의 프렌치프레스 대부분이 따르는 플런저 설계를 출원합니다.',
    },
    sources: ['patent-paolini'],
  },
  {
    timelineYear: 1933,
    when: { en: '1933', ko: '1933' },
    slug: 'moka-pot',
    text: {
      en: 'Alfonso Bialetti makes the first Moka Express.',
      ko: '알폰소 비알레티가 첫 모카 익스프레스를 만듭니다.',
    },
    sources: ['bialetti-moka'],
  },
  {
    timelineYear: 1941,
    when: { en: '1941', ko: '1941' },
    slug: 'pour-over',
    text: {
      en: 'Peter Schlumbohm designs the Chemex.',
      ko: '페터 슐룸봄이 케멕스를 디자인합니다.',
    },
    sources: ['denver-chemex'],
  },
  {
    timelineYear: 1943,
    when: { en: '1943', ko: '1943' },
    slug: 'irish-coffee',
    text: {
      en: 'Irish coffee is said to be first served at Foynes airport; a Dublin hotel is also credited.',
      ko: '포인스 공항에서 아이리시 커피가 처음 나왔다고 전해집니다. 더블린의 한 호텔을 원조로 보는 주장도 있습니다.',
    },
    sources: ['epic-irish'],
  },
  {
    timelineYear: 1945,
    when: { en: 'After 1945', ko: '1945년 이후' },
    slug: 'espresso',
    text: {
      en: 'Achille Gaggia’s lever machines raise the pressure to 8–10 bar, and crema appears.',
      ko: '아킬레 가자의 레버 머신이 압력을 8~10바로 끌어올리고, 크레마가 생깁니다.',
    },
    sources: ['smithsonian-espresso'],
  },
  {
    timelineYear: 1952,
    when: { en: '1952', ko: '1952' },
    slug: 'irish-coffee',
    text: {
      en: 'The Buena Vista in San Francisco sets out to reproduce Irish coffee.',
      ko: '샌프란시스코의 부에나 비스타가 아이리시 커피 재현에 나섭니다.',
    },
    sources: ['epic-irish', 'kqed-irish'],
  },
  {
    timelineYear: 1985,
    when: { en: 'Mid-1980s', ko: '1980년대 중반' },
    slug: 'flat-white',
    text: {
      en: 'Alan Preston says he put “flat white” on his Sydney menu; a Wellington barista makes a rival claim.',
      ko: '앨런 프레스턴이 시드니 메뉴에 ‘플랫화이트’를 올렸다고 말합니다. 웰링턴의 한 바리스타도 원조를 주장합니다.',
    },
    sources: ['pdg-flat-white'],
  },
  {
    timelineYear: 1996,
    when: { en: '1996', ko: '1996' },
    slug: 'macchiato',
    text: {
      en: 'Starbucks introduces the Caramel Macchiato.',
      ko: '스타벅스가 카라멜 마키아토를 내놓습니다.',
    },
    sources: ['sprudge-caramel'],
  },
  {
    timelineYear: 2005,
    when: { en: '2005', ko: '2005' },
    slug: 'aeropress',
    text: {
      en: 'Alan Adler introduces the AeroPress at Coffee Fest Seattle.',
      ko: '앨런 애들러가 시애틀 커피 페스트에서 에어로프레스를 선보입니다.',
    },
    sources: ['aeropress-about'],
  },
  {
    timelineYear: 2011,
    when: { en: '2011–13', ko: '2011~13' },
    slug: 'cold-brew',
    text: {
      en: 'Nitro cold brew appears in US cafés; Stumptown installs nitrogen taps in 2013.',
      ko: '미국 카페에 니트로 콜드브루가 등장하고, 2013년 스텀프타운이 질소 탭을 설치합니다.',
    },
    sources: ['cnbc-nitro'],
  },
  {
    timelineYear: 2013,
    when: { en: '2013', ko: '2013' },
    slug: 'turkish-coffee',
    text: {
      en: 'UNESCO inscribes Turkish coffee culture and tradition as intangible heritage.',
      ko: '유네스코가 터키 커피 문화와 전통을 인류무형문화유산으로 등재합니다.',
    },
    sources: ['unesco-turkish'],
  },
  {
    timelineYear: 2020,
    when: { en: '2020', ko: '2020' },
    slug: 'dalgona',
    text: {
      en: 'Dalgona coffee spreads from a Korean TV show to the rest of the world.',
      ko: '달고나 커피가 한국 방송에서 시작해 전 세계로 퍼집니다.',
    },
    sources: ['mt-dalgona', 'sprudge-dalgona'],
  },
];
