export type TnRegion = "North" | "West" | "Central" | "South";

export interface DistrictGeo {
  en: string;
  ta: string;
  lat: number;
  lon: number;
  region: TnRegion;
  major?: boolean;
}

/**
 * Geographic centroids (latitude, longitude) for all 38 districts of Tamil Nadu.
 * Used to project interactive district nodes onto the Newsprint SVG cartogram.
 */
export const TN_DISTRICTS_GEO: DistrictGeo[] = [
  // North Tamil Nadu
  { en: "Thiruvallur", ta: "திருவள்ளூர்", lat: 13.14, lon: 79.91, region: "North" },
  { en: "Chennai", ta: "சென்னை", lat: 13.08, lon: 80.27, region: "North", major: true },
  { en: "Kancheepuram", ta: "காஞ்சிபுரம்", lat: 12.83, lon: 79.70, region: "North" },
  { en: "Chengalpattu", ta: "செங்கல்பட்டு", lat: 12.69, lon: 79.98, region: "North" },
  { en: "Ranipet", ta: "ராணிப்பேட்டை", lat: 12.93, lon: 79.33, region: "North" },
  { en: "Vellore", ta: "வேலூர்", lat: 12.92, lon: 79.13, region: "North", major: true },
  { en: "Tirupattur", ta: "திருப்பத்தூர்", lat: 12.50, lon: 78.57, region: "North" },
  { en: "Tiruvannamalai", ta: "திருவண்ணாமலை", lat: 12.23, lon: 79.07, region: "North" },
  { en: "Villupuram", ta: "விழுப்புரம்", lat: 11.94, lon: 79.49, region: "North" },
  { en: "Kallakurichi", ta: "கள்ளக்குறிச்சி", lat: 11.74, lon: 78.96, region: "North" },
  { en: "Cuddalore", ta: "கடலூர்", lat: 11.75, lon: 79.77, region: "North", major: true },

  // West (Kongu Belt & Nilgiris)
  { en: "Krishnagiri", ta: "கிருஷ்ணகிரி", lat: 12.52, lon: 78.21, region: "West" },
  { en: "Dharmapuri", ta: "தருமபுரி", lat: 12.13, lon: 78.16, region: "West" },
  { en: "Salem", ta: "சேலம்", lat: 11.66, lon: 78.15, region: "West", major: true },
  { en: "Namakkal", ta: "நாமக்கல்", lat: 11.22, lon: 78.17, region: "West" },
  { en: "Erode", ta: "ஈரோடு", lat: 11.34, lon: 77.72, region: "West", major: true },
  { en: "Nilgiris", ta: "நீலகிரி", lat: 11.41, lon: 76.70, region: "West", major: true },
  { en: "Coimbatore", ta: "கோயம்புத்தூர்", lat: 11.02, lon: 76.96, region: "West", major: true },
  { en: "Tiruppur", ta: "திருப்பூர்", lat: 11.11, lon: 77.34, region: "West" },

  // Central (Cauvery Delta & Heartland)
  { en: "Karur", ta: "கரூர்", lat: 10.96, lon: 78.08, region: "Central" },
  { en: "Tiruchirappalli", ta: "திருச்சிராப்பள்ளி", lat: 10.79, lon: 78.70, region: "Central", major: true },
  { en: "Perambalur", ta: "பெரம்பலூர்", lat: 11.23, lon: 78.88, region: "Central" },
  { en: "Ariyalur", ta: "அரியலூர்", lat: 11.14, lon: 79.08, region: "Central" },
  { en: "Mayiladuthurai", ta: "மயிலாடுதுறை", lat: 11.10, lon: 79.65, region: "Central" },
  { en: "Nagapattinam", ta: "நாகப்பட்டினம்", lat: 10.77, lon: 79.84, region: "Central", major: true },
  { en: "Tiruvarur", ta: "திருவாரூர்", lat: 10.77, lon: 79.64, region: "Central" },
  { en: "Thanjavur", ta: "தஞ்சாவூர்", lat: 10.79, lon: 79.14, region: "Central", major: true },
  { en: "Pudukkottai", ta: "புதுக்கோட்டை", lat: 10.38, lon: 78.82, region: "Central" },

  // South Tamil Nadu
  { en: "Dindigul", ta: "திண்டுக்கல்", lat: 10.36, lon: 77.97, region: "South" },
  { en: "Madurai", ta: "மதுரை", lat: 9.93, lon: 78.12, region: "South", major: true },
  { en: "Theni", ta: "தேனி", lat: 10.01, lon: 77.48, region: "South" },
  { en: "Sivaganga", ta: "சிவகங்கை", lat: 9.84, lon: 78.48, region: "South" },
  { en: "Virudhunagar", ta: "விருதுநகர்", lat: 9.59, lon: 77.96, region: "South" },
  { en: "Ramanathapuram", ta: "இராமநாதபுரம்", lat: 9.37, lon: 78.83, region: "South", major: true },
  { en: "Tenkasi", ta: "தென்காசி", lat: 8.96, lon: 77.32, region: "South" },
  { en: "Tirunelveli", ta: "திருநெல்வேலி", lat: 8.71, lon: 77.76, region: "South", major: true },
  { en: "Thoothukudi", ta: "தூத்துக்குடி", lat: 8.76, lon: 78.13, region: "South", major: true },
  { en: "Kanniyakumari", ta: "கன்னியாகுமரி", lat: 8.09, lon: 77.54, region: "South", major: true },
];

/**
 * Simplified geographic outline of Tamil Nadu [lat, lon] clockwise from Pulicat coast
 * down to Kanniyakumari and north along the Western Ghats.
 */
export const TN_OUTLINE_COORDS: Array<[number, number]> = [
  [13.53, 80.28], // Pulicat north coast
  [13.08, 80.30], // Chennai coast
  [12.52, 80.17], // Mamallapuram / Kalpakkam
  [11.94, 79.83], // Pondicherry / Villupuram coast
  [11.55, 79.77], // Cuddalore coast
  [11.15, 79.86], // Tranquebar / Mayiladuthurai coast
  [10.30, 79.88], // Point Calimere (Kodiyakkarai)
  [10.05, 79.28], // Palk Bay curve
  [9.28, 79.31],  // Rameswaram / Pamban
  [9.10, 78.45],  // Gulf of Mannar
  [8.76, 78.18],  // Thoothukudi
  [8.38, 78.06],  // Tiruchendur
  [8.08, 77.55],  // Kanniyakumari Cape
  [8.30, 77.12],  // Kanyakumari west
  [8.95, 77.22],  // Tenkasi Ghats
  [9.55, 77.32],  // Srivilliputhur Ghats
  [10.05, 77.22], // Theni / Bodinayakanur
  [10.35, 77.35], // Anamalai / Kodaikanal west
  [10.70, 76.78], // Pollachi / Palakkad gap
  [11.15, 76.68], // Coimbatore west
  [11.48, 76.26], // Gudalur / Nilgiris tip
  [11.65, 76.82], // Mudumalai / Moyar
  [11.88, 77.45], // Sathyamangalam / Mettur
  [12.38, 77.78], // Hogenakkal / Dharmapuri west
  [12.74, 77.78], // Hosur west
  [12.82, 78.32], // Krishnagiri north
  [12.78, 78.75], // Tirupattur / Ambur
  [13.08, 78.95], // Vellore north
  [13.25, 79.42], // Ranipet / Tiruttani
  [13.53, 80.28], // Back to Pulicat
];

const LAT_MIN = 7.9;
const LAT_MAX = 13.75;
const LON_MIN = 76.05;
const LON_MAX = 80.55;

export function projectToSvg(lat: number, lon: number, width = 420, height = 500): { x: number; y: number } {
  const padX = 24;
  const padY = 20;
  const usableW = width - padX * 2;
  const usableH = height - padY * 2;

  const x = padX + ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * usableW;
  const y = padY + ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * usableH;
  return { x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
}
