import type { CategoryId } from "../types/news";

export interface CategoryMeta {
  id: CategoryId;
  labelEn: string;
  labelTa: string;
  shortEn: string;
  descriptionEn: string;
  descriptionTa: string;
}

/**
 * Modular category definitions for the Neo-Brutalist Tamil Nadu Daily News Dashboard.
 */
export const CATEGORIES: CategoryMeta[] = [
  {
    id: "politics",
    labelEn: "Politics",
    labelTa: "அரசியல்",
    shortEn: "Politics",
    descriptionEn: "Secretariat, Assembly, party alliances & state governance",
    descriptionTa: "சட்டப்பேரவை, தலைமைச் செயலகம் மற்றும் மாநில அரசியல்",
  },
  {
    id: "business",
    labelEn: "Business & Economy",
    labelTa: "வணிகம் & பொருளாதாரம்",
    shortEn: "Business",
    descriptionEn: "Investments, SIPCOT, manufacturing, ports & MSMEs",
    descriptionTa: "முதலீடுகள், தொழிற்சாலைகள், துறைமுகங்கள் & வணிகம்",
  },
  {
    id: "sports",
    labelEn: "Sports",
    labelTa: "விளையாட்டு",
    shortEn: "Sports",
    descriptionEn: "CSK, Chepauk cricket, Tamil Nadu chess stars & athletics",
    descriptionTa: "சிஎஸ்கே, சேப்பாக்கம் கிரிக்கெட், சதுரங்கம் & விளையாட்டு",
  },
  {
    id: "entertainment",
    labelEn: "Entertainment & Cinema",
    labelTa: "சினிமா & பொழுதுபோக்கு",
    shortEn: "Kollywood",
    descriptionEn: "Kollywood releases, music, box office & Tamil cinema",
    descriptionTa: "கோலிவுட் திரைப்படங்கள், இசை & திரையுலக செய்திகள்",
  },
  {
    id: "crime",
    labelEn: "Crime & Law and Order",
    labelTa: "குற்றம் & சட்டம்-ஒழுங்கு",
    shortEn: "Law & Order",
    descriptionEn: "Madras High Court rulings, policing & enforcement updates",
    descriptionTa: "சென்னை உயர்நீதிமன்றம், காவல்துறை & வழக்கு செய்திகள்",
  },
  {
    id: "education",
    labelEn: "Education",
    labelTa: "கல்வி",
    shortEn: "Education",
    descriptionEn: "Schools, TNPSC, Anna University, IIT Madras & exams",
    descriptionTa: "பள்ளிகள், கல்லூரிகள், TNPSC & தேர்வு செய்திகள்",
  },
  {
    id: "health",
    labelEn: "Health",
    labelTa: "மருத்துவம் & நலம்",
    shortEn: "Health",
    descriptionEn: "Public health, hospitals, AIIMS Madurai & medical advisories",
    descriptionTa: "மருத்துவமனைகள், சுகாதாரம் & நலவாழ்வு அறிவிப்புகள்",
  },
  {
    id: "weather",
    labelEn: "Weather & Disaster Alerts",
    labelTa: "வானிலை & பேரிடர் எச்சரிக்கை",
    shortEn: "Weather Alerts",
    descriptionEn: "IMD/RMC Chennai rain forecasts, cyclones & reservoir levels",
    descriptionTa: "சென்னை வானிலை மையம், மழை, புயல் & அணை நிலவரம்",
  },
  {
    id: "technology",
    labelEn: "Technology",
    labelTa: "தொழில்நுட்பம்",
    shortEn: "Technology",
    descriptionEn: "Chennai & Coimbatore startups, IT corridors, AI & ISRO",
    descriptionTa: "ஸ்டார்ட்அப், ஐடி பூங்காக்கள், AI & இஸ்ரோ செய்திகள்",
  },
  {
    id: "local",
    labelEn: "Local / District News",
    labelTa: "உள்ளூர் / மாவட்ட செய்திகள்",
    shortEn: "Districts",
    descriptionEn: "Civic infrastructure, Metro Rail, civic bodies & 38 districts",
    descriptionTa: "மெட்ரோ ரயில், மாநகராட்சி & 38 மாவட்ட செய்திகள்",
  },
];

export const CATEGORY_MAP: Record<CategoryId, CategoryMeta> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c])
) as Record<CategoryId, CategoryMeta>;
