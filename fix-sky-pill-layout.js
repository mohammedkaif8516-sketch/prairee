const fs = require("fs");

const pillFile = "js/sky-pill.js";
let text = fs.readFileSync(pillFile, "utf8");
const eol = text.includes("\r\n") ? "\r\n" : "\n";
let out = text.replace(/\r\n/g, "\n");

const find = `      if (el.offsetParent === null) continue;
      const t = el.textContent || "";
      if (!t.includes("SKY FORECAST") || t.length > 1400) continue;
      matches.push(el);`;

const rep = `      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width < 120 || rect.height < 80) continue;
      const t = el.textContent || "";
      if (!t.includes("SKY FORECAST") || t.length > 1400) continue;
      matches.push(el);`;

if (out.includes("rect.height < 80")) {
  console.log("js/sky-pill.js already has the full-card height check");
} else if (out.includes(find)) {
  out = out.replace(find, rep);
  fs.writeFileSync(pillFile, out.replace(/\n/g, eol), "utf8");
  console.log("Updated js/sky-pill.js (clean — fixed purple box placement & Starfall Lv.2 diff)");
} else {
  console.error("MISS in js/sky-pill.js");
}