// Bilingual copy for the public seller landing page ("Sell on ApnaCee").
// Kept as a single strings map so it can later be lifted into a global i18n layer
// without reworking the page. en = English, hi = Hindi (Devanagari).

export type Lang = "en" | "hi";

export const DEFAULT_LANG: Lang = "en";

export interface LandingStrings {
  dir: "ltr";
  meta: { title: string; description: string };
  nav: { brandTag: string; signIn: string; cta: string };
  hero: {
    eyebrow: string;
    title: string;
    titleAccent: string;
    subtitle: string;
    cta: string;
    ctaSub: string;
    trustline: string;
  };
  stats: { value: string; label: string }[];
  promises: { icon: string; title: string; body: string }[];
  steps: { title: string; steps: { n: string; title: string; body: string }[] };
  shopPage: {
    title: string;
    body: string;
    bullets: string[];
    urlNote: string;
  };
  trust: { title: string; items: { icon: string; title: string; body: string }[] };
  fees: {
    title: string;
    body: string;
    points: { label: string; value: string }[];
    note: string;
  };
  faq: { title: string; items: { q: string; a: string }[] };
  finalCta: { title: string; body: string; cta: string };
  footer: string;
  langToggle: { label: string; en: string; hi: string };
}

export const STRINGS: Record<Lang, LandingStrings> = {
  en: {
    dir: "ltr",
    meta: {
      title: "Sell on ApnaCee — your shop, online in minutes",
      description:
        "Local shops sell more with ApnaCee. List in 2 minutes, get your own shop page, and reach customers near you. Simple, fair, made for Indian shopkeepers.",
    },
    nav: { brandTag: "For Sellers", signIn: "Sign in", cta: "Start selling" },
    hero: {
      eyebrow: "Made for local shops",
      title: "Your shop, online —",
      titleAccent: "in minutes, not months",
      subtitle:
        "List your products in about 2 minutes. Get your own shop page for free. Reach customers near you. No tech skills needed — if you can take a photo, you can sell.",
      cta: "Start selling — it's free",
      ctaSub: "No setup fee. You only pay when you sell.",
      trustline: "Trusted by local shopkeepers across the city",
    },
    stats: [
      { value: "2 min", label: "to list your first product" },
      { value: "₹0", label: "to start — no setup fee" },
      { value: "Your own", label: "shop page, built for you" },
      { value: "Nearby", label: "customers, not far-off cities" },
    ],
    promises: [
      {
        icon: "⚡",
        title: "List in 2 minutes",
        body: "Snap a photo, add a price, publish. We guide you step by step — in your language.",
      },
      {
        icon: "🏪",
        title: "Your own shop page",
        body: "Every seller gets a beautiful public page — bagga-store.rudicooli.com — built automatically from your products.",
      },
      {
        icon: "📍",
        title: "Customers near you",
        body: "Show up when people in your city search. Local shoppers find your real shop, not a faceless warehouse.",
      },
      {
        icon: "💰",
        title: "Fair & transparent",
        body: "No setup fee, no monthly charge. A clear, simple commission only when you make a sale.",
      },
    ],
    steps: {
      title: "From sign-up to your first sale — 3 easy steps",
      steps: [
        { n: "1", title: "Create your account", body: "Sign up with your email and mobile. Quick verification keeps your shop safe." },
        { n: "2", title: "Add your shop & products", body: "Tell us about your shop, snap photos of your products, set prices. Your shop page builds itself." },
        { n: "3", title: "Start selling", body: "Go live to customers near you. Manage orders, stock and payouts from one simple dashboard." },
      ],
    },
    shopPage: {
      title: "Get your own shop page — free, the moment you register",
      body: "You don't design anything. The moment your shop is set up, ApnaCee builds a clean, professional public page for you — with your name, your products, and a link you can share on WhatsApp.",
      bullets: [
        "Your own web address: your-shop.rudicooli.com",
        "Automatically shows your live products and prices",
        "Share it anywhere — WhatsApp, Instagram, your shop board",
        "Looks professional on every phone, every time",
      ],
      urlNote: "your-shop.rudicooli.com",
    },
    trust: {
      title: "Built on trust — because local is personal",
      items: [
        { icon: "🤝", title: "Real local shops", body: "Customers see a real shopkeeper near them, with a name and a face — not an anonymous seller." },
        { icon: "🔒", title: "Safe & verified", body: "Verified sellers and secure payments protect both you and your customers." },
        { icon: "🕑", title: "You stay in control", body: "Set your own prices, hours, delivery and returns. It's your shop, your rules." },
      ],
    },
    fees: {
      title: "Simple pricing — you win when you sell",
      body: "No tricks, no fine print. Starting costs nothing; you pay a clear commission only on what you actually sell.",
      points: [
        { label: "Setup fee", value: "₹0" },
        { label: "Monthly fee", value: "₹0" },
        { label: "You pay", value: "Only a commission per sale" },
      ],
      note: "Exact commission is shown clearly before you go live.",
    },
    faq: {
      title: "Common questions",
      items: [
        { q: "Do I need a computer or tech skills?", a: "No. A phone and a photo are enough. The whole flow is guided, in simple language, Hindi or English." },
        { q: "How much does it cost to start?", a: "Nothing. There's no setup or monthly fee — you only pay a clear commission when you make a sale." },
        { q: "Do I get my own shop page?", a: "Yes. The moment you register, we build your own public shop page automatically and give you a link to share." },
        { q: "Can I sell only to customers near me?", a: "Yes. ApnaCee is city-first — your shop shows up for local shoppers in your area." },
      ],
    },
    finalCta: {
      title: "Ready to take your shop online?",
      body: "Join local shopkeepers already selling on ApnaCee. It takes 2 minutes to start.",
      cta: "Start selling — free",
    },
    footer: "ApnaCee — अपनी दुकान, ऑनलाइन. Made for India's local shops.",
    langToggle: { label: "Language", en: "English", hi: "हिन्दी" },
  },

  hi: {
    dir: "ltr",
    meta: {
      title: "ApnaCee पर बेचें — आपकी दुकान, मिनटों में ऑनलाइन",
      description:
        "ApnaCee के साथ लोकल दुकानें ज़्यादा बेचती हैं। 2 मिनट में प्रोडक्ट डालें, अपना दुकान पेज पाएँ, और पास के ग्राहकों तक पहुँचें। आसान, सही, भारतीय दुकानदारों के लिए बना।",
    },
    nav: { brandTag: "विक्रेताओं के लिए", signIn: "साइन इन", cta: "बेचना शुरू करें" },
    hero: {
      eyebrow: "लोकल दुकानों के लिए बना",
      title: "आपकी दुकान, ऑनलाइन —",
      titleAccent: "महीनों में नहीं, मिनटों में",
      subtitle:
        "लगभग 2 मिनट में अपने प्रोडक्ट डालें। मुफ़्त में अपना दुकान पेज पाएँ। पास के ग्राहकों तक पहुँचें। कोई तकनीकी ज्ञान नहीं चाहिए — अगर आप फ़ोटो खींच सकते हैं, तो आप बेच सकते हैं।",
      cta: "बेचना शुरू करें — मुफ़्त",
      ctaSub: "कोई सेटअप शुल्क नहीं। आप तभी देते हैं जब आप बेचते हैं।",
      trustline: "शहर भर के लोकल दुकानदारों का भरोसा",
    },
    stats: [
      { value: "2 मिनट", label: "पहला प्रोडक्ट डालने में" },
      { value: "₹0", label: "शुरू करने के लिए — कोई सेटअप शुल्क नहीं" },
      { value: "आपका अपना", label: "दुकान पेज, आपके लिए बना" },
      { value: "पास के", label: "ग्राहक, दूर के शहर नहीं" },
    ],
    promises: [
      {
        icon: "⚡",
        title: "2 मिनट में प्रोडक्ट डालें",
        body: "फ़ोटो खींचें, कीमत डालें, पब्लिश करें। हम आपको आपकी भाषा में कदम-कदम पर गाइड करते हैं।",
      },
      {
        icon: "🏪",
        title: "आपका अपना दुकान पेज",
        body: "हर विक्रेता को एक सुंदर पब्लिक पेज मिलता है — bagga-store.rudicooli.com — जो आपके प्रोडक्ट से अपने आप बनता है।",
      },
      {
        icon: "📍",
        title: "पास के ग्राहक",
        body: "जब आपके शहर के लोग खोजें, तब आप दिखें। लोकल ग्राहक आपकी असली दुकान पाते हैं, किसी बड़े गोदाम को नहीं।",
      },
      {
        icon: "💰",
        title: "सही और पारदर्शी",
        body: "कोई सेटअप शुल्क नहीं, कोई मासिक शुल्क नहीं। सिर्फ़ बिक्री पर एक साफ़, आसान कमीशन।",
      },
    ],
    steps: {
      title: "साइन-अप से पहली बिक्री तक — 3 आसान कदम",
      steps: [
        { n: "1", title: "अपना अकाउंट बनाएँ", body: "अपने ईमेल और मोबाइल से साइन अप करें। तुरंत वेरिफ़िकेशन आपकी दुकान को सुरक्षित रखता है।" },
        { n: "2", title: "अपनी दुकान और प्रोडक्ट जोड़ें", body: "अपनी दुकान के बारे में बताएँ, प्रोडक्ट की फ़ोटो खींचें, कीमत तय करें। आपका दुकान पेज खुद बन जाता है।" },
        { n: "3", title: "बेचना शुरू करें", body: "पास के ग्राहकों के लिए लाइव हो जाएँ। ऑर्डर, स्टॉक और पेमेंट एक आसान डैशबोर्ड से संभालें।" },
      ],
    },
    shopPage: {
      title: "अपना दुकान पेज पाएँ — मुफ़्त, रजिस्टर करते ही",
      body: "आपको कुछ डिज़ाइन नहीं करना। जैसे ही आपकी दुकान सेट होती है, ApnaCee आपके लिए एक साफ़, प्रोफ़ेशनल पब्लिक पेज बनाता है — आपके नाम, आपके प्रोडक्ट, और एक लिंक जिसे आप WhatsApp पर शेयर कर सकते हैं।",
      bullets: [
        "आपका अपना वेब पता: your-shop.rudicooli.com",
        "आपके लाइव प्रोडक्ट और कीमतें अपने आप दिखाता है",
        "कहीं भी शेयर करें — WhatsApp, Instagram, दुकान का बोर्ड",
        "हर फ़ोन पर, हर बार प्रोफ़ेशनल दिखता है",
      ],
      urlNote: "your-shop.rudicooli.com",
    },
    trust: {
      title: "भरोसे पर बना — क्योंकि लोकल मतलब अपनापन",
      items: [
        { icon: "🤝", title: "असली लोकल दुकानें", body: "ग्राहक पास का एक असली दुकानदार देखते हैं, नाम और चेहरे के साथ — कोई अनजान विक्रेता नहीं।" },
        { icon: "🔒", title: "सुरक्षित और वेरिफ़ाइड", body: "वेरिफ़ाइड विक्रेता और सुरक्षित पेमेंट आपको और आपके ग्राहकों दोनों को सुरक्षित रखते हैं।" },
        { icon: "🕑", title: "कंट्रोल आपके हाथ में", body: "अपनी कीमत, समय, डिलीवरी और रिटर्न खुद तय करें। आपकी दुकान, आपके नियम।" },
      ],
    },
    fees: {
      title: "आसान कीमत — आप जीतें जब आप बेचें",
      body: "कोई चाल नहीं, कोई छिपी शर्त नहीं। शुरू करना मुफ़्त; आप सिर्फ़ उसी पर कमीशन देते हैं जो आप असल में बेचते हैं।",
      points: [
        { label: "सेटअप शुल्क", value: "₹0" },
        { label: "मासिक शुल्क", value: "₹0" },
        { label: "आप देते हैं", value: "सिर्फ़ प्रति बिक्री कमीशन" },
      ],
      note: "लाइव होने से पहले सटीक कमीशन साफ़-साफ़ दिखाया जाता है।",
    },
    faq: {
      title: "आम सवाल",
      items: [
        { q: "क्या मुझे कंप्यूटर या तकनीकी ज्ञान चाहिए?", a: "नहीं। एक फ़ोन और एक फ़ोटो काफ़ी है। पूरी प्रक्रिया आसान भाषा में, हिन्दी या अंग्रेज़ी में गाइड की जाती है।" },
        { q: "शुरू करने में कितना खर्च आता है?", a: "कुछ नहीं। कोई सेटअप या मासिक शुल्क नहीं — आप सिर्फ़ बिक्री पर एक साफ़ कमीशन देते हैं।" },
        { q: "क्या मुझे अपना दुकान पेज मिलेगा?", a: "हाँ। रजिस्टर करते ही हम आपका अपना पब्लिक दुकान पेज अपने आप बनाते हैं और शेयर करने के लिए एक लिंक देते हैं।" },
        { q: "क्या मैं सिर्फ़ पास के ग्राहकों को बेच सकता हूँ?", a: "हाँ। ApnaCee शहर-पहले है — आपकी दुकान आपके इलाके के लोकल ग्राहकों को दिखती है।" },
      ],
    },
    finalCta: {
      title: "अपनी दुकान को ऑनलाइन ले जाने के लिए तैयार?",
      body: "उन लोकल दुकानदारों से जुड़ें जो पहले से ApnaCee पर बेच रहे हैं। शुरू करने में सिर्फ़ 2 मिनट।",
      cta: "बेचना शुरू करें — मुफ़्त",
    },
    footer: "ApnaCee — अपनी दुकान, ऑनलाइन. भारत की लोकल दुकानों के लिए बना।",
    langToggle: { label: "भाषा", en: "English", hi: "हिन्दी" },
  },
};
