import type { CoffeeDrink } from '../types';

const pourOver: CoffeeDrink = {
  slug: 'pour-over',
  categoryId: 'brewing',
  reviewed: '2026-09-11',
  related: ['french-press', 'aeropress', 'cold-brew'],
  content: {
    en: {
      name: 'Pour-over',
      aka: 'Also called hand drip or filter coffee',
      title: 'Pour-over (hand drip) coffee: what it is and who invented the filter',
      description:
        'Pour-over, or hand drip, is filter coffee made by pouring hot water over ground coffee by hand. How it differs from French press, and the dated history of the paper filter.',
      summary:
        'Pour-over is filter coffee made by hand: hot water is poured slowly over ground coffee sitting in a filter, and gravity draws the coffee through into a cup or carafe. In Korea and Japan the same method is usually called hand drip. The filter holds back the grounds and most of the oils, so the cup is light-bodied and clear.',
      line: 'Hot water poured by hand over ground coffee in a filter, dripping through into the cup.',
      facts: [
        { label: 'In the cup', value: 'Coffee and water, filtered' },
        { label: 'Grind', value: 'Medium-fine' },
        { label: 'Gear', value: 'A dripper and a filter, usually paper' },
        { label: 'Body', value: 'Light, with almost no sediment' },
      ],
      sections: [
        {
          id: 'paper-filter',
          heading: 'Who invented the coffee filter?',
          body: [
            {
              text: 'On 20 June 1908 Melitta Bentz, a housewife in Dresden, registered a coffee filter with the Imperial Patent Office in Berlin: a cup with a domed underside and angled holes, lined with paper. Until then, the German Patent and Trade Mark Office notes, coffee was usually made by letting the grounds settle in the pot or by sieving them, which left grit and an unpleasant aftertaste in the cup.',
              sources: ['dpma-melitta'],
            },
            {
              text: 'The Chemex, designed in 1941 by the chemist Peter Schlumbohm, borrowed the same idea from the laboratory: a glass flask with a paper filter in its neck. The Denver Art Museum holds one in its collection.',
              sources: ['denver-chemex'],
            },
          ],
        },
        {
          id: 'vs-french-press',
          heading: 'How is pour-over different from a French press?',
          body: [
            {
              text: 'The filter is the difference. In a French press the grounds steep in the water and a metal mesh holds them back, so fine particles and coffee oils reach the cup. A paper filter catches both. Harvard’s Nutrition Source notes that filtered coffee contains almost none of the diterpenes, found in unfiltered coffee, that can raise LDL cholesterol.',
              sources: ['harvard-coffee'],
            },
          ],
        },
        {
          id: 'ordering',
          heading: 'What does “hand drip” mean on a café menu?',
          body: [
            {
              text: 'Usually one cup brewed to order by pouring, often from a coffee you choose on the menu. It takes a few minutes longer than an espresso drink, and it is the plainest way to taste what a particular coffee is like.',
            },
          ],
        },
        {
          id: 'school-notebook',
          heading: 'How paper from her son’s school notebook became a coffee filter',
          body: [
            {
              text: 'Melitta Bentz loved coffee, but the grounds left in her cup and its bitter taste bothered her. Looking for a way to improve it, she found an answer in her son’s school notebook: blotting paper. In 1908, she punched holes in the bottom of a brass pot, lined it with the paper, and filtered her coffee through it. Paper used to absorb ink had found a new job: catching coffee grounds.',
              sources: ['melitta-invention'],
            },
          ],
        },
      ],
    },
    ko: {
      name: '푸어오버',
      aka: '핸드드립, 필터 커피라고도 부릅니다',
      title: '푸어오버(핸드드립) 커피란? 방식과 필터의 역사',
      description:
        '푸어오버, 곧 핸드드립은 분쇄한 원두 위에 뜨거운 물을 손으로 부어 내리는 필터 커피입니다. 프렌치프레스와의 차이와 종이 필터의 역사를 정리했습니다.',
      summary:
        '푸어오버는 필터에 담은 원두 가루 위로 뜨거운 물을 천천히 부어 내리는 커피입니다. 물이 원두층과 필터를 지나 잔이나 서버로 떨어집니다. 한국과 일본에서는 보통 핸드드립이라고 부르며, 맛이 가볍고 깔끔한 편입니다.',
      line: '필터에 담은 원두 가루 위로 뜨거운 물을 손으로 부어 잔으로 떨어뜨리는 방식.',
      facts: [
        { label: '재료', value: '원두와 물, 필터로 거름' },
        { label: '분쇄', value: '중간보다 약간 고운 굵기' },
        { label: '도구', value: '드리퍼와 필터(주로 종이)' },
        { label: '바디감', value: '가볍고 찌꺼기가 거의 없음' },
      ],
      sections: [
        {
          id: 'paper-filter',
          heading: '종이 커피 필터는 누가 만들었나',
          body: [
            {
              text: '1908년 6월 20일, 드레스덴의 멜리타 벤츠가 베를린 제국특허청에 종이를 사용하는 커피 필터를 등록했습니다. 독일 특허상표청에 따르면, 그전에는 커피 가루가 가라앉기를 기다리거나 체로 걸러 마시는 방식이 흔했습니다. 종이 필터는 잔에 남는 가루를 줄이는 해법이었습니다.',
              sources: ['dpma-melitta'],
            },
            {
              text: '1941년 화학자 페터 슐룸봄이 디자인한 케멕스는 같은 원리를 실험실에서 가져왔습니다. 유리 플라스크 목에 종이 필터를 끼운 모양입니다. 덴버 미술관이 실물을 소장하고 있습니다.',
              sources: ['denver-chemex'],
            },
          ],
        },
        {
          id: 'vs-french-press',
          heading: '프렌치프레스와 무엇이 다른가',
          body: [
            {
              text: '가장 큰 차이는 필터입니다. 프렌치프레스는 원두 가루를 물에 담가 우린 뒤 금속 망으로 거릅니다. 미세한 가루와 기름 성분이 잔에 남아 묵직한 질감을 냅니다. 종이 필터는 이를 걸러 더 깔끔한 질감을 만듭니다. 하버드의 Nutrition Source는 종이로 거른 커피에는 디테르펜이 거의 없다고 설명합니다. 디테르펜은 거르지 않은 커피에 들어 있는 성분으로, LDL 콜레스테롤을 높일 수 있습니다.',
              sources: ['harvard-coffee'],
            },
          ],
        },
        {
          id: 'ordering',
          heading: '카페 메뉴의 ‘핸드드립’은 무엇을 뜻하나',
          body: [
            {
              text: '대개 주문을 받은 뒤 한 잔씩 부어 내리는 커피를 뜻합니다. 메뉴에 있는 원두 가운데 하나를 고르는 경우가 많습니다. 에스프레소 음료보다 몇 분 더 걸리지만, 고른 원두의 향과 맛을 천천히 살펴보기 좋습니다.',
            },
          ],
        },
        {
          id: 'school-notebook',
          heading: '아들의 공책이 커피 필터가 되기까지',
          body: [
            {
              text: '커피를 즐겨 마시던 멜리타 벤츠는 잔에 남는 가루와 쓴맛을 줄일 방법을 고민했습니다. 결국 찾은 것은 아들의 학교 공책에 있던 흡묵지, 곧 잉크를 흡수하는 종이였습니다. 멜리타는 황동 용기 바닥에 구멍을 뚫고 그 안에 흡묵지를 깔아 커피를 걸렀습니다. 잉크를 흡수하던 종이가 커피 가루를 붙잡는 일을 맡게 된 셈입니다.',
              sources: ['melitta-invention'],
            },
          ],
        },
      ],
    },
  },
};

export default pourOver;
