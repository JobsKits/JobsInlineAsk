#!/bin/zsh -f
# 脚本自述：转交同包 MacOS/Install.command。由安装器统一说明、确认和检查安装结果。
# shell: zsh

# C 语言环境下 %x 会转义中文路径的部分字节，独立脚本用原始调用路径。
readonly ENTRY_FILE="$0"

main() {
  setopt NO_NOMATCH
  local dir="${ENTRY_FILE:A:h}/MacOS"
  local target="$dir/Install.command" first
  if [[ ! -d "$dir" || -L "$dir" || ! -f "$target" || -L "$target" ]]; then
    print -u2 -r -- "✖ 缺少有效的安装脚本，请完整解压安装包。目标为 $target"
    return 1
  fi
  IFS= read -r first < "$target"
  if [[ "${first%$'\r'}" != '#!/bin/zsh -f' ]]; then
    print -u2 -r -- "✖ 安装脚本的解释器不匹配，已停止。目标为 $target"
    return 1
  fi
  exec /bin/zsh -f "$target" "$@"
}

main "$@"
