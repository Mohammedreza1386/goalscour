(() => {
  "use strict";

  const SUPABASE_URL = "https://zusbebjskchgehdjvpsm.supabase.co";
  const SUPABASE_KEY = "sb_publishable_WGMEA7-K8FAResrVCL8GJQ_6KCxrvmK";

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  let isAdmin = false;
  let events = [];
  let performances = [];

  const style = document.createElement("style");

  style.textContent = `
    #gcRatings .gc-rating-row,
    #gcRatings .gc-rating-history,
    #gcRatings .gc-analytics-card {
      background:#0c130d;
      border:1px solid #273329;
      border-radius:12px;
      padding:12px;
      margin:10px 0;
    }

    #gcRatings .gc-rating-grid {
      display:grid;
      grid-template-columns:repeat(2,minmax(0,1fr));
      gap:8px;
    }

    #gcRatings input,
    #gcRatings select {
      width:100%;
      box-sizing:border-box;
      background:#090d0a;
      color:white;
      border:1px solid #273329;
      border-radius:9px;
      padding:10px;
      margin:5px 0 10px;
    }

    #gcRatings label {
      color:#b9c5b6;
      font-size:12px;
    }

    #gcRatings .gc-rating-row strong {
      color:#b9f27c;
    }

    #gcRatings .gc-rating-score {
      color:#b9f27c !important;
      font-weight:bold;
      font-size:20px;
      background:#172319 !important;
    }

    #gcRatings .gc-rating-history {
      line-height:2;
      font-size:12px;
    }

    #gcRatings .gc-rating-history small,
    #gcRatings .gc-rating-status {
      color:#89958a;
    }

    #gcRatings .gc-rating-status {
      font-size:12px;
      line-height:2;
      margin-top:10px;
    }

    #gcRatings .gc-analytics-card {
      line-height:2;
      overflow-wrap:anywhere;
    }

    #gcRatings .gc-analytics-card h4 {
      color:#b9f27c;
      margin:0 0 8px;
    }

    #gcRatings .gc-analytics-actions {
      display:flex;
      flex-wrap:wrap;
      gap:6px;
      margin:8px 0;
    }

    #gcRatings .gc-analytics-actions button {
      padding:8px 12px;
      border-radius:8px;
    }

    #gcRatings .gc-stat-number {
      color:#b9f27c;
      font-weight:bold;
    }

    #gcRatings .gc-goalkeeper-fields {
      border-top:1px solid #273329;
      margin-top:10px;
      padding-top:10px;
    }

    #gcRatings .gc-role-label {
      color:#b9f27c;
      font-weight:bold;
      margin-top:8px;
      display:block;
    }

    @media(max-width:420px) {
      #gcRatings .gc-rating-grid {
        grid-template-columns:1fr;
      }
    }
  `;

  document.head.appendChild(style);

  function getPlayers() {
    try {
      return Array.isArray(players) ? players : [];
    } catch {
      return [];
    }
  }

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&":"&amp;",
      "<":"&lt;",
      ">":"&gt;",
      '"':"&quot;",
      "'":"&#039;"
    })[char]);
  }

  function today() {
    const date = new Date();
    return new Date(
      date.getTime() - date.getTimezoneOffset() * 60000
    ).toISOString().slice(0, 10);
  }

  function getPlayerName(playerId) {
    const player = getPlayers().find(
      item => String(item.id) === String(playerId)
    );

    return player ? player.name : "بازیکن حذف‌شده";
  }

  function getPlayerOptions() {
    return getPlayers().map(player => `
      <option value="${escapeHTML(player.id)}">
        ${escapeHTML(player.name)}
      </option>
    `).join("");
  }

  function calculateRating(
    goals,
    penalties,
    assists,
    teamGoals,
    opponentGoals,
    role = "outfield",
    saves = 0,
    cleanSheet = false
  ) {
    let score = 6;

    if (role === "goalkeeper") {
      score += Math.min(2, saves * 0.12);
      score += cleanSheet ? 1 : 0;
      score -= Math.min(2, Number(opponentGoals || 0) * 0.15);
    } else {
      const normalGoals = Math.max(0, goals - penalties);

      score += normalGoals * 1.15;
      score += penalties * 0.75;
      score += assists * 0.85;

      if (teamGoals > opponentGoals) {
        score += 0.6;
      } else if (teamGoals === opponentGoals) {
        score += 0.2;
      } else {
        score -= 0.4;
      }
    }

    return Number(
      Math.max(1, Math.min(10, score)).toFixed(2)
    );
  }

  function getRows() {
    return [
      ...document.querySelectorAll(
        "#gcPerformanceRows .gc-rating-row"
      )
    ];
  }

  function getMatchGoals() {
    return getRows().reduce((sum, row) => {
      return sum + Math.max(
        0,
        Number(row.querySelector(".gc-rating-goals")?.value || 0)
      );
    }, 0);
  }

  function updateAutomaticRatings() {
    const opponentGoals = Number(
      document.getElementById("gcRatingAgainst")?.value || 0
    );

    const teamGoals = getMatchGoals();

    getRows().forEach(row => {
      const goals = Number(
        row.querySelector(".gc-rating-goals")?.value || 0
      );

      const penalties = Number(
        row.querySelector(".gc-rating-penalties")?.value || 0
      );

      const assists = Number(
        row.querySelector(".gc-rating-assists")?.value || 0
      );

      const role = row.querySelector(".gc-rating-role")?.value || "outfield";
      const saves = Number(
        row.querySelector(".gc-rating-saves")?.value || 0
      );

      const cleanSheet =
        row.querySelector(".gc-rating-clean-sheet")?.checked || false;

      const score = calculateRating(
        goals,
        penalties,
        assists,
        teamGoals,
        opponentGoals,
        role,
        saves,
        cleanSheet
      );

      row.querySelector(".gc-rating-score").value =
        score.toFixed(2);
    });
  }

  function buildInterface() {
    const section = document.getElementById("gcRatings");
    if (!section) return;

    section.innerHTML = `
      <h2>ثبت عملکرد و امتیاز مسابقه</h2>

      <div class="panel" id="gcRatingAdminForm">
        <h3>ثبت مسابقه جدید</h3>

        <label>نام حریف</label>
        <input id="gcRatingOpponent"
          maxlength="100"
          placeholder="نام تیم مقابل">

        <div class="gc-rating-grid">
          <div>
            <label>تاریخ مسابقه</label>
            <input id="gcRatingDate"
              type="date"
              value="${today()}">
          </div>

          <div>
            <label>گل‌های حریف</label>
            <input id="gcRatingAgainst"
              type="number"
              min="0"
              max="99"
              value="0">
          </div>
        </div>

        <div class="notice">
          امتیاز بازیکنان به‌صورت خودکار محاسبه می‌شود.
          برای دروازه‌بان‌ها، تعداد مهار و کلین‌شیت نیز
          در امتیاز تأثیر دارد.
        </div>

        <div id="gcPerformanceRows"></div>

        <button class="secondary"
          type="button"
          id="gcAddPerformanceRow">
          + افزودن بازیکن به مسابقه
        </button>

        <button class="primary"
          type="button"
          id="gcSaveRatedMatch">
          ذخیره مسابقه و عملکرد بازیکنان
        </button>

        <div class="gc-rating-status"
          id="gcRatingStatus"></div>
      </div>

      <div class="panel">
        <h3>آمار مسابقات اخیر بازیکنان</h3>

        <label>انتخاب بازیکن</label>
        <select id="gcRecentPlayer">
          <option value="">انتخاب بازیکن</option>
          ${getPlayerOptions()}
        </select>

        <div class="gc-analytics-actions">
          <button type="button" data-recent-count="3">۳ بازی</button>
          <button type="button" data-recent-count="5">۵ بازی</button>
          <button type="button" data-recent-count="7">۷ بازی</button>
          <button type="button" data-recent-count="10">۱۰ بازی</button>
          <button type="button" data-recent-count="15">۱۵ بازی</button>
        </div>

        <div id="gcRecentStats">
          ابتدا بازیکن را انتخاب کن.
        </div>
      </div>

      <div class="panel">
        <h3>رتبه‌بندی عملکرد بازیکنان</h3>

        <label>نوع رتبه‌بندی</label>
        <select id="gcRankingType">
          <option value="month">رتبه‌بندی ماهانه</option>
          <option value="year">رتبه‌بندی سالانه شمسی</option>
        </select>

        <label>دوره موردنظر</label>
        <select id="gcRankingPeriod"></select>

        <div id="gcPeriodRanking">
          در حال آماده‌سازی رتبه‌بندی...
        </div>
      </div>

      <div class="panel">
        <h3>تاریخچه مسابقات امتیازدهی‌شده</h3>
        <div id="gcRatedMatchHistory">
          در حال دریافت اطلاعات...
        </div>
      </div>
    `;

    document.getElementById("gcAddPerformanceRow")
      .addEventListener("click", addPlayerRow);

    document.getElementById("gcSaveRatedMatch")
      .addEventListener("click", saveRatedMatch);

    document.getElementById("gcRatingAgainst")
      .addEventListener("input", updateAutomaticRatings);

    document.getElementById("gcRecentPlayer")
      .addEventListener("change", () => renderRecentStats(5));

    document.querySelectorAll("[data-recent-count]")
      .forEach(button => {
        button.addEventListener("click", () => {
          renderRecentStats(Number(button.dataset.recentCount));
        });
      });

    document.getElementById("gcRankingType")
      .addEventListener("change", updateRankingPeriods);

    document.getElementById("gcRankingPeriod")
      .addEventListener("change", renderPeriodRanking);

    addPlayerRow();
    updateRankingPeriods();
  }

  function status(message, success = false) {
    const element = document.getElementById("gcRatingStatus");
    if (!element) return;

    element.textContent = message;
    element.style.color = success ? "#b9f27c" : "#ffaaaa";
  }

  function addPlayerRow() {
    const container = document.getElementById("gcPerformanceRows");
    if (!container) return;

    const available = getPlayers().filter(player => {
      return !getRows().some(row =>
        row.querySelector(".gc-rating-player").value ===
        String(player.id)
      );
    });

    if (!available.length) {
      status("همه بازیکنان به مسابقه اضافه شده‌اند.");
      return;
    }

    const row = document.createElement("div");
    row.className = "gc-rating-row";

    row.innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:8px">
        <strong>بازیکن مسابقه</strong>
        <button type="button" class="danger gc-remove-rating">حذف</button>
      </div>

      <label>انتخاب بازیکن</label>
      <select class="gc-rating-player">
        <option value="">انتخاب بازیکن</option>
        ${getPlayerOptions()}
      </select>

      <label class="gc-role-label">پست بازیکن</label>
      <select class="gc-rating-role">
        <option value="outfield">بازیکن زمین</option>
        <option value="goalkeeper">دروازه‌بان</option>
      </select>

      <div class="gc-rating-grid">
        <div>
          <label>امتیاز خودکار</label>
          <input class="gc-rating-score"
            type="number" min="1" max="10"
            step="0.01" value="6.00" readonly>
        </div>

        <div>
          <label>دقایق بازی</label>
          <input class="gc-rating-minutes"
            type="number" min="0" max="130" value="90">
        </div>

        <div>
          <label>گل</label>
          <input class="gc-rating-goals"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>گل با پای راست</label>
          <input class="gc-rating-right-goals"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>گل با پای چپ</label>
          <input class="gc-rating-left-goals"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>گل با ضربه سر</label>
          <input class="gc-rating-headed-goals"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>پنالتی</label>
          <input class="gc-rating-penalties"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>پاس گل</label>
          <input class="gc-rating-assists"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>شوت</label>
          <input class="gc-rating-shots"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>شوت در چارچوب</label>
          <input class="gc-rating-shots-target"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>پاس کلیدی</label>
          <input class="gc-rating-key-passes"
            type="number" min="0" max="99" value="0">
        </div>

        <div>
          <label>دریبل موفق</label>
          <input class="gc-rating-dribbles"
            type="number" min="0" max="99" value="0">
        </div>
      </div>

      <div class="gc-goalkeeper-fields gc-hidden">
        <strong>آمار اختصاصی دروازه‌بان</strong>

        <div class="gc-rating-grid">
          <div>
            <label>تعداد مهار</label>
            <input class="gc-rating-saves"
              type="number" min="0" max="99" value="0">
          </div>

          <div>
            <label>گل خورده</label>
            <input class="gc-rating-conceded"
              type="number" min="0" max="99" value="0">
          </div>

          <div>
            <label>مهار پنالتی</label>
            <input class="gc-rating-penalty-saves"
              type="number" min="0" max="99" value="0">
          </div>
        </div>

        <label>
          <input class="gc-rating-clean-sheet"
            type="checkbox"
            style="width:auto;margin-left:6px">
          کلین‌شیت (دروازه خود را بسته نگه داشت)
        </label>
      </div>
    `;

    const select = row.querySelector(".gc-rating-player");

    select.addEventListener("change", () => {
      const value = select.value;

      const duplicate = getRows().some(other =>
        other !== row &&
        other.querySelector(".gc-rating-player").value === value &&
        value
      );

      if (duplicate) {
        select.value = "";
        status("این بازیکن قبلاً انتخاب شده است.");
      }
    });

    const roleSelect = row.querySelector(".gc-rating-role");

    roleSelect.addEventListener("change", () => {
      const keeperFields = row.querySelector(".gc-goalkeeper-fields");
      keeperFields.classList.toggle(
        "gc-hidden",
        roleSelect.value !== "goalkeeper"
      );

      updateAutomaticRatings();
    });

    row.querySelectorAll("input").forEach(input => {
      input.addEventListener("input", updateAutomaticRatings);
      input.addEventListener("change", updateAutomaticRatings);
    });

    row.querySelector(".gc-remove-rating")
      .addEventListener("click", () => {
        row.remove();
        updateAutomaticRatings();
      });

    container.appendChild(row);
    updateAutomaticRatings();
  }

  async function verifyAdmin() {
    const { data, error } = await db.auth.getUser();

    if (error || !data.user) {
      isAdmin = false;
      return false;
    }

    const result = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", data.user.id)
      .eq("role", "admin")
      .maybeSingle();

    isAdmin = !result.error && !!result.data;
    return isAdmin;
  }

  function getSortedPerformances(playerId) {
    const matchMap = new Map(
      events.map(event => [String(event.id), event])
    );

    return performances
      .filter(item => String(item.player_id) === String(playerId))
      .map(item => ({
        ...item,
        match: matchMap.get(String(item.match_id))
      }))
      .filter(item => item.match)
      .sort((a, b) => {
        return String(b.match.match_date)
          .localeCompare(String(a.match.match_date));
      });
  }

  function publishStats() {
    window.gcGetMatchStats = function (playerId) {
      const rows = getSortedPerformances(playerId);

      const appearances = rows.length;
      const sum = key => rows.reduce(
        (total, item) => total + Number(item[key] || 0), 0
      );

      const goals = sum("goals");
      const penalties = sum("penalties");
      const assists = sum("assists");
      const totalRating = sum("rating");

      return {
        appearances,
        totalRating: Number(totalRating.toFixed(2)),
        averageRating: appearances
          ? Number((totalRating / appearances).toFixed(2)) : 0,
        goals,
        penalties,
        assists,
        rightFootGoals: sum("right_foot_goals"),
        leftFootGoals: sum("left_foot_goals"),
        headedGoals: sum("headed_goals"),
        hatTricks: rows.filter(item => Number(item.goals) >= 3).length,
        perfectHatTricks: rows.filter(item =>
          Number(item.goals) >= 3 &&
          Number(item.right_foot_goals || 0) >= 1 &&
          Number(item.left_foot_goals || 0) >= 1 &&
          Number(item.headed_goals || 0) >= 1
        ).length,
        braces: rows.filter(item => Number(item.goals) === 2).length,
        goalsPerMatch: appearances
          ? Number((goals / appearances).toFixed(2)) : 0,
        assistsPerMatch: appearances
          ? Number((assists / appearances).toFixed(2)) : 0
      };
    };

    window.gcIsRatedDuplicate = function (match) {
      return events.some(event =>
        String(event.match_date) === String(match.date) &&
        String(event.opponent || "").trim().toLowerCase() ===
        String(match.opponent || "").trim().toLowerCase()
      );
    };
  }

  async function loadRatings() {
    const [eventResult, performanceResult] = await Promise.all([
      db.from("goalscour_match_events")
        .select("*")
        .order("match_date", { ascending: false }),

      db.from("goalscour_match_performances")
        .select("*")
    ]);

    if (eventResult.error) throw eventResult.error;
    if (performanceResult.error) throw performanceResult.error;

    events = eventResult.data || [];
    performances = performanceResult.data || [];

    publishStats();
    renderHistory();
    renderRecentStats();
    updateRankingPeriods();

    if (typeof window.renderAll === "function") {
      window.renderAll();
    }
  }
    // ادامه تنظیمات ظاهری
  style.textContent += `
    #gcRatings .gc-hidden {
      display:none !important;
    }
  `;

  function getRecentRows(playerId, count) {
    return getSortedPerformances(playerId).slice(0, count);
  }

  function renderRecentStats(count = 5) {
    const container = document.getElementById("gcRecentStats");
    const playerSelect = document.getElementById("gcRecentPlayer");

    if (!container || !playerSelect) return;

    const playerId = playerSelect.value;

    if (!playerId) {
      container.textContent = "ابتدا بازیکن را انتخاب کن.";
      return;
    }

    const rows = getRecentRows(playerId, count);

    if (!rows.length) {
      container.textContent = "هنوز آماری برای این بازیکن ثبت نشده است.";
      return;
    }

    const sum = key => rows.reduce(
      (total, item) => total + Number(item[key] || 0), 0
    );

    const averageRating = sum("rating") / rows.length;
    const goals = sum("goals");
    const assists = sum("assists");
    const saves = sum("saves");
    const conceded = sum("goals_conceded");
    const cleanSheets = rows.filter(item => item.clean_sheet).length;

    const goalkeeperMatches = rows.filter(
      item => item.player_role === "goalkeeper"
    ).length;

    container.innerHTML = `
      <div class="gc-analytics-card">
        <h4>عملکرد ${escapeHTML(getPlayerName(playerId))}</h4>

        <div>
          تعداد مسابقات:
          <span class="gc-stat-number">${rows.length}</span>
        </div>

        <div>
          میانگین امتیاز:
          <span class="gc-stat-number">${averageRating.toFixed(2)}</span>
        </div>

        <div>
          مجموع گل:
          <span class="gc-stat-number">${goals}</span>
        </div>

        <div>
          مجموع پاس گل:
          <span class="gc-stat-number">${assists}</span>
        </div>

        <div>
          مجموع دقایق بازی:
          <span class="gc-stat-number">${sum("minutes_played")}</span>
        </div>

        <div>
          شوت:
          <span class="gc-stat-number">${sum("shots")}</span>
        </div>

        <div>
          شوت در چارچوب:
          <span class="gc-stat-number">${sum("shots_on_target")}</span>
        </div>

        <div>
          پاس کلیدی:
          <span class="gc-stat-number">${sum("key_passes")}</span>
        </div>

        <div>
          دریبل موفق:
          <span class="gc-stat-number">${sum("successful_dribbles")}</span>
        </div>

        ${
          goalkeeperMatches
            ? `
              <hr>
              <h4>آمار دروازه‌بانی</h4>
              <div>مهارها: <b>${saves}</b></div>
              <div>گل خورده: <b>${conceded}</b></div>
              <div>مهار پنالتی: <b>${sum("penalty_saves")}</b></div>
              <div>کلین‌شیت: <b>${cleanSheets}</b></div>
            `
            : ""
        }

        <hr>
        <h4>جزئیات مسابقات</h4>

        ${rows.map(item => `
          <div>
            ${escapeHTML(item.match.opponent || "حریف")}
            |
            ${escapeHTML(item.match.match_date || "")}
            |
            امتیاز:
            <b class="gc-stat-number">
              ${Number(item.rating || 0).toFixed(2)}
            </b>
          </div>
        `).join("")}
      </div>
    `;
  }

  function getPersianDateParts(dateString) {
    if (!dateString) return null;

    const date = new Date(`${dateString}T12:00:00`);

    if (Number.isNaN(date.getTime())) return null;

    const parts = new Intl.DateTimeFormat(
      "fa-IR-u-ca-persian",
      {
        year: "numeric",
        month: "numeric",
        day: "numeric"
      }
    ).formatToParts(date);

    const get = type => {
      const part = parts.find(item => item.type === type);
      return part ? Number(part.value.replace(/[۰-۹]/g, digit =>
        "۰۱۲۳۴۵۶۷۸۹".indexOf(digit)
      )) : 0;
    };

    const year = get("year");
    const month = get("month");

    const monthName = new Intl.DateTimeFormat(
      "fa-IR-u-ca-persian",
      { month: "long" }
    ).format(date);

    return {
      year,
      month,
      monthName,
      key: `${year}-${String(month).padStart(2, "0")}`
    };
  }

  function getPeriodData() {
    const matchMap = new Map(
      events.map(event => [String(event.id), event])
    );

    return performances.map(item => {
      const event = matchMap.get(String(item.match_id));

      if (!event) return null;

      const persian = getPersianDateParts(event.match_date);

      if (!persian) return null;

      return {
        ...item,
        match: event,
        persian
      };
    }).filter(Boolean);
  }

  function updateRankingPeriods() {
    const typeElement = document.getElementById("gcRankingType");
    const periodElement = document.getElementById("gcRankingPeriod");

    if (!typeElement || !periodElement) return;

    const type = typeElement.value;
    const data = getPeriodData();

    const periods = new Map();

    data.forEach(item => {
      const key = type === "month"
        ? item.persian.key
        : String(item.persian.year);

      const label = type === "month"
        ? `${item.persian.monthName} ${item.persian.year}`
        : `سال ${item.persian.year}`;

      periods.set(key, label);
    });

    const sorted = [...periods.entries()].sort(
      (a, b) => b[0].localeCompare(a[0], "en", { numeric: true })
    );

    const oldValue = periodElement.value;

    periodElement.innerHTML = sorted.length
      ? sorted.map(([key, label]) => `
          <option value="${escapeHTML(key)}">
            ${escapeHTML(label)}
          </option>
        `).join("")
      : '<option value="">دوره‌ای ثبت نشده است</option>';

    if (sorted.some(item => item[0] === oldValue)) {
      periodElement.value = oldValue;
    }

    renderPeriodRanking();
  }

  function renderPeriodRanking() {
    const container = document.getElementById("gcPeriodRanking");
    const typeElement = document.getElementById("gcRankingType");
    const periodElement = document.getElementById("gcRankingPeriod");

    if (!container || !typeElement || !periodElement) return;

    const type = typeElement.value;
    const period = periodElement.value;

    if (!period) {
      container.textContent = "هنوز مسابقه‌ای برای رتبه‌بندی ثبت نشده است.";
      return;
    }

    const selected = getPeriodData().filter(item => {
      return type === "month"
        ? item.persian.key === period
        : String(item.persian.year) === period;
    });

    const ranking = new Map();

    selected.forEach(item => {
      const id = String(item.player_id);

      if (!ranking.has(id)) {
        ranking.set(id, {
          playerId: id,
          matches: 0,
          goals: 0,
          assists: 0,
          rating: 0,
          saves: 0
        });
      }

      const player = ranking.get(id);

      player.matches += 1;
      player.goals += Number(item.goals || 0);
      player.assists += Number(item.assists || 0);
      player.rating += Number(item.rating || 0);
      player.saves += Number(item.saves || 0);
    });

    const list = [...ranking.values()]
      .map(player => ({
        ...player,
        average: player.matches
          ? player.rating / player.matches
          : 0
      }))
      .sort((a, b) => {
        return b.average - a.average ||
          b.goals - a.goals ||
          b.assists - a.assists;
      });

    if (!list.length) {
      container.textContent = "در این دوره اطلاعاتی ثبت نشده است.";
      return;
    }

    container.innerHTML = `
      <div class="gc-analytics-card">
        <h4>جدول رتبه‌بندی</h4>

        ${list.map((player, index) => `
          <div style="
            border-bottom:1px solid #273329;
            padding:8px 0;
          ">
            <strong>
              ${index + 1}.
              ${escapeHTML(getPlayerName(player.playerId))}
            </strong>

            <div>
              میانگین امتیاز:
              <span class="gc-stat-number">
                ${player.average.toFixed(2)}
              </span>
            </div>

            <div>
              مسابقات: ${player.matches}
              | گل: ${player.goals}
              | پاس گل: ${player.assists}
              | مهار: ${player.saves}
            </div>
          </div>
        `).join("")}
      </div>
    `;
  }

  async function saveRatedMatch() {
    if (!isAdmin) {
      status("فقط مدیر اجازه ثبت مسابقه دارد.");
      return;
    }

    const opponent = document
      .getElementById("gcRatingOpponent").value.trim();

    const date = document
      .getElementById("gcRatingDate").value;

    const against = Number(
      document.getElementById("gcRatingAgainst").value
    );

    const rows = getRows();

    if (!opponent || !date || !rows.length) {
      status("نام حریف، تاریخ و حداقل یک بازیکن لازم است.");
      return;
    }

    if (
      !Number.isInteger(against) ||
      against < 0 ||
      against > 99
    ) {
      status("تعداد گل‌های حریف معتبر نیست.");
      return;
    }

    const records = [];

    for (const row of rows) {
      const value = selector => row.querySelector(selector)?.value;

      const playerId = value(".gc-rating-player");
      const role = value(".gc-rating-role") || "outfield";

      const goals = Number(value(".gc-rating-goals"));
      const penalties = Number(value(".gc-rating-penalties"));
      const assists = Number(value(".gc-rating-assists"));

      const rightFootGoals = Number(value(".gc-rating-right-goals"));
      const leftFootGoals = Number(value(".gc-rating-left-goals"));
      const headedGoals = Number(value(".gc-rating-headed-goals"));

      const minutes = Number(value(".gc-rating-minutes"));
      const shots = Number(value(".gc-rating-shots"));
      const shotsTarget = Number(value(".gc-rating-shots-target"));
      const keyPasses = Number(value(".gc-rating-key-passes"));
      const dribbles = Number(value(".gc-rating-dribbles"));

      const saves = Number(value(".gc-rating-saves"));
      const conceded = Number(value(".gc-rating-conceded"));
      const penaltySaves = Number(value(".gc-rating-penalty-saves"));

      const cleanSheet =
        row.querySelector(".gc-rating-clean-sheet")?.checked || false;

      if (!playerId) {
        status("برای تمام ردیف‌ها بازیکن انتخاب کن.");
        return;
      }

      const integers = [
        goals, penalties, assists,
        rightFootGoals, leftFootGoals, headedGoals,
        minutes, shots, shotsTarget, keyPasses, dribbles,
        saves, conceded, penaltySaves
      ];

      if (integers.some(number =>
        !Number.isInteger(number) || number < 0
      )) {
        status("تمام آمار باید عدد صحیح و غیرمنفی باشند.");
        return;
      }

      if (
        goals > 99 ||
        penalties > goals ||
        assists > 99 ||
        minutes > 130 ||
        shots > 99 ||
        shotsTarget > shots ||
        keyPasses > 99 ||
        dribbles > 99 ||
        saves > 99 ||
        conceded > 99 ||
        penaltySaves > 99 ||
        rightFootGoals + leftFootGoals + headedGoals !== goals
      ) {
        status(
          "اطلاعات نامعتبر است؛ مجموع گل‌های پای راست، چپ و سر باید برابر گل کل باشد و شوت در چارچوب نباید از کل شوت بیشتر باشد."
        );
        return;
      }

      if (
        role === "goalkeeper" &&
        cleanSheet &&
        (conceded > 0 || against > 0)
      ) {
        status("برای ثبت کلین‌شیت، دروازه‌بان نباید گل دریافت کرده باشد.");
        return;
      }

      records.push({
        player_id: playerId,
        player_role: role,
        minutes_played: minutes,
        goals,
        right_foot_goals: rightFootGoals,
        left_foot_goals: leftFootGoals,
        headed_goals: headedGoals,
        penalties,
        assists,
        shots,
        shots_on_target: shotsTarget,
        key_passes: keyPasses,
        successful_dribbles: dribbles,
        saves: role === "goalkeeper" ? saves : 0,
        goals_conceded: role === "goalkeeper" ? conceded : 0,
        penalty_saves: role === "goalkeeper" ? penaltySaves : 0,
        clean_sheet: role === "goalkeeper" ? cleanSheet : false
      });
    }

    if (
      new Set(records.map(item => item.player_id)).size !==
      records.length
    ) {
      status("هر بازیکن فقط یک بار باید ثبت شود.");
      return;
    }

    const teamGoals = records.reduce(
      (sum, item) => sum + item.goals, 0
    );

    records.forEach(item => {
      item.rating = calculateRating(
        item.goals,
        item.penalties,
        item.assists,
        teamGoals,
        against,
        item.player_role,
        item.saves,
        item.clean_sheet
      );
    });

    status("در حال ذخیره مسابقه و آمار بازیکنان...");

    const matchId = crypto.randomUUID();

    const eventResult = await db
      .from("goalscour_match_events")
      .insert({
        id: matchId,
        opponent,
        match_date: date,
        against_goals: against
      });

    if (eventResult.error) {
      status("خطا در ذخیره مسابقه: " + eventResult.error.message);
      return;
    }

    const performanceRows = records.map(item => ({
      ...item,
      match_id: matchId
    }));

    const performanceResult = await db
      .from("goalscour_match_performances")
      .insert(performanceRows);

    if (performanceResult.error) {
      await db.from("goalscour_match_events")
        .delete()
        .eq("id", matchId);

      status(
        "ذخیره عملکرد ناموفق بود: " +
        performanceResult.error.message
      );
      return;
    }

    document.getElementById("gcRatingOpponent").value = "";
    document.getElementById("gcRatingDate").value = today();
    document.getElementById("gcRatingAgainst").value = "0";
    document.getElementById("gcPerformanceRows").innerHTML = "";

    await loadRatings();
    addPlayerRow();

    status("مسابقه و تمام آمار بازیکنان با موفقیت ذخیره شدند.", true);
  }

  function renderHistory() {
    const container = document.getElementById("gcRatedMatchHistory");
    if (!container) return;

    if (!events.length) {
      container.innerHTML =
        '<div class="empty">هنوز مسابقه‌ای ثبت نشده است.</div>';
      return;
    }

    container.innerHTML = events.map(event => {
      const rows = performances.filter(item =>
        String(item.match_id) === String(event.id)
      );

      const playerRows = rows.map(item => `
        <div class="history-detail">
          ${escapeHTML(getPlayerName(item.player_id))}
          — ${item.player_role === "goalkeeper" ? "دروازه‌بان" : "بازیکن زمین"}
          — امتیاز:
          <b style="color:#b9f27c">
            ${Number(item.rating || 0).toFixed(2)}
          </b>
          — گل: ${Number(item.goals || 0)}
          — پاس گل: ${Number(item.assists || 0)}
          — دقایق: ${Number(item.minutes_played || 0)}
          ${
            item.player_role === "goalkeeper"
              ? `— مهار: ${Number(item.saves || 0)}
                 — گل خورده: ${Number(item.goals_conceded || 0)}
                 — مهار پنالتی: ${Number(item.penalty_saves || 0)}
                 — کلین‌شیت: ${item.clean_sheet ? "بله" : "خیر"}`
              : ""
          }
        </div>
      `).join("");

      return `
        <div class="gc-rating-history">
          <strong>${escapeHTML(event.opponent)}</strong>
          <small> | ${escapeHTML(event.match_date)}</small>

          <div>
            گل‌های تیم:
            ${rows.reduce((sum, item) =>
              sum + Number(item.goals || 0), 0
            )}
            | گل‌های حریف: ${Number(event.against_goals || 0)}
            | بازیکنان ثبت‌شده: ${rows.length}
          </div>

          ${playerRows}

          ${isAdmin ? `
            <button type="button"
              class="danger"
              data-delete-rating-match="${escapeHTML(event.id)}">
              حذف مسابقه
            </button>
          ` : ""}
        </div>
      `;
    }).join("");

    container.querySelectorAll("[data-delete-rating-match]")
      .forEach(button => {
        button.addEventListener("click", () => {
          deleteRatedMatch(button.dataset.deleteRatingMatch);
        });
      });
  }

  async function deleteRatedMatch(matchId) {
    if (!isAdmin) return;

    if (!confirm("این مسابقه و عملکردهای ثبت‌شده حذف شوند؟")) {
      return;
    }

    const result = await db
      .from("goalscour_match_events")
      .delete()
      .eq("id", matchId);

    if (result.error) {
      status("حذف مسابقه ناموفق بود: " + result.error.message);
      return;
    }

    await loadRatings();
    status("مسابقه حذف شد.", true);
  }

  async function initialize() {
    buildInterface();

    try {
      const allowed = await verifyAdmin();
      const form = document.getElementById("gcRatingAdminForm");

      if (form) {
        form.classList.toggle("gc-hidden", !allowed);
      }

      await loadRatings();
    } catch (error) {
      status("خطا در دریافت اطلاعات: " + (error?.message || error));

      const history = document.getElementById("gcRatedMatchHistory");

      if (history) {
        history.textContent = "دریافت اطلاعات ناموفق بود.";
      }
    }

    db.auth.onAuthStateChange(async () => {
      try {
        const admin = await verifyAdmin();
        const adminForm = document.getElementById("gcRatingAdminForm");

        if (adminForm) {
          adminForm.classList.toggle("gc-hidden", !admin);
        }

        renderHistory();
      } catch (error) {
        status("خطا در بررسی دسترسی مدیر: " + (error?.message || error));
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize,
      { once: true }
    );
  } else {
    initialize();
  }

})();
