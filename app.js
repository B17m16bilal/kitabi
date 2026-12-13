import { db } from "./firebase-config.js";
import { collection, getDocs, addDoc, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = u => /^(https?:\/\/[^\s"'<>]+|data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|[\w\-./%]+)$/i.test(u || "") ? u : "";
const toPreview = u => (u || "").replace(/\/file\/d\/([^/]+)\/.*$/, "/file/d/$1/preview");
let books = [], onlyAvail = false;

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
        <input id="n" placeholder="الاسم الكامل" required maxlength="80">
        <input id="e" type="email" placeholder="بريدك الإلكتروني" required maxlength="120">
        <textarea id="t" rows="3" placeholder="رسالة (اختياري)" maxlength="500"></textarea>
        <button type="submit">إرسال طلب الحجز</button>
      </form><div id="out"></div></div>`;
  $("m").classList.add("open");
  $("x").onclick = () => $("m").classList.remove("open");
  if ($("read")) $("read").onclick = () => readBook(b);
  if ($("res")) $("res").onclick = () => $("form").classList.toggle("hide");
  $("form").onsubmit = async ev => {
    ev.preventDefault();
    const btn = ev.submitter; btn.disabled = true;
    try {
      await addDoc(collection(db, "reservations"), {
        bookId: b.id, bookTitle: b.title, name: $("n").value.trim(), email: $("e").value.trim(),
        message: $("t").value.trim(), replied: false, createdAt: serverTimestamp()
      });
      $("form").classList.add("hide");
      $("out").innerHTML = '<div class="msg ok">تم إرسال طلب الحجز ✅ سنتواصل معك عبر بريدك الإلكتروني.</div>';
    } catch (e) { btn.disabled = false; $("out").innerHTML = '<div class="msg err">تعذّر إرسال الطلب، حاول لاحقًا.</div>'; }
  };
}

document.addEventListener("click", e => {
  const a = e.target.closest(".arrow");
  if (a) { const t = a.parentElement.querySelector(".track"); t.scrollBy({ left: -a.dataset.d * t.clientWidth * .8, behavior: "smooth" }); return; }
  const rd = e.target.closest("[data-read]"); if (rd) { readBook(books.find(x => x.id === rd.dataset.read)); return; }
  const op = e.target.closest("[data-open]") || e.target.closest(".card"); if (op) openBook(op.dataset.open || op.dataset.id);
});
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.classList?.contains("card")) openBook(e.target.dataset.id); if (e.key === "Escape") closeAll(); });
const closeAll = () => { $("m").classList.remove("open"); $("r").classList.remove("open"); $("rf").src = ""; };
$("rc").onclick = closeAll;
[$("m"), $("r")].forEach(m => m.addEventListener("click", e => { if (e.target === m) closeAll(); }));
$("q").oninput = render;
$("av").onclick = () => { onlyAvail = !onlyAvail; $("av").classList.toggle("on", onlyAvail); render(); };
addEventListener("scroll", () => $("nav").classList.toggle("solid", scrollY > 40), { passive: true });
load();
