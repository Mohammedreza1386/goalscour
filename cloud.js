
(() => {
  "use strict";

  // فقط صفحه‌ای که با ?admin=1 باز شده پنل مدیریت را فعال می‌کند.
  const isAdminPage =
    new URLSearchParams(window.location.search).get("admin") === "1";

  const SUPABASE_URL =
    "https://zusbebjskchgehdjvpsm.supabase.co";

  const SUPABASE_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp1c2JlYmpza2NoZ2VoZGp2cHNtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIyNDg1OTEsImV4cCI6MjEwNzgyNDU5MX0.2D86j8JssnCDpmh633zXPlF25oGsN9WIAwWMF7W0IeA";

  if (!window.supabase || !window.supabase.createClient) {
    console.error("Supabase library is not loaded.");
    return;
  }

  const db = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  window.goalscourSupabase = db;

  let isAdmin = false;
  let initialized = false;
  let syncing = Promise.resolve();
  let refreshRunning = false;

  const BACKUP_PREFIX = "gc_backup_before_sync_";

  /* =========================
     ظاهر پنل مدیریت
  ========================= */

  const style = document.createElement("style");

  style.textContent = `
    .gc-hidden {
      display: none !important;
    }

    .gc-panel {
      background: #111812;
      border: 1px solid #273329;
      border-radius: 15px;
      padding: 14px;
      margin: 12px 0 18px;
    }

    .gc-panel input {
      width: 100%;
      box-sizing: border-box;
      background: #090d0a;
      color: white;
      border: 1px solid #273329;
      border-radius: 10px;
      padding: 12px;
      margin: 7px 0;
    }

    .gc-panel button {
      width: 100%;
      padding: 12px;
      border: 0;
      border-radius: 10px;
      background: #b9f27c;
      color: #10170d;
      font-weight: bold;
      margin-top: 7px;
      cursor: pointer;
    }

    .gc-panel .gc-secondary {
      background: #172019;
      color: #b9f27c;
      border: 1px solid #273329;
    }

    .gc-panel .gc-danger {
      background: #3a1919;
      color: #ffaaaa;
      border: 1px solid #633333;
    }

    .gc-section-title {
      color: #b9f27c;
      margin-top: 18px;
      font-size: 14px;
    }

    .gc-description {
      color: #89958a;
      font-size: 11px;
      line-height: 2;
    }

    #gcStatus {
      font-size: 11px;
      color: #89958a;
      line-height: 2;
      margin-top: 9px;
      overflow-wrap: anywhere;
    }
  `;

  document.head.appendChild(style);

  /* =========================
     ساخت پنل مدیریت
  ========================= */

  const panel = document.createElement("section");

  panel.className = "gc-panel";

  panel.innerHTML = `
    <div style="
      display:flex;
      justify-content:space-between;
      align-items:center;
      gap:10px
    ">
      <strong style="color:#b9f27c">
        مدیریت Goalscour
      </strong>

      <button
        id="gcShowLogin"
        class="gc-secondary"
        style="width:auto;margin:0"
        type="button"
      >
        ورود مدیر
      </button>
    </div>

    <form id="gcLoginForm" class="gc-hidden">
      <input
        id="gcEmail"
        type="email"
        placeholder="ایمیل مدیر"
        autocomplete="username"
        required
      >

      <input
        id="gcPassword"
        type="password"
        placeholder="رمز عبور مدیر"
        autocomplete="current-password"
        required
      >

      <button type="submit">
        ورود به پنل مدیریت
      </button>
    </form>

    <button
      id="gcForgotPassword"
      class="gc-secondary"
      type="button"
    >
      بازیابی رمز عبور
    </button>

    <form id="gcNewPasswordForm" class="gc-hidden">
      <input
        id="gcNewPassword"
        type="password"
        placeholder="رمز عبور جدید"
        minlength="8"
        required
      >

      <button type="submit">
        ثبت رمز جدید
      </button>
    </form>

    <div id="gcAdminTools" class="gc-hidden">

      <div class="gc-section-title">
        پشتیبان‌گیری و بازیابی اطلاعات
      </div>

      <p class="gc-description">
        از اطلاعات بازیکنان، مسابقات و آمار غیررسمی
        یک نسخه پشتیبان JSON تهیه کن یا آن را بازیابی کن.
      </p>

      <button
        id="gcExportBackup"
        type="button"
      >
        دریافت نسخه پشتیبان JSON
      </button>

      <label class="gc-description">
        انتخاب فایل پشتیبان برای بازیابی:
      </label>

      <input
        id="gcImportFile"
        type="file"
        accept=".json,application/json"
      >

      <button
        id="gcImportBackup"
        class="gc-secondary"
        type="button"
      >
        بازیابی اطلاعات از فایل
      </button>

    </div>

    <div id="gcStatus">
      در حال اتصال به پایگاه داده...
    </div>

    <button
      id="gcLogout"
      class="gc-secondary gc-hidden"
      type="button"
    >
      خروج از حساب مدیر
    </button>
  `;

  // پنل ورود فقط در صفحه مستقل مدیریت ساخته و نمایش داده می‌شود.
  if (isAdminPage) {
    const nav = document.querySelector("main nav");

    if (nav) {
      nav.insertAdjacentElement("afterend", panel);
    } else {
      document.body.prepend(panel);
    }
  }

  /* =========================
     پیام‌های وضعیت
  ========================= */

  function status(message, success = false) {
    const element = document.getElementById("gcStatus");

    if (!element) return;

    element.textContent = message;

    element.style.color = success
      ? "#b9f27c"
      : "#89958a";
  }

  /* =========================
     پشتیبان‌گیری محلی
  ========================= */

  function createLocalBackup() {
    try {
      const backup = {
        app: "Goalscour",
        version: 3,
        createdAt: new Date().toISOString(),

        players: Array.isArray(players) ? players : [],
        matches: Array.isArray(matches) ? matches : [],
        unofficial: Array.isArray(unofficial) ? unofficial : []
      };

      const json = JSON.stringify(backup);
      const key = BACKUP_PREFIX + Date.now();

      const getBackupKeys = () => {
        const keys = [];

        for (let i = 0; i < localStorage.length; i++) {
          const currentKey = localStorage.key(i);

          if (
            currentKey &&
            currentKey.startsWith(BACKUP_PREFIX)
          ) {
            keys.push(currentKey);
          }
        }

        return keys.sort(
          (a, b) =>
            Number(a.slice(BACKUP_PREFIX.length)) -
            Number(b.slice(BACKUP_PREFIX.length))
        );
      };

      try {
        localStorage.setItem(key, json);
      } catch (error) {
        const isQuotaError =
          error.name === "QuotaExceededError" ||
          error.code === 22 ||
          error.code === 1014;

        if (!isQuotaError) throw error;

        const oldKeys = getBackupKeys();
        let saved = false;

        // آخرین نسخه پشتیبان قبلی حفظ می‌شود.
        while (oldKeys.length > 1) {
          localStorage.removeItem(oldKeys.shift());

          try {
            localStorage.setItem(key, json);
            saved = true;
            break;
          } catch (retryError) {
            const stillFull =
              retryError.name === "QuotaExceededError" ||
              retryError.code === 22 ||
              retryError.code === 1014;

            if (!stillFull) throw retryError;
          }
        }

        if (!saved) throw error;
      }

      // حداکثر سه نسخه پشتیبان نگهداری می‌شود.
      const newest = getBackupKeys().reverse();

      newest.slice(3).forEach(oldKey => {
        localStorage.removeItem(oldKey);
      });

      return true;

    } catch (error) {
      console.error("Backup failed:", error);

      status(
        "ساخت نسخه پشتیبان ناموفق بود: " + error.message
      );

      return false;
    }
  }

  /* =========================
     ابزار ادغام رکوردها
  ========================= */

  function mergeRecords(localRows, remoteRows) {
    const result = new Map();

    (localRows || []).forEach(item => {
      if (item && item.id != null) {
        result.set(String(item.id), item);
      }
    });

    (remoteRows || []).forEach(item => {
      if (item && item.id != null) {
        result.set(String(item.id), item);
      }
    });

    return Array.from(result.values());
  }

  function validArray(value) {
    return Array.isArray(value) ? value : [];
  }

  /* پایان پارت اول */

 
  /* =========================
     کنترل دسترسی مدیر
  ========================= */

  function applyAccess() {
    const protectedPanels = [
      document.querySelector("#players > .panel"),
      document.querySelector("#official > .panel"),
      document.querySelector("#unofficial > .panel")
    ];

    protectedPanels.forEach(element => {
      if (element) {
        element.classList.toggle("gc-hidden", !isAdmin);
      }
    });

    document.querySelectorAll(
      ".player-actions, #matchHistory button, #unofficialHistory button"
    ).forEach(element => {
      element.classList.toggle("gc-hidden", !isAdmin);
    });

    const login = document.getElementById("gcLoginForm");
    const logout = document.getElementById("gcLogout");
    const show = document.getElementById("gcShowLogin");
    const tools = document.getElementById("gcAdminTools");

    if (login) {
      login.classList.toggle(
        "gc-hidden",
        isAdmin || login.dataset.open !== "yes"
      );
    }

    if (logout) {
      logout.classList.toggle("gc-hidden", !isAdmin);
    }

    if (show) {
      show.classList.toggle("gc-hidden", isAdmin);
    }

    if (tools) {
      tools.classList.toggle("gc-hidden", !isAdmin);
    }
  }

  /* =========================
     اتصال به نمایش سایت
  ========================= */

  if (typeof window.renderAll === "function") {
    const originalRender = window.renderAll;

    window.renderAll = function () {
      originalRender();
      applyAccess();
    };
  }

  /* =========================
     دریافت اطلاعات از سرور
  ========================= */

  async function fetchCloud() {
    const results = await Promise.all([
      db.from("goalscour_players")
        .select("*")
        .order("updated_at"),

      db.from("goalscour_matches")
        .select("*")
        .order("match_date"),

      db.from("goalscour_unofficial")
        .select("*")
        .order("record_date")
    ]);

    for (const result of results) {
      if (result.error) {
        throw result.error;
      }
    }

    const playerRows = results[0].data || [];

    return {
      archivedPlayerIds: playerRows
        .filter(item => item.is_archived === true)
        .map(item => String(item.id)),

      players: playerRows
        .filter(item => item.is_archived !== true)
        .map(item => ({
          id: item.id,
          name: item.name,
          age: item.age,
          likes: item.likes,

          appearancesBase:
  item.appearances_base ?? null,

appearancesOverride:
  item.appearances_override ?? null,
          rightFootGoalsOverride:
  item.right_foot_goals_override ?? null,

leftFootGoalsOverride:
  item.left_foot_goals_override ?? null,

headedGoalsOverride:
  item.headed_goals_override ?? null,
          rightFootGoalsSnapshot:
  item.right_foot_goals_snapshot ?? null,

leftFootGoalsSnapshot:
  item.left_foot_goals_snapshot ?? null,

headedGoalsSnapshot:
  item.headed_goals_snapshot ?? null,
          photo: item.photo || ""
        })),

      matches: (results[1].data || []).map(item => ({
        id: item.id,
        opponent: item.opponent,
        date: item.match_date,
        against: item.against_goals,
        scorerId: item.scorer_id,
        goals: item.goals,
        rightFootGoals: item.right_foot_goals || 0,
        leftFootGoals: item.left_foot_goals || 0,
        headedGoals: item.headed_goals || 0,
        penalties: item.penalties,
        assisterId: item.assister_id || "",
        assists: item.assists,
        participantIds: Array.isArray(item.participant_ids)
          ? item.participant_ids.map(String)
          : []
      })),

      unofficial: (results[2].data || []).map(item => ({
        id: item.id,
        playerId: item.player_id,
        goals: item.goals,
        rightFootGoals: item.right_foot_goals || 0,
        leftFootGoals: item.left_foot_goals || 0,
        headedGoals: item.headed_goals || 0,
        penalties: item.penalties,
        assists: item.assists,
        date: item.record_date,
        note: item.note || "",
        matchId: item.match_id || "",
        opponent: item.opponent || ""
      }))
    };
  }

  /* =========================
     بایگانی بازیکن در سرور
  ========================= */

  async function archivePlayerInCloud(playerId) {
    if (!isAdmin) {
      throw new Error("دسترسی مدیر تأیید نشد.");
    }

    const result = await db
      .from("goalscour_players")
      .update({
        is_archived: true,
        updated_at: new Date().toISOString()
      })
      .eq("id", String(playerId))
      .select("id")
      .maybeSingle();

    if (result.error) {
      throw result.error;
    }

    if (!result.data) {
      throw new Error("بازیکن در دیتابیس پیدا نشد.");
    }

    return true;
  }

  window.gcArchivePlayer = archivePlayerInCloud;

  /* =========================
     ذخیره محلی
  ========================= */

  function saveLocal() {
    localStorage.setItem(
      "gc_players",
      JSON.stringify(players)
    );

    localStorage.setItem(
      "gc_matches",
      JSON.stringify(matches)
    );

    localStorage.setItem(
      "gc_unofficial",
      JSON.stringify(unofficial)
    );
  }

  /* =========================
     آماده‌سازی رکوردهای ارسالی
  ========================= */

  function prepareGroups() {
    return [
      {
        table: "goalscour_players",

        rows: validArray(players).map(item => ({
          id: String(item.id),
          name: String(item.name || ""),
          age: item.age ? Number(item.age) : null,
          likes: Number(item.likes) || 0,

          appearances_base:
  item.appearancesBase === null ||
  item.appearancesBase === undefined ||
  item.appearancesBase === ""
    ? null
    : Number(item.appearancesBase),

appearances_override:
  item.appearancesOverride === null ||
  item.appearancesOverride === undefined ||
  item.appearancesOverride === ""
    ? null
    : Number(item.appearancesOverride),
          right_foot_goals_override:
  item.rightFootGoalsOverride == null || item.rightFootGoalsOverride === ""
    ? null
    : Number(item.rightFootGoalsOverride),

left_foot_goals_override:
  item.leftFootGoalsOverride == null || item.leftFootGoalsOverride === ""
    ? null
    : Number(item.leftFootGoalsOverride),

headed_goals_override:
  item.headedGoalsOverride == null || item.headedGoalsOverride === ""
    ? null
    : Number(item.headedGoalsOverride),
          right_foot_goals_snapshot:
  item.rightFootGoalsSnapshot == null || item.rightFootGoalsSnapshot === ""
    ? null
    : Number(item.rightFootGoalsSnapshot),

left_foot_goals_snapshot:
  item.leftFootGoalsSnapshot == null || item.leftFootGoalsSnapshot === ""
    ? null
    : Number(item.leftFootGoalsSnapshot),

headed_goals_snapshot:
  item.headedGoalsSnapshot == null || item.headedGoalsSnapshot === ""
    ? null
    : Number(item.headedGoalsSnapshot),
          photo: item.photo || "",
          updated_at: new Date().toISOString()
        }))
      },

      {
        table: "goalscour_matches",

        rows: validArray(matches).map(item => ({
          id: String(item.id),
          opponent: String(item.opponent || ""),
          match_date: item.date,
          against_goals: Number(item.against) || 0,
          scorer_id: String(item.scorerId || ""),
          goals: Number(item.goals) || 0,
          right_foot_goals: Number(item.rightFootGoals) || 0,
          left_foot_goals: Number(item.leftFootGoals) || 0,
          headed_goals: Number(item.headedGoals) || 0,
          penalties: Number(item.penalties) || 0,
          assister_id: String(item.assisterId || ""),
          assists: Number(item.assists) || 0,
          participant_ids: Array.isArray(item.participantIds)
            ? item.participantIds
            : [],
          updated_at: new Date().toISOString()
        }))
      },

      {
        table: "goalscour_unofficial",

        rows: validArray(unofficial).map(item => ({
          id: String(item.id),
          player_id: String(item.playerId),
          goals: Number(item.goals) || 0,
          right_foot_goals: Number(item.rightFootGoals) || 0,
          left_foot_goals: Number(item.leftFootGoals) || 0,
          headed_goals: Number(item.headedGoals) || 0,
          penalties: Number(item.penalties) || 0,
          assists: Number(item.assists) || 0,
          record_date: item.date,
          note: String(item.note || ""),
          match_id: item.matchId || null,
          opponent: String(item.opponent || ""),
          updated_at: new Date().toISOString()
        }))
      }
    ];
  }

  /* =========================
     همگام‌سازی امن
  ========================= */

  
async function syncAll() {
  if (!isAdmin) {
    throw new Error("فقط مدیر اجازه تغییر اطلاعات را دارد.");
  }

  if (!createLocalBackup()) {
    throw new Error(
      "پشتیبان‌گیری ناموفق بود؛ همگام‌سازی متوقف شد."
    );
  }

  const groups = prepareGroups();

  for (const group of groups) {
    if (!group.rows.length) continue;

    const result = await db
      .from(group.table)
      .upsert(group.rows)
      .select("id");

    if (result.error) {
      throw new Error(
        "خطا در جدول " + group.table + ": " +
        result.error.message
      );
    }

    const savedIds = new Set(
      (result.data || []).map(item => String(item.id))
    );

    const missing = group.rows.filter(
      item => !savedIds.has(String(item.id))
    );

    if (missing.length > 0) {
      throw new Error(
        "تأیید ذخیره در جدول " + group.table +
        " ناموفق بود. تعداد تأییدنشده: " +
        missing.length
      );
    }
  }

  status(
    "ذخیره و تأیید اطلاعات در دیتابیس موفق بود.",
    true
  );

  return true;
}


  /* =========================
     صف ذخیره‌سازی
  ========================= */

  function queueSync() {
    if (!isAdmin || !initialized) return;

    syncing = syncing
      .then(syncAll)
      .catch(error => {
        console.error("Sync error:", error);

        status(
          "خطا در ذخیره آنلاین: " + error.message
        );

        return false;
      });

    return syncing;
  }

  /* =========================
     اتصال ذخیره قبلی به سرور
  ========================= */

  if (typeof window.saveData === "function") {
    const originalSave = window.saveData;

    window.saveData = function () {
      const result = originalSave();

      if (result && isAdmin && initialized) {
        const syncPromise = queueSync();

        if (
          syncPromise &&
          typeof syncPromise.then === "function"
        ) {
          syncPromise.then(saved => {
            if (
              saved &&
              typeof window.gcRefreshMilestones === "function"
            ) {
              window.gcRefreshMilestones();
            }
          });
        }
      }

      return result;
    };
  }

  /* پایان پارت دوم */

 
  /* =========================
     بررسی مجوز مدیر
  ========================= */

  async function checkAdmin(user) {
    if (!user) return false;

    const result = await db
      .from("admin_users")
      .select("user_id")
      .eq("user_id", user.id)
      .eq("role", "admin")
      .maybeSingle();

    return !result.error && !!result.data;
  }

  /* =========================
     ادغام اطلاعات محلی و ابری
  ========================= */

  async function mergeLocalAndCloud() {
    const remote = await fetchCloud();

    const archivedIds = new Set(
      remote.archivedPlayerIds || []
    );

    const localPlayers = validArray(players).filter(
      item => !archivedIds.has(String(item.id))
    );

    const localMatches = validArray(matches);
    const localUnofficial = validArray(unofficial);

    players = mergeRecords(
      localPlayers,
      remote.players
    );

    matches = mergeRecords(
      localMatches,
      remote.matches
    );

    unofficial = mergeRecords(
      localUnofficial,
      remote.unofficial
    );

    // انتقال تعداد بازی بازیکنان قدیمی به سیستم مبنا
players.forEach(player => {
  const hasBase =
    player.appearancesBase !== null &&
    player.appearancesBase !== undefined &&
    player.appearancesBase !== "";

  const oldValue = player.appearancesOverride;

  if (hasBase || oldValue === null ||
      oldValue === undefined || oldValue === "") {
    return;
  }

  const playerId = String(player.id);

  const officialIds = new Set();

  matches.forEach(match => {
    const duplicate =
      typeof window.gcIsRatedDuplicate === "function" &&
      window.gcIsRatedDuplicate(match);

    if (duplicate) return;

    const participants = Array.isArray(match.participantIds)
      ? match.participantIds.map(String)
      : [];

    if (
      participants.includes(playerId) ||
      String(match.scorerId) === playerId ||
      String(match.assisterId) === playerId
    ) {
      officialIds.add(String(match.id));
    }
  });

  const unofficialIds = new Set(
    unofficial
      .filter(record => String(record.playerId) === playerId)
      .map(record =>
        record.matchId
          ? "match:" + String(record.matchId)
          : "record:" + String(record.id)
      )
  );

  const rated = typeof window.gcGetMatchStats === "function"
    ? window.gcGetMatchStats(player.id)
    : { appearances: 0 };

  const automatic =
    Number(rated.appearances || 0) +
    officialIds.size +
    unofficialIds.size;

  player.appearancesBase = Number(oldValue) - automatic;
  player.appearancesOverride = null;
});

    saveLocal();

    return {
      remote,
      localCount:
        localPlayers.length +
        localMatches.length +
        localUnofficial.length
    };
  }

  /* =========================
     اعتبارسنجی فایل پشتیبان
  ========================= */

  function validateBackup(data) {
    if (!data || typeof data !== "object") {
      throw new Error("ساختار فایل معتبر نیست.");
    }

    if (data.app !== "Goalscour") {
      throw new Error("این فایل متعلق به Goalscour نیست.");
    }

    if (
      !Array.isArray(data.players) ||
      !Array.isArray(data.matches) ||
      !Array.isArray(data.unofficial)
    ) {
      throw new Error("بخش‌های فایل پشتیبان ناقص هستند.");
    }

    const groups = [
      data.players,
      data.matches,
      data.unofficial
    ];

    for (const group of groups) {
      for (const item of group) {
        if (
          !item ||
          typeof item !== "object" ||
          item.id == null
        ) {
          throw new Error(
            "یکی از رکوردها شناسه معتبر ندارد."
          );
        }
      }
    }

    // کنترل مقدار دستی تعداد بازی در فایل پشتیبان
    for (const player of data.players) {
      const value = player.appearancesOverride;

      if (
        value !== null &&
        value !== undefined &&
        value !== "" &&
        (
          !Number.isInteger(Number(value)) ||
          Number(value) < 0 ||
          Number(value) > 100000
        )
      ) {
        throw new Error(
          "تعداد بازی دستی یکی از بازیکنان معتبر نیست."
        );
      }
    }

        // کنترل مقدار مبنای تعداد بازی
    for (const player of data.players) {
      const base = player.appearancesBase;

      if (
        base !== null &&
        base !== undefined &&
        base !== "" &&
        (
          !Number.isInteger(Number(base)) ||
          Number(base) < -100000 ||
          Number(base) > 100000
        )
      ) {
        throw new Error(
          "مقدار مبنای تعداد بازی یکی از بازیکنان معتبر نیست."
        );
      }
    }

    return true;
  }

  /* =========================
     خروجی گرفتن JSON
  ========================= */

  function exportBackup() {
    if (!isAdmin) {
      status("فقط مدیر اجازه دریافت پشتیبان دارد.");
      return;
    }

    try {
      const backup = {
        app: "Goalscour",
        version: 4,
        createdAt: new Date().toISOString(),
        players: validArray(players),
        matches: validArray(matches),
        unofficial: validArray(unofficial)
      };

      const blob = new Blob(
        [JSON.stringify(backup, null, 2)],
        {
          type: "application/json;charset=utf-8"
        }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download =
        "goalscour-backup-" +
        new Date().toISOString().slice(0, 10) +
        ".json";

      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      status("فایل پشتیبان JSON آماده شد.", true);

    } catch (error) {
      console.error(error);

      status(
        "خطا در تهیه فایل پشتیبان: " + error.message
      );
    }
  }

  const exportButton =
    document.getElementById("gcExportBackup");

  if (exportButton) {
    exportButton.addEventListener("click", exportBackup);
  }

  /* =========================
     بازیابی فایل JSON
  ========================= */

  async function importBackup() {
    if (!isAdmin) {
      status("فقط مدیر اجازه بازیابی اطلاعات دارد.");
      return;
    }

    const input = document.getElementById("gcImportFile");
    const file = input?.files?.[0];

    if (!file) {
      status("ابتدا فایل JSON را انتخاب کن.");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".json")) {
      status("فقط فایل JSON قابل قبول است.");
      return;
    }

    try {
      status("در حال خواندن فایل پشتیبان...");

      const content = await file.text();
      const imported = JSON.parse(content);

      validateBackup(imported);

      const confirmed = window.confirm(
        "اطلاعات فایل با اطلاعات فعلی ادغام می‌شوند. " +
        "رکوردهای هم‌شناسه از فایل انتخابی جایگزین می‌شوند. " +
        "آیا ادامه می‌دهی؟"
      );

      if (!confirmed) {
        status("بازیابی لغو شد.");
        return;
      }

      // ابتدا از اطلاعات فعلی نسخه پشتیبان می‌گیریم.
      if (!createLocalBackup()) {
        throw new Error(
          "پشتیبان‌گیری از اطلاعات فعلی ناموفق بود."
        );
      }

      const oldPlayers = players;
      const oldMatches = matches;
      const oldUnofficial = unofficial;

      // فایل واردشده برای شناسه‌های تکراری اولویت دارد.
      players = mergeRecords(
        oldPlayers,
        imported.players
      );

      matches = mergeRecords(
        oldMatches,
        imported.matches
      );

      unofficial = mergeRecords(
        oldUnofficial,
        imported.unofficial
      );

      try {
        saveLocal();
      } catch (storageError) {
        players = oldPlayers;
        matches = oldMatches;
        unofficial = oldUnofficial;

        throw new Error(
          "ذخیره محلی ناموفق بود؛ اطلاعات قبلی حفظ شدند."
        );
      }

      if (typeof window.renderAll === "function") {
        window.renderAll();
      }

      input.value = "";

      status(
        "بازیابی محلی موفق بود؛ در حال ارسال اطلاعات به سرور...",
        true
      );

      const syncResult = await queueSync();

      if (syncResult === false) {
        status(
          "اطلاعات محلی بازیابی شدند، اما همگام‌سازی آنلاین ناموفق بود."
        );
      }

    } catch (error) {
      console.error("Import failed:", error);

      status(
        "بازیابی ناموفق: " + error.message
      );
    }
  }

  const importButton =
    document.getElementById("gcImportBackup");

  if (importButton) {
    importButton.addEventListener("click", importBackup);
  }

  /* پایان پارت سوم */

 
  /* =========================
     راه‌اندازی اولیه
  ========================= */

  async function initialize() {
    try {
      status("در حال بررسی حساب و دریافت اطلاعات...");

      const sessionResult = await db.auth.getSession();

      if (sessionResult.error) {
        throw sessionResult.error;
      }

      const session = sessionResult.data.session;

      // حساب مدیر فقط در صفحه مستقل مدیریت مجوز می‌گیرد.
      isAdmin =
        isAdminPage &&
        await checkAdmin(session?.user);

      if (isAdmin) {
        status("در حال ادغام اطلاعات محلی و سرور...");

        await mergeLocalAndCloud();

        initialized = true;

        await syncAll();

      } else {
        const remote = await fetchCloud();

        players = remote.players;
        matches = remote.matches;
        unofficial = remote.unofficial;

        saveLocal();

        initialized = true;
      }

      if (typeof window.renderAll === "function") {
        window.renderAll();
      }

      applyAccess();

      if (isAdmin) {
        status(
          "ورود مدیر موفق بود؛ اطلاعات همگام‌سازی شدند.",
          true
        );
      } else {
        status(
          isAdminPage
            ? "برای مدیریت سایت وارد حساب مدیر شو."
            : "حالت مشاهده عمومی فعال است.",
          true
        );
      }

    } catch (error) {
      console.error("Goalscour initialization:", error);

      status(
        "خطای اتصال یا همگام‌سازی: " + error.message
      );
    }
  }

  /* =========================
     نمایش فرم ورود
  ========================= */

  const showLoginButton =
    document.getElementById("gcShowLogin");

  if (showLoginButton) {
    showLoginButton.addEventListener("click", () => {
      const form = document.getElementById("gcLoginForm");

      if (!form) return;

      form.dataset.open = "yes";
      form.classList.remove("gc-hidden");
    });
  }

  /* =========================
     بازیابی رمز عبور
  ========================= */

  const forgotPasswordButton =
    document.getElementById("gcForgotPassword");

  if (forgotPasswordButton) {
    forgotPasswordButton.addEventListener(
      "click",
      async () => {
        const email = document
          .getElementById("gcEmail")
          ?.value.trim();

        if (!email) {
          status("ابتدا ایمیل مدیر را وارد کن.");
          return;
        }

        status("در حال ارسال ایمیل بازیابی...");

        try {
          const result = await db.auth.resetPasswordForEmail(
            email,
            {
              redirectTo:
                "https://goalscour-econova4.vercel.app/index.html?admin=1"
            }
          );

          if (result.error) {
            throw result.error;
          }

          status(
            "درخواست بازیابی ارسال شد؛ ایمیل خود را بررسی کن.",
            true
          );

        } catch (error) {
          status("خطا: " + error.message);
        }
      }
    );
  }

  /* =========================
     تشخیص لینک بازیابی رمز
  ========================= */

  db.auth.onAuthStateChange(event => {
    if (event === "PASSWORD_RECOVERY") {
      document
        .getElementById("gcNewPasswordForm")
        ?.classList.remove("gc-hidden");

      status("رمز عبور جدید را وارد کن.");
    }
  });

  /* =========================
     ثبت رمز جدید
  ========================= */

  const newPasswordForm =
    document.getElementById("gcNewPasswordForm");

  if (newPasswordForm) {
    newPasswordForm.addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        const password = document
          .getElementById("gcNewPassword")
          ?.value || "";

        if (password.length < 8) {
          status("رمز عبور باید حداقل ۸ کاراکتر باشد.");
          return;
        }

        status("در حال تغییر رمز عبور...");

        try {
          const result = await db.auth.updateUser({
            password
          });

          if (result.error) {
            throw result.error;
          }

          document
            .getElementById("gcNewPasswordForm")
            ?.classList.add("gc-hidden");

          status(
            "رمز عبور با موفقیت تغییر کرد.",
            true
          );

        } catch (error) {
          status("خطا: " + error.message);
        }
      }
    );
  }

  /* =========================
     ورود مدیر
  ========================= */

  const loginForm =
    document.getElementById("gcLoginForm");

  if (loginForm) {
    loginForm.addEventListener(
      "submit",
      async event => {
        event.preventDefault();

        if (!isAdminPage) {
          status("ورود مدیر فقط از صفحه مستقل مدیریت امکان‌پذیر است.");
          return;
        }

        const email = document
          .getElementById("gcEmail")
          ?.value.trim();

        const password = document
          .getElementById("gcPassword")
          ?.value || "";

        status("در حال بررسی حساب مدیر...");

        try {
          const result = await db.auth.signInWithPassword({
            email,
            password
          });

          if (result.error) {
            throw result.error;
          }

          const allowed = await checkAdmin(result.data.user);

          if (!allowed) {
            await db.auth.signOut();

            throw new Error(
              "این حساب مجوز مدیریت ندارد."
            );
          }

          loginForm.classList.add("gc-hidden");

          await initialize();

        } catch (error) {
          status("ورود ناموفق: " + error.message);
        }
      }
    );
  }

  /* =========================
     خروج مدیر
  ========================= */

  const logoutButton =
    document.getElementById("gcLogout");

  if (logoutButton) {
    logoutButton.addEventListener(
      "click",
      async () => {
        try {
          const result = await db.auth.signOut();

          if (result.error) {
            throw result.error;
          }

          isAdmin = false;
          initialized = false;

          const login = document.getElementById("gcLoginForm");

          if (login) {
            login.dataset.open = "no";
            login.classList.add("gc-hidden");
          }

          await initialize();

        } catch (error) {
          status("خطا در خروج: " + error.message);
        }
      }
    );
  }

  /* =========================
     تازه‌سازی اطلاعات عمومی
  ========================= */

  async function refreshPublicData() {
    if (
      isAdmin ||
      !initialized ||
      refreshRunning
    ) {
      return;
    }

    refreshRunning = true;

    try {
      const remote = await fetchCloud();

      players = remote.players;
      matches = remote.matches;
      unofficial = remote.unofficial;

      saveLocal();

      if (typeof window.renderAll === "function") {
        window.renderAll();
      }

    } catch (error) {
      console.warn("Public refresh failed:", error);

    } finally {
      refreshRunning = false;
    }
  }

  window.addEventListener("focus", refreshPublicData);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      refreshPublicData();
    }
  });

  /* =========================
     شروع سیستم
  ========================= */

  initialize();

})();
