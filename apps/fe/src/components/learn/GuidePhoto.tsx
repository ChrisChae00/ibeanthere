import Image from 'next/image';
import styles from './GuidePhoto.module.css';

const photos = {
  'pour-over/paper-filter/0': {
    file: 'pour-over.jpg', width: 3849, height: 2561,
    credit: 'Kim Sanso / Wikimedia Commons', license: 'CC0 1.0',
    source: 'https://commons.wikimedia.org/wiki/File:Manual_drip_(pour-over)_coffee.jpg',
    ko: '종이 필터를 사용해 커피를 내리는 모습', en: 'Brewing coffee through a paper filter',
  },
  'pour-over/paper-filter/1': {
    file: 'chemex.jpg', width: 2676, height: 3568,
    credit: 'Hay Kranen / Wikimedia Commons', license: 'CC BY 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Chemex_coffeemaker_with_filter.jpg',
    ko: '종이 필터를 끼운 케멕스', en: 'A Chemex with a paper filter',
  },
  'pour-over/school-notebook/0': {
    file: 'melitta-bentz.jpg', width: 1539, height: 2210,
    credit: 'Unknown author / Wikimedia Commons', license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Melitta_Bentz.jpg',
    ko: '종이 커피 필터를 발명한 멜리타 벤츠', en: 'Melitta Bentz, inventor of the paper coffee filter',
  },
  'aeropress/flying-ring/0': {
    file: 'aerobie-ring.jpg', width: 1936, height: 1296,
    credit: 'Julijuli / Wikimedia Commons', license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Aerobie_Ring_Pro.jpg',
    ko: '손으로 휘어 보이는 에어로비 플라잉 링', en: 'An Aerobie flying ring being flexed by hand',
  },
  'french-press/milan-patent/0': {
    file: 'paolini-patent.png', width: 1320, height: 1220,
    credit: 'Ugo Paolini / U.S. Patent 1,797,672', license: 'Public domain',
    source: 'https://patents.google.com/patent/US1797672A/en',
    ko: '1931년 파올리니 특허 도면에 그려진 커피 프레스의 단면', en: 'Cross-section of the coffee press from Paolini’s 1931 patent drawing',
  },
  'moka-pot/laundry-boiler/0': {
    file: 'lessiveuse.jpg', width: 960, height: 1180,
    credit: 'Pal / Bibliothèque nationale de France / Wikimedia Commons', license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Lessiveuse_française..._Viville..._-_affiche_-_Pal_-_btv1b9003246x.jpg',
    ko: '세탁용 솥을 보여주는 1897년 프랑스 광고 포스터', en: 'An 1897 French advertisement showing a laundry boiler',
  },
  'siphon/balance-brewer/0': {
    file: 'balance-siphon.jpg', width: 400, height: 550,
    credit: 'Y tambe / Wikimedia Commons', license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Balancing_siphon.jpg',
    ko: '고베 UCC 커피박물관 소장의 저울형 사이폰', en: 'A balance siphon in the UCC Coffee Museum collection in Kobe',
  },
  'turkish-coffee/reading-the-grounds/0': {
    file: 'coffee-grounds.jpg', width: 960, height: 850,
    credit: 'Temuri rajavi / Wikimedia Commons', license: 'Public domain',
    source: 'https://commons.wikimedia.org/wiki/File:Coffereading.jpg',
    ko: '점을 볼 때 읽는 잔 안쪽의 커피 가루 무늬', en: 'Patterns of coffee grounds inside a cup used for fortune-telling',
  },
} as const;

export function getGuidePhoto(slug: string, section: string, paragraph: number) {
  const key = `${slug}/${section}/${paragraph}`;
  return Object.hasOwn(photos, key) ? photos[key as keyof typeof photos] : undefined;
}

type Photo = (typeof photos)[keyof typeof photos];
const licenseUrls = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/',
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
};

type GuidePhotoProps = { photo: Photo; locale: string; number: number };

export function GuidePhoto({ photo, locale, number }: GuidePhotoProps) {
  return (
    <figure className={styles.photo}>
      <div className={styles.frame}>
        <Image
          src={`/pics/guide/${photo.file}`}
          alt={locale === 'ko' ? photo.ko : photo.en}
          width={photo.width}
          height={photo.height}
          sizes="(min-width: 640px) 210px, 100vw"
          className={styles.image}
        />
        <span className={styles.number} aria-hidden="true">{number}</span>
      </div>
    </figure>
  );
}

export function GuidePhotoCredit({ photo, locale, number }: GuidePhotoProps) {
  return (
    <p className="text-xs leading-relaxed text-ink-secondary">
      <span className="font-semibold">{locale === 'ko' ? `사진 ${number}` : `Photo ${number}`}</span>
      {': '}
      <a className="underline underline-offset-4" href={photo.source} target="_blank" rel="noopener noreferrer">
        {photo.credit}
      </a>
      {' · '}
      <a className="underline underline-offset-4" href={photo.license === 'Public domain' ? photo.source : licenseUrls[photo.license]} target="_blank" rel="noopener noreferrer">
        {photo.license}
      </a>
    </p>
  );
}
