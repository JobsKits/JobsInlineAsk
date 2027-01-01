'use strict';

// 从项目外启动同包脚本。用临时 CLI 记录调用，不接触真实用户的 VS Code、登录或 npm。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const source = path.resolve(__dirname,'../../部署/MacOS');
const shortcut='【MacOS】双击安装（快捷入口）.command';

function fixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'JobsInlineAsk-QA-'));
  t.after(()=>{
    const leftovers = fs.readdirSync(temp).filter(name => name.startsWith('JobsInlineAsk-VSIX.'));
    fs.rmSync(temp,{recursive:true,force:true});
    assert.deepEqual(leftovers, []);
  });
  const deploy=path.join(temp,'有 空格 & (安装)!'), bin=path.join(temp,'bin');
  fs.mkdirSync(bin);
  fs.cpSync(source,deploy,{recursive:true});
  const fake=(name,body)=>fs.writeFileSync(path.join(bin,name),'#!/bin/zsh -f\n'+body,{mode:0o700});
  fake('code',`case "$1" in
    --version) echo "1.150.0" ;;
    --list-extensions) [[ -e "$HOME/state" ]] && echo "jobskits.jobs-inline-ask@$(cat "$HOME/state")"; exit 0 ;;
    --install-extension)
      [[ -f "$2" ]] || exit 86
      echo install >> "$HOME/calls"
      [[ -z "$FAIL" ]] || exit "$FAIL"
      [[ -n "$STALE" ]] || echo "$REL" > "$HOME/state"
      exit 0 ;;
    *) exit 89 ;;
  esac`);
  fake('codex',`case "$1 $2" in
    '--version ') echo codex-cli ;;
    'exec --help') echo --ignore-user-config --ephemeral ;;
    'login status') [[ -z "$LOGOUT" ]] ;;
    *) echo unsupported >> "$HOME/calls"; exit 1 ;;
  esac`);
  const installer = path.join(deploy,'Install.command');
  const body = fs.readFileSync(installer,'utf8');
  const release = JSON.parse(body.match(/release_json='([^']+)'/)[1]);
  const run=(args,options={})=>spawnSync(path.join(deploy,shortcut),args,{
    cwd:'/',env:{HOME:temp,TMPDIR:temp,PATH:bin+':/usr/bin:/bin',REL:release.version,NO_COLOR:'',...options},
    input:'\n',encoding:'utf8',timeout:15000
  });
  return {run,installer,body,version:release.version,state:path.join(temp,'state'),calls:path.join(temp,'calls')};
}

test('中文迁移目录、仅查、升级、同版、新版保留和未登录',{
  skip:process.platform!=='darwin'
},t=>{
  const f=fixture(t);
  const missing = f.run(['--check'], {LOGOUT:'1'});
  assert.equal(missing.status,4);
  assert.doesNotMatch(missing.stdout + missing.stderr, /扩展已就绪/);
  assert.ok(!fs.existsSync(f.calls));
  fs.writeFileSync(f.state,'1.0.0');
  const result=f.run(['--yes']);
  assert.equal(result.status,0,result.stderr);
  assert.equal(fs.readFileSync(f.state,'utf8').trim(),f.version);
  assert.equal(f.run(['--yes']).status,0);
  assert.equal(f.run(['--check'],{LOGOUT:'1'}).status,3);
  fs.writeFileSync(f.state,'99.0.0');
  assert.equal(f.run(['--yes']).status,0);
  assert.equal(fs.readFileSync(f.calls,'utf8'),'install\n');
  assert.ok(!result.stdout.includes('\x1b'));
});

test('非交互防误触、参数互斥、明确失败码、拒绝安装后没有回执',{
  skip:process.platform!=='darwin'
},t=>{
  const f=fixture(t);
  assert.equal(f.run([]).status,2);
  assert.equal(f.run(['--uninstall']).status,2);
  assert.equal(f.run(['--uninstall','--yes']).status,64);
  assert.ok(!fs.existsSync(f.calls));
  assert.equal(f.run(['--yes'],{FAIL:'17'}).status,17);
  assert.equal(f.run(['--yes'],{STALE:'1'}).status,1);
});

test('安装包被篡改、启动脚本丢失时不得安装',{skip:process.platform!=='darwin'},t=>{
  const f=fixture(t);
  fs.writeFileSync(f.installer,f.body.replace("encoded='\nUEs", "encoded='\nAEs"));
  assert.equal(f.run(['--yes']).status,1);
  fs.unlinkSync(f.installer);
  assert.equal(f.run(['--yes']).status,1);
  assert.ok(!fs.existsSync(f.calls));
});
