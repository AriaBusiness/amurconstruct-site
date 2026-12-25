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
  emailTo: "amurconstruct@gmail.com", // for reference: the real recipient is set in the Web3Forms account
  // "off"       — sending not connected yet: visitors see "online requests coming soon".
  // "web3forms" — requests are emailed through web3forms.com (needs web3formsKey below).
  // "demo"      — preview of the email only (for presentations).
  sendMode: "web3forms",
  web3formsKey: "d6b6135d-1cc7-4e06-9459-163c5212033f", // public access key from web3forms.com (safe to keep in the page)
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

  // Contacts block on the home page (false hides it everywhere).
  showContacts: true,
  phone: "+374 41 885887",
  email: "amurconstruct@gmail.com",
  address: {
    hy: "Երևան, Հայաստան",
    ru: "Ереван, Армения",
    en: "Yerevan, Armenia"
  }
};
