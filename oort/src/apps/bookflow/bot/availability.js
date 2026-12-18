// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/booking/availability.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { getRepository } from "./repo.js";
import { BOOKING_WINDOW_DAYS, bookingDates, computeSlots } from "./slots.js";
import { addDays, zonedToUtc } from "./time.js";
/**
 * 오늘부터 예약 기간(기본 14일) 동안 날짜별 실제 빈 시간.
 * 확정 예약은 기간 전체를 한 번에 조회해 날짜마다 computeSlots 로 나눠 계산한다.
 * 달력(비활성 날짜 판단)과 AI 상담(일주일 빈 시간 안내)이 같은 계산을 쓴다.
 */
export async function windowAvailability(store, durationMin, opts = {}) {
    const now = opts.now ?? new Date();
    // month("YYYY-MM")를 주면 그 달만 계산 (2년치 예약 기간을 달력에서 한 달씩 불러온다)
    const all = bookingDates(store, now).slice(0, opts.days ?? BOOKING_WINDOW_DAYS);
    const days = opts.month ? all.filter((d) => d.date.startsWith(opts.month)) : all;
    if (!days.length)
        return [];
    const first = days[0].date;
    const last = days[days.length - 1].date;
    const from = zonedToUtc(first, "00:00", store.timezone).toISOString();
    const to = zonedToUtc(addDays(last, 1), "00:00", store.timezone).toISOString();
    const busy = days.some((d) => d.status === "OPEN")
        ? await getRepository().listBusyIntervals(store.id, from, to, opts.excludeId)
        : [];
    return days.map(({ date, status }) => ({
        date,
        status,
        times: status === "OPEN"
            ? computeSlots({ store, durationMin, date, busy, now })
                .filter((s) => s.available)
                .map((s) => s.time)
            : [],
    }));
}
