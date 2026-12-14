"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  MapPin,
  Phone,
  Clock,
  ArrowUpRight,
  Globe,
  ShieldCheck,
  Sparkles,
  Menu,
  X,
} from "lucide-react";

type Lang = "ar" | "en";
type WingKey = "dakn" | "hammam" | "cave";

interface LiveBranch {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  whatsapp?: string | null;
  googleMapsUrl?: string | null;
}

interface LiveOffer {
  id: string;
  titleAr: string;
  price: number;
  oldPrice?: number | null;
  description?: string | null;
  image: string;
  branchId?: string | null;
  isActive?: boolean;
}

interface WingSpec {
  key: WingKey;
  bookingParam: "men" | "women" | "newskin";
  logo: string;
  heroImage: string;
  heroImgPos?: string;
  secondaryImage: string;
  imageAlt: { ar: string; en: string };
  title: { ar: string; en: string };
  subtitle: { ar: string; en: string };
  manifesto: { ar: string; en: string };
  address: { ar: string; en: string };
  phone: string;
  mapUrl: string;
  rituals: {
    name: { ar: string; en: string };
    note: { ar: string; en: string };
    duration: { ar: string; en: string };
  }[];
}

const WINGS: WingSpec[] = [
  {
    key: "dakn",
    bookingParam: "men",
    logo: "/dakn-logo.jpg",
    heroImage: "/services/dakn/haircut.jpg",
    secondaryImage: "/services/dakn/beard-shave.jpg",
    imageAlt: {
      ar: "أدوات الحلاقة الذهبية المنقوشة باسم دقن الباشا على الرخام الداكن",
      en: "Engraved Dakn El Basha brushed-brass shears resting on veined marble",
    },
    title: {
      ar: "دقن الباشا",
      en: "Dakn El Basha",
    },
    subtitle: {
      ar: "صالون وسبا الباشا للرجال",
      en: "Gentlemen's Grooming & Bathhouse",
    },
    manifesto: {
      ar: "هندسة الشعر والذقن على الطريقة الكلاسيكية الراقية، تكتمل داخل قاعات الحمام المغربي الملكي والجاكوزي وجلسات الكافيار والذهب.",
      en: "Precision hair architecture and straight-razor mastery paired with private steam chambers, warm Moroccan hammams, and restorative caviar therapies.",
    },
    address: {
      ar: "73 شارع ترعة الجبل، أمام مستشفى سان بول، حدائق القبة",
      en: "73 Teret El Gabal St, opposite Saint Paul Hospital, Hadayek El Kobba",
    },
    phone: "01210103025",
    mapUrl: "https://maps.google.com/?q=73+Teret+El+Gabal+Hadayek+El+Kobba+Cairo",
    rituals: [
      {
        name: { ar: "طقس القص الهندسي ونحت اللحية بالبخار", en: "Architectural Haircut & Hot-Towel Beard Sculpt" },
        note: { ar: "قص مخصص لشكل الوجه مع منشفة الأوكالبتوس وزيوت الترطيب", en: "Bespoke silhouette cut finished with eucalyptus steam cloth and cold-pressed oils" },
        duration: { ar: "60 دقيقة", en: "60 min" },
      },
      {
        name: { ar: "الحمام الملكي الباشاوي", en: "The Imperial Basha Moroccan Hammam" },
        note: { ar: "مغطس ساخن وبارد، جاكوزي خاص، صابون مغربي وطمي عطري", en: "Thermal plunge pools, private jacuzzi, black olive soap and mineral rhassoul clay" },
        duration: { ar: "90 دقيقة", en: "90 min" },
      },
      {
        name: { ar: "ترميم الكافيار وأرجان الصحراء", en: "Royal Caviar & Atlas Argan Infusion" },
        note: { ar: "استعادة كثافة الشعر ولمعانه بتركيبات طبيعية مركزة", en: "Deep follicle restoration using pure caviar extract and warmed argan oil" },
        duration: { ar: "45 دقيقة", en: "45 min" },
      },
      {
        name: { ar: "جناح العريس الكامل", en: "The Sovereign Groom Suite" },
        note: { ar: "يوم استجمام مغلق يشمل الحمام الملكي والعناية بالبشرة والتجهيز النهائي", en: "A private pre-wedding day encompassing thermal bath, facial radiance, and final styling" },
        duration: { ar: "180 دقيقة", en: "180 min" },
      },
    ],
  },
  {
    key: "hammam",
    bookingParam: "women",
    logo: "/hammam-logo.jpg",
    heroImage: "/hammam-hero.jpg",
    heroImgPos: "object-[26%_center]",
    secondaryImage: "/services/hammam/حمام العروسة الملكي.jpg",
    imageAlt: {
      ar: "البهو الفعلي لحمام الباشا بإضاءة المشربية والرخام الملكي",
      en: "The physical marble and carved mashrabiya reception hall of Hammam El Basha",
    },
    title: {
      ar: "حمام الباشا",
      en: "Hammam El Basha",
    },
    subtitle: {
      ar: "ملاذ السيدات والسبا الملكي",
      en: "Ladies Royal Hammam & Bridal Sanctuary",
    },
    manifesto: {
      ar: "خصوصية تامة داخل صرح معماري مستوحى من الحمامات العثمانية والأندلسية؛ حيث الورد الطائفي والعود والعناية الفائقة بتجهيز العرائس.",
      en: "A secluded feminine sanctuary dressed in carved mashrabiya and warm marble—celebrating Ottoman bathing heritage, rose infusions, and bridal pampering.",
    },
    address: {
      ar: "84 شارع ترعة الجبل، كينج بارك مول، حدائق القبة",
      en: "84 Teret El Gabal St, King Park Mall, Hadayek El Kobba",
    },
    phone: "01556782015",
    mapUrl: "https://maps.google.com/?q=84+Teret+El+Gabal+Hadayek+El+Kobba+Cairo",
    rituals: [
      {
        name: { ar: "حمام العروسة الإمبراطوري", en: "Imperial Bridal Hammam Ritual" },
        note: { ar: "النيلة الزرقاء، التبريسة بالعكر الفاسي، ومسك الطهارة الأبيض", en: "Moroccan blue indigo, crimson Aker Fassi polish, and pure white musk finish" },
        duration: { ar: "120 دقيقة", en: "120 min" },
      },
      {
        name: { ar: "طقس الحمام التركي السلطاني", en: "Sultani Turkish Foam & Marble Bath" },
        note: { ar: "سحابة رغوة حريرية دافئة مع تدليك استرخائي بالأحجار الساخنة", en: "Velvet olive-foam clouds on heated marble paired with basalt hot-stone therapy" },
        duration: { ar: "90 دقيقة", en: "90 min" },
      },
      {
        name: { ar: "مراسم الذهب والهيدرافيشال", en: "24K Gold Leaf & HydraFacial Atelier" },
        note: { ar: "إشراقة فورية للبشرة برقائق الذهب والأمصال الطبية المركزة", en: "Luminous complexion renewal combining gold-leaf peptides and hydro-infusion" },
        duration: { ar: "60 دقيقة", en: "60 min" },
      },
      {
        name: { ar: "باقة الاستجمام والأخشاب الشرقية", en: "Oud & Rosewood Relaxation Journey" },
        note: { ar: "مساج سويدي كامل مع عناية متكاملة باليدين والقدمين", en: "Full-body aromatic massage completed with spa hand and foot rituals" },
        duration: { ar: "110 دقيقة", en: "110 min" },
      },
    ],
  },
  {
    key: "cave",
    bookingParam: "newskin",
    logo: "/careincave-logo.jpg",
    heroImage: "/newskin-hero.jpg",
    secondaryImage: "/services/dakn/facial-hydra-vip.jpg",
    imageAlt: {
      ar: "جناح كير إن كيف المنحوت من الحجر الجيري الدافئ وأجهزة العناية الحديثة",
      en: "Care in Cave travertine cavern suite with illuminated skincare technology",
    },
    title: {
      ar: "كير إن كيف",
      en: "Care in Cave",
    },
    subtitle: {
      ar: "واحة العناية بالبشرة والليزر",
      en: "Cavernous Skin Atelier & Laser Precision",
    },
    manifesto: {
      ar: "جدران من الحجر الجيري الطبيعي الدافئ تحتضن أحدث تقنيات تجديد البشرة والليزر في هدوء يشبه المنتجعات الجبلية الخاصة.",
      en: "Sculpted limestone walls and tranquil ambient lighting housing precision laser technology, medical facials, and bespoke dermal protocols.",
    },
    address: {
      ar: "73 شارع ترعة الجبل، الدور العلوي المخصص، حدائق القبة",
      en: "73 Teret El Gabal St, Private Upper Sanctuary, Hadayek El Kobba",
    },
    phone: "01210103025",
    mapUrl: "https://maps.google.com/?q=73+Teret+El+Gabal+Hadayek+El+Kobba+Cairo",
    rituals: [
      {
        name: { ar: "بروتوكول هيدرافيشال النحت الضوئي", en: "Hydro-Sculpt & LED Phototherapy" },
        note: { ar: "تنظيف عميق للمسام مع قناع الضوء الحيوي لتجديد الكولاجين", en: "Multi-stage hydro-dermabrasion sealed under targeted LED collagen light" },
        duration: { ar: "60 دقيقة", en: "60 min" },
      },
      {
        name: { ar: "جلسات الأوكسجين النقي وتفتيح المسام", en: "OxyGeneo Radiance Renewal" },
        note: { ar: "أوكسجين طبيعي فوري يمنح البشرة نضارة واستقراراً قبل المناسبات", en: "Bohr-effect oxygenation restoring supple radiance with zero downtime" },
        duration: { ar: "50 دقيقة", en: "50 min" },
      },
      {
        name: { ar: "تخطيط الليزر الدقيق والتبريد الذكي", en: "Cryo-Cooled Precision Laser Suite" },
        note: { ar: "أحدث أجهزة الليزر المخصصة لجميع درجات البشرة بأعلى راحة", en: "Dual-wavelength calibrated laser sessions tailored gently for every skin tone" },
        duration: { ar: "40 دقيقة", en: "40 min" },
      },
      {
        name: { ar: "علاج الكافيار والفيتامينات المركزة", en: "Meso-Botanical Vitamin Infusion" },
        note: { ar: "تغذية مخملية للوجه والرقبة بتركيبات أصلية", en: "Concentrated botanical and peptide delivery for velvety tone and elasticity" },
        duration: { ar: "45 دقيقة", en: "45 min" },
      },
    ],
  },
];

const CURATED_GALLERY = [
  {
    image: "/services/dakn/oil-argan.jpg",
    house: { ar: "دقن الباشا", en: "Dakn El Basha" },
    title: { ar: "أباريق النحاس المنقوشة وزيوت الأرجان المعتقة", en: "Engraved Brass Vessel & Aged Argan Elixir" },
    body: {
      ar: "نستحضر تفاصيل الضيافة القاهرية الأصيلة؛ من صب الزيوت الدافئة من النحاس المطروق يدوياً إلى أدق لمسات التعطير بالعود والمسك.",
      en: "Hand-hammered brass vessels pour warmed botanical elixirs while pure oud and musk anchor every gentleman's departure.",
    },
  },
  {
    image: "/services/hammam/الحمام الملكي الامبراطوري.jpg",
    house: { ar: "حمام الباشا", en: "Hammam El Basha" },
    title: { ar: "قباب البخار المعطرة وبتلات الورد الطائفي", en: "Steam Domes & Taif Rose Hydro-Baths" },
    body: {
      ar: "قاعات رخامية مصممة لعزل صخب المدينة تماماً؛ ساعتان من الدفء والخصوصية الكاملة تجدد الحواس وتمنح البشرة ملمساً حريرياً.",
      en: "Vaulted marble halls isolate the city entirely, trading Cairo's pulse for mineral steam, organic clays, and unhurried quietude.",
    },
  },
  {
    image: "/services/dakn/caviar-royal.jpg",
    house: { ar: "كير إن كيف", en: "Care in Cave" },
    title: { ar: "تركيبات الكافيار والذهب الخاصة بمجموعة الباشا", en: "Signature Caviar & Peptide Apothecary" },
    body: {
      ar: "مختارات عناية فائقة التركز تُحفظ في أوعية داكنة لحماية مكوناتها النشطة، وتُوظف وفق تقييم دقيق لكل زائر.",
      en: "Small-batch active concentrates housed in dark crystal vessels and calibrated personally for every skin and scalp profile.",
    },
  },
];

const TRANSLATIONS = {
  ar: {
    brandHeader: "دار الباشا",
    brandSub: "حدائق القبة • القاهرة",
    navWings: "الأجنحة الثلاثة",
    navCraft: "الحرفة والمكان",
    navRituals: "قائمة الطقوس",
    navSanctuary: "العناوين والضيافة",
    staffLogin: "بوابة الطاقم",
    bookNow: "احجز زيارتك",
    heroTitle: "صرح الباشا للفخامة القاهرية",
    heroDesc:
      "ثلاثة أجنحة متفردة في قلب القاهرة تجمع بين إرث الحمامات الشرقية الأصيلة، هندسة الإطلالة الرجالية، وتقنيات العناية الحديثة بالبشرة داخل عمارة حجرية دافئة.",
    exploreWing: "استكشف الجناح",
    reserveWing: "احجز هذا الجناح",
    ritualTitle: "فلسفة الإتقان في كل تفصيلة",
    ritualDesc:
      "لم نصمم مجرد صالون للحلاقة أو سبا تقليدي، بل مسرحاً هادئاً يبدأ بلحظة استقبالك بالضيافة الشرقية وينتهي بإطلالة متقنة تعكس حضورك.",
    atelierHeading: "مختارات الأجنحة الثلاثة",
    atelierSub: "تصفح الطقوس الأساسية لكل دار، واضغط لحجز الموعد مباشرة عبر المنصة السحابية.",
    liveOffersHeading: "باقات القصر المتاحة حالياً",
    liveOffersNote: "أسعار محدثة مباشرة من إدارة الصرح — اضغط لاختيار الموعد.",
    currency: "جنيه",
    bookSuite: "حجز الباقة",
    visitHeading: "مقرات الضيافة في القاهرة",
    visitSub: "نستقبلكم يومياً من الحادية عشرة صباحاً حتى الواحدة بعد منتصف الليل، مع تخصيص يوم الإثنين لأعمال التعقيم الشاملة.",
    hoursLabel: "ساعات الاستقبال",
    hoursValue: "11:00 صباحاً – 01:00 بعد منتصف الليل",
    mapAction: "الاتجاهات عبر الخريطة",
    callConcierge: "التواصل المباشر",
    careersLink: "الانضمام لفريق الباشا",
    bookingPortalLink: "بوابة الحجوزات الإلكترونية",
    copyright: "دار الباشا الملكية — حدائق القبة، القاهرة",
  },
  en: {
    brandHeader: "Maison Al Basha",
    brandSub: "Hadayek El Kobba, Cairo",
    navWings: "The Three Wings",
    navCraft: "Craft & Space",
    navRituals: "Signature Rituals",
    navSanctuary: "Sanctuaries",
    staffLogin: "Staff Portal",
    bookNow: "Reserve a Visit",
    heroTitle: "Cairo's Sanctuary of Grooming & Royal Bath",
    heroDesc:
      "Three distinct pavilions beneath one royal standard: precision gentlemen's barbering, secluded Ottoman thermal hammams for ladies, and serene limestone skincare.",
    exploreWing: "Inspect Pavilion",
    reserveWing: "Reserve This Wing",
    ritualTitle: "Architecture Crafted for Unhurried Presence",
    ritualDesc:
      "Every threshold replaces the rush of the city with warmed limestone, carved mashrabiya, and rituals calibrated to restore poise from crown to toe.",
    atelierHeading: "Rituals Across the Three Houses",
    atelierSub: "Select any pavilion to examine its signature treatments before booking your chair or private suite.",
    liveOffersHeading: "Active Palace Suites",
    liveOffersNote: "Live seasonal suites published directly by Maison management.",
    currency: "EGP",
    bookSuite: "Reserve Suite",
    visitHeading: "Addresses & Personal Concierge",
    visitSub: "Welcoming guests daily from 11:00 AM until 1:00 AM, reserving Mondays for sanctuary sterilization and rest.",
    hoursLabel: "Reception Hours",
    hoursValue: "11:00 AM – 01:00 AM Daily",
    mapAction: "Open Maps Directions",
    callConcierge: "Direct Concierge",
    careersLink: "Careers at Al Basha",
    bookingPortalLink: "Online Booking System",
    copyright: "Maison Al Basha VIP — Cairo",
  },
} as const;

export default function AlBashaShowcase() {
  const [lang, setLang] = useState<Lang>("ar");
  const [activeWing, setActiveWing] = useState<WingKey>("dakn");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [liveBranches, setLiveBranches] = useState<LiveBranch[]>([]);
  const [liveOffers, setLiveOffers] = useState<LiveOffer[]>([]);

  const isAr = lang === "ar";
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    let active = true;
    async function loadLive() {
      try {
        const [bRes, oRes] = await Promise.all([
          fetch("/api/branches", { cache: "no-store" }),
          fetch("/api/offers?activeOnly=true", { cache: "no-store" }),
        ]);
        const [bData, oData] = await Promise.all([bRes.json(), oRes.json()]);
        if (!active) return;
        if (bData?.success && Array.isArray(bData.branches)) {
          setLiveBranches(bData.branches);
        }
        if (oData?.success && Array.isArray(oData.offers)) {
          // Keep clean authentic offers (exclude obvious test entries)
          const curated = oData.offers.filter(
            (o: LiveOffer) =>
              o.isActive !== false &&
              !String(o.titleAr || "").toLowerCase().includes("backedge") &&
              !String(o.image || "").startsWith("/api/images/")
          );
          setLiveOffers(curated);
        }
      } catch {}
    }
    loadLive();
    return () => {
      active = false;
    };
  }, []);

  const currentWingSpec = WINGS.find((w) => w.key === activeWing) || WINGS[0];

  // Match live DB branch data when available so any admin edits reflect automatically
  const resolveWingBranch = (w: WingSpec): LiveBranch | undefined => {
    const codeMap: Record<WingKey, string> = {
      dakn: "BR-DAKN-MEN",
      hammam: "BR-HAMMAM-WOMEN",
      cave: "BR-NEWSKIN",
    };
    return liveBranches.find((b) => b.code === codeMap[w.key]);
  };

  return (
    <div
      dir={isAr ? "rtl" : "ltr"}
      lang={isAr ? "ar" : "en"}
      className={`min-h-screen bg-[#FBF9F4] text-[#161412] selection:bg-[#9E7328] selection:text-white ${
        isAr ? "font-sans" : "font-sans"
      }`}
    >
      {/* ────────────────────────────────────────────────────────────
          1. ARCHITECTURAL MASTHEAD
         ──────────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 bg-[#FBF9F4]/92 backdrop-blur-md border-b border-[#E3D9C6]">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
          {/* Crest & House Title */}
          <Link href="/" className="flex items-center gap-3.5 group shrink-0">
            <div className="w-11 h-11 rounded-full overflow-hidden border border-[#9E7328]/50 bg-[#161412] p-0.5 shadow-sm transition-transform duration-500 group-hover:scale-105">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/dakn-logo.jpg" alt="Al Basha Crest" className="w-full h-full object-cover rounded-full" />
            </div>
            <div className="leading-tight">
              <div
                className={`text-xl sm:text-2xl font-bold text-[#161412] tracking-normal ${
                  isAr ? "font-display-ar" : "font-display-en text-2xl sm:text-3xl"
                }`}
              >
                {t.brandHeader}
              </div>
              <div className="text-[11px] font-semibold text-[#7A6A52]">{t.brandSub}</div>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7 text-[13px] font-bold text-[#4A4136]">
            <a href="#wings" className="hover:text-[#9E7328] transition-colors">
              {t.navWings}
            </a>
            <a href="#craft" className="hover:text-[#9E7328] transition-colors">
              {t.navCraft}
            </a>
            <a href="#rituals" className="hover:text-[#9E7328] transition-colors">
              {t.navRituals}
            </a>
            <a href="#sanctuary" className="hover:text-[#9E7328] transition-colors">
              {t.navSanctuary}
            </a>
          </nav>

          {/* Right Controls: Language Switch, Quiet Staff Entry, Primary Reservation Button */}
          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="py-2 px-3 rounded-full border border-[#D8CCB6] hover:border-[#9E7328] text-xs font-bold text-[#3D352C] flex items-center gap-1.5 transition cursor-pointer bg-white/70"
              aria-label="Switch language"
            >
              <Globe className="w-3.5 h-3.5 text-[#9E7328]" />
              <span>{isAr ? "English" : "العربية"}</span>
            </button>

            <Link
              href="/login"
              className="py-2 px-3.5 text-xs font-bold text-[#5C5449] hover:text-[#161412] transition"
            >
              {t.staffLogin}
            </Link>

            <Link
              href="/booking"
              className="py-2.5 px-6 rounded-full bg-[#161412] hover:bg-[#9E7328] text-[#FBF9F4] text-xs font-bold transition-colors duration-300 shadow-sm"
            >
              {t.bookNow}
            </Link>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(isAr ? "en" : "ar")}
              className="py-1.5 px-2.5 rounded-full border border-[#D8CCB6] text-[11px] font-bold text-[#161412] bg-white"
            >
              {isAr ? "EN" : "عربي"}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-full border border-[#D8CCB6] bg-white text-[#161412]"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E3D9C6] bg-[#FBF9F4] px-5 py-5 space-y-4">
            <div className="flex flex-col gap-3 text-sm font-bold text-[#2D2720]">
              <a href="#wings" onClick={() => setMobileMenuOpen(false)}>
                {t.navWings}
              </a>
              <a href="#craft" onClick={() => setMobileMenuOpen(false)}>
                {t.navCraft}
              </a>
              <a href="#rituals" onClick={() => setMobileMenuOpen(false)}>
                {t.navRituals}
              </a>
              <a href="#sanctuary" onClick={() => setMobileMenuOpen(false)}>
                {t.navSanctuary}
              </a>
            </div>
            <div className="pt-3 border-t border-[#E3D9C6] flex items-center gap-3">
              <Link
                href="/booking"
                className="flex-1 py-3 rounded-full bg-[#161412] text-white text-center text-xs font-bold"
              >
                {t.bookNow}
              </Link>
              <Link
                href="/login"
                className="py-3 px-4 rounded-full border border-[#D8CCB6] text-xs font-bold text-[#4A4136]"
              >
                {t.staffLogin}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* ────────────────────────────────────────────────────────────
          2. HERO STATEMENT & ARCHITECTURAL TRIPTYCH PAVILION
         ──────────────────────────────────────────────────────────── */}
      <section id="wings" className="pt-8 sm:pt-10 pb-14 px-4 sm:px-8 max-w-7xl mx-auto maison-hero-enter">
        {/* Monumental Opening Statement */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-end pb-8 sm:pb-10 border-b border-[#E3D9C6]">
          <div className="lg:col-span-7">
            <h1
              className={`text-4xl sm:text-5xl lg:text-6xl font-bold text-[#161412] leading-[1.18] ${
                isAr ? "font-display-ar" : "font-display-en text-5xl sm:text-6xl lg:text-[66px]"
              }`}
            >
              {t.heroTitle}
            </h1>
          </div>
          <div className="lg:col-span-5 space-y-5">
            <p className="text-sm sm:text-base text-[#4F473D] leading-relaxed max-w-xl">
              {t.heroDesc}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/booking?branch=${currentWingSpec.bookingParam}`}
                className="py-3 px-7 rounded-full bg-[#9E7328] hover:bg-[#825D1E] text-white text-xs sm:text-sm font-bold transition-colors shadow-sm"
              >
                {t.reserveWing}
              </Link>
              <a
                href="#rituals"
                className="py-3 px-6 rounded-full border border-[#CDBE9F] hover:border-[#161412] text-[#161412] text-xs sm:text-sm font-bold transition-colors bg-white/60"
              >
                {t.navRituals}
              </a>
            </div>
          </div>
        </div>

        {/* Interactive Three-Wing Pavilion Triptych */}
        <div className="pt-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {WINGS.map((wing) => {
            const isExpanded = activeWing === wing.key;
            const liveB = resolveWingBranch(wing);
            return (
              <article
                key={wing.key}
                onMouseEnter={() => setActiveWing(wing.key)}
                onClick={() => setActiveWing(wing.key)}
                className={`group relative overflow-hidden rounded-[26px] border transition-all duration-700 cursor-pointer flex flex-col justify-between min-h-[430px] sm:min-h-[500px] ${
                  isExpanded
                    ? "lg:col-span-6 border-[#9E7328] shadow-2xl shadow-[#9E7328]/10"
                    : "lg:col-span-3 border-[#DFD5C3] hover:border-[#9E7328]/60"
                }`}
              >
                {/* Full-bleed Framed Photograph */}
                <div className="absolute inset-0 bg-[#161412]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={wing.heroImage}
                    alt={wing.imageAlt[lang]}
                    className={`w-full h-full object-cover ${wing.heroImgPos || "object-center"} transition-transform duration-1000 ${
                      isExpanded ? "scale-105 opacity-95" : "scale-100 opacity-80 group-hover:scale-105"
                    }`}
                  />
                  <div
                    className={`absolute inset-0 transition-opacity duration-500 ${
                      isExpanded
                        ? "bg-gradient-to-t from-[#161412] via-[#161412]/50 to-transparent"
                        : "bg-gradient-to-t from-[#161412]/95 via-[#161412]/60 to-[#161412]/20"
                    }`}
                  />
                </div>

                {/* Top Monogram Crest */}
                <div className="relative z-10 p-5 sm:p-6 flex items-start justify-between gap-3">
                  <div className="w-12 h-12 rounded-2xl overflow-hidden border border-[#C99E48]/70 bg-[#161412] p-0.5 shadow-lg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={wing.logo} alt={wing.title[lang]} className="w-full h-full object-cover rounded-xl" />
                  </div>
                  <span
                    className={`py-1 px-3 rounded-full text-[11px] font-bold backdrop-blur-md border ${
                      isExpanded
                        ? "bg-[#9E7328] text-white border-[#C99E48]"
                        : "bg-white/15 text-[#F7F1E5] border-white/25"
                    }`}
                  >
                    {wing.subtitle[lang]}
                  </span>
                </div>

                {/* Bottom Pavilion Details */}
                <div className="relative z-10 p-5 sm:p-7 space-y-3 text-white">
                  <h2
                    className={`text-2xl sm:text-3xl font-bold leading-tight ${
                      isAr ? "font-display-ar" : "font-display-en text-3xl sm:text-4xl"
                    }`}
                  >
                    {wing.title[lang]}
                  </h2>

                  {isExpanded && (
                    <div className="space-y-4">
                      <p className="text-xs sm:text-sm text-[#EFE8DA] leading-relaxed max-w-lg">
                        {wing.manifesto[lang]}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                        <span className="text-[11px] text-[#E3D9C6] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#D8B467] shrink-0" />
                          <span>{liveB?.address && isAr ? liveB.address : wing.address[lang]}</span>
                        </span>
                        <Link
                          href={`/booking?branch=${wing.bookingParam}`}
                          onClick={(e) => e.stopPropagation()}
                          className="py-2 px-5 rounded-full bg-white text-[#161412] hover:bg-[#D8B467] text-xs font-bold transition inline-flex items-center gap-1.5 shrink-0"
                        >
                          <span>{t.reserveWing}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <div className="maison-rule max-w-7xl mx-auto" />

      {/* ────────────────────────────────────────────────────────────
          3. SPATIAL MANIFESTO & PHOTO ESSAY
         ──────────────────────────────────────────────────────────── */}
      <section id="craft" className="py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto space-y-16">
        <div className="max-w-3xl space-y-4">
          <h2
            className={`text-3xl sm:text-4xl lg:text-5xl font-bold text-[#161412] leading-snug ${
              isAr ? "font-display-ar" : "font-display-en text-4xl sm:text-5xl"
            }`}
          >
            {t.ritualTitle}
          </h2>
          <p className="text-sm sm:text-base text-[#5C5449] leading-relaxed">
            {t.ritualDesc}
          </p>
        </div>

        <div className="space-y-14 sm:space-y-20">
          {CURATED_GALLERY.map((item, idx) => {
            const reverse = idx % 2 === 1;
            return (
              <div
                key={idx}
                className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
              >
                <div className={`lg:col-span-7 ${reverse ? "lg:order-2" : ""}`}>
                  <div className="rounded-[24px] overflow-hidden border border-[#E3D9C6] bg-white p-2.5 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.image}
                      alt={item.title[lang]}
                      className="w-full aspect-[16/10] object-cover rounded-[18px]"
                    />
                  </div>
                </div>

                <div className={`lg:col-span-5 space-y-4 ${reverse ? "lg:order-1" : ""}`}>
                  <span className="inline-block py-1 px-3.5 rounded-full bg-[#F2ECE0] border border-[#DDD1BC] text-[#825D1E] text-xs font-bold">
                    {item.house[lang]}
                  </span>
                  <h3
                    className={`text-2xl sm:text-3xl font-bold text-[#161412] leading-snug ${
                      isAr ? "font-display-ar" : "font-display-en text-3xl sm:text-4xl"
                    }`}
                  >
                    {item.title[lang]}
                  </h3>
                  <p className="text-sm sm:text-base text-[#4F473D] leading-relaxed">
                    {item.body[lang]}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          4. CURATED ATELIER LEDGER (3 WINGS INTERACTIVE SHOWCASE)
         ──────────────────────────────────────────────────────────── */}
      <section id="rituals" className="bg-[#F4EFE4] border-y border-[#E3D9C6] py-16 sm:py-24 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-[#DDD1BC] pb-8">
            <div className="space-y-3 max-w-2xl">
              <h2
                className={`text-3xl sm:text-4xl font-bold text-[#161412] ${
                  isAr ? "font-display-ar" : "font-display-en text-4xl sm:text-5xl"
                }`}
              >
                {t.atelierHeading}
              </h2>
              <p className="text-sm text-[#5C5449] leading-relaxed">{t.atelierSub}</p>
            </div>

            {/* Wing Selector Tabs */}
            <div className="flex flex-wrap gap-2">
              {WINGS.map((w) => {
                const selected = w.key === activeWing;
                return (
                  <button
                    key={w.key}
                    type="button"
                    onClick={() => setActiveWing(w.key)}
                    className={`py-2.5 px-5 rounded-full text-xs font-bold border transition cursor-pointer ${
                      selected
                        ? "bg-[#161412] text-[#FBF9F4] border-[#161412]"
                        : "bg-white text-[#4A4136] border-[#D8CCB6] hover:border-[#9E7328]"
                    }`}
                  >
                    {w.title[lang]}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Pavilion Asymmetric Ledger */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            {/* Editorial Plate */}
            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-[24px] overflow-hidden border border-[#DDD1BC] bg-white p-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentWingSpec.secondaryImage}
                  alt={currentWingSpec.title[lang]}
                  className="w-full aspect-[4/3] object-cover rounded-[18px]"
                />
              </div>
              <div className="p-5 rounded-2xl bg-white border border-[#E3D9C6] flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-sm text-[#161412]">{currentWingSpec.title[lang]}</div>
                  <div className="text-xs text-[#6E6354] mt-0.5">{currentWingSpec.subtitle[lang]}</div>
                </div>
                <Link
                  href={`/booking?branch=${currentWingSpec.bookingParam}`}
                  className="py-2.5 px-5 rounded-full bg-[#9E7328] hover:bg-[#825D1E] text-white text-xs font-bold transition shrink-0"
                >
                  {t.reserveWing}
                </Link>
              </div>
            </div>

            {/* Clean Architectural Ledger Lines */}
            <div className="lg:col-span-7 divide-y divide-[#DDD1BC] border-t border-b border-[#DDD1BC]">
              {currentWingSpec.rituals.map((ritual, idx) => (
                <div
                  key={idx}
                  className="py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-xl">
                    <h3 className="text-lg font-bold text-[#161412]">{ritual.name[lang]}</h3>
                    <p className="text-xs sm:text-sm text-[#5C5449] leading-relaxed">
                      {ritual.note[lang]}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="py-1 px-3 rounded-full bg-white border border-[#DDD1BC] text-xs font-bold text-[#6E6354]">
                      {ritual.duration[lang]}
                    </span>
                    <Link
                      href={`/booking?branch=${currentWingSpec.bookingParam}`}
                      className="text-xs font-bold text-[#9E7328] hover:text-[#161412] transition inline-flex items-center gap-1"
                    >
                      <span>{t.bookNow}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Live Database Seasonal Suites (only clean active suites) */}
          {liveOffers.length > 0 && (
            <div className="pt-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div>
                  <h3
                    className={`text-2xl sm:text-3xl font-bold text-[#161412] ${
                      isAr ? "font-display-ar" : "font-display-en text-3xl"
                    }`}
                  >
                    {t.liveOffersHeading}
                  </h3>
                  <p className="text-xs text-[#6E6354] mt-1">{t.liveOffersNote}</p>
                </div>
                <Link
                  href="/booking"
                  className="text-xs font-bold text-[#9E7328] hover:text-[#161412] inline-flex items-center gap-1"
                >
                  <span>{t.bookingPortalLink}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                {liveOffers.slice(0, 4).map((offer) => {
                  const matchedBranch = liveBranches.find((b) => b.id === offer.branchId);
                  const branchQuery =
                    matchedBranch?.code === "BR-HAMMAM-WOMEN"
                      ? "women"
                      : matchedBranch?.code === "BR-NEWSKIN"
                      ? "newskin"
                      : "men";
                  const cleanImg = offer.image?.includes("ladies-jacuzzi")
                    ? "/services/hammam/الحمام الملكي الامبراطوري.jpg"
                    : offer.image?.includes("ladies-bridal-spa")
                    ? "/services/hammam/حمام العروسة الملكي.jpg"
                    : offer.image;

                  return (
                    <div
                      key={offer.id}
                      className="rounded-[20px] bg-white border border-[#E3D9C6] overflow-hidden flex flex-col justify-between"
                    >
                      <div className="aspect-[4/3] overflow-hidden bg-[#EAE3D5]">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={cleanImg}
                          alt={offer.titleAr}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                        <div className="space-y-1">
                          <h4 className="font-bold text-sm text-[#161412] line-clamp-2">{offer.titleAr}</h4>
                          {matchedBranch && (
                            <div className="text-[11px] font-semibold text-[#7A6A52]">{matchedBranch.name}</div>
                          )}
                        </div>
                        <div className="pt-3 border-t border-[#EFE8DA] flex items-center justify-between">
                          <div>
                            <span className="text-base font-bold text-[#9E7328]">
                              {Number(offer.price).toLocaleString()} {t.currency}
                            </span>
                            {offer.oldPrice && offer.oldPrice > offer.price && (
                              <span className="text-[11px] text-[#9B8F7E] line-through mx-1.5">
                                {Number(offer.oldPrice).toLocaleString()}
                              </span>
                            )}
                          </div>
                          <Link
                            href={`/booking?branch=${branchQuery}`}
                            className="py-1.5 px-3.5 rounded-full bg-[#161412] hover:bg-[#9E7328] text-white text-[11px] font-bold transition"
                          >
                            {t.bookSuite}
                          </Link>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          5. SANCTUARY ADDRESSES & PERSONAL CONCIERGE
         ──────────────────────────────────────────────────────────── */}
      <section id="sanctuary" className="py-16 sm:py-24 px-4 sm:px-8 max-w-7xl mx-auto space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end border-b border-[#E3D9C6] pb-8">
          <div className="lg:col-span-7 space-y-3">
            <h2
              className={`text-3xl sm:text-4xl font-bold text-[#161412] ${
                isAr ? "font-display-ar" : "font-display-en text-4xl sm:text-5xl"
              }`}
            >
              {t.visitHeading}
            </h2>
            <p className="text-sm text-[#5C5449] leading-relaxed max-w-xl">{t.visitSub}</p>
          </div>
          <div className="lg:col-span-5 flex items-center gap-3 lg:justify-end">
            <div className="p-3.5 rounded-2xl bg-white border border-[#E3D9C6] flex items-center gap-3">
              <Clock className="w-5 h-5 text-[#9E7328] shrink-0" />
              <div className="text-xs">
                <div className="font-bold text-[#7A6A52]">{t.hoursLabel}</div>
                <div className="font-bold text-[#161412] mt-0.5">{t.hoursValue}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {WINGS.map((w) => {
            const liveB = resolveWingBranch(w);
            const phone = liveB?.phone || w.phone;
            const addr = liveB?.address && isAr ? liveB.address : w.address[lang];
            const mapUrl = liveB?.googleMapsUrl || w.mapUrl;

            return (
              <div
                key={w.key}
                className="p-6 rounded-[24px] bg-white border border-[#E3D9C6] flex flex-col justify-between space-y-6"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#DDD1BC] bg-[#161412] shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={w.logo} alt={w.title[lang]} className="w-full h-full object-cover" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-[#161412]">{w.title[lang]}</h3>
                      <p className="text-xs text-[#7A6A52]">{w.subtitle[lang]}</p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-[#4F473D] leading-relaxed flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-[#9E7328] shrink-0 mt-0.5" />
                    <span>{addr}</span>
                  </p>
                </div>

                <div className="pt-4 border-t border-[#EFE8DA] flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
                  <a
                    href={`tel:${phone}`}
                    className="py-2 px-3.5 rounded-full bg-[#FBF9F4] border border-[#DDD1BC] hover:border-[#9E7328] text-[#161412] inline-flex items-center gap-1.5 transition"
                  >
                    <Phone className="w-3.5 h-3.5 text-[#9E7328]" />
                    <span dir="ltr">{phone}</span>
                  </a>
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2 px-3.5 rounded-full text-[#9E7328] hover:text-[#161412] inline-flex items-center gap-1 transition"
                  >
                    <span>{t.mapAction}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ────────────────────────────────────────────────────────────
          6. QUIET ARCHITECTURAL FOOTER
         ──────────────────────────────────────────────────────────── */}
      <footer className="border-t border-[#E3D9C6] bg-[#F4EFE4] py-8 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5C5449] font-bold">
          <div className="flex items-center gap-3">
            <Sparkles className="w-4 h-4 text-[#9E7328]" />
            <span>{t.copyright}</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <Link href="/booking" className="hover:text-[#161412] transition">
              {t.bookingPortalLink}
            </Link>
            <Link href="/careers" className="hover:text-[#161412] transition">
              {t.careersLink}
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 hover:text-[#161412] transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#9E7328]" />
              <span>{t.staffLogin}</span>
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
