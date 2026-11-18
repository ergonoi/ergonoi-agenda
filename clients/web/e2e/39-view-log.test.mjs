// View log (plan 008, contract 28): the diagnostic log in a dialog, newest line at the
// bottom; the view follows new lines only while it is at the bottom.
import { device, newAccount, check, sleep } from "./lib.mjs";

export default async function ({ svc, b }) {
  const A = await device(b, { width: 1440, height: 900 });
  await newAccount(A, svc.url);
  await A.evaluate(() => { LS.setItem("agenda.logOn", "1"); for (let i = 0; i < 60; i++) log("filler " + i); renderLogRow(); });
  await A.evaluate(() => document.getElementById("btnLogView").click());
  await sleep(100);
  const opened = await A.evaluate(() => {
    const t = document.getElementById("logView");
    return { open: document.getElementById("dlgLog").open, head: t.value.startsWith(brandName() + " diagnostic log"), last: /filler 59\n$/.test(t.value), atEnd: t.scrollHeight - t.scrollTop - t.clientHeight < 4, readonly: t.readOnly, off: !document.getElementById("logViewOff").classList.contains("hidden") };
  });
  check(opened.open && opened.head && opened.last, "the dialog shows the same text as Copy log, last line at the bottom");
  check(opened.atEnd, "the view opens at the bottom");
  check(opened.readonly, "the field is read-only");
  check(!opened.off, "no hint while the log is on");
  const rows = await A.evaluate(() => { const t = document.getElementById("logView"); return t.clientHeight / parseFloat(getComputedStyle(t).lineHeight); });
  check(rows > 19 && rows < 21.5, "about 20 lines high: " + rows.toFixed(1));

  await A.evaluate(() => log("live one"));
  const live = await A.evaluate(() => { const t = document.getElementById("logView"); return { last: /live one\n$/.test(t.value), atEnd: t.scrollHeight - t.scrollTop - t.clientHeight < 4 }; });
  check(live.last && live.atEnd, "a new line appears at the bottom and stays in sight");

  await A.evaluate(() => { const t = document.getElementById("logView"); t.scrollTop = 0; t.setSelectionRange(0, 10); });
  await A.evaluate(() => log("live two"));
  const up = await A.evaluate(() => { const t = document.getElementById("logView"); return { top: t.scrollTop, sel: [t.selectionStart, t.selectionEnd], last: /live two\n$/.test(t.value) }; });
  check(up.last && up.top === 0, "scrolled up, the view stays where it is");
  check(up.sel[0] === 0 && up.sel[1] === 10, "a selection survives a new line");

  await A.evaluate(() => { const t = document.getElementById("logView"); t.scrollTop = t.scrollHeight; });
  await A.evaluate(() => log("live three"));
  check(await A.evaluate(() => { const t = document.getElementById("logView"); return t.scrollHeight - t.scrollTop - t.clientHeight < 4; }), "back at the bottom, the view follows again");

  await A.evaluate(() => document.getElementById("logViewClose").click());
  check(!(await A.evaluate(() => document.getElementById("dlgLog").open)), "Close closes the dialog");

  // Log switched off: the head and the hint.
  await A.evaluate(() => { LS.removeItem("agenda.logOn"); document.getElementById("btnLogView").click(); });
  const off = await A.evaluate(() => ({ hint: !document.getElementById("logViewOff").classList.contains("hidden"), head: document.getElementById("logView").value.includes("journals:") }));
  check(off.hint && off.head, "with the log off: the head and the hint");
  await A.evaluate(() => document.getElementById("dlgLog").close());

  const P = await device(b, { phone: true });
  await newAccount(P, svc.url);
  await P.evaluate(() => { LS.setItem("agenda.logOn", "1"); log("phone"); document.getElementById("btnLogView").click(); });
  await sleep(100);
  const fits = await P.evaluate(() => { const r = document.getElementById("dlgLog").getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1; });
  check(fits, "on a phone the dialog fits the screen");

  check(!A.errors.length && !P.errors.length, "no page errors " + A.errors.concat(P.errors).join(" | "));
}
