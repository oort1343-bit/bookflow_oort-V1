// 🇰🇷 대한민국 공휴일 (BookFlow v4 웹사이트 src/lib/booking/holidays-kr.ts 와 같은 규칙)
/**
 * 대한민국 관공서 공휴일 (「공휴일에 관한 법률」·「관공서의 공휴일에 관한 규정」) — 서버·클라이언트 공용 순수 함수
 *
 *  - 양력 고정: 1/1 신정, 3/1 삼일절, 5/1 노동절(2026~), 5/5 어린이날, 6/6 현충일, 7/17 제헌절(2026~),
 *               8/15 광복절, 10/3 개천절, 10/9 한글날, 12/25 성탄절
 *  - 음력(표): 설날 연휴 3일, 부처님오신날, 추석 연휴 3일
 *  - 선거일(표): 공직선거법상 공휴일
 *  - 대체공휴일 규칙
 *      · 설날·추석 연휴: 일요일 또는 다른 공휴일과 겹치면 연휴 다음 첫 비공휴일
 *      · 삼일절·노동절·어린이날·제헌절·광복절·개천절·한글날·성탄절·부처님오신날: 토·일요일 또는 다른 공휴일과 겹치면 다음 첫 비공휴일
 *      · 신정·현충일·선거일: 대체공휴일 없음
 *  - 정부가 따로 지정하는 "임시공휴일"은 미리 알 수 없으므로 TEMPORARY_HOLIDAYS 에 추가하거나 원장님이 임시 휴무로 막는다.
 *
 * 음력 날짜는 한국천문연구원 월력요항 기준. 표에 없는 해(2036~)는 양력 공휴일만 계산된다 → 매년 표를 늘려 줄 것.
 */



/** 설날(음력 1/1)·부처님오신날(음력 4/8)·추석(음력 8/15)의 양력 날짜 */
const LUNAR = {
  2025: { seollal: "2025-01-29", buddha: "2025-05-05", chuseok: "2025-10-06" },
  2026: { seollal: "2026-02-17", buddha: "2026-05-24", chuseok: "2026-09-25" },
  2027: { seollal: "2027-02-07", buddha: "2027-05-13", chuseok: "2027-09-15" },
  2028: { seollal: "2028-01-26", buddha: "2028-05-02", chuseok: "2028-10-03" },
  2029: { seollal: "2029-02-13", buddha: "2029-05-20", chuseok: "2029-09-22" },
  2030: { seollal: "2030-02-03", buddha: "2030-05-09", chuseok: "2030-09-12" },
  2031: { seollal: "2031-01-23", buddha: "2031-05-28", chuseok: "2031-10-01" },
  2032: { seollal: "2032-02-11", buddha: "2032-05-16", chuseok: "2032-09-19" },
  2033: { seollal: "2033-01-31", buddha: "2033-05-06", chuseok: "2033-09-08" },
  2034: { seollal: "2034-02-19", buddha: "2034-05-25", chuseok: "2034-09-27" },
  2035: { seollal: "2035-02-08", buddha: "2035-05-15", chuseok: "2035-09-16" },
};

/** 선거일 (확정된 것만). 임기만료 선거일이 정해지면 추가 */
const ELECTION_DAYS = {
  "2026-06-03": "전국동시지방선거",
  "2028-04-12": "국회의원선거",
};

/** 정부가 별도로 지정한 임시공휴일 (발표되면 추가) */
const TEMPORARY_HOLIDAYS = {};

const pad = (n) => String(n).padStart(2, "0");

function shift(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

/** 0=일 … 6=토 */
function dow(date) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function baseHolidays(year) {
  const fixed = [
    ["01-01", "신정", "NONE"],
    ["03-01", "삼일절", "WEEKEND"],
    ["05-01", "노동절", "WEEKEND", 2026],
    ["05-05", "어린이날", "WEEKEND"],
    ["06-06", "현충일", "NONE"],
    ["07-17", "제헌절", "WEEKEND", 2026],
    ["08-15", "광복절", "WEEKEND"],
    ["10-03", "개천절", "WEEKEND"],
    ["10-09", "한글날", "WEEKEND"],
    ["12-25", "성탄절", "WEEKEND"],
  ];
  const list = fixed
    .filter(([, , , since]) => !since || year >= since)
    .map(([md, name, rule]) => ({ date: `${year}-${md}`, name, rule }));

  const lunar = LUNAR[year];
  if (lunar) {
    for (const [day, name] of [
      [shift(lunar.seollal, -1), "설날 연휴"],
      [lunar.seollal, "설날"],
      [shift(lunar.seollal, 1), "설날 연휴"],
    ]) {
      list.push({ date: day, name, rule: "LUNAR_BLOCK" });
    }
    list.push({ date: lunar.buddha, name: "부처님오신날", rule: "WEEKEND" });
    for (const [day, name] of [
      [shift(lunar.chuseok, -1), "추석 연휴"],
      [lunar.chuseok, "추석"],
      [shift(lunar.chuseok, 1), "추석 연휴"],
    ]) {
      list.push({ date: day, name, rule: "LUNAR_BLOCK" });
    }
  }
  for (const [date, name] of [...Object.entries(ELECTION_DAYS), ...Object.entries(TEMPORARY_HOLIDAYS)]) {
    if (date.startsWith(`${year}-`)) list.push({ date, name, rule: "NONE" });
  }
  return list;
}

const cache = new Map();

/** 해당 연도의 공휴일 (대체공휴일 포함). date → 이름 */
export function koreanHolidays(year) {
  const hit = cache.get(year);
  if (hit) return hit;

  // 연말·연초 연휴가 해를 넘길 수 있어 앞뒤 해의 기본 공휴일도 함께 본다
  const all = [...baseHolidays(year - 1), ...baseHolidays(year), ...baseHolidays(year + 1)];
  const byDate = new Map();
  for (const h of all) byDate.set(h.date, [...(byDate.get(h.date) ?? []), h]);

  const result = new Map();
  for (const [date, list] of byDate) result.set(date, list.map((h) => h.name).join("·"));

  const taken = (d) => result.has(d) || dow(d) === 0 || dow(d) === 6;
  for (const date of [...byDate.keys()].sort()) {
    const list = byDate.get(date);
    const day = dow(date);
    const eligible = list.filter((h) => h.rule !== "NONE");
    // 이 날짜에서 "쉬는 날을 잃은" 공휴일 수
    let lost = 0;
    if (day === 0) lost = eligible.length;
    else if (day === 6) lost = eligible.filter((h) => h.rule === "WEEKEND").length;
    else lost = Math.min(eligible.length, list.length - 1);
    for (let i = 0; i < lost; i++) {
      let d = shift(date, 1);
      while (taken(d)) d = shift(d, 1);
      result.set(d, `대체공휴일(${eligible[Math.min(i, eligible.length - 1)].name})`);
    }
  }

  const own = new Map([...result].filter(([d]) => d.startsWith(`${year}-`)).sort(([a], [b]) => a.localeCompare(b)));
  cache.set(year, own);
  return own;
}

/** 공휴일이면 이름, 아니면 null. date = "YYYY-MM-DD" */
export function holidayName(date) {
  return koreanHolidays(Number(date.slice(0, 4))).get(date) ?? null;
}
