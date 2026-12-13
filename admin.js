import { db, auth } from "./firebase-config.js";
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
let books = [], resv = [], editId = null;

// ---- الدخول ----
$("login").onsubmit = async e => {
  e.preventDefault();
  try { await signInWithEmailAndPassword(auth, $("em").value, $("pw").value); }
  catch { $("le").innerHTML = '<div class="msg err">بيانات الدخول غير صحيحة.</div>'; }
};
$("out").onclick = () => signOut(auth);
onAuthStateChanged(auth, u => {
  $("login").classList.toggle("hide", !!u); $("panel").classList.toggle("hide", !u);
  if (u) { loadBooks(); loadResv(); }
});

// ---- التبويبات ----
const tab = b => { $("sb").classList.toggle("hide", !b); $("sr").classList.toggle("hide", b); $("tb").classList.toggle("on", b); $("tr").classList.toggle("on", !b); };
$("tb").onclick = () => tab(true); $("tr").onclick = () => tab(false);

// ---- تصغير الصورة المرفوعة وتخزينها كنص (بدون Firebase Storage) ----
const shrink = file => new Promise((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const s = Math.min(1, 400 / img.width), c = document.createElement("canvas");
    c.width = img.width * s; c.height = img.height * s;
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.7));
  };
  img.onerror = rej; img.src = url;
});

// ---- الكتب ----
async function loadBooks() {
  const s = await getDocs(query(collection(db, "books"), orderBy("createdAt", "desc")));
  books = s.docs.map(d => ({ id: d.id, ...d.data() }));
  $("bl").innerHTML = books.map(b => `
    <div class="item"><b>${esc(b.title)}</b> <span class="tag ${b.available ? "y" : "n"}">${b.available ? "متوفر" : "غير متوفر"}</span>
      <div class="row" data-id="${esc(b.id)}">
        <button class="sec" data-a="toggle">تبديل الحالة</button>
        <button class="sec" data-a="edit">تعديل</button>
        <button class="del" data-a="del">حذف</button></div></div>`).join("") || "<p>لا توجد كتب بعد.</p>";
}
$("bl").onclick = async e => {
  const a = e.target.dataset.a, id = e.target.closest("[data-id]")?.dataset.id; if (!a) return;
  const b = books.find(x => x.id === id);
  if (a === "toggle") { await updateDoc(doc(db, "books", id), { available: !b.available }); loadBooks(); }
  if (a === "del" && confirm("حذف هذا الكتاب؟")) { await deleteDoc(doc(db, "books", id)); loadBooks(); }
  if (a === "edit") {
    editId = id; $("ft").textContent = "تعديل كتاب";
    $("title").value = b.title; $("desc").value = b.desc || ""; $("pdf").value = b.pdf || "";
    $("imgurl").value = (b.image || "").startsWith("data:") ? "" : (b.image || ""); $("av").value = b.available ? "1" : "0";
    scrollTo(0, 0);
  }
};
const reset = () => { editId = null; $("bf").reset(); $("ft").textContent = "إضافة كتاب"; };
$("cancel").onclick = reset;
$("bf").onsubmit = async e => {
  e.preventDefault(); $("bm").innerHTML = "";
  try {
    const data = { title: $("title").value.trim(), desc: $("desc").value.trim(), pdf: $("pdf").value.trim(), available: $("av").value === "1" };
    const f = $("imgfile").files[0];
    if (f) data.image = await shrink(f); else if ($("imgurl").value.trim()) data.image = $("imgurl").value.trim();
    else if (!editId) data.image = "";
    if (editId) await updateDoc(doc(db, "books", editId), data);
    else await addDoc(collection(db, "books"), { ...data, createdAt: serverTimestamp() });
    reset(); $("bm").innerHTML = '<div class="msg ok">تم الحفظ ✅</div>'; loadBooks();
  } catch { $("bm").innerHTML = '<div class="msg err">فشل الحفظ. تحقق من قواعد Firestore.</div>'; }
};

// ---- الرسائل والحجوزات ----
async function loadResv() {
  const s = await getDocs(query(collection(db, "reservations"), orderBy("createdAt", "desc")));
  resv = s.docs.map(d => ({ id: d.id, ...d.data() }));
  $("rl").innerHTML = resv.map(r => {
    const when = r.createdAt?.toDate ? r.createdAt.toDate().toLocaleString("ar") : "";
    const sub = encodeURIComponent("رد على حجزك: " + r.bookTitle + " - كتابي");
    const body = encodeURIComponent("مرحبًا " + r.name + "،\n\n\n\nمكتبة ثانوية قاسيمي الحساني محمد كمال - كتابي");
    return `<div class="item"><b>${esc(r.bookTitle)}</b> ${r.replied ? '<span class="tag y">تم الرد</span>' : '<span class="tag n">بانتظار الرد</span>'}<br>
      الاسم: ${esc(r.name)}<br>البريد: <span dir="ltr">${esc(r.email)}</span><br>
      ${r.message ? "الرسالة: " + esc(r.message) + "<br>" : ""}<small>${esc(when)}</small>
      <div class="row" data-id="${esc(r.id)}">
        <a href="mailto:${encodeURIComponent(r.email)}?subject=${sub}&body=${body}"><button>✉️ رد عبر البريد</button></a>
        <button class="sec" data-a="done">${r.replied ? "إلغاء علامة الرد" : "تمّ الرد"}</button>
        <button class="del" data-a="del">حذف</button></div></div>`;
  }).join("") || "<p>لا توجد رسائل بعد.</p>";
}
$("rl").onclick = async e => {
  const a = e.target.dataset.a, id = e.target.closest("[data-id]")?.dataset.id; if (!a) return;
  if (a === "done") { const r = resv.find(x => x.id === id); await updateDoc(doc(db, "reservations", id), { replied: !r.replied }); }
  if (a === "del" && confirm("حذف الرسالة؟")) await deleteDoc(doc(db, "reservations", id));
  loadResv();
};
