/**
 * One photo per country, stored in public/images/countries as <iso>.webp (1600×900) and <iso>-sm.webp (640×360).
 * All come from Wikimedia Commons under licences that allow commercial use. They were cropped and resized.
 * Keep the author, licence and source with each photo: the licences require the credit to stay visible.
 */
export interface CountryPhoto {
  alt: { fa: string; en: string };
  author: string;
  licence: PhotoLicence;
  /** File page on Wikimedia Commons. */
  source: string;
}

export const PHOTO_LICENCES = {
  "CC0 1.0": "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 2.5": "https://creativecommons.org/licenses/by/2.5/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 2.5": "https://creativecommons.org/licenses/by-sa/2.5/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
} as const;
export type PhotoLicence = keyof typeof PHOTO_LICENCES;

const commons = (file: string) => `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`;

export const COUNTRY_PHOTOS: Record<string, CountryPhoto> = {
  US: { alt: { fa: "پل گلدن گیت در سانفرانسیسکو", en: "Golden Gate Bridge in San Francisco" }, author: "Rich Niewiroski Jr.", licence: "CC BY 2.5", source: commons("GoldenGateBridge-001.jpg") },
  CA: { alt: { fa: "دریاچهٔ لوئیز در کوه‌های راکی کانادا", en: "Lake Louise in the Canadian Rockies" }, author: "Chensiyuan", licence: "CC BY-SA 4.0", source: commons("1_lake_louise_pano_2019.jpg") },
  GB: { alt: { fa: "پل تاور لندن پیش از طلوع آفتاب", en: "Tower Bridge in London before sunrise" }, author: "Aleem Yousaf", licence: "CC BY-SA 2.0", source: commons("HMS_Belfast_and_Tower_Bridge_before_sunrise.jpg") },
  IE: { alt: { fa: "صخره‌های موهر در ایرلند", en: "Cliffs of Moher in Ireland" }, author: "Berthold Werner", licence: "CC BY-SA 4.0", source: commons("Ireland_Cliffs_of_Moher_BW_2025-09-11_14-27-51.jpg") },
  DE: { alt: { fa: "کاخ نوی‌شوانشتاین در بایرن آلمان", en: "Neuschwanstein Castle in Bavaria, Germany" }, author: "Wilfredo Rodríguez (Wilfredor)", licence: "CC0 1.0", source: commons("Neuschwanstein_Castle_2024-02.jpg") },
  FR: { alt: { fa: "برج ایفل و رود سن در پاریس", en: "Eiffel Tower and the Seine in Paris" }, author: "Yann Caradec", licence: "CC BY-SA 2.0", source: commons("La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques,_Paris_août_2014_(2).jpg") },
  ES: { alt: { fa: "کاخ الحمرا در گرانادای اسپانیا", en: "The Alhambra in Granada, Spain" }, author: "Slaunger", licence: "CC BY-SA 3.0", source: commons("Alhambra_evening_panorama_Mirador_San_Nicolas_sRGB-1.jpg") },
  PT: { alt: { fa: "پل دوم لوئیس اول در پورتو، پرتغال", en: "Dom Luís I Bridge in Porto, Portugal" }, author: "Diego Delso", licence: "CC BY-SA 3.0", source: commons("Puente_Don_Luis_I,_Oporto,_Portugal,_2012-05-09,_DD_13.JPG") },
  NL: { alt: { fa: "آسیاب‌های بادی در آلبلاسرواردِ هلند", en: "Windmills in the Alblasserwaard, Netherlands" }, author: "bertknot", licence: "CC BY-SA 2.0", source: commons("Panorama_windmill_alblasserwaard_(2)_(15994801579).jpg") },
  IT: { alt: { fa: "کولوسئوم در رم", en: "The Colosseum in Rome" }, author: "Diliff", licence: "CC BY-SA 2.5", source: commons("Colosseum_in_Rome-April_2007-1-_copie_2B.jpg") },
  CH: { alt: { fa: "کوه ماترهورن و بازتاب آن در دریاچهٔ ریفل", en: "The Matterhorn reflected in the Riffelsee" }, author: "Dirk Beyer", licence: "CC BY-SA 3.0", source: commons("Matterhorn_Riffelsee_2005-06-11.jpg") },
  AU: { alt: { fa: "خانهٔ اپرای سیدنی", en: "Sydney Opera House" }, author: "-wuppertaler", licence: "CC BY 4.0", source: commons("AUS_Sydney,_Central_Business_District,_Sydney_Opera_House_001.jpg") },
  NZ: { alt: { fa: "دریاچهٔ کلیرواتر در کانتربری نیوزیلند", en: "Lake Clearwater in Canterbury, New Zealand" }, author: "Michal Klajban", licence: "CC BY-SA 4.0", source: commons("Lake_Clearwater,_Canterbury,_New_Zealand_02.jpg") },
  AE: { alt: { fa: "قایق‌های چوبی در خور دبی هنگام غروب", en: "Wooden abras on Dubai Creek at sunset" }, author: "Phil6007", licence: "CC BY-SA 4.0", source: commons("Abras_in_Dubai_Creek!.jpg") },
  SA: { alt: { fa: "قصر الفرید در حِجر (مدائن صالح)، عربستان", en: "Qasr al-Farid in Hegra (Madain Salih), Saudi Arabia" }, author: "Richard Mortel", licence: "CC BY 2.0", source: commons("Qasr_al-Farid,_Hegra_(Madain_Salih),_1st_cent._CE,_Saudi_Arabia_(1).jpg") },
  QA: { alt: { fa: "بندر لنج‌ها در دوحه", en: "Dhow harbour in Doha" }, author: "Zairon", licence: "CC BY 4.0", source: commons("Doha_Dhow_Harbour_11.jpg") },
  SG: { alt: { fa: "آسمان‌خراش‌های سنگاپور در شب", en: "Singapore's business district at night" }, author: "Basile Morin", licence: "CC BY-SA 4.0", source: commons("Skyline_of_the_Central_Business_District_of_Singapore_with_Esplanade_Bridge.jpg") },
  JP: { alt: { fa: "کوه فوجی هنگام غروب", en: "Mount Fuji at sunset" }, author: "Romain Guy", licence: "CC0 1.0", source: commons("Mount_Fuji_at_sunset,_March_2025.jpg") },
  KR: { alt: { fa: "تالار تخت گونجئونگ‌جئون در کاخ گیونگ‌بوک سئول", en: "Geunjeongjeon, the throne hall of Gyeongbokgung Palace in Seoul" }, author: "Mario Sánchez Prada", licence: "CC BY-SA 2.0", source: commons("2012-05-11_Geunjeongjeon.jpg") },
};

export const countryPhoto = (iso: string): CountryPhoto | undefined => COUNTRY_PHOTOS[iso.toUpperCase()];
export const countryPhotoUrl = (iso: string, small = false) => `/images/countries/${iso.toLowerCase()}${small ? "-sm" : ""}.webp`;
