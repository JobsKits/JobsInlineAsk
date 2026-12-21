'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { t } = require('../../代码/项目代码/VSCode/src/i18n');

const languages = ['en', 'zh-cn', 'zh-tw', 'bo', 'ja', 'fr', 'es', 'de', 'ru', 'ko'];
const packageKeys = [
  'description', 'ask', 'accept', 'cancel', 'check', 'auto',
  'cli', 'model', 'context', 'pause', 'resume', 'revoke'
];
const runtimeKeys = [
  'consent', 'allow', 'once', 'cancel', 'thinking', 'accept',
  'requesting', 'retry', 'waiting',
  'missing', 'login', 'timeout', 'bad', 'failed', 'sensitive',
  'unsupported', 'ready', 'long', 'old', 'blocked', 'conflict',
  'disabled', 'enabled', 'proxy', 'useProxy', 'inherit', 'revoke', 'revoked'
];

test('十种语言均包含完整的扩展描述、设置和命令', () => {
  for (const lang of languages) {
    const bundle = require(lang === 'en' ? '../../代码/项目代码/VSCode/package.nls.json' : '../../代码/项目代码/VSCode/package.nls.' + lang + '.json');
    assert.deepEqual(Object.keys(bundle).sort(), [...packageKeys].sort(), lang);
    for (const key of packageKeys) {
      assert.match(bundle[key], /\S/u, lang + ' ' + key);
    }
    assert.equal(bundle.revoke, t(lang, 'revoke'));
    assert.ok(t(lang, 'retry').endsWith(' → ' + bundle.ask), lang);
    assert.match(bundle.description, /Codex.*Tab/u);
    assert.match(bundle.context, /0.*8.*2/u);
  }
});

test('每种语言都有请求计时、取消键、授权等待和两类提问示例', () => {
  for (const lang of languages) {
    const text = t(lang, 'requesting');
    assert.deepEqual(text.match(/\{\d+\}/gu), ['{0}'], lang);
    assert.match(text.replace('{0}', '12'), /12.*Esc/u, lang);
    assert.match(t(lang, 'unsupported'), /\/\/ \?\?.*\/\/ [^?\s]+\?\?/u, lang);
  }
  assert.equal(t('zh-cn', 'requesting'), '请求中 · {0} 秒 · Esc 取消');
  assert.equal(t('zh-cn', 'retry'), '右键 → 解释当前行');
  assert.equal(t('zh-cn', 'waiting'), '等待授权');
  assert.match(t('zh-cn', 'unsupported'), /\/\/ 名称\?\?/u);
});

test('运行时提示包含授权说明、排错入口及快捷键', () => {
  for (const lang of languages) {
    for (const key of runtimeKeys) {
      const value = t(lang, key);
      assert.match(value, /\S/u, lang + ' ' + key);
      assert.notEqual(value, key, lang + ' ' + key);
    }
    assert.match(t(lang, 'consent'), /Codex/u);
    assert.match(t(lang, 'login'), /codex login/u);
    assert.match(t(lang, 'missing'), /jobsInlineAsk\.cliPath/u);
    assert.match(t(lang, 'accept'), /Tab.*Esc/u);
  }
  assert.equal(new Set(languages.map(lang => t(lang, 'consent'))).size, languages.length);
  assert.match(t('zh-cn', 'consent'), /当前行.*上文.*定义片段.*额度/u);
});

test('区域、文字变体与未匹配的语言按预期回退', () => {
  const cases = [
    ['zh', 'zh-cn'], ['zh-Hans-TW', 'zh-cn'], ['zh_SG', 'zh-cn'],
    ['zh-Hant-CN', 'zh-tw'], ['ZH-HK', 'zh-tw'], ['zh_mo', 'zh-tw'],
    ['ja-JP', 'ja'], ['bo-CN', 'bo'], ['fr-CA', 'fr'], ['es-419', 'es'],
    ['de-AT', 'de'], ['ru-RU', 'ru'], ['ko-KR', 'ko'], ['en-GB', 'en'],
    ['it', 'en'], [undefined, 'en'], ['constructor', 'en']
  ];
  for (const [language, expected] of cases) {
    assert.equal(t(language, 'consent'), t(expected, 'consent'), language);
  }
});

test('代理提示说明开关、取消、重选和日志，命令标题与重选提示一致', () => {
  for (const lang of languages) {
    const explanation = t(lang, 'proxy');
    assert.match(explanation, /Codex/u);
    assert.match(explanation, /CLI/u);
    assert.match(explanation, /Esc/u);
    assert.ok(explanation.includes(t(lang, 'revoke')), lang);
    assert.notEqual(t(lang, 'useProxy'), t(lang, 'inherit'));
  }
  assert.match(t('zh-cn', 'proxy'), /本机代理.*本工作区.*CLI 子进程.*可能失败.*Esc.*恢复.*重置授权.*输出面板/u);
});
