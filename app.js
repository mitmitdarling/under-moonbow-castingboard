(() => {
  const $ = (id) => document.getElementById(id);
  const config = window.SUPABASE_CONFIG || {};
  const configured = config.url && config.anonKey &&
    !config.url.startsWith("YOUR_") && !config.anonKey.startsWith("YOUR_");
  let supabase = null;
  let toastTimer;
  const isAdminEntry = new URLSearchParams(window.location.search).get("admin") === "1";

  const showToast = (message) => {
    $("toast").textContent = message;
    $("toast").classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("visible"), 3200);
  };

  const setStatus = (text, good = false) => {
    $("connection-status").textContent = text;
    $("connection-status").classList.toggle("connected", good);
  };

  const safeDate = (name) => {
    const match = name.match(/\d{4}-\d{2}-\d{2}/);
    return match ? match[0] : "날짜 미등록";
  };

  const renderBoards = async () => {
    const grid = $("board-grid");
    if (!supabase) return;
    const { data, error } = await supabase.storage
      .from("under-moonbow-published-boards")
      .list("", { limit: 100, sortBy: { column: "name", order: "desc" } });

    if (error) {
      grid.innerHTML = `<div class="empty-state"><h3>캐스팅 보드를 불러오지 못했어요.</h3><p>${escapeHtml(error.message)}</p></div>`;
      return;
    }

    const boards = (data || []).filter(item =>
      item.name && /\.(jpg|jpeg)$/i.test(item.name)
    );
    const query = $("search-input").value.trim().toLowerCase();
    const filtered = boards.filter(item =>
      `${item.name} ${safeDate(item.name)}`.toLowerCase().includes(query)
    );

    if (!filtered.length) {
      grid.innerHTML = `<div class="empty-state"><div class="empty-icon">✦</div><h3>${query ? "검색 결과가 없어요." : "아직 공개된 캐스팅 보드가 없어요."}</h3><p>${query ? "검색어를 바꿔 다시 찾아보세요." : "관리자가 완성된 JPG를 게시하면 이곳에 표시됩니다."}</p></div>`;
      return;
    }

    grid.innerHTML = filtered.map(item => {
      const { data: urlData } = supabase.storage.from("under-moonbow-published-boards").getPublicUrl(item.name);
      const url = urlData.publicUrl;
      const title = safeDate(item.name);
      return `<article class="board-card">
        <a class="board-image-link" href="${url}" target="_blank" rel="noopener">
          <img src="${url}" alt="${escapeHtml(item.name)}" loading="lazy">
          <span class="image-open">원본 보기 ↗</span>
        </a>
        <div class="board-meta"><div><p class="eyebrow">TODAY'S CAST</p><h3>${escapeHtml(title)}</h3><p class="file-name">${escapeHtml(item.name)}</p></div>
        <a class="download-link" href="${url}" download="${escapeHtml(item.name)}" aria-label="JPG 다운로드">↓</a></div>
      </article>`;
    }).join("");
  };

  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  const refreshSession = async (session) => {
    const loggedIn = !!session;
    $("login-open").classList.toggle("hidden", loggedIn || !isAdminEntry);
    $("logout-button").classList.toggle("hidden", !loggedIn);
    $("admin-panel").classList.add("hidden");
    if (!loggedIn || !supabase || !isAdminEntry) return;

    const { data, error } = await supabase.rpc("is_admin");
    if (error) {
      showToast("관리자 권한을 확인하지 못했어요. Supabase 정책을 확인해 주세요.");
      return;
    }
    if (data === true) {
      $("admin-panel").classList.remove("hidden");
      showToast("관리자로 로그인했습니다.");
    } else {
      showToast("로그인했지만 관리자 권한은 없습니다.");
    }
  };

  const init = async () => {
    if (!configured || !window.supabase?.createClient) {
      setStatus("Supabase 설정 필요");
      showToast("config.js에 Supabase URL과 anon key를 입력해 주세요.");
      return;
    }

    supabase = window.supabase.createClient(config.url, config.anonKey);
    setStatus("Supabase 연결됨", true);
    await renderBoards();

    const { data: { session } } = await supabase.auth.getSession();
    await refreshSession(session);
    supabase.auth.onAuthStateChange((_event, session) => {
      refreshSession(session);
    });
  };

  $("login-open").addEventListener("click", () => $("login-dialog").showModal());
  $("login-close").addEventListener("click", () => $("login-dialog").close());
  $("search-input").addEventListener("input", renderBoards);

  $("login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!supabase) return showToast("먼저 Supabase 설정을 완료해 주세요.");
    $("login-message").textContent = "로그인 중...";
    const { error } = await supabase.auth.signInWithPassword({
      email: $("email-input").value.trim(),
      password: $("password-input").value
    });
    if (error) {
      $("login-message").textContent = "로그인 실패: " + error.message;
    } else {
      $("login-message").textContent = "";
      $("login-dialog").close();
    }
  });

  $("logout-button").addEventListener("click", async () => {
    if (supabase) {
      await supabase.auth.signOut();
      $("admin-panel").classList.add("hidden");
      showToast("로그아웃했습니다.");
    }
  });

  init();
})();
