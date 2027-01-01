'use strict';

const { execFile } = require('node:child_process');
const { promisify } = require('node:util');

function localProxy(env, output) {
  // 保留启动环境里显式设置的地址及空值，不探测也不猜测代理端口。
  if (Object.keys(env).some(k => /^(https?|all|no)_proxy$/i.test(k))) return '';
  const field = name => new RegExp('^\\s*' + name + '\\s*:\\s*(\\S+)', 'm').exec(output)?.[1];
  const host = field('HTTPSProxy');
  const port = Number(field('HTTPSPort'));
  if (field('HTTPSEnable') !== '1' || !['localhost', '127.0.0.1', '::1'].includes(host)) return '';
  if (!Number.isInteger(port) || port < 1 || port > 65535) return '';
  return 'http://' + (host === '::1' ? '[::1]' : host) + ':' + port;
}

async function systemProxy() {
  if (process.platform !== 'darwin') return '';
  try {
    const result = await promisify(execFile)('/usr/sbin/scutil', ['--proxy'], { timeout: 2000 });
    return localProxy(process.env, result.stdout);
  } catch { return ''; }
}

module.exports = { localProxy, systemProxy };
