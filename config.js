/*
 * EVERYTHING YOU NEED TO EDIT IS IN THIS FILE.
 * Change the text between the quotes, save, and reload the page.
 * Leave a value as "" to show a blank line on the card.
 */
window.WEDDING_CONFIG = {
  couple: {
    // Names as shown on the card. Order: groom first, bride second.
    groom: "Đức Dũng",
    bride: "Thanh Thúy",
    // The photo in the polaroid frame, e.g. "assets/album/web/01.jpg". "" shows an empty frame.
    photo: "assets/cover-6925.webp",
  },

  announcement: "Trân trọng báo tin lễ thành hôn của con chúng tôi",

  families: {
    groom: {
      title: "Nhà trai",
      father: "Ông Bùi Văn Duyệt",
      mother: "Bà Phí Thị Thuý",
      address: "Thôn Cổ Xá, xã Đông Tiên Hưng, tỉnh Hưng Yên",
    },
    bride: {
      title: "Nhà gái",
      father: "Ông Nguyễn Đức Nhã",
      mother: "Bà Phạm Thị Nụ",
      address: "Thôn An Bình, xã Nam Tiên Hưng, tỉnh Hưng Yên",
    },
  },

  // Which event guests see first: "groom" or "bride".
  // A link ending in ?side=groom or ?side=bride overrides this.
  defaultSide: "bride",

  events: {
    groom: {
      label: "Nhà trai",
      title: "Lễ Thành Hôn",
      date: "2026-12-27",
      time: "11:00",
      arrival: "09:00",
      durationHours: 3,          // used for the add-to-calendar link
      lunar: "Tức ngày 19 tháng 11 năm Bính Ngọ (âm lịch)",
      venue: "Tư gia nhà trai",
      address: "Thôn Cổ Xá, xã Đông Tiên Hưng, tỉnh Hưng Yên",
      mapUrl: "https://maps.app.goo.gl/6ZQqWjSfkyQSPDGH7",
      // What Google Maps should search for: an address, a place name, or coordinates. "" = use address.
      mapQuery: "20.543670,106.332234",
    },
    bride: {
      label: "Nhà gái",
      title: "Lễ Vu Quy",
      date: "2026-12-27",
      time: "11:00",
      arrival: "08:00",
      durationHours: 3,
      lunar: "Tức ngày 19 tháng 11 năm Bính Ngọ (âm lịch)",
      venue: "Tư gia nhà gái",
      address: "Thôn An Bình, xã Nam Tiên Hưng, tỉnh Hưng Yên",
      mapQuery: "20.525148,106.288985",   // exact pin of the bride's house (from the shared Google Maps link)
    },
  },

  album: {
    layout: "grid",           // "masonry" or "grid"
    frames: 6,                // number of empty frames shown while there are no photos
    // List your photos here when you have them, e.g. ["assets/album/web/01.jpg", "assets/album/web/02.jpg"].
    photos: [],
  },

  gift: {
    groom: { bank: "", accountName: "", accountNumber: "", qr: "" },
    bride: { bank: "", accountName: "", accountNumber: "", qr: "" },
  },

  // Background music. One file ("assets/music.mp3"), or a list that plays in order and then repeats.
  // "" = no music. Only use tracks you are allowed to publish. The two tracks below were made with Suno.
  music: ["assets/music2.mp3", "assets/music.mp3"],   // Wedding Day Joy first, then Sunny Wedding Day

  // Google Apps Script web app address that receives RSVPs and wishes.
  // While this is empty, RSVPs and wishes are only kept in the visitor's own browser (nobody receives them).
  sheetEndpoint: "",

  // Free database (Supabase) that receives RSVPs and wishes; you read them on admin.html.
  // Only the PUBLIC "anon" key goes here (it is safe: the database lets visitors add rows, never read RSVPs).
  // Leave both empty until the Supabase project is created; the card then only keeps entries in the visitor's browser.
  supabase: {
    url: "https://rxevsmkctkwkzqgcnktj.supabase.co",
    anonKey: "sb_publishable_IJxZUI-i7nzfcbj5-d-7pw_ugG0hjb1",   // public key by design; never put the secret key here
  },

  thanks: "Sự hiện diện của quý khách là niềm vinh hạnh cho gia đình chúng tôi.",

  // Decorations. Swap a file here to change the artwork.
  decor: {
    leaf: "assets/decor/eucalyptus.svg",
    grain: "assets/decor/wheat.svg",
    flower: "assets/decor/bloom.svg",
  },
};
