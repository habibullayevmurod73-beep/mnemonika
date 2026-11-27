'use strict';
/* =========================================================
   MNEMONIKA — ma'lumotlar: so'zlar, saroylar, ismlar, darslar
   ========================================================= */

// Tasavvur qilish oson bo'lgan aniq narsalar (so'z + emoji)
const WORDS = [
  ['olma','🍎'],['nok','🍐'],['uzum','🍇'],['tarvuz','🍉'],['qovun','🍈'],['limon','🍋'],['banan','🍌'],
  ['shaftoli','🍑'],['gilos','🍒'],['qulupnay','🍓'],['ananas','🍍'],['kokos','🥥'],['sabzi','🥕'],
  ['makkajo\'xori','🌽'],['bodring','🥒'],['pomidor','🍅'],['kartoshka','🥔'],['qo\'ziqorin','🍄'],
  ['non','🍞'],['pishloq','🧀'],['tuxum','🥚'],['asal','🍯'],['sut','🥛'],['choy','🍵'],['tort','🎂'],
  ['muzqaymoq','🍦'],['shokolad','🍫'],['konfet','🍬'],['pitsa','🍕'],['chuchvara','🥟'],['sho\'rva','🍲'],
  ['mushuk','🐱'],['it','🐶'],['ot','🐴'],['sigir','🐮'],['quyon','🐰'],['sher','🦁'],['yo\'lbars','🐯'],
  ['fil','🐘'],['maymun','🐒'],['tuya','🐫'],['ilon','🐍'],['baliq','🐟'],['delfin','🐬'],['kit','🐋'],
  ['akula','🦈'],['toshbaqa','🐢'],['timsoh','🐊'],['pingvin','🐧'],['burgut','🦅'],['boyqush','🦉'],
  ['xo\'roz','🐓'],['o\'rdak','🦆'],['qurbaqa','🐸'],['ari','🐝'],['kapalak','🦋'],['chumoli','🐜'],
  ['o\'rgimchak','🕷️'],['ayiq','🐻'],['tulki','🦊'],['bo\'ri','🐺'],['zebra','🦓'],['jirafa','🦒'],['kenguru','🦘'],
  ['soat','⏰'],['kalit','🔑'],['qaychi','✂️'],['qalam','✏️'],['kitob','📕'],['telefon','📱'],['kompyuter','💻'],
  ['chiroq','💡'],['sham','🕯️'],['bolg\'a','🔨'],['bolta','🪓'],['zanjir','⛓️'],['qo\'ng\'iroq','🔔'],
  ['nog\'ora','🥁'],['gitara','🎸'],['skripka','🎻'],['karnay','🎺'],['mikrofon','🎤'],['kamera','📷'],
  ['shar','🎈'],['sovg\'a','🎁'],['toj','👑'],['qilich','🗡️'],['qalqon','🛡️'],['tanga','🪙'],['olmos','💎'],
  ['magnit','🧲'],['lupa','🔍'],['soyabon','☂️'],['ko\'zoynak','👓'],['shapka','🧢'],['etik','👢'],
  ['ko\'ylak','👕'],['galstuk','👔'],['sumka','👜'],['uzuk','💍'],['sharf','🧣'],['qo\'lqop','🧤'],['paypoq','🧦'],
  ['raketa','🚀'],['samolyot','✈️'],['poyezd','🚂'],['avtobus','🚌'],['velosiped','🚲'],['mashina','🚗'],
  ['kema','🚢'],['qayiq','⛵'],['vertolyot','🚁'],['traktor','🚜'],['quyosh','☀️'],['oy','🌙'],['yulduz','⭐'],
  ['bulut','☁️'],['kamalak','🌈'],['chaqmoq','⚡'],['qor','❄️'],['olov','🔥'],['vulqon','🌋'],['daraxt','🌳'],
  ['atirgul','🌹'],['kaktus','🌵'],['tog\'','⛰️'],['robot','🤖'],['arvoh','👻'],['kubok','🏆'],['medal','🏅'],
  ['dori','💊'],['supurgi','🧹'],['sovun','🧼'],['stul','🪑'],['vanna','🛁'],['qoshiq','🥄'],['pichoq','🔪'],
  ['choynak','🫖'],['konvert','✉️'],['xarita','🗺️'],['globus','🌍'],['kompas','🧭'],['langar','⚓'],
  ['chodir','⛺'],['qal\'a','🏰'],['ko\'prik','🌉'],['svetofor','🚦'],['piyoz','🧅'],['tish cho\'tkasi','🪥'],
].map(([w, e]) => ({ w, e }));

// Major tizimi uchun qo'shimcha qisqa so'zlar
const MAJOR_EXTRA = [
  ['iz','👣'],['ota','👨'],['ona','👩'],['yem','🌾'],['yo\'l','🛣️'],['osh','🍛'],['uka','👦'],['ov','🏹'],['ip','🧵'],
  ['suv','💧'],['tosh','🪨'],['tuz','🧂'],['tun','🌃'],['tom','🏠'],['dala','🌻'],['tok','🔌'],['to\'p','⚽'],
  ['muz','🧊'],['mol','🐄'],['mix','🔩'],['rasm','🖼️'],['arra','🪚'],['ruchka','🖊️'],['lab','👄'],['lola','🌷'],
  ['jo\'ja','🐥'],['kosa','🥣'],['kun','🌞'],['qop','🎒'],['vaza','🏺'],['pul','💵'],['bola','👶'],['bobo','👴'],
  ['bog\'','🏡'],['daftar','📓'],['rang','🎨'],['kino','🎬'],['nay','🪈'],['sichqon','🐭'],['qush','🐦'],
  ['soz','🪕'],['zina','🪜'],['sir','🤫'],['soch','💇'],['supa','🛋️'],['dud','💨'],['daf','🪘'],['nayza','🔱'],
  ['nota','🎵'],['nom','🏷️'],['nur','✨'],['nil','🏞️'],['nish','📌'],['navo','🎶'],['mato','🧶'],['mina','💣'],
  ['mumiyo','🧟'],['amir','🤴'],['mosh','🫘'],['mayka','🎽'],['moviy','💙'],['ra\'no','🌼'],['rim','🏛️'],['rul','🛞'],
  ['reja','📝'],['ark','🏯'],['arpa','🌾'],['lak','💅'],['jodu','🪄'],['shina','🛞'],['jala','🌧️'],['chek','🧾'],
  ['chap','⬅️'],['kafe','☕'],['foto','📸'],['fen','💨'],['fara','🔦'],['bota','🐪'],['bino','🏢'],['puma','🐆'],
  ['bosh','🗣️'],['vafo','🤝'],['lazer','🔦'],['bomba','💥'],['fikr','💭'],
].map(([w, e]) => ({ w, e }));

// Raqam-shakl tizimi (0–9)
const SHAPES = [
  { d: 0, w: 'tuxum', e: '🥚', why: 'Dumaloq — xuddi 0 kabi' },
  { d: 1, w: 'sham', e: '🕯️', why: 'Tik va ingichka — 1 kabi' },
  { d: 2, w: 'oqqush', e: '🦢', why: 'Egilgan bo\'yni — 2 shakli' },
  { d: 3, w: 'tuya', e: '🐫', why: 'Ikki o\'rkachi — yonboshlagan 3' },
  { d: 4, w: 'yelkan', e: '⛵', why: 'Uchburchak yelkan — 4 shakli' },
  { d: 5, w: 'qarmoq', e: '🎣', why: 'Ilmoqli tag qismi — 5 kabi' },
  { d: 6, w: 'fil', e: '🐘', why: 'Xartumi buralgan — 6 kabi' },
  { d: 7, w: 'bumerang', e: '🪃', why: 'Burchakli shakl — 7' },
  { d: 8, w: 'qumsoat', e: '⏳', why: 'Ikki halqa — 8' },
  { d: 9, w: 'shar', e: '🎈', why: 'Ipli shar — 9 kabi' },
];

// Major tizimi: raqam → undosh
const MAJOR_TABLE = [
  { d: 0, l: 'S, Z', hint: 'Sifr — "S" bilan boshlanadi; Z ham shunday shivillaydi' },
  { d: 1, l: 'T, D', hint: 'T harfida bitta tik chiziq bor' },
  { d: 2, l: 'N', hint: 'Kichik "n" harfining 2 ta oyog\'i bor' },
  { d: 3, l: 'M', hint: 'Kichik "m" harfining 3 ta oyog\'i bor' },
  { d: 4, l: 'R', hint: 'To\'Rt — "R" tovushi kuchli eshitiladi' },
  { d: 5, l: 'L', hint: 'Rim raqamida L = 50; besh barmoq ochilsa L shakli' },
  { d: 6, l: 'J, Sh, Ch', hint: 'Teskari "J" — 6 ga o\'xshaydi' },
  { d: 7, l: 'K, G, Q, G\'', hint: '"K" harfi ikkita 7 dan yasalgandek' },
  { d: 8, l: 'F, V', hint: 'Qo\'lda yozilgan "f" — 8 ga o\'xshaydi' },
  { d: 9, l: 'P, B', hint: '"P" — 9 ning ko\'zgudagi aksi' },
];
const MAJOR_LETTERS = { s: 0, z: 0, t: 1, d: 1, n: 2, m: 3, r: 4, l: 5, j: 6, k: 7, g: 7, q: 7, f: 8, v: 8, p: 9, b: 9 };

// Tayyor xotira saroylari
const PALACE_PRESETS = [
  { id: 'uy', icon: '🏠', name: 'Mening uyim', loci: ['Kirish eshigi', 'Oyoq kiyim javoni', 'Dahliz oynasi', 'Oshxona stoli', 'Muzlatgich', 'Gaz plita', 'Mehmonxona divani', 'Televizor', 'Deraza', 'Karavot'] },
  { id: 'maktab', icon: '🏫', name: 'Maktab', loci: ['Maktab darvozasi', 'Hovlidagi bayroq', 'Kirish zali', 'Zinapoya', 'Sinf eshigi', 'Doska', 'O\'qituvchi stoli', 'Mening partam', 'Kitob javoni', 'Sport zali'] },
  { id: 'kocha', icon: '🛣️', name: 'Mening ko\'cham', loci: ['Uy darvozasi', 'Ko\'cha chirog\'i', 'Qo\'shni bog\'i', 'Do\'kon', 'Avtobus bekati', 'Choyxona', 'Favvora', 'Dorixona', 'Bozor', 'Masjid minorasi'] },
  { id: 'tana', icon: '🧍', name: 'Tana usuli', loci: ['Boshning tepasi', 'Peshona', 'Ko\'zlar', 'Burun', 'Og\'iz', 'Yelkalar', 'Qo\'llar', 'Qorin', 'Tizzalar', 'Oyoqlar'] },
];

// Ismlar va ularni obrazga aylantirish yo'llari
const NAMES = [
  ['Lola','f','🌷','Lola guli — sochiga qizil lola taqib olgan'],
  ['Gulnora','f','🌺','Gul + anor — qo\'lida gul bilan anor'],
  ['Nilufar','f','🪷','Nilufar — suv ustida suzayotgan gul'],
  ['Yulduz','f','⭐','Yulduz — boshi uzra yulduz chaqnab turibdi'],
  ['Oydin','f','🌙','Oy nuri — yuzi oydek yorug\''],
  ['Asal','f','🍯','Asal — qo\'lida asal idishi, atrofida arilar'],
  ['Malika','f','👑','Malika — boshida oltin toj'],
  ['Zarina','f','✨','Zar — oltin; kiyimi oltin bilan tikilgan'],
  ['Feruza','f','💠','Feruza — moviy tosh; moviy marjon taqqan'],
  ['Durdona','f','🦪','Dur — marvarid; quloqlarida marvarid'],
  ['Shirin','f','🍬','Shirin — cho\'ntagi to\'la konfet'],
  ['Bahor','f','🌸','Bahor — atrofida gullar ochilmoqda'],
  ['Charos','f','🍇','Charos — qora uzum navi; uzum shingili'],
  ['Dilnoza','f','❤️','Dil — yurak; ko\'kragida katta yurak'],
  ['Kamola','f','🌕','Kamol — to\'lin oy kabi mukammal'],
  ['Sevara','f','💌','Sevgi maktubi — qo\'lida maktub'],
  ['Madina','f','🕌','Madina shahri — orqasida gumbazlar'],
  ['Shahlo','f','👁️','Shahlo ko\'z — ko\'zlari juda katta'],
  ['Temur','m','🔩','Temir — temirdek mustahkam, qo\'lida temir'],
  ['Bobur','m','🐯','Bobur — yo\'lbars; yonida yo\'lbars'],
  ['Bahodir','m','🛡️','Botir qahramon — qo\'lida qalqon'],
  ['Sardor','m','🎖️','Sardor — qo\'mondon, ko\'kragida nishon'],
  ['Jasur','m','🦸','Jasur — qahramon plashi hilpiramoqda'],
  ['Shahzod','m','🤴','Shahzoda — boshida kichik toj'],
  ['Otabek','m','🐴','Ot + bek — otga minib kelgan'],
  ['Javohir','m','💎','Javohir — qimmatbaho tosh; tishlari olmosdek yaltiraydi'],
  ['Anvar','m','💡','Anvar — nurli; boshida chiroq yonib turibdi'],
  ['Ulug\'bek','m','🔭','Ulug\'bek — yulduzlarni kuzatgan olim; qo\'lida teleskop'],
  ['Alisher','m','🦁','Ali + sher — yonida arslon'],
  ['Rustam','m','💪','Rustam — pahlavon; mushaklari bo\'rtib turibdi'],
  ['Sanjar','m','🔱','Sanchmoq — qo\'lida nayza'],
  ['Qodir','m','⚡','Qudratli — qo\'lidan chaqmoq chiqyapti'],
  ['Nodir','m','🦄','Noyob — yolg\'iz shoxli ot kabi kamyob'],
  ['Farrux','m','🍀','Farrux — baxtli; qo\'lida to\'rt bargli beda'],
  ['Sherzod','m','🦁','Sher + zod — sherning bolasi'],
  ['Ilhom','m','🎨','Ilhom — qo\'lida mo\'yqalam, ilhom bilan chizmoqda'],
].map(([n, g, e, hint]) => ({ n, g, e, hint }));

// Matnlar (bo'laklarga ajratilgan; [kalit] — eslash kerak bo'lgan so'z)
const TEXTS = [
  { id: 'bilim', icon: '📚', title: 'Bilim haqida maqollar', desc: 'Xalq maqollari — 5 bo\'lak', chunks: [
    ['Ilm olish — [igna] bilan quduq qazish', '🪡'],
    ['Oz-oz o\'rganib [dono] bo\'lur, qatra-qatra yig\'ilib daryo bo\'lur', '🧙'],
    ['O\'qigan o\'zar, o\'qimagan [to\'zar]', '🏃'],
    ['Kitob — bilim [bulog\'i]', '⛲'],
    ['Vaqting ketdi — [baxting] ketdi', '⏳'],
  ] },
  { id: 'mehnat', icon: '💪', title: 'Mehnat va sabr', desc: 'Xalq maqollari — 6 bo\'lak', chunks: [
    ['Mehnat, mehnatning tagi — [rohat]', '🛋️'],
    ['Sabr tagi — sariq [oltin]', '🪙'],
    ['Tomchi-tomchi [ko\'l] bo\'lar', '💧'],
    ['Bir yigitga yetmish [hunar] oz', '🛠️'],
    ['Ishlagan [tishlar]', '🦷'],
    ['Yaxshi gap bilan [ilon] inidan chiqar', '🐍'],
  ] },
  { id: 'tong', icon: '🌅', title: 'Tong (she\'r)', desc: 'To\'rt qatorli she\'r', chunks: [
    ['Tong otdi, [quyosh] chiqdi oltin nur sochib', '☀️'],
    ['Bog\'larda [qushlar] sayradi qanot qoqib', '🐦'],
    ['Tog\'lardan [daryo] oqar shildirab, kuylab', '🏞️'],
    ['Bilim izla, do\'stim, [kitob]ni do\'st tutib', '📖'],
  ] },
  { id: 'sayyora', icon: '🪐', title: 'Quyosh tizimi sayyoralari', desc: 'Tartib bilan — 8 bo\'lak', chunks: [
    ['[Merkuriy] — Quyoshga eng yaqin va eng kichik sayyora', '🌡️'],
    ['[Venera] — eng issiq sayyora', '🔥'],
    ['[Yer] — bizning uyimiz', '🌍'],
    ['[Mars] — qizil sayyora', '🔴'],
    ['[Yupiter] — eng katta sayyora', '🟠'],
    ['[Saturn] — chiroyli halqalari bor', '🪐'],
    ['[Uran] — yonboshlab aylanadi', '🧊'],
    ['[Neptun] — eng uzoq va shamolli sayyora', '🌊'],
  ] },
  { id: 'palov', icon: '🍛', title: 'Palov tayyorlash', desc: 'Retsept bosqichlari — 7 bo\'lak', chunks: [
    ['Qozonda [yog\'ni] qizdiring', '🫗'],
    ['[Go\'shtni] qizarguncha qovuring', '🥩'],
    ['Halqa qilib to\'g\'ralgan [piyozni] soling', '🧅'],
    ['Somoncha to\'g\'ralgan [sabzini] qo\'shing', '🥕'],
    ['[Zira] va tuz sepib, zirvak tayyorlang', '🧂'],
    ['Yuvilgan [guruchni] tekis yoying', '🍚'],
    ['Suv quyib, qopqog\'ini yopib [dam]ga qo\'ying', '♨️'],
  ] },
  { id: 'nutq', icon: '🎤', title: 'Nutq rejasi', desc: 'Taqdimot rejasini yodlash — 6 bo\'lak', chunks: [
    ['Salomlashib, [hazil] bilan boshlash', '😄'],
    ['Muammoni [raqamlar] bilan ko\'rsatish', '📊'],
    ['Uchta asosiy [g\'oya]ni aytish', '💡'],
    ['Hayotiy [misol] keltirish', '🧩'],
    ['Savollarga [javob] berish', '🙋'],
    ['Minnatdorlik bildirib [yakunlash]', '🙏'],
  ] },
];

// Yorqin sahna shablonlari: {W} – so'z, {L} – joy
const SCENES = [
  '{L}da ulkan {W} turibdi — shunchalik kattaki, joyga sig\'may qolgan!',
  '{L}dan minglab {W} sharshara kabi oqib tushyapti.',
  '{W} {l}da raqsga tushib, baland ovozda qo\'shiq aytyapti.',
  '{L}da {W} birdan yonib ketdi — tutun hidini his qiling!',
  '{L}ni ochsangiz, {W} sizga qarab qichqiradi!',
  '{W} {l}da chaqmoq tezligida aylanib uchib yuribdi.',
  '{L}da {W} portlab, atrofga rang-barang bo\'yoq sachradi.',
  '{L}ga yopishqoq {W} yopishib qolgan — qo\'lingiz ham yopishdi!',
  'Kichkina {W} {l}da yig\'layapti, uni ovutishingiz kerak.',
  '{L}da {W} muzdek qotib qolgan, hamma yoq qirov bilan qoplangan.',
  '{L}da oltin rangli {W} yaltirab, ko\'zingizni qamashtiryapti.',
  '{W} {l}ni tishlab, kulgili ovoz bilan chaynayapti.',
];

// Zanjir bog'lanish shablonlari: {A} va {B}
const LINKS = [
  '{A} {B}ni yutib yubordi!',
  '{A} ichidan to\'satdan {B} otilib chiqdi.',
  '{A} {B} bilan qattiq jang qilyapti.',
  '{A} sehrli tarzda {B}ga aylanib qoldi.',
  '{A} {B}ni minib, osmonga uchib ketdi.',
  'Ulkan {A} kichkina {B} ustiga qulab tushdi.',
  '{A} {B}ni quchoqlab, raqsga tusha boshladi.',
  '{A} {B}ga sakrab chiqib, qo\'shiq aytdi.',
];

// Kunlik maslahatlar
const TIPS = [
  'Obraz qanchalik g\'alati bo\'lsa, shunchalik yaxshi esda qoladi.',
  'Ko\'zingizni yumib, obrazni 3 soniya "ko\'ring" — bu eng muhim qadam.',
  'Hid va ovoz qo\'shing: miya hislarni so\'zlardan yaxshiroq eslaydi.',
  'O\'z uyingizdagi joylar — eng kuchli xotira saroyi.',
  'Yangi tanishning ismini suhbatda 2–3 marta takrorlang.',
  'Uyquga ketishdan oldin bugun yodlaganlaringizni xayolan takrorlang — uyqu xotirani mustahkamlaydi.',
  'Bir saroydagi joyni bir kunda faqat bir marta ishlating — obrazlar aralashmasin.',
  'Takrorlash oraliqlari: 10 daqiqa → 1 kun → 3 kun → 1 hafta.',
  'Telefon raqamini Major tizimi bilan 2–3 ta so\'zga aylantiring.',
  'Xarid ro\'yxatini qog\'ozga emas, uyingiz joylariga yozing.',
  'Harakat qo\'shing: portlash, uchish, raqs — statik rasmdan kuchliroq.',
  'Kulgi — xotiraning eng yaxshi do\'sti.',
  'Har kuni 10 daqiqa mashq — oyiga 5 soat sof xotira mashg\'uloti.',
  'Xatolar — xaritangiz: qaysi joyda adashsangiz, o\'sha joyni yorqinroq qiling.',
  'Mavhum so\'zni aniq narsaga aylantiring: "erkinlik" → uchib ketayotgan qush.',
];

// Darslar
const LESSONS = [
  { id: 'vivid', icon: '✨', title: 'Yorqin obraz sirlari', time: '3 daq', mode: 'palace',
    intro: 'Mnemonikaning asosi — yorqin obraz. Bu darsdan keyin har qanday so\'zni "unutilmas" rasmga aylantira olasiz.',
    sections: [
      { h: 'Nega obrazlar?', p: 'Miya so\'zlarni emas, rasmlarni, harakatni va his-tuyg\'ularni yaxshi eslaydi. "Olma" so\'zini eslash qiyin, lekin uyingiz eshigiga qulab tushgan, uy kattaligidagi qip-qizil olmani unutish qiyin.' },
      { h: '5 sehrli qoida', list: ['🔍 <b>Kattalashtiring</b> — narsani juda katta yoki juda kichik qiling', '🏃 <b>Harakatlantiring</b> — obraz uchsin, portlasin, raqs tushsin', '👃 <b>His qiling</b> — ovoz, hid, ta\'m, issiq-sovuqni qo\'shing', '😂 <b>Kuldiring</b> — kulgili va bema\'ni obraz yaxshi esda qoladi', '🤯 <b>G\'alati qiling</b> — kutilmagan, odatiy bo\'lmagan holat yarating'] },
      { h: 'Misol', ex: 'Zaif: "Stol ustida kitob bor."\nYorqin: "Stol ustida osmono\'par kitob turibdi, sahifalari qanotdek qarsillab, qushlar kabi uchib ketmoqda — qog\'oz hidi butun xonani tutgan!"' },
    ],
    quiz: { q: 'Qaysi obraz eng yaxshi esda qoladi?', opts: ['Deraza yonida mushuk o\'tiribdi', 'Derazadan fil kattaligidagi mushuk miyovlab, oynani yalab turibdi', 'Mushuk — uy hayvoni'], a: 1, why: 'Kattalik, harakat, ovoz va g\'alatilik — hammasi bor!' } },
  { id: 'palace', icon: '🏛️', title: 'Xotira saroyi (joylar usuli)', time: '4 daq', mode: 'palace',
    intro: 'Xotira chempionlarining asosiy quroli. 2500 yildan beri ishlatiladi.',
    sections: [
      { h: 'Qanday ishlaydi?', steps: ['Yaxshi biladigan joyingizni tanlang: uyingiz, maktab, ko\'changiz.', 'Unda aniq tartibda 10 ta joy belgilang: eshik → dahliz → oshxona ...', 'Har bir eslab qolinadigan narsani navbatdagi joyga yorqin obraz bilan "qo\'ying".', 'Eslash uchun xayolan yo\'l bo\'ylab yuring — narsalar o\'z joyida kutib turadi.'] },
      { h: 'Misol: xarid ro\'yxati', ex: 'Non, sut, tuxum.\n📍 Eshik: eshik o\'rnida ulkan issiq non — ochganingizda hidi dimog\'ingizga uriladi.\n📍 Dahliz: poldan sut fontani otilib chiqyapti, oyoqlaringiz ho\'l.\n📍 Oshxona stoli: tuxumlar raqsga tushib, birin-ketin chaqilmoqda.' },
      { h: 'Muhim maslahat', p: 'O\'zingiz tanigan joylar eng yaxshi ishlaydi. <b>"Saroyim"</b> bo\'limida o\'z uyingiz yoki ko\'changizdagi 10 ta joyni kiriting!' },
    ],
    quiz: { q: 'Saroydagi joylar qanday tartibda bo\'lishi kerak?', opts: ['Tasodifiy, har safar boshqacha', 'Doim bir xil, aniq yo\'nalishda', 'Faqat alifbo tartibida'], a: 1, why: 'Doimiy tartib eslashda "yo\'l xaritasi" vazifasini bajaradi.' } },
  { id: 'chain', icon: '🔗', title: 'Hikoya zanjiri', time: '3 daq', mode: 'story',
    intro: 'Joy kerak bo\'lmagan, tez ishlatiladigan usul: so\'zlarni bir-biriga bog\'lab, hikoya yasaymiz.',
    sections: [
      { h: 'Qadamlar', steps: ['Birinchi so\'zni ikkinchisi bilan bog\'lang: ular bir-biriga ta\'sir qilsin.', 'Keyin ikkinchisini uchinchisi bilan — va hokazo.', 'Har bir bog\'lanish harakatli va g\'alati bo\'lsin.', 'Eslashda birinchi so\'zdan boshlang — har biri keyingisini "tortib chiqaradi".'] },
      { h: 'Misol', ex: 'So\'zlar: soat, baliq, raketa.\nUlkan SOAT dengizga tushdi va uni BALIQ yutib yubordi. Baliq shunchalik og\'irlashdiki, dumiga RAKETA bog\'lab, osmonga uchirishdi!' },
    ],
    quiz: { q: 'Zanjirdagi yaxshi bog\'lanishning asosiy sharti nima?', opts: ['Ikki obraz bir-biriga ta\'sir qiladi', 'So\'zlar bir xil harf bilan boshlanadi', 'Ikki so\'zni 10 marta takrorlash'], a: 0, why: 'Ta\'sir (yutish, urish, aylanish) ikki obrazni bitta sahnaga birlashtiradi.' } },
  { id: 'shapes', icon: '🔢', title: 'Raqam obrazlari', time: '3 daq', mode: 'numbers',
    intro: 'Raqamlar quruq va mavhum. Ularni shakliga o\'xshash narsalarga aylantiramiz.',
    sections: [
      { h: 'Raqam-shakl jadvali', table: 'shapes' },
      { h: 'Qanday ishlatiladi?', steps: ['Har bir raqamni obrazga almashtiring.', 'Obrazlarni hikoyaga yoki saroy joylariga bog\'lang.', 'Eslashda obrazni raqamga qaytaring.'] },
      { h: 'Misol: 1904', ex: '1-sham, 9-shar, 0-tuxum, 4-yelkan.\nYonib turgan SHAM SHARni teshib yubordi, shardan TUXUM tushib, YELKANli qayiqqa urildi!' },
    ],
    quiz: { q: '8 raqamining obrazi qaysi?', opts: ['Qumsoat ⏳', 'Sham 🕯️', 'Oqqush 🦢'], a: 0, why: 'Qumsoatning ikki halqasi — 8 shakli.' } },
  { id: 'major', icon: '📞', title: 'Major tizimi', time: '5 daq', mode: 'major',
    intro: 'Uzun raqamlar (telefon, PIN, sanalar) uchun eng kuchli usul: raqamlar undosh harflarga aylanadi.',
    sections: [
      { h: 'Raqam → undosh jadvali', table: 'major' },
      { h: 'Qoidalar', steps: ['Har bir raqam bitta undosh tovushga mos keladi.', 'Unlilar (a, o, u, e, i, o\') hamda h, x, y hisobga olinmaydi — ular so\'z yasash uchun "yelim".', 'Raqamni undoshlarga aylantirib, orasiga unlilar qo\'shib so\'z yasang.', 'So\'zni obrazga aylantirib, saroyga joylang yoki hikoya qiling.'] },
      { h: 'Misollar', ex: '22 → N, N → NoN 🍞\n719 → K, T, B → KiToB 📕\n95 → P, L → PuL 💵\nTelefon 22-719-95: "Kitob ichidan issiq non chiqdi, uning ichida pul bor ekan!"' },
    ],
    quiz: { q: '"MoL" (🐄) so\'zi qaysi raqamni bildiradi?', opts: ['35', '53', '31'], a: 0, why: 'M = 3, L = 5 → 35.' } },
  { id: 'names', icon: '🙂', title: 'Ism va yuzlarni eslash', time: '3 daq', mode: 'names',
    intro: 'Kundalik hayotda eng foydali ko\'nikma — odamlarni ismi bilan eslab qolish.',
    sections: [
      { h: 'IYOB usuli', steps: ['<b>Ishtirok</b>: ismni eshitganda ovoz chiqarib takrorlang ("Tanishganimdan xursandman, Lola!").', '<b>Yuz belgisi</b>: yuzdagi bitta ko\'zga tashlanadigan belgini toping — ko\'zoynak, soqol, jingalak soch.', '<b>Obraz</b>: ismni obrazga aylantiring: Lola → lola guli, Temur → temir, Asal → asal.', '<b>Bog\'lash</b>: belgini obraz bilan bog\'lang: Lolaning jingalak sochlari orasidan lola gullari o\'sib chiqyapti!'] },
      { h: 'Ma\'nosi bo\'lmagan ism bo\'lsa?', p: 'Ovozdosh so\'z toping: <b>Diyor</b> → "diyor" (o\'lka) — yelkasida xarita; <b>Elbek</b> → "el + bek" — elni boshqaradigan bek; <b>Ravshan</b> → "ravshan chiroq". Hech qachon to\'g\'ri bo\'lishi shart emas — esda qolishi kifoya.' },
    ],
    quiz: { q: '"Bobur" ismini qanday obrazga aylantirgan ma\'qul?', opts: ['Yo\'lbars — "bobur" so\'zining ma\'nosi', 'Ismni 20 marta takrorlash', 'Hech qanday obraz shart emas'], a: 0, why: 'Ma\'noli obraz + yuz belgisi = mustahkam bog\'lanish.' } },
  { id: 'text', icon: '📜', title: 'She\'r va matnni yodlash', time: '4 daq', mode: 'text',
    intro: 'Uzun matn, she\'r yoki nutq rejasini yodlash uchun joylar usuli + kalit so\'zlar.',
    sections: [
      { h: 'Qadamlar', steps: ['Matnni mantiqiy bo\'laklarga ajrating (har bir qator yoki fikr).', 'Har bir bo\'lakdan bitta kalit so\'zni toping.', 'Kalit so\'zni obrazga aylantiring va saroyning navbatdagi joyiga qo\'ying.', 'Eslashda joylarni aylanib, obrazlardan bo\'laklarni tiklang.'] },
      { h: 'Bosh harflar usuli', p: 'Har bir so\'zning bosh harfini yozing: "Tong otdi, quyosh chiqdi" → <b>T o, q ch</b>. Bosh harflardan matnni tiklashni mashq qiling — bu ajoyib tekshiruv.' },
    ],
    quiz: { q: 'Matnni yodlashda birinchi qadam nima?', opts: ['Bo\'laklarga ajratish', 'Hammasini birdaniga 30 marta o\'qish', 'Oxiridan boshlash'], a: 0, why: 'Kichik bo\'laklar — boshqariladigan obrazlar.' } },
  { id: 'review', icon: '⏳', title: 'Takrorlash va unutish egri chizig\'i', time: '3 daq', mode: null,
    intro: 'Yodlash — yarim ish. Uzoq xotira takrorlash bilan quriladi.',
    sections: [
      { h: 'Unutish egri chizig\'i', p: 'Olim Hermann Ebbingauz tajribalarida yangi ma\'lumotning katta qismi birinchi kunning o\'zidayoq unutilishini ko\'rsatgan. Lekin har bir to\'g\'ri vaqtdagi takror unutishni sekinlashtiradi.', curve: true },
      { h: 'Oltin oraliqlar', steps: ['10 daqiqadan keyin — birinchi takror', '1 kundan keyin — ikkinchi takror', '3 kundan keyin — uchinchi takror', '1 hafta va 1 oydan keyin — mustahkamlash'] },
      { h: 'O\'yinda', p: 'Mnemonika buni avtomatik qiladi: saroy, zanjir, ism va matn o\'yinlaridan keyin <b>"Kechikkan eslash"</b> savollari keladi. Bosh sahifani kuzatib boring!' },
    ],
    quiz: { q: 'Qachon takrorlash eng foydali?', opts: ['Ortib boruvchi oraliqlar bilan', 'Bir kunda 50 marta ketma-ket', 'Faqat imtihondan oldin'], a: 0, why: 'Oraliqli takrorlash — ilmiy isbotlangan eng samarali usul.' } },
  { id: 'daily', icon: '🌍', title: 'Kundalik hayotda qo\'llash', time: '2 daq', mode: null,
    intro: 'Mnemonika faqat o\'yin emas. Mana uni bugundan qo\'llash yo\'llari:',
    sections: [
      { h: 'Qayerda ishlatish mumkin?', list: ['🛒 <b>Xarid ro\'yxati</b> → uyingiz saroyiga', '🤝 <b>Yangi tanishlar</b> → yuz belgisi + ism obrazi', '📱 <b>Telefon, PIN</b> → Major tizimi', '🎤 <b>Nutq va taqdimot rejasi</b> → joylar usuli', '🌐 <b>Chet tili so\'zlari</b> → ovozdosh obraz (inglizcha "cat" → "katta mushuk")', '📅 <b>Tarix sanalari</b> → raqam obrazlari yoki Major'] },
      { h: 'Bugungi topshiriq', ex: 'Kechqurun bugun qilgan 5 ishingizni uyingiz saroyiga joylang. Ertalab uyg\'onganingizda ularni eslab ko\'ring!' },
    ],
    quiz: { q: 'PIN kodni eslash uchun qaysi usul eng qulay?', opts: ['Major tizimi', 'Qog\'ozga yozib telefonga yopishtirish', 'Tug\'ilgan kunni ishlatish'], a: 0, why: 'Raqam → so\'z → obraz. Xavfsiz va unutilmas.' } },
];

const MODES = {
  palace: { name: 'Xotira saroyi', icon: '🏛️', color: '#7c3aed', code: 'P', desc: 'So\'zlarni saroyingiz joylariga yorqin obraz bilan qo\'ying', lesson: 'palace' },
  story: { name: 'Hikoya zanjiri', icon: '🔗', color: '#0ea5e9', code: 'H', desc: 'So\'zlarni bir-biriga bog\'lab, g\'alati hikoya to\'qing', lesson: 'chain' },
  numbers: { name: 'Raqam obrazlari', icon: '🔢', color: '#f59e0b', code: 'N', desc: 'Raqamlarni shakl obrazlariga aylantirib eslang', lesson: 'shapes' },
  names: { name: 'Ism va yuzlar', icon: '🙂', color: '#ec4899', code: 'I', desc: 'Yangi odamlarning ismini yuz belgisiga bog\'lang', lesson: 'names' },
  major: { name: 'Major tizimi', icon: '📞', color: '#10b981', code: 'M', desc: 'Raqam → undosh → so\'z. Telefon raqamlari uchun', lesson: 'major' },
  text: { name: 'She\'r va matn', icon: '📜', color: '#ef4444', code: 'T', desc: 'Matnni bo\'laklarga bo\'lib, har biriga obraz biriktiring', lesson: 'text' },
  speed: { name: 'Tezkor raund', icon: '⚡', color: '#f97316', code: 'Z', desc: 'Vaqt chegarasi bilan — tajribali o\'yinchilar uchun', lesson: 'vivid', unlock: 3 },
};
