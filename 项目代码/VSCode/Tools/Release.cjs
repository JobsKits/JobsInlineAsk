'use strict';

// 仅在打包时同步一份 VSIX。安装不依赖 Node.js、生成器或其他平台目录。
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { publisher, name, version } = require('../package.json');
const root = path.resolve(__dirname, '../../..');
const vsix = fs.readFileSync(path.join(__dirname, 'JobsInlineAsk.vsix'));
if (!vsix.length) throw new Error('VSIX 为空');
const sha256 = createHash('sha256').update(vsix).digest('hex');
const data = JSON.stringify({ id: publisher + '.' + name, version, sha256 });
const encoded = vsix.toString('base64').match(/.{1,96}/g);
const installers = ['MacOS/Install.command', 'WindowsOS/Install.ps1'].map(relative => {
  const file = path.join(root, '部署', relative);
  const source = fs.readFileSync(file, 'utf8');
  const prefix = relative.endsWith('.ps1') ? '$' : '';
  const eol = source.includes('\r\n') ? '\r\n' : '\n';
  const marker = /^    # BEGIN JobsInlineAsk VSIX\r?\n[\s\S]*?^    # END JobsInlineAsk VSIX/gm;
  if (source.match(marker)?.length !== 1) throw new Error('安装包标记异常 ' + relative);
  const block = [
    '    # BEGIN JobsInlineAsk VSIX',
    '    ' + prefix + "release_json='" + data + "'",
    '    ' + prefix + "encoded='", ...encoded, "'",
    '    # END JobsInlineAsk VSIX'
  ].join(eol);
  return { file, body: source.replace(marker, () => block) };
});
for (const { file, body } of installers) fs.writeFileSync(file, body);
fs.mkdirSync(path.join(root, '.发布包'), { recursive: true });
fs.writeFileSync(path.join(root, '.发布包/JobsInlineAsk.vsix'), vsix);
fs.unlinkSync(path.join(__dirname, 'JobsInlineAsk.vsix'));
console.log('Jobs Inline Ask', version, sha256);
