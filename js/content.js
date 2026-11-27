'use strict';
/* =========================================================
   MNEMONIKA — qo'shimcha kontent: yangi rejimlar, darslar,
   bilim to'plamlari, ingliz so'zlari, faktlar, sarguzasht
   ========================================================= */

// ---------- Yangi rejimlar ----------
Object.assign(MODES, {
  english: { name: 'Chet tili so\'zlari', icon: '🌐', color: '#2563eb', code: 'E', desc: 'Inglizcha so\'zlarni "kalit so\'z" usulida tez yodlang', lesson: 'keyword' },
  packs: { name: 'Bilim to\'plamlari', icon: '🎓', color: '#0d9488', code: 'B', desc: 'Viloyatlar, poytaxtlar, elementlar, Pi soni — foydali bilimlar', lesson: 'chunking' },
  match: { name: 'Juft kartalar', icon: '🃏', color: '#a855f7', code: 'J', desc: 'Kartalar joyini eslab, juftlarini toping', lesson: 'vivid' },
});

// ---------- Ingliz so'zlari: kalit so'z (ovozdosh) usuli ----------
// k – inglizcha, say – talaffuz, v – tarjima, hint – ovozdosh bog'lanish
const ENGLISH = [
  ['cat', 'ket', 'mushuk', '🐱', 'KET — mushuk dumini silkitib uydan KETib qoldi!'],
  ['dog', 'dog', 'it', '🐶', 'DOG — itning oppoq terisida katta qora DOG\' bor.'],
  ['book', 'buk', 'kitob', '📕', 'BUK — og\'ir kitob stolni BUKib yubordi.'],
  ['milk', 'milk', 'sut', '🥛', 'MILK — sut shunchalik qimmatki, MULK kabi qo\'riqlanadi.'],
  ['door', 'do:', 'eshik', '🚪', 'DO — eshik og\'riyapti, unga DOri surtishyapti.'],
  ['bag', 'beg', 'sumka', '👜', 'BEG — sumkani BEK ko\'tarib, saroyga olib ketyapti.'],
  ['pen', 'pen', 'ruchka', '🖊️', 'PEN — ruchka PENaldan sakrab chiqib, raqs tushdi.'],
  ['key', 'ki:', 'kalit', '🔑', 'KI — ulkan KIt og\'zida oltin kalit tishlab olgan.'],
  ['bird', 'bö:d', 'qush', '🐦', 'BÖD — qush bir BURDa nonni cho\'qib ketdi.'],
  ['horse', 'ho:s', 'ot', '🐴', 'HOS — ot HOSil dalasida bug\'doy yeb chopyapti.'],
  ['money', 'mani', 'pul', '💵', 'MANI — "Bu pul MENIki!" deb hamma baqiryapti.'],
  ['hand', 'hend', 'qo\'l', '✋', 'HEND — qo\'lingizda katta HANDalak (qovun) ushlab turibsiz.'],
  ['eye', 'ay', 'ko\'z', '👁️', 'AY — ko\'zingizda to\'lin OY aks etib turibdi.'],
  ['bed', 'bed', 'karavot', '🛏️', 'BED — karavotda BEDana uxlab, xurrak otyapti.'],
  ['cow', 'kau', 'sigir', '🐮', 'KAU — sigir KAUchuk chaynab, pufak shishiryapti.'],
  ['ship', 'ship', 'kema', '🚢', 'SHIP — kema ulkan SHIPpak shaklida suzib ketyapti.'],
  ['bee', 'bi:', 'ari', '🐝', 'BI — ari "BIzzz!" deb qulog\'ingiz yonida uchyapti.'],
  ['teacher', 'ti:cher', 'o\'qituvchi', '👩‍🏫', 'TICH — o\'qituvchining TISHi doskaga yozyapti.'],
  ['nose', 'nouz', 'burun', '👃', 'NOUZ — burunga NOZik atirgul yopishib qolgan.'],
  ['moon', 'mu:n', 'oy', '🌙', 'MUN — oy MUNgli qarab, ko\'z yosh to\'kyapti.'],
  ['sun', 'san', 'quyosh', '☀️', 'SAN — "Quyosh, SAN juda issiqSAN!" deb qichqirdingiz.'],
  ['car', 'ka:', 'mashina', '🚗', 'KA — KAttakon mashina uyingiz ustidan sakradi.'],
  ['chair', 'chea', 'stul', '🪑', 'CHEA — stul xonaning CHEtida yolg\'iz yig\'layapti.'],
  ['snow', 'snou', 'qor', '❄️', 'SNOU — qor odam SNOUbordda tog\'dan uchib tushyapti.'],
  ['pear', 'pea', 'nok', '🍐', 'PEA — nok PECHkada pishib, hidi taraldi.'],
  ['fish', 'fish', 'baliq', '🐟', 'FISH — baliq FISHillab, ilondek vishillayapti.'],
].map(([k, say, v, e, hint]) => ({ k, say, v, e, hint }));

// ---------- Bilim to'plamlari ----------
const PI_DIGITS = '14159265358979323846264338327950288419716939937510';
const PACKS = [
  { id: 'viloyat', icon: '🗺️', title: 'Viloyat markazlari', desc: 'O\'zbekiston: viloyat → markaz', q: 'Markazi qaysi shahar?', items: [
    ['Xorazm', 'Urganch', '🍈', 'Xorazm qovunlari URib, URGANCH ko\'chalariga yumalab ketdi.'],
    ['Qashqadaryo', 'Qarshi', '🧭', 'Qashqadaryo bo\'yida hamma bir-biriga QARSHI turib bahslashyapti.'],
    ['Sirdaryo', 'Guliston', '🌷', 'Sirdaryo suvidan minglab GUL o\'sib chiqib, GULISTON bo\'ldi.'],
    ['Surxondaryo', 'Termiz', '🌡️', 'Surxon (qizil) daryo shunchalik issiqki, TERMometr portladi — TERMIZ!'],
    ['Qoraqalpog\'iston', 'Nukus', '🎩', 'Qora qalpoqli odam NUqtadek kichik KUShni ushlab oldi — NUKUS.'],
    ['Toshkent viloyati', 'Nurafshon', '✨', 'Toshkent tog\'laridan NUR AFSHON bo\'lib (sochilib) tushyapti.'],
    ['Andijon', 'Andijon', '🪞', 'Andijon ko\'zguga qaradi — markazi ham o\'zi: Andijon!'],
    ['Navoiy', 'Navoiy', '📜', 'Alisher Navoiy she\'ri — viloyat ham, markaz ham Navoiy.'],
    ['Jizzax', 'Jizzax', '🔥', 'Jizzax issig\'ida "JIZZ" etib yondi — markaz ham Jizzax.'],
    ['Samarqand', 'Samarqand', '🕌', 'Registon gumbazlari — viloyat ham, markaz ham Samarqand.'],
    ['Buxoro', 'Buxoro', '🏰', 'Ark qal\'asi — Buxoro viloyatining markazi ham Buxoro.'],
    ['Namangan', 'Namangan', '🌹', 'Gullar shahri — Namangan viloyatining markazi Namangan.'],
    ['Farg\'ona', 'Farg\'ona', '🏞️', 'Vodiy marvaridi — Farg\'ona viloyatining markazi Farg\'ona.'],
  ] },
  { id: 'poytaxt', icon: '🌍', title: 'Davlatlar poytaxtlari', desc: 'Davlat → poytaxt', q: 'Poytaxti qaysi?', items: [
    ['Yaponiya', 'Tokio', '🗾', 'Yapon samuray TO\'KIb yuborgan choy — TOKIO.'],
    ['Fransiya', 'Parij', '🗼', 'Eyfel minorasi tepasida PARI (pari qiz) uchib yuribdi — PARIJ.'],
    ['Misr', 'Qohira', '🐫', 'Piramida oldida tuya QOHIRona kulmoqda — QOHIRA.'],
    ['Turkiya', 'Anqara', '🦅', 'Turk burguti ANQAyib (hayron bo\'lib) qarab turibdi — ANQARA.'],
    ['Avstraliya', 'Kanberra', '🦘', 'Kenguru KAN (qon)dek qizil BERRA (rezavor) yeyapti — KANBERRA.'],
    ['Kanada', 'Ottava', '🍁', 'Zarang bargi ustida OT TAVAkkal qilib sakrayapti — OTTAVA.'],
    ['Qozog\'iston', 'Astana', '🏙️', 'Dashtda ASTA-ASTA (sekin) shahar o\'sib chiqdi — ASTANA.'],
    ['Germaniya', 'Berlin', '🍺', 'Nemis BERLIN kitobini BERib yubordi — BERLIN.'],
    ['Italiya', 'Rim', '🍕', 'Pitsa ustida Rim gladiatori jang qilyapti — RIM.'],
    ['Xitoy', 'Pekin', '🐼', 'Panda PECHKA yonida isinyapti — PEKIN.'],
    ['Janubiy Koreya', 'Seul', '📱', 'Koreys telefoni "SEUL!" deb jiringlayapti — SEUL.'],
    ['Ispaniya', 'Madrid', '💃', 'Ispan raqqosa MADORi qurib, DRIDillab qoldi — MADRID.'],
    ['Hindiston', 'Nyu-Dehli', '🐘', 'Fil yangi (NYU) DEHLIZ (dahliz)ga kirdi — NYU-DEHLI.'],
    ['Braziliya', 'Braziliya', '⚽', 'Futbol to\'pi aylanib, o\'ziga qaytdi — poytaxt ham BRAZILIYA.'],
  ] },
  { id: 'element', icon: '⚗️', title: 'Kimyoviy elementlar 1–10', desc: 'Tartib raqami → element', q: 'Qaysi element?', items: [
    ['1 · H', 'Vodorod', '🎈', '1-joy (eshik): eshikka VODOROD shari bog\'langan — eng yengil, osmonga tortyapti.'],
    ['2 · He', 'Geliy', '🎤', '2-joy: shar havosini yutgan odam GELIYdan ingichka ovozda qo\'shiq aytyapti.'],
    ['3 · Li', 'Litiy', '🔋', '3-joy: LITIY batareyasi telefoningizda qizib ketdi.'],
    ['4 · Be', 'Berilliy', '💚', '4-joy: zumrad tosh (BERILL) yashil nur sochyapti.'],
    ['5 · B', 'Bor', '🧴', '5-joy: "BORmi?" — deb so\'raysiz, javob: BOR!'],
    ['6 · C', 'Uglerod', '✏️', '6-joy: qalam grafiti — UGLEROD; ko\'mir (ugol) ham shu.'],
    ['7 · N', 'Azot', '🧊', '7-joy: suyuq AZOT bug\'lanib, hamma narsa muzlab qoldi.'],
    ['8 · O', 'Kislorod', '🫁', '8-joy: chuqur nafas oling — KISLOROD o\'pkangizni to\'ldirdi.'],
    ['9 · F', 'Ftor', '🦷', '9-joy: FTORli tish pastasi tishlaringizni yaltiratdi.'],
    ['10 · Ne', 'Neon', '💡', '10-joy: NEON reklama "NEON!" deb pushti nur sochyapti.'],
  ] },
  { id: 'pi', icon: 'π', title: 'Pi marafoni', desc: '3,14159… — Major tizimi bilan', digits: true },
];

// ---------- "Bilasizmi?" — xotira haqida faktlar ----------
const FACTS = [
  { i: '🏛️', t: 'Joylar usulining tug\'ilishi', p: 'Rivoyatga ko\'ra, qadimgi yunon shoiri Simonid ziyofat zalidan chiqqanidan so\'ng zal qulab tushgan. U mehmonlarni qayerda o\'tirganini eslab, ularni tanib bergan. Shundan joylar usuli boshlangan.' },
  { i: '📉', t: 'Unutish egri chizig\'i', p: 'Hermann Ebbingauz 1885-yilda ma\'nosiz bo\'g\'inlarni yodlab, o\'z xotirasini tekshirgan. U yangi ma\'lumotning katta qismi dastlabki soatlar va kunlarda unutilishini ko\'rsatgan.' },
  { i: '🔢', t: '"7 ± 2" va bo\'laklash', p: 'Psixolog Jorj Miller 1956-yilda qisqa muddatli xotira taxminan 7 ± 2 ta elementni ushlashini yozgan. Keyingi tadqiqotlar bu son 4 ta bo\'lakka yaqinroq ekanini ko\'rsatadi. Shuning uchun telefon raqamlarini guruhlab yodlaymiz.' },
  { i: '🚕', t: 'London taksichilari', p: 'Londondagi minglab ko\'chalarni yodlagan taksi haydovchilarida gippokampning orqa qismi kattaroq ekani aniqlangan. Xotira mashqi miyani jismonan o\'zgartiradi.' },
  { i: '😴', t: 'Uyqu — xotira saqlovchisi', p: 'Uyqu paytida miya kun davomida o\'rganilganlarni qayta "ijro" etib, mustahkamlaydi. Imtihondan oldin uyqusiz qolish xotirani susaytiradi.' },
  { i: '🧪', t: 'Sinov effekti', p: 'O\'zini tekshirish (eslab ko\'rish) qayta o\'qishdan ancha samarali. Har safar eslaganingizda iz kuchayadi — bu o\'yin ham shu printsipda qurilgan.' },
  { i: '📅', t: 'Oraliq effekti', p: 'Bir kunda 10 marta takrorlashdan ko\'ra, 10 kunda 1 martadan takrorlash yaxshiroq natija beradi.' },
  { i: '🖼️', t: 'Rasm ustunligi effekti', p: 'Odamlar so\'zlardan ko\'ra rasmlarni ancha yaxshi eslaydi. Mnemonika aynan shuning uchun so\'zlarni obrazga aylantiradi.' },
  { i: '🦄', t: 'Fon Restorf effekti', p: 'Qatordagi boshqalaridan ajralib turadigan narsa yaxshiroq esda qoladi. G\'alati, kutilmagan obrazlar shuning uchun ishlaydi.' },
  { i: '❤️', t: 'His-tuyg\'u va xotira', p: 'Kuchli his-tuyg\'u bilan bog\'liq voqealar yaxshiroq eslanadi — bunda miyaning bodomsimon tanasi (amigdala) ishtirok etadi. Obrazga kulgi, qo\'rquv yoki hayrat qo\'shing!' },
  { i: '🤿', t: 'Kontekst xotirasi', p: '1975-yilgi tajribada g\'avvoslar suv ostida yodlagan so\'zlarni suv ostida, quruqlikda yodlaganlarini quruqlikda yaxshiroq eslagan. Joy va muhit — kuchli eslatma.' },
  { i: '🚪', t: 'Eshik effekti', p: 'Boshqa xonaga kirganda nima uchun kelganingizni unutasizmi? Tadqiqotlar eshikdan o\'tish xotirada "yangi sahna" ochishini ko\'rsatadi.' },
  { i: '✍️', t: 'Yaratish effekti', p: 'O\'zingiz o\'ylab topgan narsa tayyor berilganidan yaxshiroq eslanadi. Shuning uchun o\'yinda "o\'z obrazingiz"ni yozish tavsiya etiladi.' },
  { i: '🪞', t: 'O\'ziga bog\'lash effekti', p: 'Ma\'lumotni o\'zingizga bog\'lasangiz ("bu menga qanday tegishli?"), u yaxshiroq esda qoladi.' },
  { i: '🏃', t: 'Sport va xotira', p: 'Muntazam aerob mashqlar (yurish, yugurish) xotira uchun muhim bo\'lgan gippokamp faoliyatini qo\'llab-quvvatlashi tadqiqotlarda ko\'rsatilgan.' },
  { i: '🧠', t: '86 milliard neyron', p: 'Inson miyasida taxminan 86 milliard neyron bor. Har bir xotira — ular orasidagi bog\'lanishlar naqshi.' },
  { i: '🏆', t: 'Xotira chempionati', p: 'Jahon xotira chempionati 1991-yildan beri o\'tkaziladi. Qatnashchilar kartalar dastasi, raqamlar, ism-yuzlarni yodlashda bellashadi — deyarli hammasi joylar usulidan foydalanadi.' },
  { i: '🃏', t: 'Kartalar dastasi', p: 'Eng yaxshi mnemonistlar aralashtirilgan 52 talik kartalar dastasini 20 soniyadan kamroq vaqtda yodlay oladi. Ular har bir kartani obrazga aylantirib, saroy bo\'ylab joylaydi.' },
  { i: 'π', t: 'Pi soni ustalari', p: 'Ba\'zi odamlar Pi sonining o\'n minglab raqamini yod aytgan. Ular raqamlarni so\'z va hikoyalarga aylantiradi — siz ham Major tizimi bilan boshlashingiz mumkin.' },
  { i: '📖', t: 'Ibn Sino xotirasi', p: 'Rivoyatlarga ko\'ra, Abu Ali ibn Sino yoshligidayoq juda ko\'p kitoblarni yod olgan va kuchli xotirasi bilan mashhur bo\'lgan.' },
  { i: '🔭', t: 'Ulug\'bek yulduzlari', p: 'Mirzo Ulug\'bekning "Ziji Ko\'ragoniy" asarida mingdan ortiq yulduzning jadvali keltirilgan. Katta bilimlar tizimli tartib bilan saqlanadi.' },
  { i: '🎭', t: 'Mnemozina', p: '"Mnemonika" so\'zi qadimgi yunon xotira ma\'budasi Mnemozina nomi bilan bog\'liq.' },
  { i: '📵', t: 'Diqqat — xotira eshigi', p: 'Diqqat qilinmagan narsa xotiraga umuman yozilmaydi. Yodlayotganda telefonni chetga qo\'ying — bu eng oddiy "mnemonika".' },
  { i: '🗣️', t: 'Ovoz chiqarish effekti', p: 'Ovoz chiqarib aytilgan so\'zlar ichida o\'qilganlaridan yaxshiroq eslanadi. Yangi tanishning ismini baland takrorlang!' },
];

// ---------- Atamalar lug'ati ----------
const GLOSSARY = [
  ['Mnemonika', 'Ma\'lumotni yorqin obraz va bog\'lanishlar orqali eslab qolish usullari to\'plami.'],
  ['Lokus (joy)', 'Xotira saroyidagi bitta aniq joy: eshik, divan, deraza. Ko\'pligi — loki.'],
  ['Xotira saroyi', 'Tanish joydagi tartiblangan loklar zanjiri. Har lokusga bitta obraz qo\'yiladi.'],
  ['Obraz', 'Ma\'lumotning ko\'z oldiga keltirilgan yorqin, harakatli, hissiyotli tasviri.'],
  ['Zanjir (bog\'lanish)', 'Obrazlarni ketma-ket bir-biriga ta\'sir qildirib, hikoya qilish usuli.'],
  ['Major tizimi', 'Raqamlarni undosh tovushlarga, so\'ng so\'zlarga aylantirish tizimi.'],
  ['PAO', 'Shaxs–Harakat–Obyekt tizimi: har 2 xonali son uchun odam, harakat va narsa tayinlanadi.'],
  ['Kalit so\'z usuli', 'Chet so\'zni ona tilidagi ovozdosh so\'zga bog\'lab, tarjima bilan sahna yasash.'],
  ['Bo\'laklash (chunking)', 'Ko\'p elementni kam sonli ma\'noli guruhlarga birlashtirish: 998901234567 → 998 90 123 45 67.'],
  ['Oraliqli takrorlash', 'Ortib boruvchi oraliqlar bilan takrorlash: 10 daqiqa, 1 kun, 3 kun, 1 hafta...'],
  ['Gippokamp', 'Yangi xotiralarni shakllantirishda muhim rol o\'ynaydigan miya qismi.'],
  ['Kodlash', 'Ma\'lumotni xotiraga yozish bosqichi. Mnemonika aynan shu bosqichni kuchaytiradi.'],
];

// ---------- Yangi darslar ----------
LESSONS.push(
  { id: 'keyword', icon: '🌐', title: 'Chet tili: kalit so\'z usuli', time: '4 daq', mode: 'english',
    intro: 'Chet tili so\'zlarini 2–3 barobar tez yodlash usuli. 1975-yilda psixologlar Atkinson va Raugh tadqiqotida sinab ko\'rilgan.',
    sections: [
      { h: 'Uch qadam', steps: ['Chet so\'zni ovoz chiqarib ayting va unga <b>ovozdosh</b> o\'zbekcha so\'z toping: <i>bed</i> → <b>BEDana</b>.', 'Ovozdosh so\'z va <b>tarjimani</b> bitta g\'alati sahnaga birlashtiring: karavotda bedana uxlayapti.', 'Sahnani 3 soniya tasavvur qiling va so\'zni 2–3 marta ishlating.'] },
      { h: 'Misollar', ex: 'dog [dog] — it → itning terisida katta qora DOG\'.\nship [ship] — kema → kema ulkan SHIPpak shaklida suzmoqda.\ncow [kau] — sigir → sigir KAUchuk chaynab pufak shishiryapti.' },
      { h: 'Muhim', p: 'Ovozdosh so\'z to\'liq mos bo\'lishi shart emas — bitta bo\'g\'in yetarli. Keyinchalik so\'z tez-tez ishlatilgani sari obraz o\'zi kerak bo\'lmay qoladi.' },
    ],
    quiz: { q: 'Inglizcha "bee" [bi:] — ari. Qaysi bog\'lanish kalit so\'z usuliga mos?', opts: ['Ari "BIzzz!" deb qulog\'im yonida uchyapti', 'Bee so\'zini 50 marta yozish', 'Lug\'atni boshidan oxirigacha o\'qish'], a: 0, why: 'Ovozdosh "biz" + ari obrazi bitta sahnada.' } },
  { id: 'chunking', icon: '🧩', title: 'Bo\'laklash va bilim to\'plamlari', time: '3 daq', mode: 'packs',
    intro: 'Qisqa muddatli xotira kichik — taxminan 4 ta bo\'lak. Bo\'laklash ko\'p narsani oz joyga sig\'diradi.',
    sections: [
      { h: 'Bo\'laklash nima?', p: '<b>998901234567</b> — 12 ta raqamni eslash qiyin. <b>998 · 90 · 123 · 45 · 67</b> — 5 ta bo\'lakni eslash oson. Harflar ham shunday: <b>F B I K G B U S A</b> → <b>FBI · KGB · USA</b>.' },
      { h: 'Bilimni qanday yodlash kerak?', steps: ['Ro\'yxatni mantiqiy guruhlarga bo\'ling (masalan, viloyatlar: nomi markaziga mos va mos emas).', 'Faqat qiyin juftliklarga obraz yasang: Surxondaryo → <b>Termiz</b> = issiqdan portlagan TERMometr.', 'Tartib muhim bo\'lsa (elementlar, sayyoralar), saroy joylariga qo\'ying.', 'Oraliqli takrorlash bilan mustahkamlang.'] },
      { h: 'Misol', ex: 'Kimyoviy elementlar: 1-joy eshik — vodorod shari; 2-joy — geliy yutib ingichka ovozda kuylayotgan odam; 3-joy — qizib ketgan litiy batareya...' },
    ],
    quiz: { q: 'Bo\'laklash nimaga yordam beradi?', opts: ['Ko\'p elementni kam sonli guruhga birlashtirishga', 'Ma\'lumotni tezroq unutishga', 'Faqat she\'r yodlashga'], a: 0, why: 'Xotira bo\'laklar sonini sanaydi, ichidagi elementlarni emas.' } },
  { id: 'science', icon: '🧬', title: 'Xotira qanday ishlaydi?', time: '4 daq', mode: null,
    intro: 'Xotiraning ishlash tartibini bilsangiz, uni boshqarish osonlashadi.',
    sections: [
      { h: 'Uch bosqich', steps: ['<b>Kodlash</b> — ma\'lumot xotiraga yoziladi. Diqqat va obraz shu yerda hal qiluvchi.', '<b>Saqlash</b> — izlar mustahkamlanadi. Uyqu va takrorlash bunga yordam beradi.', '<b>Eslash</b> — iz qayta topiladi. Har eslash izni kuchaytiradi (sinov effekti).'] },
      { h: 'Xotira turlari', list: ['⚡ <b>Ishchi xotira</b> — hozir "qo\'lingizda" ushlab turgan narsalar, taxminan 4 ta bo\'lak.', '📚 <b>Uzoq muddatli xotira</b> — hajmi amalda cheklanmagan, lekin unga "yo\'l" kerak.', '🚲 <b>Protsedural xotira</b> — velosiped haydash kabi ko\'nikmalar.', '🗓️ <b>Epizodik xotira</b> — voqealar: qayerda, qachon, kim bilan. Joylar usuli aynan shu xotiradan foydalanadi!'] },
      { h: 'Nega mnemonika ishlaydi?', p: 'Miya millionlab yillar davomida <b>joylarni</b> (oziq-ovqat qayerda) va <b>yorqin hodisalarni</b> (xavf, quvonch) eslashga moslashgan. Quruq so\'zlar va raqamlar esa yangi narsa. Mnemonika mavhum ma\'lumotni miya yaxshi ko\'radigan shaklga — joy va obrazga aylantiradi.' },
    ],
    quiz: { q: 'Joylar usuli asosan qaysi xotira turidan foydalanadi?', opts: ['Epizodik va fazoviy xotira', 'Faqat mushak xotirasi', 'Hech qaysi'], a: 0, why: 'Miya joy va voqealarni eslashda juda kuchli.' } },
  { id: 'pao', icon: '🎭', title: 'PAO tizimi (ilg\'or daraja)', time: '4 daq', mode: 'major',
    intro: 'Xotira chempionlarining sirli quroli: uch juft raqamni bitta sahnaga sig\'dirish.',
    sections: [
      { h: 'Shaxs – Harakat – Obyekt', p: 'Har 00–99 son uchun bir <b>shaxs</b> (P), uning <b>harakati</b> (A) va <b>buyumi</b> (O) tayinlanadi. Masalan: 07 — Jeyms Bond, otmoqda, to\'pponcha; 23 — Maykl Jordan, to\'p urmoqda, to\'p.' },
      { h: 'Qanday ishlatiladi?', steps: ['6 xonali sonni 3 juftga bo\'ling: 07 · 23 · 51.', '1-juftdan <b>shaxs</b>, 2-juftdan <b>harakat</b>, 3-juftdan <b>obyekt</b> oling.', 'Bitta sahna: "Jeyms Bond to\'p urmoqda ... 51-obyekt bilan".', 'Sahnani saroyning bitta joyiga qo\'ying — bitta joyda 6 ta raqam!'] },
      { h: 'Qayerdan boshlash?', p: 'Avval Major tizimini puxta o\'rganing (bu o\'yindagi Major rejimi). So\'ng 00–99 uchun o\'zingizga tanish odamlar ro\'yxatini tuzing. Bu bir necha hafta oladi, lekin uzun raqamlarni yodlashni tubdan o\'zgartiradi.' },
    ],
    quiz: { q: 'PAO tizimida bitta sahna nechta raqamni saqlaydi?', opts: ['6 ta', '1 ta', '2 ta'], a: 0, why: '3 juft × 2 raqam = 6 ta raqam.' } },
  { id: 'habits', icon: '🌱', title: 'Kuchli xotira odatlari', time: '2 daq', mode: null,
    intro: 'Mnemonika — dvigatel, odatlar — yoqilg\'i. Mana ilm tasdiqlagan oddiy odatlar:',
    sections: [
      { h: 'Har kuni', list: ['😴 <b>7–9 soat uyqu</b> — xotira kechasi mustahkamlanadi.', '🏃 <b>Harakat</b> — kuniga 20–30 daqiqa yurish ham foydali.', '💧 <b>Suv</b> — chanqoqlik diqqatni pasaytiradi.', '📵 <b>Bir vaqtda bitta ish</b> — chalg\'ish kodlashni buzadi.', '🧪 <b>O\'zingizni sinang</b> — qayta o\'qish o\'rniga eslab ko\'ring.', '🗣️ <b>Boshqaga tushuntiring</b> — o\'rgatish eng yaxshi takrorlash.'] },
      { h: 'Haftalik reja', ex: 'Du, Chor, Ju — yangi narsa yodlash (saroy, so\'zlar).\nSe, Pa — kechikkan eslash va xatolar mashqi.\nShanba — sarguzasht bosqichlari.\nYakshanba — dam olish va kitob.' },
    ],
    quiz: { q: 'Imtihon oldidan eng yaxshi tanlov qaysi?', opts: ['Yaxshi uxlash va o\'zini sinash', 'Tun bo\'yi uxlamay qayta o\'qish', 'Telefon bilan birga dars qilish'], a: 0, why: 'Uyqu mustahkamlaydi, sinash izni kuchaytiradi.' } },
);

// ---------- Sarguzasht xaritasi ----------
// har bosqich: rejim, qiyinlik va qo'shimcha sozlamalar
const CHAPTERS = [
  { id: 1, icon: '🌄', name: 'Obrazlar vodiysi', color: '#8b5cf6', story: 'Sayohat boshlanadi! Donish boyo\'g\'li sizga yorqin obraz yasashni o\'rgatadi.' },
  { id: 2, icon: '🏛️', name: 'Saroy shahri', color: '#0ea5e9', story: 'Shahar saroylari sizni kutmoqda. Har bir xona — bitta xotira.' },
  { id: 3, icon: '⛰️', name: 'Raqamlar tog\'i', color: '#f59e0b', story: 'Raqamlar quruq tosh kabi. Ularni obrazga aylantirib, cho\'qqiga chiqing!' },
  { id: 4, icon: '🛍️', name: 'Ismlar bozori', color: '#ec4899', story: 'Bozorda yuzlab odam va chet ellik savdogarlar. Ismlarni va so\'zlarni eslang!' },
  { id: 5, icon: '📚', name: 'Bilimlar kutubxonasi', color: '#10b981', story: 'Qadimiy kutubxona: viloyatlar, poytaxtlar, elementlar va Pi soni.' },
  { id: 6, icon: '🏆', name: 'Chempionlar cho\'qqisi', color: '#ef4444', story: 'Oxirgi sinov. Bu yerdan faqat haqiqiy mnemonistlar o\'tadi!' },
];
const LEVELS = [
  // 1-bob
  { ch: 1, t: 'Birinchi xona', mode: 'palace', diff: 1, o: { count: 3 } },
  { ch: 1, t: 'Ikki so\'z — bitta sahna', mode: 'story', diff: 1, o: { count: 4 } },
  { ch: 1, t: 'Kartalar o\'yini', mode: 'match', diff: 1, o: { pairs: 6 } },
  { ch: 1, t: 'Uydagi besh joy', mode: 'palace', diff: 1, o: { count: 5 } },
  { ch: 1, t: 'Olti halqali zanjir', mode: 'story', diff: 1, o: { count: 6 } },
  { ch: 1, t: 'Vodiy qo\'riqchisi', mode: 'story', diff: 2, o: { count: 8 }, boss: true },
  // 2-bob
  { ch: 2, t: 'Olti xonali saroy', mode: 'palace', diff: 2, o: { count: 6 } },
  { ch: 2, t: 'Tong she\'ri', mode: 'text', diff: 1, o: { textId: 'tong' } },
  { ch: 2, t: 'Sakkiz juft', mode: 'match', diff: 2, o: { pairs: 8 } },
  { ch: 2, t: 'Yetti sir', mode: 'palace', diff: 2, o: { count: 7 } },
  { ch: 2, t: 'Palov retsepti', mode: 'text', diff: 2, o: { textId: 'palov' } },
  { ch: 2, t: 'Shoh saroyi', mode: 'palace', diff: 3, o: { count: 10 }, boss: true },
  // 3-bob
  { ch: 3, t: 'Tuxum va sham', mode: 'numbers', diff: 1, o: { count: 4 } },
  { ch: 3, t: 'Olti raqam', mode: 'numbers', diff: 1, o: { count: 6 } },
  { ch: 3, t: 'Undoshlar sirri', mode: 'major', diff: 1, o: { sub: 'quiz' } },
  { ch: 3, t: 'Sakkiz raqam', mode: 'numbers', diff: 2, o: { count: 8 } },
  { ch: 3, t: 'Birinchi telefon', mode: 'major', diff: 1, o: { sub: 'phone' } },
  { ch: 3, t: 'Tog\' cho\'qqisi', mode: 'numbers', diff: 3, o: { count: 12 }, boss: true },
  // 4-bob
  { ch: 4, t: 'Uch tanish', mode: 'names', diff: 1, o: { count: 3 } },
  { ch: 4, t: 'Ingliz savdogari', mode: 'english', diff: 1, o: { count: 5 } },
  { ch: 4, t: 'Besh yuz', mode: 'names', diff: 2, o: { count: 5 } },
  { ch: 4, t: 'Sakkiz so\'z', mode: 'english', diff: 2, o: { count: 8 } },
  { ch: 4, t: 'Bozor kuni', mode: 'names', diff: 2, o: { count: 6 } },
  { ch: 4, t: 'Bozor boshlig\'i', mode: 'names', diff: 3, o: { count: 8 }, boss: true },
  // 5-bob
  { ch: 5, t: 'Viloyat markazlari', mode: 'packs', diff: 1, o: { pack: 'viloyat' } },
  { ch: 5, t: 'Bilim maqollari', mode: 'text', diff: 2, o: { textId: 'bilim' } },
  { ch: 5, t: 'Elementlar', mode: 'packs', diff: 2, o: { pack: 'element' } },
  { ch: 5, t: 'Poytaxtlar', mode: 'packs', diff: 2, o: { pack: 'poytaxt' } },
  { ch: 5, t: 'Pi: 20 raqam', mode: 'packs', diff: 2, o: { pack: 'pi' } },
  { ch: 5, t: 'Kutubxonachi', mode: 'text', diff: 3, o: { textId: 'sayyora' }, boss: true },
  // 6-bob
  { ch: 6, t: 'Chaqmoq', mode: 'speed', diff: 1, o: {} },
  { ch: 6, t: 'O\'n juft', mode: 'match', diff: 3, o: { pairs: 10 } },
  { ch: 6, t: 'O\'n ikki halqa', mode: 'story', diff: 3, o: { count: 12 } },
  { ch: 6, t: 'Uzun raqam', mode: 'major', diff: 3, o: { sub: 'phone' } },
  { ch: 6, t: 'Chaqmoq bo\'roni', mode: 'speed', diff: 3, o: {} },
  { ch: 6, t: 'Chempion', mode: 'palace', diff: 3, o: { count: 10 }, boss: true, final: true },
].map((l, i) => ({ ...l, id: i + 1, n: i - (l.ch - 1) * 6 + 1 }));

// Maskot iboralari
const MASCOT = {
  hello: ['Salom! Men Donishman 🦉 Bugun xotirangizni charxlaymizmi?', 'Qaytganingizdan xursandman! Seriyani davom ettiramiz.', 'Bugungi maqsad: bitta yangi bosqich va bitta kechikkan eslash!'],
  win: ['Ajoyib! Obrazlaringiz chaqmoqdek ishladi ⚡', 'Mana bu xotira! Men ham hayratdaman 🦉', 'Mukammal! Endi buni do\'stlaringizga ko\'rsating!'],
  good: ['Yaxshi natija! Xato qilgan joylarga yorqinroq obraz qo\'ying.', 'Zo\'r! Yana bir urinish — va 3 yulduz sizniki.'],
  low: ['Hechqisi yo\'q! Har bir xato — keyingi safar uchun xarita.', 'Obrazni KATTAroq va G\'ALATIroq qiling — natija oshadi!', 'Sekinroq bo\'ling: har bir obrazni 3 soniya "ko\'ring".'],
};
