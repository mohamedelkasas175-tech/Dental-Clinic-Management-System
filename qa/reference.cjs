// Guard the public distribution against common accidental exports.
// This focused check complements human review. It is not a universal secret scanner.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.join(__dirname,'..');
const files = [];
const ignore = new Set(['.git','node_modules','.venv','__pycache__','.vscode','.idea']);
function walk(dir) {
  for (const e of fs.readdirSync(dir,{withFileTypes:true})) {
    if (ignore.has(e.name)) continue;
    const absolute = path.join(dir,e.name);
    if (e.isSymbolicLink()) throw Error('Review symbolic link in public directory');
    if (e.isDirectory()) { walk(absolute); continue; }
    const name = path.relative(root,absolute).replaceAll('\\','/');
    if (/^(CLINIC_|\.env|\.clasp|credentials|secrets)|\.(xlsx?|csv|pdf|pem|p12|pfx|key|zip|docx?)$/i.test(e.name))
      throw Error('Remove private exports or configuration from the reference tree');
    if (/\.(gs|js|cjs|py|html|svg|md|ya?ml|json)$/.test(name)) files.push(name);
  }
}
walk(root);
const deny = [
  /AKfycb[\w-]{20,}/, /docs\.google\.com\/spreadsheets\/d\/[\w-]{20,}/,
  /script\.google\.com\/(?:u\/\d+\/)?home\/projects\/[\w-]{20,}/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, /(?:ghp_|github_pat_|AIza)[\w-]{20,}/,
  /CLINIC_(?:TEST_)?PEPPER_V2["']?\s*[:=]\s*["'][a-zA-Z0-9+/]{43}=/
];
for (const name of files) {
  const src = fs.readFileSync(path.join(root,name),'utf8');
  if (deny.some(rule=>rule.test(src))) throw Error('Review private material in '+name);
  if (!name.endsWith('.md')) continue;
  for (const [,href] of src.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|#|mailto:)/.test(href)) continue;
    const target = path.resolve(root,path.dirname(name),href.split('#')[0]);
    assert(target.startsWith(root+path.sep) && fs.existsSync(target),'Broken local link in '+name);
  }
}
console.log('Reference checks passed for '+files.length+' text files');
