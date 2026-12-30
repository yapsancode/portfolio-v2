// The studio's public WhatsApp line. Only the visitor can send the draft.
const whatsappNumber = "601133506561";

export const buddy = {
  /** The paper note on the taskbar. A narrow phone only has room for the first half. */
  note: ["Nak website?", "Tanya aku."],
  /** What he says when his hand has gone off with Oyen. */
  word: "Wireless.",
  /** How he starts the chat, one line each time. */
  hello: [
    "Sorry, tangan kiri. Yang kanan tengah kerja.",
    "Kau perasan tak, patung lama semua takde tangan? Semua bela kucing.",
    "Ha, panggil aku ke? Nak buat website macam ni jugak?",
    "Eh, jumpa lagi. Dah dapat idea ke?",
    "Asyik klik aku je. Nak aku masuk website kau sekali ke?",
  ],
  handOut: "Sorry, tangan kanan outstation.",
  disturbed: "Weh, jangan kacau bapak aku. Nanti dia bangun.",
  studio: { invite: "Ada bisnes? Jom ke", domain: "iidevstudio.com" },
  choices: [
    ["Nak website sendiri", "website"],
    ["Berapa harga?", "price"],
    ["Ada idea pelik sikit", "idea"],
    ["Saja jalan-jalan", "browse"],
  ],
  website: "Boleh! Nak buat website untuk apa?",
  topics: [
    ["Portfolio sendiri", "portfolio"],
    ["Kad kahwin digital", "wedding"],
    ["Bisnes kecil-kecilan", "business"],
  ],
  replies: {
    price: {
      line: "Murah-murah je, ikut bajet korang la. Kalau ada idea, cerita dulu. Mana tahu boleh ngam.",
      draft: "Saya nak tanya harga untuk website custom. Boleh kita bincang ikut bajet saya?",
    },
    idea: {
      line: "Haa, yang ni bos aku suka. Website sendiri pun dia letak game. Apa idea kau?",
      draft: "Saya ada idea pelik sikit untuk website. Boleh saya cerita?",
    },
    portfolio: {
      line: "Satu link untuk kenalkan diri, tunjuk hasil kerja, bagi orang contact kau. Patung macam aku ni optional.",
      draft: "Saya nak buat website portfolio sendiri. Boleh kita bincang design dan bajet?",
    },
    wedding: {
      line: "Tahniah! Bos aku pernah buat kad yang boleh buka sampul terus kat phone. Nak tengok?",
      draft: "Saya nak buat kad kahwin digital. Boleh kita bincang design, tarikh dan bajet?",
      example: { slug: "wedding-invitation", label: "Tengok kad kahwin" },
    },
    business: {
      line: "Nak pelanggan terus order kat WhatsApp? Cuba tengok contoh kedai teh tarik ni.",
      draft: "Saya nak buat website untuk bisnes kecil saya. Boleh kita bincang fungsi dan bajet?",
      example: { slug: "tarik-lagi", label: "Tengok contoh kedai" },
    },
  },
  whatsapp: "Jom sembang kat WhatsApp",
  whoAnswers: "Bos aku yang balas. Dia ada dua tangan.",
  work: "Nak tengok hasil kerja dulu",
  later: "Nanti aku fikir dulu",
  goodbye: {
    browse: "Okay, jalan-jalan dulu. Kalau nak apa-apa, klik je aku.",
    later: "Okay, fikir elok-elok. Aku kat sini je, tak boleh pergi mana pun. Aku batu.",
  },
} as const;

export type Enquiry = keyof typeof buddy.replies;

export function buddyWhatsApp(topic: Enquiry) {
  const message = `Hi Isyraf! Saya jumpa Buddy kat website Isyraf. ${buddy.replies[topic].draft}`;
  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
