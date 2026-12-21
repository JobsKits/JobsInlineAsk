'use strict';

// 打包完成后更新双端共用清单，避免分发目录中两个安装器的校验值分叉。
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { publisher, name, version } = require('../package.json');
const dir = path.resolve(__dirname, '../../../../部署/公共组件/JobsInlineAsk');
const vsix = fs.readFileSync(path.join(dir, 'JobsInlineAsk.vsix'));
const sha256 = createHash('sha256').update(vsix).digest('hex');
const data = { id: publisher + '.' + name, version, sha256 };
fs.writeFileSync(path.join(dir, 'release.json'), JSON.stringify(data, null, 2) + '\n');
console.log('Jobs Inline Ask', version, sha256);
