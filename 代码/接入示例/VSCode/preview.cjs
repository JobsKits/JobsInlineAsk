// JobsInlineAsk · Created by Jobs.
'use strict';

const assert = require('node:assert/strict');
const { question, prompt, format } = require('../../项目代码/VSCode/src/question');

// 只适配插件读取的 TextDocument 字段，模型回复由调用方提供。
function preview(languageId, lines, answer) {
  const doc = { languageId, lineAt: row => ({ text: lines[row] }) };
  const q = question(doc, lines.length - 1, 2);
  const input = prompt(q);
  const output = format(q, answer(input));
  const replacement = q.text.slice(0, q.start) + output + q.text.slice(q.start + q.marker.length);
  return { mode: q.mode, replacement };
}

if (require.main === module) {
  const examples = [
    ['javascript', ['const prices = [8, 12];', 'const total = prices.length; // ??'], '统计价格条目数。'],
    ['python', ['names = ["Jobs"]', 'print(len(names)) # len？'], '返回列表中的元素个数。'],
    ['sql', ['SELECT COUNT(*) FROM orders; -- ???'], '统计订单表的全部行数。']
  ];
  for (const [language, lines, answer] of examples) {
    const result = preview(language, lines, input => {
      const data = JSON.parse(input.split('\n').at(-1));
      assert.equal(data.language, language);
      assert.deepEqual(data.before, lines.slice(0, -1));
      return answer;
    });
    assert.ok(result.replacement.includes(answer));
    console.log(language, result.mode, result.replacement);
  }
  assert.throws(() => preview('javascript', ['const x = "??";'], () => ''), { kind: 'unsupported' });
}

module.exports = { preview };
