# 🧠 Mnemonika — Xotira akademiyasi

Mnemonika usullarini (joylar, obrazlar, bog'lanish) o'rgatadigan va kundalik hayotda ishlatishga odatlantiradigan o'zbekcha o'yin. Telefonga **ilova sifatida o'rnatiladi** va internetsiz ishlaydi.

## Telefonga o'rnatish
1. Sayt manzilini telefonda **Chrome** (Android) yoki **Safari** (iPhone) da oching.
2. Android: ⋮ menyu → **"Ilovani o'rnatish"** (yoki o'yindagi 📲 O'rnatish tugmasi).
   iPhone: Ulashish ⬆️ → **"Bosh ekranga qo'shish"**.
3. Bosh ekrandagi 🧠 Mnemonika ikonkasini bosing — o'yin to'liq ekranda, internetsiz ochiladi.

## Kompyuterda ishga tushirish
```bash
python -m http.server 5173
```
so'ng http://localhost:5173 manziliga kiring.

## Tarkibi
| Bo'lim | Nima bor |
|---|---|
| **Sarguzasht** | 6 bob, 36 bosqich, har bosqichda 3 tagacha yulduz, boss bosqichlar |
| **10 ta rejim** | Xotira saroyi · Hikoya zanjiri · Raqam obrazlari · Ism va yuzlar · Major tizimi · She'r va matn · Tezkor raund · Chet tili so'zlari · Bilim to'plamlari (viloyatlar, poytaxtlar, elementlar, Pi) · Juft kartalar |
| **14 ta dars** | Yorqin obraz, xotira saroyi, zanjir, raqamlar, Major, PAO, ism-yuzlar, matn, kalit so'z usuli, bo'laklash, xotira ilmi, takrorlash, odatlar, kundalik hayot |
| **Kutubxona** | 24 ta "Bilasizmi?" fakti, atamalar lug'ati, jadvallar |
| **Saroyim** | O'z uyingiz/ko'changizdagi joylarni kiritish, tayyor shablonlar |
| **Kechikkan eslash** | 10 daqiqa, 1 kun va 3 kundan keyin qayta so'rash |
| **Motivatsiya** | XP, darajalar, seriya, kunlik vazifalar, kunlik chellenj, 32 ta nishon, kombo, maskot Donish 🦉 |
| **Do'st bilan musobaqa** | Topshiriq kodi orqali bir xil topshiriq |

## Fayllar
- `index.html` — sahifa · `manifest.webmanifest`, `sw.js`, `icons/` — ilova (PWA) va offline rejim
- `css/style.css`, `css/v2.css` — dizayn
- `js/data.js`, `js/content.js` — so'zlar, darslar, faktlar, bilim to'plamlari, sarguzasht bosqichlari
- `js/core.js` — holat, XP, vazifalar, yutuqlar, kechikkan eslash
- `js/modes.js`, `js/modes2.js` — o'yin rejimlari
- `js/views.js` — sahifalar

Yangi versiya chiqarganda `sw.js` ichidagi `VERSION` ni o'zgartiring — telefondagi ilova yangilanadi.

Natijalar brauzerning `localStorage`ida saqlanadi.
