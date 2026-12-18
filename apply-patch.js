// usage: node apply-patch.js patch.md [--dry]
const fs = require("fs");
const path = require("path");

const [, , mdFile, flag] = process.argv;
const dry = flag === "--dry";
const md = fs.readFileSync(mdFile, "utf8");

// Split into sections by "### N. `path`"
const sections = md.split(/^### \d+\.\s+`([^`]+)`/m);
// sections = [intro, file1, body1, file2, body2, ...]

let ok = 0, fail = 0;

for (let i = 1; i < sections.length; i += 2) {
  const file = sections[i];
  const body = sections[i + 1];
  const fullPath = path.join(process.cwd(), file);

  if (!fs.existsSync(fullPath)) {
    console.log(`✗ ${file} not found`);
    fail++;
    continue;
  }

  let src = fs.readFileSync(fullPath, "utf8");

  // Match: **FIND:** ```lang ... ``` **REPLACE WITH:** ```lang ... ```
  const re = /\*\*FIND:\*\*\s*```\w*\n([\s\S]*?)```\s*\*\*REPLACE WITH:\*\*\s*```\w*\n([\s\S]*?)```/g;
  let m, n = 0;

  while ((m = re.exec(body))) {
    n++;
    const find = m[1].replace(/\n$/, "");
    const repl = m[2].replace(/\n$/, "");
    const count = src.split(find).length - 1;

    if (count === 1) {
      src = src.replace(find, () => repl); // function form avoids $ issues
      console.log(`✓ ${file} block ${n}`);
      ok++;
    } else {
      console.log(`✗ ${file} block ${n}: found ${count} matches (need exactly 1)`);
      fail++;
    }
  }

  if (!dry) fs.writeFileSync(fullPath, src);
}

console.log(`\n${ok} applied, ${fail} failed${dry ? " (dry run, nothing written)" : ""}`);