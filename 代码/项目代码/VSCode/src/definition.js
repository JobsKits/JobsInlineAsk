'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');

// 把定义限制在同一工作区内部，包括软链接最终指向的文件。
async function inside(root, file) {
  const [base, target] = await Promise.all([fs.realpath(root), fs.realpath(file)]);
  const relative = path.relative(base, target);
  return !!relative && !path.isAbsolute(relative) && !relative.split(path.sep)
    .some(p => ['..', '.git', 'node_modules', 'Pods', '.dart_tool', 'build', 'DerivedData'].includes(p));
}

function snippet(doc, line, name) {
  if (line < 0 || line >= doc.lineCount) return '';
  const first = doc.lineAt(line).text;
  if (!first.includes(name) || first.length > 1200) return '';
  const lines = [];
  const indent = first.search(/\S/);
  let body = false;
  for (let i = line; i < Math.min(line + 12, doc.lineCount); i++) {
    const s = doc.lineAt(i).text;
    if (i !== line && s.trim() && s.search(/\S/) <= indent && !/^\s*[{}\])]/.test(s)) break;
    lines.push(s);
    if (s.includes('{')) body = true;
    if ((!body && /;\s*$/.test(s)) || (/}\s*;?\s*$/.test(s) && s.search(/\S/) <= indent)) break;
  }
  return lines.join('\n').slice(0, 1200);
}

async function lookup(vs, doc, q, signal) {
  if (q.column < 0 || doc.uri.scheme !== 'file') return '';
  const folder = vs.workspace.getWorkspaceFolder(doc.uri);
  if (!folder || folder.uri.scheme !== 'file') return '';
  const hits = await vs.commands.executeCommand('vscode.executeDefinitionProvider', doc.uri,
    new vs.Position(q.row, q.column));
  if (signal.aborted || hits?.length !== 1) return '';
  const hit = hits[0];
  const uri = hit.targetUri || hit.uri;
  const row = (hit.targetSelectionRange || hit.range || hit.targetRange).start.line;
  if (uri.scheme !== 'file' || (doc.uri.toString() === uri.toString() && row === q.row)) return '';
  if (!await inside(folder.uri.fsPath, uri.fsPath) || signal.aborted) return '';
  if ((await fs.stat(uri.fsPath)).size > 1500000 || signal.aborted) return '';
  const source = await vs.workspace.openTextDocument(uri);
  if (signal.aborted) return '';
  return snippet(source, row, q.symbol.split('.').pop());
}

async function definition(vs, doc, q, signal) {
  let timer;
  let expired = false;
  const guard = { get aborted() { return expired || signal.aborted; } };
  try {
    return await Promise.race([
      lookup(vs, doc, q, guard),
      new Promise(resolve => { timer = setTimeout(() => resolve(''), 2200); })
    ]);
  } catch { return ''; }
  finally { expired = true; clearTimeout(timer); }
}

module.exports = { definition, inside, snippet };
