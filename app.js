document.addEventListener('DOMContentLoaded', () => {
    const calculateBtn = document.getElementById('calculate-btn');
    const resultContainer = document.getElementById('result-container');

    // Inputs
    const entryInput = document.getElementById('entry');
    const lunchStartInput = document.getElementById('lunch-start');
    const lunchEndInput = document.getElementById('lunch-end');
    const exitInput = document.getElementById('exit');

    // Outputs
    const totalDisplay = document.getElementById('total-hours');
    const dayDisplay = document.getElementById('day-hours');
    const nightDisplay = document.getElementById('night-hours');

    // Constants
    const MINUTES_PER_DAY = 1440;
    const NIGHT_START = 22 * 60; // 1320
    const NIGHT_END = 5 * 60;    // 300
    const NIGHT_FACTOR = 60 / 52.5; // ~1.1428

    // Navigation Logic with Keyboard Support
    const navButtons = document.querySelectorAll('.nav-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    function switchTab(targetId, clickedButton) {
        // Update buttons
        navButtons.forEach((b, index) => {
            b.classList.remove('active');
            b.setAttribute('aria-selected', 'false');
            b.setAttribute('tabindex', '-1');
        });
        clickedButton.classList.add('active');
        clickedButton.setAttribute('aria-selected', 'true');
        clickedButton.setAttribute('tabindex', '0');

        // Update tabs
        tabContents.forEach(content => {
            if (content.id === targetId) {
                content.classList.remove('hidden');
                content.setAttribute('aria-hidden', 'false');
            } else {
                content.classList.add('hidden');
                content.setAttribute('aria-hidden', 'true');
            }
        });
    }

    navButtons.forEach((btn, index) => {
        // Click handler
        btn.addEventListener('click', () => {
            const targetId = btn.getAttribute('data-target');
            switchTab(targetId, btn);
        });

        // Keyboard navigation
        btn.addEventListener('keydown', (e) => {
            let targetIndex = index;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                e.preventDefault();
                targetIndex = (index + 1) % navButtons.length;
            } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                e.preventDefault();
                targetIndex = (index - 1 + navButtons.length) % navButtons.length;
            } else if (e.key === 'Home') {
                e.preventDefault();
                targetIndex = 0;
            } else if (e.key === 'End') {
                e.preventDefault();
                targetIndex = navButtons.length - 1;
            } else {
                return; // Not a navigation key
            }

            const targetBtn = navButtons[targetIndex];
            const targetId = targetBtn.getAttribute('data-target');
            switchTab(targetId, targetBtn);
            targetBtn.focus();
        });
    });

    // --- DAILY CALCULATOR LOGIC ---
    calculateBtn.addEventListener('click', () => {
        // 1. Validation
        if (!entryInput.value || !exitInput.value) {
            alert('Por favor, preencha pelo menos a Entrada e a Saída.');
            return;
        }

        const entry = parseTime(entryInput.value);
        const exit = parseTime(exitInput.value);
        let lunchStart = null;
        let lunchEnd = null;

        if (lunchStartInput.value && lunchEndInput.value) {
            lunchStart = parseTime(lunchStartInput.value);
            lunchEnd = parseTime(lunchEndInput.value);

            // Basic logical check: Lunch should be "between" entry and exit logically
            // But since shifts can wrap, we just process segments appropriately.
        }

        const stats = calculateDayStats(entry, exit, lunchStart, lunchEnd);

        // Display
        totalDisplay.innerText = formatMinutes(stats.totalPaidMinutes);
        dayDisplay.innerText = formatMinutes(stats.dayMinutes);
        nightDisplay.innerText = formatMinutes(stats.paidNightMinutes);

        // Reveal and Scroll
        resultContainer.classList.remove('hidden');
        resultContainer.scrollIntoView({ behavior: 'smooth' });
    });

    // --- WEEKLY CALCULATOR LOGIC ---
    const calculateWeeklyBtn = document.getElementById('calculate-weekly-btn');
    const weeklyResultContainer = document.getElementById('weekly-result-container');
    const weeklyTotalDisplay = document.getElementById('weekly-total');
    const weeklyBalanceDisplay = document.getElementById('weekly-balance');

    calculateWeeklyBtn.addEventListener('click', () => {
        const entries = document.querySelectorAll('.weekly-entry');
        const exits = document.querySelectorAll('.weekly-exit');
        const breaks = document.querySelectorAll('.weekly-break');

        let totalWeeklyMinutes = 0;
        let daysCounted = 0;

        // Iterate through 6 days (Mon-Sat)
        for (let i = 0; i < 6; i++) {
            const entryStr = entries[i].value;
            const exitStr = exits[i].value;
            const breakMinutes = parseInt(breaks[i].value) || 0;

            if (entryStr && exitStr) {
                const entry = parseTime(entryStr);
                const exit = parseTime(exitStr);

                // Calculate raw duration
                let duration = exit - entry;
                if (exit < entry) duration += 1440; // wrap midnight

                // Subtract break
                let netDuration = Math.max(0, duration - breakMinutes);

                totalWeeklyMinutes += netDuration;
                daysCounted++;
            }
        }

        if (daysCounted === 0) {
            alert('Preencha pelo menos um dia para calcular.');
            return;
        }

        // Standard 44h = 44 * 60 = 2640 minutes
        const standardMinutes = 44 * 60;
        const balanceMinutes = totalWeeklyMinutes - standardMinutes;

        weeklyTotalDisplay.innerText = formatMinutes(totalWeeklyMinutes);

        if (balanceMinutes > 0) {
            weeklyBalanceDisplay.innerText = `+${formatMinutes(balanceMinutes)} (Extra)`;
            weeklyBalanceDisplay.style.color = 'var(--primary)';
        } else if (balanceMinutes < 0) {
            weeklyBalanceDisplay.innerText = `-${formatMinutes(Math.abs(balanceMinutes))} (Devendo)`;
            weeklyBalanceDisplay.style.color = '#ef4444'; // Red
        } else {
            weeklyBalanceDisplay.innerText = "00:00 (Zerado)";
            weeklyBalanceDisplay.style.color = 'var(--text-muted)';
        }

        weeklyResultContainer.classList.remove('hidden');
        weeklyResultContainer.scrollIntoView({ behavior: 'smooth' });
    });


    // --- MONTHLY CALCULATOR LOGIC ---
    const monthSelect = document.getElementById('month-select');
    const yearSelect = document.getElementById('year-select');
    const generateSheetBtn = document.getElementById('generate-sheet-btn');
    const monthlyGrid = document.getElementById('monthly-grid-container');
    const calculateMonthlyBtn = document.getElementById('calculate-monthly-btn');
    const monthlyActions = document.getElementById('monthly-actions');
    const monthlyResultContainer = document.getElementById('monthly-result-container');
    const monthlyTotalDisplay = document.getElementById('monthly-total');
    const monthlyNightDisplay = document.getElementById('monthly-night');
    const exportPdfBtn = document.getElementById('export-pdf-btn');

    generateSheetBtn.addEventListener('click', () => {
        const month = parseInt(monthSelect.value);
        const year = parseInt(yearSelect.value);
        generateMonthlyGrid(year, month);
        monthlyActions.classList.remove('hidden');
        monthlyResultContainer.classList.add('hidden');
    });

    calculateMonthlyBtn.addEventListener('click', () => {
        const rows = document.querySelectorAll('.monthly-row');
        let totalMonthMinutes = 0;
        let totalMonthNight = 0;

        rows.forEach(row => {
            if (row.classList.contains('header-row')) return;

            const entryInput = row.querySelector('.m-entry');
            const exitInput = row.querySelector('.m-exit');
            const breakInput = row.querySelector('.m-break');

            if (entryInput.value && exitInput.value) {
                const entry = parseTime(entryInput.value);
                const exit = parseTime(exitInput.value);
                // Monthly simplified: Single break duration input
                // We assume Entry -> Exit - Break = Work Duration
                // Night shift calculation is trickier without exact break times for split
                // Approximation: Calculate Raw Night from Entry-Exit, then subtract proportional break? 
                // Better approach for accuracy: Assume standard break behavior or logic.
                // For this V1: We'll do exact interval Entry->Exit, then subtract Break Minutes from "Day" hours first (user benefit).

                // 1. Calculate Entry->Exit Interval Stats
                const rawStats = calculateIntervalStats(entry, exit); // {duration, night}

                // 2. Subtract Break
                const breakMins = parseInt(breakInput.value) || 0;
                let actualDuration = Math.max(0, rawStats.duration - breakMins);

                // Night Logic with Break:
                // If break is taken at night? Unknown. 
                // CLT Rule: Break is usually not paid/worked. 
                // We will subtract break from TOTAL duration.
                // We will keep NIGHT duration as calculated (Entry->Exit) unless Total < Night (unlikely)
                // This maximizes Night Shift premium estimate which is safer for employee checking, 
                // but might slightly over-estimate if break was 02:00-03:00.
                // Refinement: If duration > 6h, usually 1h break.

                let nightMins = rawStats.night;
                // Cap night mins to actual duration
                if (nightMins > actualDuration) {
                    nightMins = actualDuration;
                }

                const paidNightVal = nightMins * NIGHT_FACTOR;
                const dailyTotalPaid = (actualDuration - nightMins) + paidNightVal;

                totalMonthMinutes += dailyTotalPaid;
                totalMonthNight += paidNightVal;
            }
        });

        monthlyTotalDisplay.innerText = formatMinutes(totalMonthMinutes);
        monthlyNightDisplay.innerText = formatMinutes(totalMonthNight);
        monthlyResultContainer.classList.remove('hidden');
        monthlyResultContainer.scrollIntoView({ behavior: 'smooth' });
    });

    exportPdfBtn.addEventListener('click', () => {
        if (!window.jspdf) {
            alert('Biblioteca PDF não carregada. Por favor, recarregue a página.');
            return;
        }
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();

        const monthName = monthSelect.options[monthSelect.selectedIndex].text;
        const year = yearSelect.value;

        // Title
        doc.setFontSize(18);
        doc.text(`Folha de Ponto - ${monthName} ${year}`, 14, 20);

        doc.setFontSize(12);
        doc.text(`Gerado em: ${new Date().toLocaleDateString('pt-BR')}`, 14, 30);
        doc.text(`Total Horas: ${monthlyTotalDisplay.innerText}`, 14, 38);
        doc.text(`Total Noturno Reduzido: ${monthlyNightDisplay.innerText}`, 14, 46);

        // Table
        const rows = Array.from(document.querySelectorAll('.monthly-row')).filter(r => !r.classList.contains('header-row'));

        const tableData = rows.map(row => {
            const date = row.querySelector('.day-number').innerText;
            const dayName = row.querySelector('.day-name').innerText;
            const entry = row.querySelector('.m-entry').value || '-';
            const exit = row.querySelector('.m-exit').value || '-';
            const breakTime = row.querySelector('.m-break').value || '-';

            // Calculate row total for PDF
            let total = '-';
            if (entry !== '-' && exit !== '-') {
                // Re-calcing specifically for display in PDF row if needed, 
                // or we can add a hidden span in DOM. 
                // For now, let's leave total column empty or simple.
                total = 'Calc...';
                // We could rerun helper logic here or store it on the DOM element.
                // Let's do a quick parse for the PDF
                const e = parseTime(entry);
                const x = parseTime(exit);
                const b = parseInt(breakTime) || 0;
                let dur = CalculateDailyTotalSimple(e, x, b);
                total = formatMinutes(dur);
            }

            return [date, dayName, entry, exit, breakTime, total];
        });

        doc.autoTable({
            startY: 55,
            head: [['Dia', 'Semana', 'Entrada', 'Saída', 'Intervalo', 'Total (c/ Not.)']],
            body: tableData,
            theme: 'grid',
            headStyles: { fillColor: [41, 128, 185] }
        });

        doc.save(`folha-ponto-${monthName.toLowerCase()}-${year}.pdf`);
    });

    function generateMonthlyGrid(year, month) {
        monthlyGrid.innerHTML = '';
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

        // Header
        const header = document.createElement('div');
        header.className = 'monthly-row header-row';
        header.style.backgroundColor = '#e2e8f0';
        header.style.fontWeight = 'bold';
        header.innerHTML = `
            <div>Dia</div>
            <div>Semana</div>
            <div>Entrada</div>
            <div>Saída</div>
            <div>Intervalo</div>
            <div>Obs</div>
        `;
        monthlyGrid.appendChild(header);

        for (let i = 1; i <= daysInMonth; i++) {
            const date = new Date(year, month, i);
            const dayOfWeek = date.getDay(); // 0 = Sun
            const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

            const row = document.createElement('div');
            row.className = `monthly-row ${isWeekend ? 'weekend' : ''}`;

            // Default values
            let defEntry = '';
            let defExit = '';
            let defBreak = '60';

            // Feature: Auto-fill weekdays? Maybe later. For now empty.

            row.innerHTML = `
                <div class="day-number">${i < 10 ? '0' + i : i}</div>
                <div class="day-name">${days[dayOfWeek]}</div>
                <input type="time" class="m-input m-entry" value="${defEntry}">
                <input type="time" class="m-input m-exit" value="${defExit}">
                <input type="number" class="m-input m-break" value="${defBreak}" placeholder="Min">
                <input type="text" class="m-input" placeholder="...">
            `;
            monthlyGrid.appendChild(row);
        }
    }

    // Helper for PDF row calculation
    function CalculateDailyTotalSimple(entry, exit, breakMins) {
        const rawStats = calculateIntervalStats(entry, exit); // {duration, night}
        let actualDuration = Math.max(0, rawStats.duration - breakMins);
        let nightMins = rawStats.night;
        if (nightMins > actualDuration) nightMins = actualDuration;
        const paidNightVal = nightMins * NIGHT_FACTOR;
        return (actualDuration - nightMins) + paidNightVal;
    }


    // --- SHARED HELPERS ---

    /**
     * core daily calc logic extracted
     */
    function calculateDayStats(entry, exit, lunchStart, lunchEnd) {
        let intervals = [];
        if (lunchStart !== null && lunchEnd !== null) {
            intervals.push({ start: entry, end: lunchStart });
            intervals.push({ start: lunchEnd, end: exit });
        } else {
            intervals.push({ start: entry, end: exit });
        }

        let totalMinutes = 0;
        let nightMinutes = 0;

        intervals.forEach(interval => {
            const { duration, night } = calculateIntervalStats(interval.start, interval.end);
            totalMinutes += duration;
            nightMinutes += night;
        });

        const dayMinutes = totalMinutes - nightMinutes;
        const paidNightMinutes = nightMinutes * NIGHT_FACTOR;
        const totalPaidMinutes = dayMinutes + paidNightMinutes;

        return { dayMinutes, paidNightMinutes, totalPaidMinutes };
    }

    const shareBtn = document.getElementById('share-whatsapp');
    shareBtn.addEventListener('click', () => {
        const total = totalDisplay.innerText;
        const day = dayDisplay.innerText;
        const night = nightDisplay.innerText;

        const text = `📅 *Meu Ponto Hoje*\n\n✅ *Total:* ${total}\n☀️ *Diurno:* ${day}\n🌙 *Noturno:* ${night} (com redução)\n\nCalculado via PontoCerto 🚀`;

        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    });

    // Weekly WhatsApp Share
    const shareWeeklyBtn = document.getElementById('share-weekly-whatsapp');
    shareWeeklyBtn.addEventListener('click', () => {
        const total = weeklyTotalDisplay.innerText;
        const balance = weeklyBalanceDisplay.innerText;

        const text = `📅 *Minha Semana de Trabalho*\n\n✅ *Total Semanal:* ${total}\n📊 *Saldo (vs 44h):* ${balance}\n\nCalculado via PontoCerto 🚀`;

        const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    });

    /**
     * Calculates duration and night minutes for a given start/end time.
     * Handles wrapping midnight (e.g. 23:00 -> 02:00).
     */
    function calculateIntervalStats(start, end) {
        if (start === end) return { duration: 0, night: 0 };

        let duration = 0;
        let night = 0;

        if (end < start) {
            // Wraps midnight. Split into [Start, 1440] and [0, End]
            const split1 = calculateSimpleInterval(start, MINUTES_PER_DAY);
            const split2 = calculateSimpleInterval(0, end);
            duration = split1.duration + split2.duration;
            night = split1.night + split2.night;
        } else {
            // Simple interval
            const res = calculateSimpleInterval(start, end);
            duration = res.duration;
            night = res.night;
        }

        return { duration, night };
    }

    /**
     * Calculates stats for a non-wrapping interval within a single 0-1440 day.
     */
    function calculateSimpleInterval(start, end) {
        const duration = end - start;
        let night = 0;

        // Night intervals: [0, 300] and [1320, 1440]

        // Overlap with morning night (00:00 - 05:00)
        night += getOverlap(start, end, 0, NIGHT_END);

        // Overlap with evening night (22:00 - 24:00)
        night += getOverlap(start, end, NIGHT_START, MINUTES_PER_DAY);

        return { duration, night };
    }

    function getOverlap(start1, end1, start2, end2) {
        const intersectionStart = Math.max(start1, start2);
        const intersectionEnd = Math.min(end1, end2);
        return Math.max(0, intersectionEnd - intersectionStart);
    }

    function parseTime(timeStr) {
        if (!timeStr) return 0;
        const [hours, minutes] = timeStr.split(':').map(Number);
        return hours * 60 + minutes;
    }

    function formatMinutes(totalMinutes) {
        totalMinutes = Math.round(totalMinutes);
        const h = Math.floor(totalMinutes / 60);
        const m = Math.floor(totalMinutes % 60);
        const hStr = h < 10 ? '0' + h : h;
        const mStr = m < 10 ? '0' + m : m;
        return `${hStr}:${mStr}`;
    }
});
