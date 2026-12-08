import type { Locale } from './types';

export type RecipeStep = readonly [title: string, instructions: string, photoAlt: string];
export type BrewingRecipe = {
  source: string;
  publisher: string;
  techniqueSource?: { url: string; label: string };
  content: Record<Locale, {
    dose: string;
    water: string;
    timing: string;
    steps: readonly RecipeStep[];
  }>;
};

const blueBottle = 'https://kr.bluebottlecoffee.com/blogs/브루잉-가이드/';

export const brewingRecipes: Partial<Record<string, BrewingRecipe>> = {
  'pour-over': {
    source: blueBottle + '완벽한-푸어-오버를-위해',
    publisher: 'Blue Bottle Coffee Korea',
    content: {
      ko: {
        dose: '22 g · 중간 분쇄', water: '350 g · 96°C', timing: '약 3–4분',
        steps: [
          ['필터를 씻고 원두 담기', '드리퍼를 서버에 올리고 종이 필터를 끼웁니다. 뜨거운 물로 필터를 적셔 서버를 데운 뒤 헹굼물을 버립니다. 원두 22 g을 갈아 넣고 드리퍼를 가볍게 흔들어 표면을 평평하게 만든 다음 저울을 0으로 맞춥니다.', '서버 위 드리퍼의 빈 종이 필터를 주전자로 헹구는 모습'],
          ['첫 물로 뜸 들이기', '타이머를 켜고 물 50 g을 부어 마른 가루가 보이지 않도록 적십니다. 물줄기를 낮게 유지하고, 가루가 물을 머금도록 약 30초 기다립니다.', '주전자 물줄기가 드리퍼 안의 커피 가루를 적시는 모습'],
          ['나눠 붓고 물 빠지기 기다리기', '작은 원을 그리며 물을 부어 누적 150 g, 250 g, 350 g을 차례로 맞춥니다. 매번 물 높이가 내려간 뒤 다음 물을 붓습니다. 물이 다 빠지면 드리퍼를 치우고 서버를 가볍게 돌려 섞습니다.', '커피가 담긴 서버 위 드리퍼에 물을 나눠 붓는 모습'],
        ],
      },
      en: {
        dose: '22 g · medium grind', water: '350 g · 96°C / 205°F', timing: 'About 3–4 min',
        steps: [
          ['Rinse the filter and load the dripper', 'Set a paper filter in the dripper over a server. Rinse it with hot water to warm the server, then discard the rinse water. Add 22 g of ground coffee, gently shake the dripper to level the bed, and zero the scale.', 'A kettle rinses an empty paper filter in a dripper over a glass server'],
          ['Wet the bed and let it bloom', 'Start the timer and pour 50 g of water over the grounds until you see no dry patches. Keep the kettle spout low and give the bed about 30 seconds to bloom.', 'A thin stream of water wets fresh grounds in the paper filter'],
          ['Pour in stages and let it drain', 'Pour in small circles, bringing the scale to 150 g, then 250 g, then 350 g. Let the water level drop between pours. Once the dripper finishes draining, lift it away and gently swirl the server.', 'A kettle pours into the dripper above a partially filled coffee server'],
        ],
      },
    },
  },
  'french-press': {
    source: blueBottle + '프렌치-프레스',
    publisher: 'Blue Bottle Coffee Korea',
    content: {
      ko: {
        dose: '30 g · 굵게 분쇄', water: '350 g · 96°C', timing: '약 4분',
        steps: [
          ['굵게 갈아 프레스에 담기', '원두 30 g을 굵고 고르게 갈아 빈 프렌치프레스에 담습니다. 물 350 g을 준비하고 첫 물을 붓기 전에 타이머를 켭니다.', '뚜껑을 벗긴 유리 프렌치프레스에 굵게 간 원두를 넣는 모습'],
          ['가루를 적시고 우려내기', '물 60 g을 먼저 붓고 가볍게 저어 가루를 모두 적십니다. 30초 뒤 물 290 g을 더 붓습니다. 뚜껑을 얹고 플런저를 올린 상태로 타이머가 4분을 가리킬 때까지 둡니다.', '유리 프렌치프레스 안의 커피 가루에 뜨거운 물을 붓는 모습'],
          ['천천히 누르고 바로 따르기', '평평한 곳에서 플런저를 천천히 아래로 누릅니다. 필터가 걸리면 힘으로 밀지 말고 살짝 들어 올렸다가 다시 누릅니다. 추출한 커피는 가루와 분리되도록 바로 잔이나 서버에 옮깁니다.', '유리 프렌치프레스의 플런저 손잡이를 아래로 누르는 모습'],
        ],
      },
      en: {
        dose: '30 g · coarse grind', water: '350 g · 96°C / 205°F', timing: 'About 4 min',
        steps: [
          ['Grind coarse and load the press', 'Coarsely and evenly grind 30 g of coffee and add it to the empty press. Prepare 350 g of hot water and start a timer just before pouring.', 'Coarse grounds go into an open glass French press'],
          ['Wet the grounds and steep', 'Add 60 g of water first and stir gently to wet the grounds. After 30 seconds, add the remaining 290 g. Set the lid in place with the plunger raised and steep until the timer reaches four minutes.', 'Hot water pours onto grounds inside the glass French press'],
          ['Press slowly and decant', 'Set the press on a level surface and lower the plunger slowly. If it jams, lift it slightly and ease it back down. Pour all the brewed coffee into cups or a server to separate it from the grounds.', 'A hand lowers the plunger on the French press'],
        ],
      },
    },
  },
  aeropress: {
    source: blueBottle + '에어로프레스',
    publisher: 'Blue Bottle Coffee Korea',
    techniqueSource: { url: 'https://aeropress.com/pages/how-to-use', label: 'AeroPress' },
    content: {
      ko: {
        dose: '16 g · 중간보다 곱게', water: '200 g · 약 93°C', timing: '약 2분',
        steps: [
          ['종이 필터와 머그 준비하기', '필터 캡 안에 종이 필터를 넣어 평평하게 맞춥니다. 캡을 챔버에 잠그고 챔버를 튼튼하고 입구가 넓은 머그에 바로 세웁니다. 중간보다 조금 곱게 간 원두 16 g을 넣습니다.', '분리된 에어로프레스 필터 캡에 놓인 둥근 종이 필터'],
          ['물을 붓고 잠깐 우리기', '타이머를 켜고 물 200 g을 챔버에 붓습니다. 가루가 고르게 젖도록 가볍게 저은 뒤 플런저를 살짝 끼워 둡니다. 타이머가 약 1분 30초를 가리킬 때까지 기다립니다.', '머그 위에 바로 세운 에어로프레스 챔버로 물을 붓는 모습'],
          ['플런저를 일정하게 누르기', '머그와 챔버가 흔들리지 않는지 확인하고, 플런저를 20–30초에 걸쳐 부드럽게 내립니다. 뻑뻑하다면 힘을 더 주기보다 잠깐 멈춥니다. 추출기가 식으면 캡을 열어 필터와 커피 찌꺼기를 버립니다.', '튼튼한 머그 위에서 에어로프레스 플런저를 누르는 모습'],
        ],
      },
      en: {
        dose: '16 g · medium-fine grind', water: '200 g · about 93°C / 199°F', timing: 'About 2 min',
        steps: [
          ['Set up the filter and mug', 'Fit a round paper filter flat inside the cap. Lock the cap onto the chamber and set it upright on a sturdy, wide-mouthed mug. Add 16 g of medium-fine grounds.', 'A round paper filter sits in the detached AeroPress cap'],
          ['Add water and steep briefly', 'Start the timer and add 200 g of water. Stir gently to wet the grounds evenly, then fit the plunger just inside the top of the chamber. Wait until the timer reaches about 1 minute 30 seconds.', 'Water pours into an upright AeroPress chamber resting on a mug'],
          ['Press with steady pressure', 'Check that the mug and chamber are stable, then press gently for 20–30 seconds. Pause if the resistance feels high. Once the brewer has cooled, remove the cap and discard the filter and puck.', 'A hand presses the AeroPress plunger over a sturdy mug'],
        ],
      },
    },
  },
  'moka-pot': {
    source: blueBottle + '비알레띠-모카-포트',
    publisher: 'Blue Bottle Coffee Korea',
    content: {
      ko: {
        dose: '바스켓 한 번 분량 · 중간보다 곱게', water: '안전밸브 바로 아래까지', timing: '커피 흐름과 소리로 판단',
        steps: [
          ['물과 커피를 따로 채우기', '아래 물통에 안전밸브 바로 아래까지 물을 붓습니다. 깔때기 바스켓에 원두 가루를 채워 표면만 고릅니다. 가루는 눌러 담지 않고, 물통과 바스켓 가장자리에 묻은 가루는 닦아냅니다.', '분리된 모카포트 하부 물통과 커피 가루가 담긴 깔때기 바스켓'],
          ['조립해서 중약불로 올리기', '바스켓을 끼운 뒤 윗부분을 단단히 돌려 잠급니다. 뚜껑을 닫고 중약불로 가열합니다. 가스레인지에서는 불꽃이 포트 밑면 밖으로 번지지 않게 조절하고 손잡이를 열원에서 멀리 둡니다.', '전기레인지 위에 뚜껑을 닫은 은색 팔각 모카포트'],
          ['물 끓는 소리가 나면 내리기', '커피가 올라오다가 처음으로 뚜렷한 쉬익 소리나 보글거림이 들리면 포트를 불에서 내립니다. 손잡이를 잡아 잔에 따르고, 사용한 포트는 충분히 식은 뒤 분리합니다.', '레인지에서 내린 모카포트로 작은 잔에 커피를 따르는 모습'],
        ],
      },
      en: {
        dose: 'One basketful · medium-fine grind', water: 'Just below the safety valve', timing: 'Watch the flow and listen',
        steps: [
          ['Fill the boiler and basket separately', 'Add water to the lower chamber up to just below the safety valve. Fill the funnel basket with grounds and level the top without tamping. Brush loose grounds off the rims so the pot can seal.', 'The lower moka chamber and a separate funnel basket filled with loose grounds'],
          ['Assemble and heat gently', 'Seat the basket and screw the upper chamber on tightly. Close the lid and heat over medium-low. On gas, keep the flame within the base and point the handle away from the heat.', 'An assembled silver moka pot with its lid closed on an electric hob'],
          ['Remove when it starts to sputter', 'Once coffee rises and you hear the first distinct hiss or gurgle, take the pot off the heat. Hold it by the handle and pour into a cup. Let the pot cool before taking it apart.', 'Coffee is poured into a small cup from a moka pot off the stove'],
        ],
      },
    },
  },
  siphon: {
    source: blueBottle + '사이폰',
    publisher: 'Blue Bottle Coffee Korea',
    content: {
      ko: {
        dose: '22 g · 중간보다 곱게', water: '300 g · 상부에서 85–90°C', timing: '우림 약 70초 + 물 빠짐',
        steps: [
          ['필터와 두 챔버 준비하기', '사용하는 필터를 제품 안내에 맞게 준비합니다. 천 필터는 따뜻한 물에 적신 뒤 상부 챔버 바닥에 놓고 고정 고리를 관 끝에 겁니다. 하부 플라스크에 물 300 g을 담고, 상부 챔버를 안정적으로 결합합니다.', '상부 챔버를 결합하고 아래쪽 유리 플라스크에 물을 채운 사이폰'],
          ['물이 올라오면 가루 넣기', '열을 가해 물이 상부 챔버로 올라오면 열을 낮춰 상부 물을 85–90°C로 유지합니다. 하부에 조금 남은 물은 그대로 둡니다. 원두 가루 22 g을 넣어 부드럽게 저은 다음 약 70초 동안 우립니다.', '상부 유리 챔버의 커피를 나무 주걱으로 부드럽게 젓는 모습'],
          ['열을 끄고 커피가 내려오기를 기다리기', '열원을 끄거나 치운 뒤 천천히 한 번 저어줍니다. 커피가 아래 플라스크로 모두 내려오면 상부 챔버를 손잡이나 받침을 이용해 조심스럽게 분리합니다. 플라스크 손잡이를 잡고 잔에 따릅니다.', '가열을 끝낸 사이폰의 아래쪽 유리 플라스크에 모인 커피'],
        ],
      },
      en: {
        dose: '22 g · medium-fine grind', water: '300 g · 85–90°C / 185–194°F in upper bowl', timing: 'About 70 sec + drawdown',
        steps: [
          ['Prepare the filter and chambers', 'Follow the brewer’s filter instructions. For a cloth filter, soak it in warm water, seat it in the upper bowl, and hook it to the end of the stem. Add 300 g of water to the lower globe and fit the upper bowl securely.', 'An assembled siphon with water in the lower glass globe'],
          ['Add coffee when the water rises', 'Heat the siphon until the water rises, then lower the heat to hold the upper bowl at 85–90°C. A little water can remain below. Add 22 g of grounds, stir gently to wet them, and steep for about 70 seconds.', 'A wooden paddle gently stirs the coffee in the upper glass chamber'],
          ['Cut the heat and let it draw down', 'Turn off or remove the heat source and give the slurry one gentle stir. Once the coffee has drained into the lower globe, lift the upper chamber away carefully using the brewer’s grip or stand. Pour from the lower globe by its handle.', 'Dark coffee collects in the lower glass globe after the heat is removed'],
        ],
      },
    },
  },
  'cold-brew': {
    source: blueBottle + '콜드브루',
    publisher: 'Blue Bottle Coffee Korea',
    content: {
      ko: {
        dose: '55 g · 굵게 분쇄', water: '600 mL · 찬물', timing: '냉장 8–12시간',
        steps: [
          ['찬물에 굵은 가루 섞기', '깨끗한 뚜껑 달린 병에 굵게 간 커피 55 g을 담고 찬물 600 mL를 붓습니다. 표면에 마른 가루가 남지 않도록 가볍게 저어줍니다.', '굵게 간 커피가 든 유리병에 물을 붓는 모습'],
          ['뚜껑을 닫고 냉장고에서 우리기', '병의 뚜껑을 닫고 냉장고에서 8–12시간 우립니다. 깔끔한 맛을 원하면 8시간부터, 더 진한 맛을 원하면 12시간에 가깝게 시작해 봅니다.', '냉장고 선반 위에서 커피를 우리는 뚜껑 닫힌 유리병'],
          ['걸러서 맛을 맞추기', '고운 체에 종이 필터를 받치고 깨끗한 병이나 서버로 천천히 거릅니다. 찌꺼기는 누르지 않고 물이 자연스럽게 빠지게 둡니다. 그대로 맛본 뒤 진하면 찬물을 조금 더하거나 얼음 위에 따릅니다.', '종이 필터를 받친 체로 콜드브루를 유리 서버에 거르는 모습'],
        ],
      },
      en: {
        dose: '55 g · coarse grind', water: '600 mL · cold water', timing: '8–12 hr refrigerated',
        steps: [
          ['Mix coarse grounds with cold water', 'Add 55 g of coarse grounds to a clean jar with a lid, then pour in 600 mL of cold water. Stir gently until there are no dry pockets of grounds.', 'Water is poured into a clear jar containing coarse coffee grounds'],
          ['Cover and steep in the refrigerator', 'Close the jar and refrigerate for 8–12 hours. Start toward eight hours for a lighter brew or toward twelve if you prefer a more concentrated taste.', 'A closed jar of cold brew steeping on a refrigerator shelf'],
          ['Strain and adjust to taste', 'Line a fine sieve with a paper filter and pour slowly into a clean server. Let it drain without pressing the grounds. Taste the brew as it is, then add cold water or pour it over ice if you want it lighter.', 'Cold brew draining through a paper-lined strainer into a glass server'],
        ],
      },
    },
  },
  'turkish-coffee': {
    source: 'https://www.mehmetefendi.com/eng/brew-guide/turkish-coffee/with-cezve',
    publisher: 'Kurukahveci Mehmet Efendi',
    content: {
      ko: {
        dose: '6 g · 가루처럼 아주 곱게', water: '60 mL · 찬물 또는 실온 물', timing: '거품이 올라올 때까지',
        steps: [
          ['제즈베에서 물과 커피 섞기', '작은 제즈베에 물 60 mL와 아주 곱게 간 커피 6 g을 넣습니다. 단맛을 원한다면 지금 설탕을 넣습니다. 가열하기 전에 저어 가루를 적십니다.', '작은 구리 제즈베에 아주 곱게 간 커피를 스푼으로 넣는 모습'],
          ['약불에서 거품 지켜보기', '약불로 서서히 데웁니다. 표면에 고운 거품이 모여 위로 차오르면 넘치기 전에 불에서 내립니다. 거품이 생기기 시작한 뒤에는 젓지 않습니다.', '구리 제즈베 안에서 잔잔한 커피 거품이 올라오는 모습'],
          ['작은 잔에 천천히 따르기', '거품이 남도록 작은 잔에 천천히 붓습니다. 종이 필터를 쓰지 않는 방식이므로 가루가 잔 바닥에 가라앉을 때까지 잠깐 기다렸다가 마십니다.', '손잡이가 긴 구리 제즈베로 작은 잔에 커피를 따르는 모습'],
        ],
      },
      en: {
        dose: '6 g · powder-fine grind', water: '60 mL · cold or room-temperature water', timing: 'Until the foam rises',
        steps: [
          ['Mix water and coffee in the cezve', 'Add 60 mL of water and 6 g of powder-fine coffee to a small cezve. Add sugar now if you want it sweet. Stir before heating to wet the grounds.', 'A spoon adds powder-fine coffee to a small copper cezve'],
          ['Heat gently and watch the foam', 'Warm the cezve over low heat. When a fine cap of foam forms and begins to rise, lift the pot away before it bubbles over. Leave the coffee undisturbed once the foam starts forming.', 'Fine coffee foam rises in a copper cezve over low heat'],
          ['Pour slowly into a small cup', 'Pour slowly to preserve the foam. The grounds travel into the cup with the coffee, so give them a moment to settle before sipping.', 'A long-handled copper cezve pours coffee into a demitasse'],
        ],
      },
    },
  },
};
