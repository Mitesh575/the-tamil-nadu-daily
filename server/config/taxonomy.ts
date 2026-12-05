import type { CategoryId } from "../types.js";

/**
 * Modular category taxonomy for Tamil Nadu Daily News.
 * Adding a new category only requires extending CategoryId and adding a rule entry here.
 */
export interface CategoryRule {
  id: CategoryId;
  labelEn: string;
  labelTa: string;
  keywords: RegExp[];
}

export const CATEGORY_RULES: CategoryRule[] = [
  {
    id: "weather",
    labelEn: "Weather & Disaster Alerts",
    labelTa: "வானிலை & பேரிடர் எச்சரிக்கை",
    keywords: [
      /\b(rain|rains|rainfall|heavy rain|monsoon|cyclone|depression|imd|rmc|weather|flood|flooding|waterlogging|storm|thunderstorm|lightning|heatwave|drought|landslide|ndrf|sdrf|red alert|orange alert|yellow alert|reservoir|chembarambakkam|poondi|mettur|vaigai|dam level|water release|bay of bengal)\b/i,
      /(மழை|கனமழை|புயல்|காற்றழுத்த|வானிலை|வெள்ளம்|நீர்நிலை|அணை|மேட்டூர்|எச்சரிக்கை|வங்கக்கடல்|இடி|மின்னல்|பேரிடர்)/,
    ],
  },
  {
    id: "politics",
    labelEn: "Politics",
    labelTa: "அரசியல்",
    keywords: [
      /\b(stalin|udhayanidhi|edappadi|eps|palaniswami|annamalai|vijay|tvk|dmk|aiadmk|bjp|congress|pmk|mdmk|vck|ntk|seeman|assembly|mla|mp|governor|r\.n\. ravi|secretariat|fort st\.? george|election|bypoll|delimitation|cabinet|minister|chief minister|cm |opposition|alliance|party|lok sabha|rajya sabha)\b/i,
      /(ஸ்டாலின்|முதல்வர்|முதலமைச்சர்|உதயநிதி|எடப்பாடி|அண்ணாமலை|விஜய்|தவெக|திமுக|அதிமுக|பாஜக|காங்கிரஸ்|பாமக|விசிக|நாதக|சீமான்|சட்டப்பேரவை|ஆளுநர்|அமைச்சர்|தேர்தல்|கூட்டணி|அரசியல்)/,
    ],
  },
  {
    id: "crime",
    labelEn: "Crime & Law and Order",
    labelTa: "குற்றம் & சட்டம்-ஒழுங்கு",
    keywords: [
      /\b(police|arrest|arrested|murder|killed|robbery|theft|burglary|scam|fraud|cybercrime|cyber crime|ganja|drugs|smuggling|pocso|assault|fir|remand|custody|hc |high court|madras high court|supreme court|verdict|bail|cb-cid|cbi|ed |enforcement directorate|vigilance|dvac|accused|jail|prison|seized)\b/i,
      /(போலீஸ்|காவல்துறை|கைது|கொலை|கொள்ளை|திருட்டு|மோசடி|கஞ்சா|போதைப்பொருள்|உயர்நீதிமன்றம்|நீதிமன்றம்|வழக்கு|ஜாமீன்|சிபிஐ|விசாரணை|சிறை|குற்றம்)/,
    ],
  },
  {
    id: "education",
    labelEn: "Education",
    labelTa: "கல்வி",
    keywords: [
      /\b(school|schools|college|colleges|university|anna university|madras university|iit madras|nit trichy|student|students|exam|exams|neet|jee|board exam|sslc|hsc|plus two|12th|10th|tnpsc|trb|scholarship|pudhumai penn|tamil pudhalvan|teacher|teachers|ugc|aicte|naan mudhalvan|illam thedi kalvi|higher education|admission)\b/i,
      /(பள்ளி|கல்லூரி|பல்கலைக்கழகம்|மாணவர்|மாணவி|தேர்வு|நீட்|டிஎன்பிஎஸ்சி|ஆசிரியர்|கல்வி|ஐஐடி|நான் முதல்வன்|புதுமைப் பெண்|சேர்க்கை)/,
    ],
  },
  {
    id: "health",
    labelEn: "Health",
    labelTa: "மருத்துவம் & நலம்",
    keywords: [
      /\b(hospital|medical|doctor|doctors|health|dengue|malaria|fever|flu|virus|covid|vaccination|vaccine|makkalai thedi maruthuvam|stanley|rajiv gandhi government|gh |kilpauk|aiims madurai|cancer|heart|surgery|clinic|phc|public health|nutrition|mental health|disease|patient)\b/i,
      /(மருத்துவமனை|மருத்துவர்|சுகாதாரம்|டெங்கு|காய்ச்சல்|தடுப்பூசி|மக்களை தேடி மருத்துவம்|எய்ம்ஸ்|அறுவை சிகிச்சை|நோயாளி|நலம்)/,
    ],
  },
  {
    id: "sports",
    labelEn: "Sports",
    labelTa: "விளையாட்டு",
    keywords: [
      /\b(cricket|ipl|csk|super kings|chepauk|dhoni|ashwin|chess|gukesh|praggnanandhaa|vishy|anand|tnpl|football|chennaiyin|hockey|badminton|tennis|chennai open|athletics|kabaddi|olympic|squash|sathiyan|sharath kamal|bcci|tnca|match|tournament|medal|trophy|championship)\b/i,
      /(கிரிக்கெட்|ஐபிஎல்|சிஎஸ்கே|சேப்பாக்கம்|தோனி|சதுரங்கம்|குகேஷ்|பிரக்ஞானந்தா|கால்பந்து|ஹாக்கி|பதக்கம்|போட்டி|விளையாட்டு|டென்னிஸ்|கபடி)/,
    ],
  },
  {
    id: "entertainment",
    labelEn: "Entertainment & Cinema",
    labelTa: "சினிமா & பொழுதுபோக்கு",
    keywords: [
      /\b(kollywood|tamil cinema|rajinikanth|kamal haasan|ajith|vijay sethupathi|dhanush|suriya|sivakarthikeyan|vikram|karthi|nayanthara|trisha|lokesh kanagaraj|atlee|maniratnam|vetrimaaran|anirudh|ar rahman|ilayaraja|box office|trailer|teaser|audio launch|ott|netflix|prime video|sun pictures|lyca|film|movie|actor|actress|director)\b/i,
      /(கோலிவுட்|சினிமா|ரஜினி|ரஜினிகாந்த்|கமல்|அஜித்|தனுஷ்|சூர்யா|சிவகார்த்திகேயன்|விக்ரம்|நயன்தாரா|திரிஷா|அனிருத்|ரஹ்மான்|இளையராஜா|படம்|டிரெய்லர்|டீசர்|நடிகர்|நடிகை|இயக்குநர்|திரைப்படம்)/,
    ],
  },
  {
    id: "business",
    labelEn: "Business & Economy",
    labelTa: "வணிகம் & பொருளாதாரம்",
    keywords: [
      /\b(economy|gdp|investment|mou|tidco|sipcot|guidance tamil nadu|factory|manufacturing|ev |electric vehicle|vinfast|hyundai|foxconn|tata|pegatron|ola|export|port|chennai port|ennore|thoothukudi port|gst|tax|budget|bank|rbi|msme|textile|tiruppur|leather|automobile|rupee|inflation|stock|sensex|nifty|trade|industry)\b/i,
      /(பொருளாதாரம்|முதலீடு|தொழிற்சாலை|சிப்காட்|ஏற்றுமதி|துறைமுகம்|ஜிஎஸ்டி|பட்ஜெட்|வங்கி|தங்கம்|வெள்ளி|பங்குச்சந்தை|வணிகம்|தொழில்|திருப்பூர்|மின்சார வாகனம்)/,
    ],
  },
  {
    id: "technology",
    labelEn: "Technology",
    labelTa: "தொழில்நுட்பம்",
    keywords: [
      /\b(AI|GenAI|LLM|GPT)\b/,
      /\b(artificial intelligence|openai|anthropic|claude|gemini|nvidia|gpu|tpu|npu|semiconductor|silicon|chipset|microchip|processor|tsmc|intel|amd|qualcomm|quantum computing|cloud computing|kubernetes|linux|open[- ]source|android|ios|cybersecurity|ransomware|zero[- ]day|encryption|cryptography|data breach|data cent(?:er|re)|saas|software engineering|deep[- ]tech|robotics|humanoid|isro|mahendragiri|kulasekarapattinam|spaceport|rocket|satellite|5g|6g|fintech|tidel park|elcot|iit madras)\b/i,
      /(செயற்கை நுண்ணறிவு|தொழில்நுட்பம்|சிப்|செமிகண்டக்டர்|சிலிக்கான்|குவாண்டம்|சைபர் பாதுகாப்பு|கிளவுட்|ஓபன் சோர்ஸ்|ஆண்ட்ராய்டு|மென்பொருள்|ஸ்டார்ட்அப்|டைடல் பார்க்|இஸ்ரோ|ராக்கெட்|செயற்கைக்கோள்|குலசேகரப்பட்டினம்|டேட்டா சென்டர்|ரோபோ)/,
    ],
  },
  {
    id: "local",
    labelEn: "Local / District News",
    labelTa: "உள்ளூர் / மாவட்ட செய்திகள்",
    keywords: [
      /\b(corporation|municipality|panchayat|collector|collectorate|metro rail|cmrl|mtc bus|water supply|power cut|tangedco|traffic|flyover|road|bridge|temple|festival|pongal|chithirai|car festival|civic|ward|taluk|revenue|farmer|farmers|paddy|cauvery|delta)\b/i,
      /(மாவட்டம்|ஆட்சியர்|மாநகராட்சி|நகராட்சி|பஞ்சாயத்து|மெட்ரோ|பேருந்து|மின்சாரம்|குடிநீர்|சாலை|பாலம்|கோவில்|திருவிழா|விவசாயி|விவசாயம்|காவிரி|டெல்டா|உள்ளூர்)/,
    ],
  },
];

/**
 * All 38 Tamil Nadu districts with English aliases (towns, airports, landmarks)
 * and Tamil script labels for bilingual filtering and display.
 */
export interface DistrictDef {
  en: string;
  ta: string;
  pattern: RegExp;
}

export const TN_DISTRICTS: DistrictDef[] = [
  { en: "Chennai", ta: "சென்னை", pattern: /\b(chennai|madras|mylapore|adyar|velachery|anna nagar|t\.? nagar|tambaram|guindy|ambattur|perambur|egmore|triplicane|sholinganallur|omr|ecr)\b|(சென்னை|மயிலாப்பூர்|அடையாறு|வேளச்சேரி|அண்ணா நகர்|கிண்டி)/i },
  { en: "Coimbatore", ta: "கோயம்புத்தூர்", pattern: /\b(coimbatore|kovai|pollachi|mettupalayam|sulur|valparai)\b|(கோவை|கோயம்புத்தூர்|பொள்ளாச்சி|மேட்டுப்பாளையம்)/i },
  { en: "Madurai", ta: "மதுரை", pattern: /\b(madurai|melur|thirumangalam|usilampatti)\b|(மதுரை|மேலூர்|திருமங்கலம்)/i },
  { en: "Tiruchirappalli", ta: "திருச்சிராப்பள்ளி", pattern: /\b(tiruchirappalli|trichy|tiruchi|srirangam|manapparai)\b|(திருச்சி|திருச்சிராப்பள்ளி|ஸ்ரீரங்கம்)/i },
  { en: "Salem", ta: "சேலம்", pattern: /\b(salem|mettur|attur|yercaud)\b|(சேலம்|மேட்டூர்|ஏற்காடு|ஆத்தூர்)/i },
  { en: "Tirunelveli", ta: "திருநெல்வேலி", pattern: /\b(tirunelveli|nellai|ambasamudram|palayamkottai)\b|(திருநெல்வேலி|நெல்லை|பாளையங்கோட்டை)/i },
  { en: "Tiruppur", ta: "திருப்பூர்", pattern: /\b(tiruppur|tirupur|avinashi|udumalpet|palladam)\b|(திருப்பூர்|அவிநாசி|உடுமலைப்பேட்டை)/i },
  { en: "Erode", ta: "ஈரோடு", pattern: /\b(erode|gobichettipalayam|bhavani|sathyamangalam|perundurai)\b|(ஈரோடு|பவானி|சத்தியமங்கலம்|கோபிசெட்டிபாளையம்)/i },
  { en: "Vellore", ta: "வேலூர்", pattern: /\b(vellore|katpadi|gudiyatham)\b|(வேலூர்|காட்பாடி|குடியாத்தம்)/i },
  { en: "Thoothukudi", ta: "தூத்துக்குடி", pattern: /\b(thoothukudi|tuticorin|kovilpatti|tiruchendur|kulasekarapattinam)\b|(தூத்துக்குடி|கோவில்பட்டி|திருச்செந்தூர்|குலசேகரப்பட்டினம்)/i },
  { en: "Thanjavur", ta: "தஞ்சாவூர்", pattern: /\b(thanjavur|tanjore|kumbakonam|pattukkottai)\b|(தஞ்சாவூர்|தஞ்சை|கும்பகோணம்|பட்டுக்கோட்டை)/i },
  { en: "Dindigul", ta: "திண்டுக்கல்", pattern: /\b(dindigul|palani|kodaikanal|oddanchatram)\b|(திண்டுக்கல்|பழனி|கொடைக்கானல்)/i },
  { en: "Chengalpattu", ta: "செங்கல்பட்டு", pattern: /\b(chengalpattu|mahabalipuram|mamallapuram|kelambakkam|kalpakkam|maraimalai nagar|guduvanchery|madurantakam)\b|(செங்கல்பட்டு|மாமல்லபுரம்|கல்பாக்கம்|தாம்பரம்)/i },
  { en: "Kancheepuram", ta: "காஞ்சிபுரம்", pattern: /\b(kancheepuram|kanchipuram|sriperumbudur|walajabad)\b|(காஞ்சிபுரம்|ஸ்ரீபெரும்புதூர்)/i },
  { en: "Thiruvallur", ta: "திருவள்ளூர்", pattern: /\b(thiruvallur|tiruvallur|avadi|ennore|ponneri|gummidipoondi|tiruttani|poonamallee)\b|(திருவள்ளூர்|ஆவடி|எண்ணூர்|பொன்னேரி|திருத்தணி)/i },
  { en: "Cuddalore", ta: "கடலூர்", pattern: /\b(cuddalore|chidambaram|neyveli|vriddhachalam|panruti)\b|(கடலூர்|சிதம்பரம்|நெய்வேலி|பண்ருட்டி)/i },
  { en: "Villupuram", ta: "விழுப்புரம்", pattern: /\b(villupuram|viluppuram|tindivanam|gingee)\b|(விழுப்புரம்|திண்டிவனம்|செஞ்சி)/i },
  { en: "Kanniyakumari", ta: "கன்னியாகுமரி", pattern: /\b(kanniyakumari|kanyakumari|nagercoil|marthandam|colachel)\b|(கன்னியாகுமரி|நாகர்கோவில்|மார்த்தாண்டம்)/i },
  { en: "Krishnagiri", ta: "கிருஷ்ணகிரி", pattern: /\b(krishnagiri|hosur|denkanikottai)\b|(கிருஷ்ணகிரி|ஓசூர்)/i },
  { en: "Dharmapuri", ta: "தருமபுரி", pattern: /\b(dharmapuri|hogenakkal|harur)\b|(தருமபுரி|ஒகேனக்கல்)/i },
  { en: "Namakkal", ta: "நாமக்கல்", pattern: /\b(namakkal|rasipuram|tiruchengode)\b|(நாமக்கல்|திருச்செங்கோடு|ராசிபுரம்)/i },
  { en: "Karur", ta: "கரூர்", pattern: /\b(karur|kulithalai)\b|(கரூர்|குளித்தலை)/i },
  { en: "Nagapattinam", ta: "நாகப்பட்டினம்", pattern: /\b(nagapattinam|velankanni|vedaranyam)\b|(நாகப்பட்டினம்|நாகை|வேளாங்கண்ணி|வேதாரண்யம்)/i },
  { en: "Mayiladuthurai", ta: "மயிலாடுதுறை", pattern: /\b(mayiladuthurai|sirkazhi|poompuhar)\b|(மயிலாடுதுறை|சீர்காழி)/i },
  { en: "Tiruvarur", ta: "திருவாரூர்", pattern: /\b(tiruvarur|thiruvarur|mannargudi)\b|(திருவாரூர்|மன்னார்குடி)/i },
  { en: "Pudukkottai", ta: "புதுக்கோட்டை", pattern: /\b(pudukkottai|aranthangi)\b|(புதுக்கோட்டை|அறந்தாங்கி)/i },
  { en: "Sivaganga", ta: "சிவகங்கை", pattern: /\b(sivaganga|sivagangai|karaikudi|rameswaram|keezhadi)\b|(சிவகங்கை|காரைக்குடி|கீழடி)/i },
  { en: "Ramanathapuram", ta: "இராமநாதபுரம்", pattern: /\b(ramanathapuram|ramnad|rameswaram|pamban|mandapam)\b|(ராமநாதபுரம்|இராமநாதபுரம்|ராமேஸ்வரம்|பாம்பன்)/i },
  { en: "Virudhunagar", ta: "விருதுநகர்", pattern: /\b(virudhunagar|sivakasi|rajapalayam|srivilliputhur|aruppukottai)\b|(விருதுநகர்|சிவகாசி|ராஜபாளையம்)/i },
  { en: "Theni", ta: "தேனி", pattern: /\b(theni|bodi|bodinayakanur|periyakulam|cumbum)\b|(தேனி|போடி|பெரியகுளம்|கம்பம்)/i },
  { en: "Nilgiris", ta: "நீலகிரி", pattern: /\b(nilgiris|ooty|udhagamandalam|coonoor|gudalur|kotagiri)\b|(நீலகிரி|ஊட்டி|உதகமண்டலம்|குன்னூர்|கூடலூர்)/i },
  { en: "Tiruvannamalai", ta: "திருவண்ணாமலை", pattern: /\b(tiruvannamalai|thiruvannamalai|arni|polur|chengam)\b|(திருவண்ணாமலை|ஆரணி)/i },
  { en: "Ranipet", ta: "ராணிப்பேட்டை", pattern: /\b(ranipet|arcot|arakkonam|walajapet)\b|(ராணிப்பேட்டை|அரக்கோணம்|ஆற்காடு)/i },
  { en: "Tirupattur", ta: "திருப்பத்தூர்", pattern: /\b(tirupattur|tirupathur|ambhur|vaniyambadi)\b|(திருப்பத்தூர்|ஆம்பூர்|வாணியம்பாடி)/i },
  { en: "Kallakurichi", ta: "கள்ளக்குறிச்சி", pattern: /\b(kallakurichi|ulundurpet|sankarapuram)\b|(கள்ளக்குறிச்சி|உளுந்தூர்பேட்டை)/i },
  { en: "Ariyalur", ta: "அரியலூர்", pattern: /\b(ariyalur|jayankondam)\b|(அரியலூர்|ஜெயங்கொண்டம்)/i },
  { en: "Perambalur", ta: "பெரம்பலூர்", pattern: /\b(perambalur)\b|(பெரம்பலூர்)/i },
  { en: "Tenkasi", ta: "தென்காசி", pattern: /\b(tenkasi|courtallam|sankarankovil)\b|(தென்காசி|குற்றாலம்|சங்கரன்கோவில்)/i },
];

/**
 * Broad Tamil Nadu relevance regex for non-TN-scoped national feeds.
 */
export const TN_RELEVANCE_PATTERN = new RegExp(
  [
    /\b(tamil nadu|tamilnadu|chennai|madras|kollywood|coimbatore|madurai|trichy|tiruchirappalli|salem|tirunelveli|tiruppur|erode|vellore|thoothukudi|tuticorin|thanjavur|dindigul|chengalpattu|kancheepuram|kanchipuram|cuddalore|villupuram|kanyakumari|kanniyakumari|hosur|krishnagiri|dharmapuri|namakkal|karur|nagapattinam|mayiladuthurai|tiruvarur|pudukkottai|sivaganga|ramanathapuram|rameswaram|virudhunagar|sivakasi|theni|nilgiris|ooty|tiruvannamalai|ranipet|tenkasi|kallakurichi|ariyalur|perambalur|tirupattur|stalin|edappadi|annamalai|csk|super kings|chepauk|rajinikanth|kamal haasan|dhanush|suriya|ajith|sivakarthikeyan|anirudh|tnpsc|tangedco|cmrl|cauvery|mettur|iit madras|anna university|aiims madurai)\b/i.source,
    /(தமிழ்நாடு|தமிழகம்|சென்னை|கோவை|மதுரை|திருச்சி|சேலம்|நெல்லை|திருப்பூர்|தூத்துக்குடி|கோலிவுட்)/.source,
  ].join("|"),
  "i"
);

/**
 * Keywords indicating high-impact / breaking stories for the "Important" badge & Top 5 ranking.
 */
export const IMPORTANT_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(breaking|urgent|alert|red alert|orange alert|cyclone|flood|evacuate|landslide|earthquake)\b|(அவசர|எச்சரிக்கை|புயல்|வெள்ளம்|பிரேக்கிங்)/i, reason: "Urgent Alert" },
  { pattern: /\b(chief minister|cm stalin|cabinet|budget|bill passed|supreme court|high court verdict|assembly|election)\b|(முதல்வர்|அமைச்சரவை|பட்ஜெட்|உச்சநீதிமன்றம்|உயர்நீதிமன்றம்|சட்டப்பேரவை)/i, reason: "Major Policy / Governance" },
  { pattern: /\b(mou|crore investment|metro rail|inaugurates|launches|isro|aiims)\b|(கோடி முதலீடு|மெட்ரோ|தொடங்கி வைத்தார்|இஸ்ரோ)/i, reason: "High Impact" },
];

/**
 * High-impact / breaking patterns for All-India national RSS feeds.
 */
export const INDIA_IMPORTANT_PATTERNS: { pattern: RegExp; reason: string }[] = [
  { pattern: /\b(breaking|urgent|red alert|cyclone|earthquake|landslide|flood|ndrf|evacuate|crash|derail|blast)\b|(அவசர|பிரேக்கிங்|புயல்|நிலநடுக்கம்|வெள்ளம்|விபத்து)/i, reason: "National Alert" },
  { pattern: /\b(supreme court|constitution bench|chief justice|cji|parliament|lok sabha|rajya sabha|union cabinet|bill passed|ordinance)\b|(உச்சநீதிமன்றம்|நாடாளுமன்றம்|மக்களவை|மாநிலங்களவை|மத்திய அமைச்சரவை|மசோதா)/i, reason: "Parliament & SC" },
  { pattern: /\b(prime minister|pm modi|president murmu|amit shah|union minister|home ministry|external affairs|defence ministry|election commission|ceci?)\b|(பிரதமர்|மோடி|குடியரசுத் தலைவர்|மத்திய அரசு|தேர்தல் ஆணையம்)/i, reason: "National Policy" },
  { pattern: /\b(rbi|repo rate|sebi|union budget|gdp|inflation|rupee|sensex|nifty|isro|drdo|gaganyaan|chandrayaan|defence|indian navy|air force|railways)\b|(ரிசர்வ் வங்கி|பட்ஜெட்|இஸ்ரோ|ராணுவம்|ரயில்வே|பொருளாதாரம்)/i, reason: "Economy / ISRO / Defence" },
];
