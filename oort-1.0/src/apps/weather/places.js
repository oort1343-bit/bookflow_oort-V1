// 📍 미리 넣어 둔 도시들
// 인터넷이 없어도 검색되고, 처음 열었을 때 보이는 도시 목록이에요.
// tz: 그 도시 시간 (UTC 와 몇 시간 차이). 인터넷이 없을 때 예시 날씨를 만들 때만 써요.

export const PLACES = [
  { id: "seoul", name: "서울", sub: "대한민국", lat: 37.5665, lon: 126.978, tz: 9 },
  { id: "busan", name: "부산", sub: "대한민국", lat: 35.1796, lon: 129.0756, tz: 9 },
  { id: "incheon", name: "인천", sub: "대한민국", lat: 37.4563, lon: 126.7052, tz: 9 },
  { id: "daegu", name: "대구", sub: "대한민국", lat: 35.8714, lon: 128.6014, tz: 9 },
  { id: "daejeon", name: "대전", sub: "대한민국", lat: 36.3504, lon: 127.3845, tz: 9 },
  { id: "gwangju", name: "광주", sub: "대한민국", lat: 35.1595, lon: 126.8526, tz: 9 },
  { id: "ulsan", name: "울산", sub: "대한민국", lat: 35.5384, lon: 129.3114, tz: 9 },
  { id: "sejong", name: "세종", sub: "대한민국", lat: 36.48, lon: 127.289, tz: 9 },
  { id: "suwon", name: "수원", sub: "경기도, 대한민국", lat: 37.2636, lon: 127.0286, tz: 9 },
  { id: "chuncheon", name: "춘천", sub: "강원도, 대한민국", lat: 37.8813, lon: 127.7298, tz: 9 },
  { id: "gangneung", name: "강릉", sub: "강원도, 대한민국", lat: 37.7519, lon: 128.8761, tz: 9 },
  { id: "jeonju", name: "전주", sub: "전라북도, 대한민국", lat: 35.8242, lon: 127.148, tz: 9 },
  { id: "pohang", name: "포항", sub: "경상북도, 대한민국", lat: 36.019, lon: 129.3435, tz: 9 },
  { id: "jeju", name: "제주", sub: "대한민국", lat: 33.4996, lon: 126.5312, tz: 9 },
  { id: "seogwipo", name: "서귀포", sub: "제주도, 대한민국", lat: 33.2541, lon: 126.56, tz: 9 },
  { id: "tokyo", name: "도쿄", sub: "일본", lat: 35.6762, lon: 139.6503, tz: 9 },
  { id: "osaka", name: "오사카", sub: "일본", lat: 34.6937, lon: 135.5023, tz: 9 },
  { id: "beijing", name: "베이징", sub: "중국", lat: 39.9042, lon: 116.4074, tz: 8 },
  { id: "shanghai", name: "상하이", sub: "중국", lat: 31.2304, lon: 121.4737, tz: 8 },
  { id: "taipei", name: "타이베이", sub: "대만", lat: 25.033, lon: 121.5654, tz: 8 },
  { id: "hongkong", name: "홍콩", sub: "중국", lat: 22.3193, lon: 114.1694, tz: 8 },
  { id: "bangkok", name: "방콕", sub: "태국", lat: 13.7563, lon: 100.5018, tz: 7 },
  { id: "singapore", name: "싱가포르", sub: "싱가포르", lat: 1.3521, lon: 103.8198, tz: 8 },
  { id: "sydney", name: "시드니", sub: "오스트레일리아", lat: -33.8688, lon: 151.2093, tz: 11 },
  { id: "london", name: "런던", sub: "영국", lat: 51.5072, lon: -0.1276, tz: 0 },
  { id: "paris", name: "파리", sub: "프랑스", lat: 48.8566, lon: 2.3522, tz: 1 },
  { id: "berlin", name: "베를린", sub: "독일", lat: 52.52, lon: 13.405, tz: 1 },
  { id: "rome", name: "로마", sub: "이탈리아", lat: 41.9028, lon: 12.4964, tz: 1 },
  { id: "newyork", name: "뉴욕", sub: "미국", lat: 40.7128, lon: -74.006, tz: -5 },
  { id: "la", name: "로스앤젤레스", sub: "미국", lat: 34.0522, lon: -118.2437, tz: -8 },
  { id: "sf", name: "샌프란시스코", sub: "미국", lat: 37.7749, lon: -122.4194, tz: -8 },
  { id: "toronto", name: "토론토", sub: "캐나다", lat: 43.6532, lon: -79.3832, tz: -5 },
  { id: "honolulu", name: "호놀룰루", sub: "하와이, 미국", lat: 21.3069, lon: -157.8583, tz: -10 },
  { id: "reykjavik", name: "레이캬비크", sub: "아이슬란드", lat: 64.1466, lon: -21.9426, tz: 0 },
];

export const DEFAULT_IDS = ["seoul", "busan", "jeju", "tokyo", "newyork", "reykjavik"];

export function findLocal(q) {
  const s = q.trim().toLowerCase();
  if (!s) return [];
  return PLACES.filter((p) => p.name.toLowerCase().includes(s) || p.id.includes(s) || p.sub.includes(q.trim()));
}
