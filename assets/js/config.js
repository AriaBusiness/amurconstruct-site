// Site-wide settings. Change values here — no other file needs editing.
window.SAH_CONFIG = {
  companyName: "Amur Construct",
  siteUrl: "https://amurconstruct.am",

  // Demo mode: shows the "demo version" banner and "Example" badges on photos.
  demoMode: false,

  // Project photos tab: true only when our OWN real photos are in demo-photos/<id>-1..5.jpg.
  // While false, cards show our 3D renders from assets/img/projects/<id>.jpg.
  projectPhotos: false,

  // Where requests go once sending is connected (e.g. Web3Forms / Formspree).
  emailTo: "",
  // "off"       — sending not connected yet: visitors see "online requests coming soon".
  // "web3forms" — requests are emailed through web3forms.com (needs web3formsKey below).
  // "demo"      — preview of the email only (for presentations).
  sendMode: "off",
  web3formsKey: "", // public access key from web3forms.com (safe to keep in the page)
  emailLang: "ru",  // language of the email the company receives

  defaultLang: "hy",

  // Social networks (menu + footer). For now the official home pages; replace with our pages later.
  // Remove a line to hide that icon.
  social: {
    instagram: "https://www.instagram.com/",
    tiktok: "https://www.tiktok.com/",
    youtube: "https://www.youtube.com/",
    facebook: "https://www.facebook.com/"
  },

  // Contacts block on the home page. Keep false until real contacts are set below.
  showContacts: false,
  // Placeholder contacts — replace before turning showContacts on.
  phone: "+374 00 000 000",
  email: "info@example.com",
  address: {
    hy: "Երևան, Հայաստան",
    ru: "Ереван, Армения",
    en: "Yerevan, Armenia"
  }
};
