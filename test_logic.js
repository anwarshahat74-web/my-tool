
// Mock logic from app.js (The new O(1) version)
const MINUTES_PER_DAY = 1440;
const NIGHT_START = 22 * 60; // 1320
const NIGHT_END = 5 * 60;    // 300
// 52m 30s = 52.5 minutes. Factor = 60 / 52.5
const NIGHT_FACTOR = 60 / 52.5;

function calculate(entryStr, exitStr) {
    const parseTime = (timeStr) => {
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    };

    const entry = parseTime(entryStr);
    const exit = parseTime(exitStr);

    // We treat as single interval for this test
    // Real app handles splits, but here we just call calculateIntervalStats wrapping logic
    const { duration, night } = calculateIntervalStats(entry, exit);

    const dayMinutes = duration - night;
    const paidNightMinutes = night * NIGHT_FACTOR;
    const totalPaidMinutes = dayMinutes + paidNightMinutes;

    return {
        dayMinutes: dayMinutes,
        rawNightMinutes: night,
        totalPaidMinutes: totalPaidMinutes,
        formattedTotal: formatMinutes(totalPaidMinutes)
    };
}

function calculateIntervalStats(start, end) {
    if (start === end) return { duration: 0, night: 0 };

    let duration = 0;
    let night = 0;

    if (end < start) {
        // Wraps midnight
        const split1 = calculateSimpleInterval(start, MINUTES_PER_DAY);
        const split2 = calculateSimpleInterval(0, end);
        duration = split1.duration + split2.duration;
        night = split1.night + split2.night;
    } else {
        const res = calculateSimpleInterval(start, end);
        duration = res.duration;
        night = res.night;
    }

    return { duration, night };
}

function calculateSimpleInterval(start, end) {
    const duration = end - start;
    let night = 0;

    // overlap [0, 300]
    night += getOverlap(start, end, 0, NIGHT_END);
    // overlap [1320, 1440]
    night += getOverlap(start, end, NIGHT_START, MINUTES_PER_DAY);

    return { duration, night };
}

function getOverlap(start1, end1, start2, end2) {
    const intersectionStart = Math.max(start1, start2);
    const intersectionEnd = Math.min(end1, end2);
    return Math.max(0, intersectionEnd - intersectionStart);
}

function formatMinutes(totalMinutes) {
    totalMinutes = Math.round(totalMinutes);
    const h = Math.floor(totalMinutes / 60);
    const m = Math.floor(totalMinutes % 60);
    const hStr = h < 10 ? '0' + h : h;
    const mStr = m < 10 ? '0' + m : m;
    return `${hStr}:${mStr}`;
}

// Test Case: 21:00 to 06:00
// 21:00-22:00 = 1h Day
// 22:00-05:00 = 7h Night
// 05:00-06:00 = 1h Day
// Total Duration = 9h (540m)
// Total Night = 7h (420m)
// Paid Night = 7 * (60/52.5) = 8h (480m)
// Total Paid = 1h + 1h + 8h = 10h (600m)

const result = calculate("21:00", "06:00");

console.log("TEST: 21:00 to 06:00");
console.log("Raw Night Minutes (Expected 420):", result.rawNightMinutes);
console.log("Total Paid Minutes (Expected 600):", result.totalPaidMinutes);
console.log("Formatted Total (Expected 10:00):", result.formattedTotal);

if (Math.round(result.totalPaidMinutes) === 600) {
    console.log("SUCCESS");
} else {
    console.log("FAILURE");
}
