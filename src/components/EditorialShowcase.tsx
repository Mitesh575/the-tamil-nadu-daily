import { ArrowUpRight, CloudLightning, GraduationCap, Landmark, Plus } from "lucide-react";
import { useState } from "react";
import type { LanguageCode, NavSectionId } from "../types/news";

interface EditorialShowcaseProps {
  lang: LanguageCode;
  onJumpToSection: (section: NavSectionId) => void;
}

export function EditorialShowcase({ lang, onJumpToSection }: EditorialShowcaseProps) {
  const isTa = lang === "ta";
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const wireSteps = [
    {
      num: "01",
      title: isTa ? "பொது RSS சேகரிப்பு" : "LIVE WIRE INGESTION",
      body: isTa
        ? "தி இந்து, தினமலர், தினமணி, டைம்ஸ் ஆஃப் இந்தியா சென்னை மற்றும் நியூஸ்18 தமிழ்நாடு ஊடகங்களில் இருந்து 15 நிமிடங்களுக்கு ஒருமுறை செய்திகள் பெறப்படுகின்றன."
        : "Every fifteen minutes our pressroom service polls 21 public Tamil Nadu RSS wires—stripping ad clutter while preserving full leads and imagery.",
    },
    {
      num: "02",
      title: isTa ? "10 பிரிவுகள் & 38 மாவட்டங்கள்" : "CLASSIFICATION & DISTRICT INDEX",
      body: isTa
        ? "ஒவ்வொரு செய்தியும் 10 பிரிவுகளாகவும், தமிழ்நாட்டின் 38 மாவட்டங்களாகவும், அவசர முக்கியச் செய்தியாகவும் தானாக வகைப்படுத்தப்படுகிறது."
        : "Each dispatch is scored for urgency, routed into one of 10 editorial desks, and tagged against all 38 Tamil Nadu districts.",
    },
    {
      num: "03",
      title: isTa ? "முழு செய்தி & இருமொழி வாசிப்பு" : "FULL DISPATCH & BILINGUAL PRINT",
      body: isTa
        ? "அட்டவணை அல்லது பத்தியில் உள்ள எந்தச் செய்தியையும் கிளிக் செய்து முழு விவரத்தையும் தமிழிலும் ஆங்கிலத்திலும் உடனே வாசிக்கலாம்."
        : "Click any headline to open the full broadsheet reader modal, switch EN / தமிழ் on demand, or file clippings locally.",
    },
  ];

  const beats: Array<{
    kicker: string;
    title: string;
    desc: string;
    cta: string;
    target: NavSectionId;
    icon: JSX.Element;
  }> = [
    {
      kicker: isTa ? "தலைமைச் செயலகம்" : "SECRETARIAT & LAW",
      title: isTa ? "மாநில அரசியல் & நீதிமன்றத் தீர்ப்புகள்" : "Policy, Cabinet & High Court Beats",
      desc: isTa
        ? "சட்டப்பேரவை அறிவிப்புகள், பட்ஜெட் மற்றும் சென்னை உயர்நீதிமன்ற உத்தரவுகளை உடனுக்குடன் பின்தொடரவும்."
        : "Track Fort St. George announcements, Madras High Court verdicts, and state alliances in one chronological ledger.",
      cta: isTa ? "அரசியல் பிரிவு" : "OPEN POLITICS DESK",
      target: "politics",
      icon: <Landmark size={22} strokeWidth={1.5} />,
    },
    {
      kicker: isTa ? "வானிலை & மாவட்டங்கள்" : "IMD & 38 DISTRICTS",
      title: isTa ? "மழை எச்சரிக்கை & அணை நிலவரம்" : "Weather Alerts & Civic Infrastructure",
      desc: isTa
        ? "சென்னை வானிலை மைய எச்சரிக்கைகள், மேட்டூர்-செம்பரம்பாக்கம் நீர்நிலை நிலவரம் மற்றும் மாவட்டச் செய்திகள்."
        : "Monitor regional rain alerts, cyclone tracks, Metro Rail expansions, and collectorate notices from Chennai to Kanniyakumari.",
      cta: isTa ? "வானிலை பிரிவு" : "OPEN WEATHER DESK",
      target: "weather",
      icon: <CloudLightning size={22} strokeWidth={1.5} />,
    },
    {
      kicker: isTa ? "மாணவர் & TNPSC" : "CAMPUS & TNPSC",
      title: isTa ? "கல்வி, வேலைவாய்ப்பு & தொழில்நுட்பம்" : "Exams, Universities & Deep Tech",
      desc: isTa
        ? "TNPSC, நீட், அண்ணா பல்கலைக்கழகம் மற்றும் ஐஐடி மெட்ராஸ் ஆய்வுச் செய்திகளை இரு மொழிகளிலும் ஒப்பிடவும்."
        : "Follow TNPSC schedules, IIT Madras breakthroughs, ISRO Kulasekarapattinam updates, and Tamil Nadu startup coverage.",
      cta: isTa ? "கல்வி பிரிவு" : "OPEN EDUCATION DESK",
      target: "education",
      icon: <GraduationCap size={22} strokeWidth={1.5} />,
    },
  ];

  const faqs = [
    {
      q: isTa
        ? "செய்திகள் எவ்வளவு நேரத்திற்கு ஒருமுறை புதுப்பிக்கப்படும்?"
        : "How frequently does the Tamil Nadu edition refresh?",
      a: isTa
        ? "ஒவ்வொரு 15 நிமிடங்களுக்கும் தானாகப் புதுப்பிக்கப்படும். மேல் பட்டையில் உள்ள 'புதுப்பி' பொத்தானை அழுத்தி உடனடியாகவும் புதுப்பிக்கலாம்."
        : "The dashboard automatically refreshes every 15 minutes with a live countdown in the masthead. You can also force an immediate wire update anytime via Refresh Wire.",
    },
    {
      q: isTa
        ? "முழு செய்தி விவரங்களை எவ்வாறு பார்ப்பது?"
        : "How do I read full article details instead of just the brief summary?",
      a: isTa
        ? "அட்டவணை அல்லது பத்தி வரிசையில் உள்ள எந்தச் செய்தியையும் கிளிக் செய்தால் முழு செய்தி சாளரம் திறக்கும்; அதில் முழு கட்டுரையையும் தமிழிலும் ஆங்கிலத்திலும் படிக்கலாம்."
        : "Click any row in the Ledger Table, any card in Columns view, or any Front Page dispatch to open the Full Dispatch Modal, which fetches full publisher paragraphs on demand.",
    },
    {
      q: isTa
        ? "சேமித்த செய்திகள் எங்கே சேமிக்கப்படுகின்றன?"
        : "Where are my saved clippings stored?",
      a: isTa
        ? "நீங்கள் சேமிக்கும் செய்திகள் அனைத்தும் உங்கள் உலாவியின் localStorage-இல் பாதுகாப்பாகச் சேமிக்கப்படும்."
        : "Clippings are stored locally in your browser's localStorage so they stay available across page reloads even after live RSS feeds rotate.",
    },
  ];

  const scrollToDesk = (section: NavSectionId) => {
    onJumpToSection(section);
    document.getElementById("news-desk")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <div className="np-ornament" aria-hidden="true">
        ✧ ✧ ✧
      </div>

      {/* Inverted Ink-Black Section: How the Wire Desk Operates */}
      <section id="how-it-works" className="np-inverted-section" aria-label="Wire desk process">
        <div className="np-container">
          <div className="np-section-header is-inverted">
            <span className="np-kicker mono">
              {isTa ? "செயல்முறை · SECTION C" : "SECTION C · PRESSROOM WORKFLOW"}
            </span>
            <h2 className="np-section-h2">
              {isTa ? "செய்தித் தொகுப்பு முறை" : "From Wire Feed To Broadsheet"}
            </h2>
          </div>

          <div className="np-inverted-grid">
            {wireSteps.map((step) => (
              <div key={step.num} className="np-inverted-cell">
                <div className="np-inverted-num mono">{step.num}</div>
                <h3>{step.title}</h3>
                <p className="np-justified">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5-Col / 7-Col Asymmetric Editorial Beats & Reader Notes */}
      <section id="beats" className="np-section" aria-label="Specialized reader desks">
        <div className="np-container">
          <div className="np-grid-12 np-collapsed-grid">
            <div className="np-col-5 np-cell-r np-beats-intro">
              <span className="np-kicker mono">
                {isTa ? "பிரிவு B · வாசகர் வழிகாட்டி" : "SECTION B · READER DESKS"}
              </span>
              <h2 className="np-section-h2">
                {isTa ? "முக்கியத் துறைகளை உடனே திறக்கவும்" : "Jump Straight To Your Beat"}
              </h2>
              <p className="np-dropcap-para">
                {isTa
                  ? "அரசியல், வானிலை எச்சரிக்கை, அல்லது TNPSC கல்விச் செய்திகள் எதுவாக இருந்தாலும், ஒரு கிளிக்கில் அந்தப் பிரிவின் நேரலைச் செய்திகளுக்குச் செல்லலாம்."
                  : "Whether you are monitoring Fort St. George policy shifts, district collector rain advisories, or competitive exam announcements, select a beat to filter the ledger immediately."}
              </p>
            </div>

            <div className="np-col-7 np-beats-stack">
              {beats.map((b) => (
                <article
                  key={b.title}
                  className="np-beat-row hard-shadow-hover is-clickable"
                  onClick={() => scrollToDesk(b.target)}
                >
                  <div className="np-icon-box" aria-hidden="true">
                    {b.icon}
                  </div>
                  <div className="np-beat-body">
                    <span className="np-beat-kicker mono">{b.kicker}</span>
                    <h3>{b.title}</h3>
                    <p>{b.desc}</p>
                  </div>
                  <button
                    type="button"
                    className="np-btn np-btn-outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      scrollToDesk(b.target);
                    }}
                  >
                    <span>{b.cta}</span>
                    <ArrowUpRight size={14} strokeWidth={1.5} />
                  </button>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      <div className="np-ornament" aria-hidden="true">
        ✧ ✧ ✧
      </div>

      {/* Newsprint Accordion FAQ */}
      <section className="np-section np-faq-section" aria-label="Edition notes">
        <div className="np-container">
          <div className="np-section-header">
            <span className="np-kicker mono">
              {isTa ? "பதிப்பு குறிப்புகள்" : "NOTES TO READERS"}
            </span>
            <h2 className="np-section-h2">
              {isTa ? "அடிக்கடி கேட்கப்படும் கேள்விகள்" : "Frequently Asked Questions"}
            </h2>
          </div>

          <div className="np-faq-list">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="np-faq-item">
                  <button
                    type="button"
                    className="np-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                  >
                    <span>{item.q}</span>
                    <Plus
                      size={18}
                      strokeWidth={1.5}
                      className={`np-faq-plus ${isOpen ? "is-open" : ""}`}
                    />
                  </button>
                  <div className={`np-accordion ${isOpen ? "is-open" : ""}`}>
                    <div className="np-accordion-inner">
                      <p className="np-justified">{item.a}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
