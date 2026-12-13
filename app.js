import { db, auth, PROVIDERS } from "./firebase-config.js";
import { collection, getDocs, addDoc, updateDoc, doc, query, orderBy, where, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, GoogleAuthProvider, FacebookAuthProvider } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => /^(https?:\/\/[^\s"'<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|[\w\-./%]+)$/i.test(u || "") ? u : "";
const toPreview = u => (u || "").replace(/\/file\/d\/([^/]+)\/.*$/, "/file/d/$1/preview");
const fmt = t => t?.toDate ? t.toDate().toLocaleString("ar") : "";
let books = [], onlyAvail = false, user = null, mine = [], pending = null, unsubW = null, unsubT = null;

// ---------- الكتب ----------
const cover = b => safeUrl(b.image) ? `<img src="${esc(b.image)}" alt="${esc(b.title)}" loading="lazy">` : `<div class="ph">${esc(b.title)}</div>`;
const card = b => `<div class="card ${b.available ? "" : "off"}" data-id="${esc(b.id)}" tabindex="0">${cover(b)}<span class="badge ${b.available ? "" : "n"}">${b.available ? "متوفر" : "غير متوفر"}</span><div class="ov">${esc(b.title)}</div></div>`;
const shelf = (title, list) => list.length ? `<section class="shelf"><h3>${title}</h3><button class="arrow r" data-d="1">›</button><button class="arrow l" data-d="-1">‹</button><div class="track">${list.map(card).join("")}</div></section>` : "";

async function load() {
  $("shelves").innerHTML = '<div class="empty">جارٍ تحميل الكتب...</div>';
  try {
    const snap = await getDocs(query(collection(db, "books"), orderBy("createdAt", "desc")));
    books = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { $("shelves").innerHTML = '<div class="empty">تعذّر تحميل الكتب. تأكد من إعدادات Firebase.</div>'; return; }
  render();
}

function renderHero() {
  const q = $("q").value.trim();
  if (q || !books.length) { $("hero").classList.add("hide"); return; }
  $("hero").classList.remove("hide");
  const b = books.find(x => x.available && safeUrl(x.image)) || books.find(x => x.available) || books[0];
  $("hero").innerHTML = `${safeUrl(b.image) ? `<img class="bg" src="${esc(b.image)}" alt="">` : ""}
    <div class="in">${safeUrl(b.image) ? `<img class="cover" src="${esc(b.image)}" alt="${esc(b.title)}">` : ""}
      <div class="txt"><div class="lab">✦ كتاب مميّز</div><h2>${esc(b.title)}</h2><p>${esc(b.desc)}</p>
        <div class="row">${safeUrl(b.pdf) ? `<button data-read="${esc(b.id)}">▶ اقرأ الآن</button>` : ""}<button class="sec" data-open="${esc(b.id)}">ⓘ التفاصيل والحجز</button></div></div></div>`;
}

function render() {
  renderHero();
  const q = $("q").value.trim().toLowerCase();
  const base = books.filter(b => !onlyAvail || b.available);
  if (q || onlyAvail) {
    const list = base.filter(b => (b.title || "").toLowerCase().includes(q));
    $("shelves").innerHTML = `<div class="grid" ${q ? "" : 'style="padding-top:90px"'}>${list.map(card).join("")}</div>${list.length ? "" : '<div class="empty">لا توجد كتب مطابقة.</div>'}`;
    return;
  }
  $("shelves").innerHTML = (books.length ? "" : '<div class="empty" style="padding-top:120px">لا توجد كتب بعد.</div>') +
    shelf("✨ أُضيفت حديثًا", books.slice(0, 12)) +
    shelf("✅ متوفرة الآن", books.filter(b => b.available)) +
    shelf("📖 اقرأها الآن (PDF)", books.filter(b => safeUrl(b.pdf))) +
    shelf("⏳ غير متوفرة حاليًا", books.filter(b => !b.available));
}

function readBook(b) { const u = toPreview(b.pdf); $("rf").src = u; $("ro").href = u; $("r").classList.add("open"); }

function openBook(id) {
  const b = books.find(x => x.id === id); if (!b) return;
  $("mb").innerHTML = `
    <button class="xbtn" id="x" aria-label="إغلاق">✕</button>
    <div class="mhead">${safeUrl(b.image) ? `<img class="bg" src="${esc(b.image)}" alt=""><img class="c" src="${esc(b.image)}" alt="">` : ""}
      <div><h2>${esc(b.title)}</h2><span class="tag ${b.available ? "y" : "n"}">${b.available ? "متوفر" : "غير متوفر"}</span></div></div>
    <div class="mbody"><p>${esc(b.desc) || "لا يوجد وصف."}</p>
      <div class="row">${safeUrl(b.pdf) ? '<button id="read">▶ قراءة الكتاب (PDF)</button>' : ""}${b.available ? '<button class="sec" id="res">📩 حجز الكتاب</button>' : ""}</div>
      <form id="form" class="hide">
        <input id="n" placeholder="الاسم الكامل" required maxlength="80" value="${esc(user?.displayName || "")}">
        <input id="e" type="email" placeholder="بريدك الإلكتروني${user?.email ? "" : " (اختياري)"}" ${user?.email ? "required" : ""} maxlength="120" value="${esc(user?.email || "")}">
        <textarea id="t" rows="3" placeholder="رسالة (اختياري)" maxlength="500"></textarea>
        <button type="submit">إرسال طلب الحجز</button>
      </form><div id="out"></div></div>`;
  $("m").classList.add("open");
  $("x").onclick = () => $("m").classList.remove("open");
  if ($("read")) $("read").onclick = () => readBook(b);
  if ($("res")) $("res").onclick = () => {
    if (!user) { pending = b.id; $("m").classList.remove("open"); showLogin(); return; }
    $("form").classList.toggle("hide");
  };
  $("form").onsubmit = async ev => {
    ev.preventDefault();
    const btn = ev.submitter; btn.disabled = true;
    try {
      const ref = await addDoc(collection(db, "reservations"), {
        uid: user.uid, bookId: b.id, bookTitle: b.title, name: $("n").value.trim(), email: $("e").value.trim(),
        lastFrom: "student", createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await addDoc(collection(db, "reservations", ref.id, "messages"), {
        from: "student", text: $("t").value.trim() || "أرغب بحجز هذا الكتاب.", createdAt: serverTimestamp()
      });
      $("form").classList.add("hide");
      $("out").innerHTML = '<div class="msg ok">تم إرسال طلب الحجز ✅ تابع الرد من زر «رسائلي» في الأعلى.</div>';
    } catch (e) { btn.disabled = false; $("out").innerHTML = '<div class="msg err">تعذّر إرسال الطلب، حاول لاحقًا.</div>'; }
  };
}

// ---------- الحساب ----------
const seenKey = id => "seen:" + id;
const getSeen = id => { try { return +localStorage.getItem(seenKey(id)) || 0; } catch { return 0; } };
const markSeen = r => { try { localStorage.setItem(seenKey(r.id), String(r.updatedAt?.toMillis?.() || 0)); } catch {} };
const isNew = r => r.lastFrom === "admin" && (r.updatedAt?.toMillis?.() || 0) > getSeen(r.id);

function renderAuth() {
  $("auth").innerHTML = user
    ? `<button class="pill" id="mine">💬 رسائلي<i class="dot hide" id="dot"></i></button>${safeUrl(user.photoURL) ? `<img class="av" src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">` : ""}<button class="pill" id="logout">خروج</button>`
    : '<button class="pill on" id="login">تسجيل الدخول</button>';
  updateDot();
}
const updateDot = () => { const d = $("dot"); if (d) d.classList.toggle("hide", !mine.some(isNew)); };

onAuthStateChanged(auth, u => {
  user = u; if (unsubW) unsubW(); unsubW = null; mine = []; renderAuth();
  if (!u) return;
  unsubW = onSnapshot(query(collection(db, "reservations"), where("uid", "==", u.uid)), s => {
    mine = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => (b.updatedAt?.seconds ?? 9e9) - (a.updatedAt?.seconds ?? 9e9));
    updateDot(); if ($("ml")) renderList();
  }, () => {});
});

const openU = () => $("u").classList.add("open");
function closeU() { $("u").classList.remove("open"); if (unsubT) unsubT(); unsubT = null; }

function showLogin() {
  $("ub").innerHTML = `<button class="xbtn" id="ux">✕</button><div class="mbody" style="padding-top:34px;text-align:center">
    <h2>تسجيل الدخول</h2><p>سجّل دخولك لحجز الكتب ومتابعة ردود المكتبة داخل الموقع.</p>
    ${PROVIDERS.google ? '<button class="gbtn" data-p="google">المتابعة عبر Google</button>' : ""}
    ${PROVIDERS.facebook ? '<button class="fbtn" data-p="facebook">المتابعة عبر Facebook</button>' : ""}
    ${!PROVIDERS.google && !PROVIDERS.facebook ? "<p>تسجيل الدخول غير مفعّل حاليًا.</p>" : ""}<div id="lerr"></div></div>`;
  openU();
}

async function signIn(p) {
  const prov = p === "google" ? new GoogleAuthProvider() : new FacebookAuthProvider();
  try {
    await signInWithPopup(auth, prov); closeU();
    if (pending) { const id = pending; pending = null; openBook(id); }
  } catch (e) {
    if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(e.code)) return;
    if (e.code === "auth/popup-blocked") return signInWithRedirect(auth, prov);
    const m = e.code === "auth/account-exists-with-different-credential" ? "هذا البريد مسجّل مسبقًا بطريقة أخرى، جرّب الطريقة الثانية."
      : e.code === "auth/unauthorized-domain" ? "هذا الدومين غير مضاف في Firebase." : "تعذّر تسجيل الدخول، حاول مرة أخرى.";
    $("lerr").innerHTML = `<div class="msg err">${m}</div>`;
  }
}

// ---------- رسائلي ----------
function renderList() {
  $("ml").innerHTML = mine.map(r => `<div class="item" data-rid="${esc(r.id)}" style="cursor:pointer"><b>${esc(r.bookTitle)}</b> ${isNew(r) ? '<span class="tag y">رد جديد</span>' : ""}<br><small>${esc(fmt(r.updatedAt))}</small></div>`).join("") || '<p class="empty">ما عندك حجوزات بعد.</p>';
}
function openMine() {
  if (unsubT) unsubT(); unsubT = null;
  $("ub").innerHTML = '<button class="xbtn" id="ux">✕</button><div class="mbody" style="padding-top:34px"><h2>💬 رسائلي</h2><div id="ml"></div></div>';
  renderList(); openU();
}
function openThread(id) {
  const r = mine.find(x => x.id === id); if (!r) return;
  markSeen(r); updateDot();
  $("ub").innerHTML = `<button class="xbtn" id="ux">✕</button><div class="mbody" style="padding-top:34px">
    <button class="sec" id="tback">← رجوع</button><h3>${esc(r.bookTitle)}</h3><div id="msgs" class="msgs"></div>
    <form id="tf"><textarea id="tt" rows="2" placeholder="اكتب رسالتك..." required maxlength="1000"></textarea><button type="submit">إرسال</button></form></div>`;
  if (unsubT) unsubT();
  unsubT = onSnapshot(query(collection(db, "reservations", id, "messages"), orderBy("createdAt")), s => {
    const box = $("msgs"); if (!box) return;
    box.innerHTML = s.docs.map(d => { const m = d.data(); return `<div class="b ${m.from === "student" ? "me" : "them"}">${esc(m.text)}<small>${esc(fmt(m.createdAt))}</small></div>`; }).join("");
    box.scrollTop = box.scrollHeight;
  });
  $("tf").onsubmit = async ev => {
    ev.preventDefault(); const t = $("tt").value.trim(); if (!t) return;
    ev.submitter.disabled = true;
    try {
      await addDoc(collection(db, "reservations", id, "messages"), { from: "student", text: t, createdAt: serverTimestamp() });
      await updateDoc(doc(db, "reservations", id), { lastFrom: "student", updatedAt: serverTimestamp() });
      $("tt").value = "";
    } catch (e) { alert("تعذّر إرسال الرسالة."); }
    ev.submitter.disabled = false;
  };
}

// ---------- الأحداث ----------
document.addEventListener("click", e => {
  const t = e.target;
  if (t.closest("#login")) return showLogin();
  if (t.closest("#logout")) return signOut(auth);
  if (t.closest("#mine")) return openMine();
  if (t.closest("#ux")) return closeU();
  if (t.closest("#tback")) return openMine();
  const pv = t.closest("[data-p]"); if (pv) return signIn(pv.dataset.p);
  const th = t.closest("[data-rid]"); if (th) return openThread(th.dataset.rid);
  const a = t.closest(".arrow");
  if (a) { const tr = a.parentElement.querySelector(".track"); tr.scrollBy({ left: -a.dataset.d * tr.clientWidth * .8, behavior: "smooth" }); return; }
  const rd = t.closest("[data-read]"); if (rd) { readBook(books.find(x => x.id === rd.dataset.read)); return; }
  const op = t.closest("[data-open]") || t.closest(".card"); if (op) openBook(op.dataset.open || op.dataset.id);
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList?.contains("card")) openBook(e.target.dataset.id); if (e.key === "Escape") closeAll(); });
const closeAll = () => { $("m").classList.remove("open"); $("r").classList.remove("open"); $("rf").src = ""; closeU(); };
$("rc").onclick = closeAll;
[$("m"), $("r"), $("u")].forEach(m => m.addEventListener("click", e => { if (e.target === m) closeAll(); }));
$("q").oninput = render;
$("av").onclick = () => { onlyAvail = !onlyAvail; $("av").classList.toggle("on", onlyAvail); render(); };
addEventListener("scroll", () => $("nav").classList.toggle("solid", scrollY > 40), { passive: true });
load();
