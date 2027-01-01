#!/bin/zsh -f
# 脚本自述：
# - 脚本名称：Jobs Inline Ask · MacOS 安装器。
# - 核心用途：校验本地 VSIX，安装或升级到当前用户的 VS Code，复查版本和 Codex 登录。
# - 影响范围：默认仅处理此扩展。只有另行确认才用 npm 安装 CLI 或打开登录流程。
# - 运行提示：交互运行按回车继续。检查用 --check，自动化仅装扩展用 --yes，移除用 --uninstall。
# shell: zsh

# >>> Jobs terminal style protection v1 >>>
# 临时保护当前终端配色，业务进程自行管理原有退出清理。
jobs_terminal_style_run() {
    # 无法可靠保存原色时，沿用脚本已有的纯文本约定。
    jobs_terminal_style_plain() {
        PLAIN_OUTPUT=1
        NO_COLOR=1
        FORCE_COLOR=0
        CLICOLOR=0
        ANSI_COLORS_DISABLED=1
        npm_config_color=false
        export PLAIN_OUTPUT NO_COLOR FORCE_COLOR CLICOLOR ANSI_COLORS_DISABLED npm_config_color
        if "$@"; then
            jobs_style_exit_status=0
        else
            jobs_style_exit_status=$?
        fi
        exit "$jobs_style_exit_status"
    }
    if [ ! -t 0 ] || [ ! -t 1 ] || [ -z "${TERM:-}" ] ||
       [ "${TERM:-}" = dumb ] || [ "${NO_COLOR+x}" = x ] ||
       [ "${PLAIN_OUTPUT:-0}" = 1 ] || [ "${IS_SOURCETREE_RUNTIME:-0}" = 1 ] ||
       env | LC_ALL=C grep -qiE '^(SOURCETREE|SOURCE_TREE)'; then
        if "$@"; then
            jobs_style_exit_status=0
        else
            jobs_style_exit_status=$?
        fi
        exit "$jobs_style_exit_status"
    fi
    if [ -n "${TMUX:-}${STY:-}" ]; then
        jobs_terminal_style_plain "$@"
    fi
    jobs_style_tty=$(tty 2>/dev/null) || jobs_terminal_style_plain "$@"
    if ! ps -o pgid= -o tpgid= -p "$$" 2>/dev/null |
         LC_ALL=C awk 'NF == 2 && $1 == $2 && $1 > 0 { foreground = 1 } END { exit !foreground }'; then
        jobs_terminal_style_plain "$@"
    fi
    case ${JOBS_TERMINAL_STYLE_OWNER:-} in
        ''|*[!0-9]*) ;;
        *)
            if [ "${JOBS_TERMINAL_STYLE_TTY:-}" = "$jobs_style_tty" ] &&
               kill -0 "$JOBS_TERMINAL_STYLE_OWNER" 2>/dev/null; then
                if "$@"; then
                    jobs_style_exit_status=0
                else
                    jobs_style_exit_status=$?
                fi
                exit "$jobs_style_exit_status"
            fi
            ;;
    esac
    jobs_style_stty=$(stty -g 2>/dev/null < /dev/tty) || jobs_terminal_style_plain "$@"
    jobs_style_saved=''
    jobs_style_saved_rows=''
    jobs_style_original_rows=''
    jobs_style_applied_rows=''
    jobs_style_changed=0
    jobs_style_applied_complete=0
    jobs_style_query_active=0
    jobs_style_recovery=''
    jobs_style_exit_status=0
    jobs_style_esc=$(printf '\033')
    jobs_style_bel=$(printf '\007')
    # 完整颜色帧有界重发；设置核验与退出恢复容忍帧外回车和明确方向键。
    jobs_terminal_style_query() {
        jobs_style_query_key=$1
        jobs_style_reply=''
        jobs_style_query_buffer=''
        jobs_style_query_target_reply=''
        jobs_style_query_target_normalized=''
        jobs_style_query_target_rgb=''
        jobs_style_query_st="${jobs_style_esc}\\"
        jobs_style_query_stale_count=0
        jobs_style_query_phase=${2:-strict}
        jobs_style_query_cr=$(printf '\r')
        jobs_style_query_lf=$(printf '\n.')
        jobs_style_query_lf=${jobs_style_query_lf%.}
        jobs_style_query_failure='未收到目标颜色的完整答复（最多 3 次查询，每次约 2 秒）'
        for jobs_style_query_round in 1 2 3; do
            printf '\033]%s;?\007' "$jobs_style_query_key" > /dev/tty || {
                jobs_style_query_failure='无法向原终端发送配色查询'
                return 1
            }
            for jobs_style_attempt in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20; do
                # 哨兵保留末尾换行，不能把只有回车的键盘输入误当成无答复。
                jobs_style_piece=$(dd bs=256 count=1 2>/dev/null < /dev/tty; printf '.')
                jobs_style_piece=${jobs_style_piece%.}
                jobs_style_query_buffer=$jobs_style_query_buffer$jobs_style_piece
                while [ -n "$jobs_style_query_buffer" ]; do
                    # 设置核验与退出恢复阶段允许帧外的明确控制键，普通文字仍然失败。
                    if [ "$jobs_style_query_phase" = cleanup ] || [ "$jobs_style_query_phase" = applied ]; then
                        jobs_style_query_control_sequence=''
                        jobs_style_query_control_partial=0
                        case $jobs_style_query_buffer in
                            "$jobs_style_query_cr"*) jobs_style_query_control_sequence=$jobs_style_query_cr ;;
                            "$jobs_style_query_lf"*) jobs_style_query_control_sequence=$jobs_style_query_lf ;;
                        esac
                        if [ -z "$jobs_style_query_control_sequence" ]; then
                            for jobs_style_query_direction in A B C D; do
                                for jobs_style_query_control_candidate in \
                                    "${jobs_style_esc}[${jobs_style_query_direction}" \
                                    "${jobs_style_esc}O${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;2${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;3${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;4${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;5${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;6${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;7${jobs_style_query_direction}" \
                                    "${jobs_style_esc}[1;8${jobs_style_query_direction}"; do
                                    case $jobs_style_query_buffer in
                                        "$jobs_style_query_control_candidate"*)
                                            jobs_style_query_control_sequence=$jobs_style_query_control_candidate
                                            break 2
                                            ;;
                                    esac
                                    case $jobs_style_query_control_candidate in
                                        "$jobs_style_query_buffer"*) jobs_style_query_control_partial=1 ;;
                                    esac
                                done
                            done
                        fi
                        if [ -n "$jobs_style_query_control_sequence" ]; then
                            jobs_style_phase_control_keys=$(( ${jobs_style_phase_control_keys:-0} + 1 ))
                            if [ "$jobs_style_phase_control_keys" -gt 64 ]; then
                                jobs_style_query_failure='本阶段已识别控制键超过 64 个，已停止自动恢复'
                                return 1
                            fi
                            jobs_style_query_buffer=${jobs_style_query_buffer#"$jobs_style_query_control_sequence"}
                            continue
                        fi
                        if [ "$jobs_style_query_control_partial" = 1 ]; then
                            break
                        fi
                    fi
                    case $jobs_style_query_buffer in
                        "$jobs_style_esc"|"$jobs_style_esc]") break ;;
                        "$jobs_style_esc]"*) ;;
                        *) jobs_style_query_failure='收到非配色查询输入，已停止读取'; return 1 ;;
                    esac
                    jobs_style_query_head=''
                    jobs_style_query_terminator=''
                    case $jobs_style_query_buffer in
                        *"$jobs_style_bel"*)
                            jobs_style_query_head=${jobs_style_query_buffer%%"$jobs_style_bel"*}
                            jobs_style_query_terminator=$jobs_style_bel
                            ;;
                    esac
                    case $jobs_style_query_buffer in
                        *"$jobs_style_query_st"*)
                            jobs_style_query_st_head=${jobs_style_query_buffer%%"$jobs_style_query_st"*}
                            if [ -z "$jobs_style_query_terminator" ] ||
                               [ "${#jobs_style_query_st_head}" -lt "${#jobs_style_query_head}" ]; then
                                jobs_style_query_head=$jobs_style_query_st_head
                                jobs_style_query_terminator=$jobs_style_query_st
                            fi
                            ;;
                    esac
                    [ -n "$jobs_style_query_terminator" ] || break
                    jobs_style_query_frame=$jobs_style_query_head$jobs_style_query_terminator
                    jobs_style_query_buffer=${jobs_style_query_buffer#"$jobs_style_query_frame"}
                    jobs_style_query_body=${jobs_style_query_head#"$jobs_style_esc]"}
                    case $jobs_style_query_body in
                        *';rgb:'*) ;;
                        *) jobs_style_query_failure='配色答复格式或 RGB 数据无效'; return 1 ;;
                    esac
                    jobs_style_query_frame_key=${jobs_style_query_body%%';rgb:'*}
                    case $jobs_style_query_frame_key in
                        10|11|12|'4;'[0-9]|'4;1'[0-5]) ;;
                        *) jobs_style_query_failure='收到不属于本次颜色协议的答复'; return 1 ;;
                    esac
                    jobs_style_query_frame_rgb=${jobs_style_query_body#"$jobs_style_query_frame_key;rgb:"}
                    jobs_style_query_frame_normalized=$(printf '%s\n' "$jobs_style_query_frame_rgb" | LC_ALL=C awk -F/ '
                        BEGIN { valid = 1 }
                        NR != 1 || NF != 3 { valid = 0; exit }
                        {
                            for (i = 1; i <= 3; i++) {
                                h = tolower($i)
                                if (length(h) < 1 || length(h) > 4 || h ~ /[^0-9a-f]/) {
                                    valid = 0
                                    exit
                                }
                                n = 0
                                for (j = 1; j <= length(h); j++) n = n * 16 + index("0123456789abcdef", substr(h, j, 1)) - 1
                                value[i] = int(n * 65535 / (16 ^ length(h) - 1) + 0.5)
                            }
                        }
                        END {
                            if (!valid || NR != 1) exit 1
                            printf "%d/%d/%d", value[1], value[2], value[3]
                        }
                    ')
                    if [ -z "$jobs_style_query_frame_normalized" ]; then
                        jobs_style_query_failure='配色答复格式或 RGB 数据无效'
                        return 1
                    fi
                    if [ "$jobs_style_query_frame_key" = "$jobs_style_query_key" ]; then
                        if [ -n "$jobs_style_query_target_reply" ] &&
                           [ "$jobs_style_query_target_normalized" != "$jobs_style_query_frame_normalized" ]; then
                            jobs_style_query_failure='同一颜色的重复答复不一致，已停止自动恢复'
                            return 1
                        fi
                        jobs_style_query_target_reply=$jobs_style_query_frame
                        jobs_style_query_target_normalized=$jobs_style_query_frame_normalized
                        jobs_style_query_target_rgb=$jobs_style_query_frame_rgb
                    else
                        jobs_style_query_stale_count=$((jobs_style_query_stale_count + 1))
                        if [ "$jobs_style_query_stale_count" -gt 128 ]; then
                            jobs_style_query_failure='收到过多旧颜色答复，已停止读取'
                            return 1
                        fi
                    fi
                done
                if [ -n "$jobs_style_query_target_reply" ] && [ -z "$jobs_style_query_buffer" ]; then
                    jobs_style_reply=$jobs_style_query_target_reply
                    jobs_style_normalized=$jobs_style_query_target_normalized
                    jobs_style_rgb=$jobs_style_query_target_rgb
                    return 0
                fi
            done
            # 残缺帧不能通过重发拼成另一个答复，更不能被当成键盘空输入。
            if [ -n "$jobs_style_query_buffer" ]; then
                jobs_style_query_failure='配色答复帧不完整，已停止自动恢复'
                return 1
            fi
        done
        return 1
    }
    # 查询可用不代表终端允许改色，按目标值核对实际生效结果。
    jobs_terminal_style_accepts_target() {
        jobs_style_requested_hex=''
        case $1 in
            10|12) jobs_style_requested_hex=ffffff ;;
            11) jobs_style_requested_hex=000000 ;;
            '4;'*)
                jobs_style_requested_index=0
                for jobs_style_requested_color in 000000 ff5f56 5fd787 ffd75f 5fafff d787ff 5fd7ff eeeeee 9e9e9e ff8787 87ffaf ffff87 87bfff ffafff afffff ffffff; do
                    if [ "4;$jobs_style_requested_index" = "$1" ]; then
                        jobs_style_requested_hex=$jobs_style_requested_color
                        break
                    fi
                    jobs_style_requested_index=$((jobs_style_requested_index + 1))
                done
                ;;
        esac
        [ -n "$jobs_style_requested_hex" ] || return 1
        printf '%s|%s\n' "$jobs_style_normalized" "$jobs_style_requested_hex" | LC_ALL=C awk -F'|' '
            function hexbyte(h) {
                return (index("0123456789abcdef", substr(h, 1, 1)) - 1) * 16 + index("0123456789abcdef", substr(h, 2, 1)) - 1
            }
            {
                if (split($1, actual, "/") != 3 || length($2) != 6) exit 1
                for (i = 1; i <= 3; i++) {
                    difference = actual[i] - hexbyte(substr($2, i * 2 - 1, 2)) * 257
                    if (difference < -255 || difference > 255) exit 1
                }
            }
        '
    }
    # 核验中断时重新读取当前值，只撤回仍等于本轮目标值的颜色。
    jobs_terminal_style_rollback() {
        jobs_style_rollback_issue='无法读取或设置原终端输入模式'
        jobs_style_rollback_safe=''
        jobs_style_rollback_conflicts=''
        jobs_style_phase_control_keys=0
        jobs_style_stty=$(stty -g 2>/dev/null < /dev/tty) || jobs_style_stty=''
        if [ -n "$jobs_style_stty" ] && stty -echo -icanon min 0 time 1 2>/dev/null < /dev/tty; then
            jobs_style_query_active=1
            jobs_style_rollback_ok=1
            while IFS='|' read -r jobs_style_key jobs_style_original_normalized jobs_style_original; do
                [ -n "$jobs_style_key" ] || continue
                if ! jobs_terminal_style_query "$jobs_style_key" cleanup; then
                    jobs_style_rollback_ok=0
                    jobs_style_rollback_issue="回退颜色项 $jobs_style_key：$jobs_style_query_failure"
                    break
                fi
                if [ "$jobs_style_normalized" = "$jobs_style_original_normalized" ]; then
                    continue
                elif jobs_terminal_style_accepts_target "$jobs_style_key"; then
                    jobs_style_rollback_safe=$jobs_style_rollback_safe$jobs_style_original
                else
                    jobs_style_rollback_conflicts="$jobs_style_rollback_conflicts $jobs_style_key"
                fi
            done <<JOBS_STYLE_ROLLBACK
$jobs_style_original_rows
JOBS_STYLE_ROLLBACK
            stty "$jobs_style_stty" 2>/dev/null < /dev/tty || { jobs_style_rollback_ok=0; jobs_style_rollback_issue='无法恢复原终端输入模式'; }
            jobs_style_query_active=0
            if [ "$jobs_style_rollback_ok" = 1 ] && printf '%s\033[0m' "$jobs_style_rollback_safe" > /dev/tty; then
                if [ -z "$jobs_style_rollback_conflicts" ]; then
                    rm -f "$jobs_style_recovery"
                    rmdir "${jobs_style_recovery%/*}" 2>/dev/null || :
                    return 0
                fi
                printf '检测到运行期间的配色变更，已保留这些项：%s\n' "$jobs_style_rollback_conflicts" >&2
                jobs_style_rollback_issue="核验中断后检测到其它配色变更：$jobs_style_rollback_conflicts"
            fi
        fi
        printf '终端配色未能安全自动恢复（%s）；确认覆盖当前配色后可运行：sh "%s"\n' "$jobs_style_rollback_issue" "$jobs_style_recovery" >&2
        return 1
    }
    # 检测到后续改色时只恢复仍由本次保护持有的项，保留独立恢复入口。
    jobs_terminal_style_cleanup() {
        jobs_style_result=$1
        trap '' HUP INT TERM
        if [ "$jobs_style_query_active" = 1 ]; then
            stty "$jobs_style_stty" 2>/dev/null < /dev/tty || :
            jobs_style_query_active=0
        fi
        if [ "$jobs_style_changed" = 1 ] && [ "$jobs_style_applied_complete" != 1 ]; then
            if jobs_terminal_style_rollback; then
                jobs_style_changed=0
            else
                [ "$jobs_style_result" -ne 0 ] || jobs_style_result=1
            fi
            if [ "${2:-}" = continue ]; then
                jobs_style_cleanup_status=$jobs_style_result
                return 0
            fi
            exit "$jobs_style_result"
        fi
        if [ "$jobs_style_changed" = 1 ]; then
            jobs_style_cleanup_ok=0
            jobs_style_cleanup_issue='无法读取或设置原终端输入模式，或临时配色未完成核验'
            jobs_style_conflicts=''
            jobs_style_restore_safe=''
            jobs_style_phase_control_keys=0
            if [ "$jobs_style_applied_complete" = 1 ]; then
                jobs_style_stty=$(stty -g 2>/dev/null < /dev/tty) || jobs_style_stty=''
                if [ -n "$jobs_style_stty" ] && stty -echo -icanon min 0 time 1 2>/dev/null < /dev/tty; then
                    jobs_style_query_active=1
                    jobs_style_cleanup_ok=1
                    while IFS='|' read -r jobs_style_key jobs_style_expected jobs_style_original; do
                        [ -n "$jobs_style_key" ] || continue
                        if ! jobs_terminal_style_query "$jobs_style_key" cleanup; then
                            jobs_style_cleanup_ok=0
                            jobs_style_cleanup_issue="颜色项 $jobs_style_key：$jobs_style_query_failure"
                            break
                        fi
                        if [ "$jobs_style_normalized" = "$jobs_style_expected" ]; then
                            jobs_style_restore_safe=$jobs_style_restore_safe$jobs_style_original
                        else
                            jobs_style_conflicts="$jobs_style_conflicts $jobs_style_key"
                        fi
                    done <<JOBS_STYLE_APPLIED
$jobs_style_applied_rows
JOBS_STYLE_APPLIED
                    stty "$jobs_style_stty" 2>/dev/null < /dev/tty || { jobs_style_cleanup_ok=0; jobs_style_cleanup_issue='无法恢复原终端输入模式'; }
                    jobs_style_query_active=0
                fi
            fi
            if [ "$jobs_style_cleanup_ok" = 1 ] && printf '%s\033[0m' "$jobs_style_restore_safe" > /dev/tty; then
                if [ -z "$jobs_style_conflicts" ]; then
                    rm -f "$jobs_style_recovery"
                    rmdir "${jobs_style_recovery%/*}" 2>/dev/null || :
                else
                    printf '检测到运行期间的配色变更，已保留这些项：%s\n' "$jobs_style_conflicts" >&2
                    printf '确认要覆盖后续改色时才使用恢复入口：sh "%s"\n' "$jobs_style_recovery" >&2
                    [ "$jobs_style_result" -ne 0 ] || jobs_style_result=1
                fi
            else
                printf '终端配色未能安全自动恢复（%s）；确认覆盖当前配色后可运行：sh "%s"\n' "$jobs_style_cleanup_issue" "$jobs_style_recovery" >&2
                [ "$jobs_style_result" -ne 0 ] || jobs_style_result=1
            fi
        fi
        if [ "${2:-}" = continue ]; then
            jobs_style_cleanup_status=$jobs_style_result
            return 0
        fi
        exit "$jobs_style_result"
    }
    trap 'jobs_terminal_style_cleanup "$jobs_style_exit_status"' 0
    trap 'jobs_style_exit_status=129; jobs_terminal_style_cleanup 129 continue; jobs_style_changed=0; exit 129' HUP
    trap 'jobs_style_exit_status=130; jobs_terminal_style_cleanup 130 continue; jobs_style_changed=0; exit 130' INT
    trap 'jobs_style_exit_status=143; jobs_terminal_style_cleanup 143 continue; jobs_style_changed=0; exit 143' TERM
    if ! stty -echo -icanon min 0 time 1 2>/dev/null < /dev/tty; then
        jobs_terminal_style_plain "$@"
    fi
    jobs_style_query_active=1
    jobs_style_probe_ok=1
    for jobs_style_key in 10 11 12 '4;0' '4;1' '4;2' '4;3' '4;4' '4;5' '4;6' '4;7' '4;8' '4;9' '4;10' '4;11' '4;12' '4;13' '4;14' '4;15'; do
        if ! jobs_terminal_style_query "$jobs_style_key"; then
            jobs_style_probe_ok=0
            break
        fi
        jobs_style_saved=$jobs_style_saved$jobs_style_reply
        jobs_style_original_rows="$jobs_style_original_rows$jobs_style_key|$jobs_style_normalized|$jobs_style_reply
"
        jobs_style_saved_rows="$jobs_style_saved_rows$jobs_style_key|$jobs_style_reply
"
    done
    stty "$jobs_style_stty" 2>/dev/null < /dev/tty || { jobs_style_exit_status=1; exit 1; }
    jobs_style_query_active=0
    if [ "$jobs_style_probe_ok" != 1 ]; then
        printf '%s\n' '终端不支持完整配色保存，或启动时收到其它输入；保留原配色并使用纯文本。' >&2
        jobs_terminal_style_plain "$@"
    fi
    jobs_style_recovery_dir=$(umask 077; mktemp -d "${TMPDIR:-/tmp}/jobs-terminal-style.XXXXXX") || jobs_terminal_style_plain "$@"
    jobs_style_recovery=$jobs_style_recovery_dir/restore.sh
    if ! (umask 077; {
        printf '#!/bin/sh\n'
        printf '[ -t 0 ] && [ "$(tty)" = '\''%s'\'' ] || { printf '\''请在原终端运行恢复入口。\\n'\'' >&2; exit 1; }\n' "$jobs_style_tty"
        printf 'printf '\''本操作会覆盖此终端当前配色。确认恢复脚本启动前的配色，请输入 YES：'\'' >&2\n'
        printf 'IFS= read -r jobs_restore_choice\n[ "$jobs_restore_choice" = YES ] || exit 1\n'
        printf 'printf '\''%%s\\033[0m'\'' '\''%s'\'' > /dev/tty\n' "$jobs_style_saved"
    } > "$jobs_style_recovery"); then
        printf '%s\n' '无法保存终端配色恢复入口；保留原配色并使用纯文本。' >&2
        jobs_terminal_style_plain "$@"
    fi
    printf '正在准备本次终端临时配色；强退后恢复入口：sh "%s"\n' "$jobs_style_recovery" >&2
    jobs_style_changed=1
    printf '\033]10;#ffffff\007\033]11;#000000\007\033]12;#ffffff\007' > /dev/tty
    jobs_style_index=0
    for jobs_style_color in 000000 ff5f56 5fd787 ffd75f 5fafff d787ff 5fd7ff eeeeee 9e9e9e ff8787 87ffaf ffff87 87bfff ffafff afffff ffffff; do
        printf '\033]4;%s;#%s\007' "$jobs_style_index" "$jobs_style_color" > /dev/tty
        jobs_style_index=$((jobs_style_index + 1))
    done
    printf '\033[0m' > /dev/tty
    jobs_style_stty=$(stty -g 2>/dev/null < /dev/tty) || { jobs_style_exit_status=1; exit 1; }
    stty -echo -icanon min 0 time 1 2>/dev/null < /dev/tty || { jobs_style_exit_status=1; exit 1; }
    jobs_style_query_active=1
    jobs_style_probe_ok=1
    jobs_style_targets_ok=1
    jobs_style_phase_control_keys=0
    while IFS='|' read -r jobs_style_key jobs_style_original; do
        [ -n "$jobs_style_key" ] || continue
        if ! jobs_terminal_style_query "$jobs_style_key" applied; then
            jobs_style_probe_ok=0
            break
        fi
        jobs_style_applied_rows="$jobs_style_applied_rows$jobs_style_key|$jobs_style_normalized|$jobs_style_original
"
        if ! jobs_terminal_style_accepts_target "$jobs_style_key"; then
            jobs_style_targets_ok=0
        fi
    done <<JOBS_STYLE_ORIGINAL
$jobs_style_saved_rows
JOBS_STYLE_ORIGINAL
    stty "$jobs_style_stty" 2>/dev/null < /dev/tty || { jobs_style_exit_status=1; exit 1; }
    jobs_style_query_active=0
    if [ "$jobs_style_probe_ok" != 1 ]; then
        printf '临时配色核验失败（颜色项 %s：%s），正在核对原色恢复。\n' "$jobs_style_key" "$jobs_style_query_failure" >&2
        jobs_terminal_style_cleanup 0 continue
        jobs_style_changed=0
        if [ "$jobs_style_cleanup_status" != 0 ]; then
            jobs_style_exit_status=1
            exit 1
        fi
        trap 'jobs_style_exit_status=129; jobs_terminal_style_cleanup 129 continue; jobs_style_changed=0; exit 129' HUP
        trap 'jobs_style_exit_status=130; jobs_terminal_style_cleanup 130 continue; jobs_style_changed=0; exit 130' INT
        trap 'jobs_style_exit_status=143; jobs_terminal_style_cleanup 143 continue; jobs_style_changed=0; exit 143' TERM
        printf '%s\n' '已恢复原配色并使用纯文本。' >&2
        jobs_terminal_style_plain "$@"
    fi
    if [ "$jobs_style_targets_ok" != 1 ]; then
        jobs_terminal_style_cleanup 0 continue
        jobs_style_changed=0
        if [ "$jobs_style_cleanup_status" != 0 ]; then
            jobs_style_exit_status=1
            exit 1
        fi
        trap 'jobs_style_exit_status=129; jobs_terminal_style_cleanup 129 continue; jobs_style_changed=0; exit 129' HUP
        trap 'jobs_style_exit_status=130; jobs_terminal_style_cleanup 130 continue; jobs_style_changed=0; exit 130' INT
        trap 'jobs_style_exit_status=143; jobs_terminal_style_cleanup 143 continue; jobs_style_changed=0; exit 143' TERM
        printf '%s\n' '终端未接受本次配色，已恢复原配色并使用纯文本。' >&2
        jobs_terminal_style_plain "$@"
    fi
    jobs_style_applied_complete=1
    printf '%s\n' '本次终端已临时使用黑底白字。' >&2
    JOBS_TERMINAL_STYLE_TTY=$jobs_style_tty
    JOBS_TERMINAL_STYLE_OWNER=$$
    export JOBS_TERMINAL_STYLE_TTY JOBS_TERMINAL_STYLE_OWNER
    if "$@"; then
        jobs_style_exit_status=0
    else
        jobs_style_exit_status=$?
    fi
    exit "$jobs_style_exit_status"
}
# 仅监督直接执行的入口；被 source 时不切换配色、不重新执行业务。
jobs_terminal_style_bootstrap() {
    jobs_style_bootstrap_script=$1
    shift
    if [ -n "${ZSH_VERSION:-}" ]; then
        case ${ZSH_EVAL_CONTEXT:-} in
            *:file|*:file:*) return 0 ;;
        esac
    elif [ -n "${BASH_VERSION:-}" ] && [ "${BASH_SOURCE:-$jobs_style_bootstrap_script}" != "$jobs_style_bootstrap_script" ]; then
        return 0
    fi
    if [ "${JOBS_TERMINAL_STYLE_REEXEC:-}" = "$jobs_style_bootstrap_script" ]; then
        unset JOBS_TERMINAL_STYLE_REEXEC
        return 0
    fi
    if [ ! -t 0 ] || [ ! -t 1 ] || [ -z "${TERM:-}" ] ||
       [ "${TERM:-}" = dumb ] || [ "${NO_COLOR+x}" = x ] ||
       [ "${PLAIN_OUTPUT:-0}" = 1 ] || [ "${IS_SOURCETREE_RUNTIME:-0}" = 1 ] ||
       [ -n "${TMUX:-}${STY:-}" ] ||
       env | LC_ALL=C grep -qiE '^(SOURCETREE|SOURCE_TREE)'; then
        return 0
    fi
    # Apple 终端支持 ANSI 文字颜色，跳过可能失答并吞掉按键的调色板查询。
    [ "${TERM_PROGRAM:-}" = Apple_Terminal ] && return 0
    case ${JOBS_TERMINAL_STYLE_OWNER:-} in
        ''|*[!0-9]*) ;;
        *)
            if kill -0 "$JOBS_TERMINAL_STYLE_OWNER" 2>/dev/null &&
               [ "${JOBS_TERMINAL_STYLE_TTY:-}" = "$(tty 2>/dev/null)" ]; then
                return 0
            fi
            ;;
    esac
    JOBS_TERMINAL_STYLE_REEXEC=$jobs_style_bootstrap_script
    export JOBS_TERMINAL_STYLE_REEXEC
    jobs_terminal_style_run /bin/zsh -f "$jobs_style_bootstrap_script" "$@"
    jobs_style_bootstrap_result=$?
    exit "$jobs_style_bootstrap_result"
}
jobs_terminal_style_bootstrap "$0" "$@"
# <<< Jobs terminal style protection v1 <<<

readonly SCRIPT_PATH="${0:A}"
typeset -g PACKAGE='' PAYLOAD=''
readonly EXTENSION_ID='JobsKits.jobs-inline-ask'
typeset -g MODE=interactive LOG_FILE='' CODE='' CODEX='' AVAILABLE='' INSTALLED=''
typeset -g RED='' BLUE='' GREEN='' RESET='' LINK=''

# 提示与日志共用正文，授权及登录输出不写入日志。
message() {
  local color="$1" line="$2"
  if [[ -t 1 && -n "$color" && -z "${NO_COLOR+x}" && "${TERM:-dumb}" != dumb &&
        "${PLAIN_OUTPUT:-0}" != 1 && "${IS_SOURCETREE_RUNTIME:-0}" != 1 ]] &&
      ! /usr/bin/env | LC_ALL=C /usr/bin/grep -iE '^(SOURCETREE|SOURCE_TREE)' >/dev/null; then
    printf '%s%s%s\n' "$color" "$line" $'\033[0m'
  else
    print -r -- "$line"
  fi
  if [[ -n "$LOG_FILE" ]]; then
    print -r -- "$line" >> "$LOG_FILE" || return 1
  fi
}

failed() {
  message $'\033[1;31m' "✖ $1" >&2
  return "${2:-1}"
}

show_script_intro_and_wait() {
  local answer=''
  if [[ -t 1 && -n "$TERM" && "$TERM" != dumb && -z "${NO_COLOR+x}" && "${PLAIN_OUTPUT:-0}" != 1 && "${IS_SOURCETREE_RUNTIME:-0}" != 1 ]]; then
    RED=$'\033[1;31m' BLUE=$'\033[0;34m' GREEN=$'\033[1;32m' LINK=$'\033[32;4m' RESET=$'\033[0m'
  fi
  message "$GREEN" 'Jobs Inline Ask · MacOS 安装器'
  if (( $# > 1 )); then
    failed '每次只能指定一个操作。使用 --help 查看说明。' 64
    return $?
  fi
  case "${1-}" in
    --help|-h)
      message "$GREEN" '双击或无参数运行，回车确认。--check 仅检查，--yes 仅自动安装扩展，--uninstall 确认后卸载。'
      MODE=help
      return 0 ;;
    --check) MODE=check ;;
    --yes) MODE=yes ;;
    --uninstall) MODE=uninstall ;;
    '') [[ $# == 0 ]] || { failed '不能传入空参数。' 64; return $?; } ;;
    *) failed '未知选项。使用 --help 查看说明。' 64; return $? ;;
  esac
  if [[ $MODE == uninstall ]]; then
    message "$GREEN" "1、仅从当前用户的 VS Code 移除 $EXTENSION_ID。保留已写入的注释、账号及 CLI。"
  elif [[ $MODE == check ]]; then
    message "$GREEN" '1、只检查安装包、VS Code、扩展和 CLI 登录状态，不安装、不登录、不写安装日志。'
    return 0
  else
    message "$GREEN" '1、从本地安装或升级 VS Code 扩展。已安装同版或更高版本时保留。'
    message "$GREEN" '2、安装 Codex CLI 和登录需要单独确认。--yes 不执行这两项。'
  fi
  message "$GREEN" "日志目录为 ${TMPDIR:-/tmp}，文件名以 JobsInlineAsk- 开头。Ctrl+C 或输入结束可取消。"
  [[ $MODE == interactive || $MODE == uninstall ]] || return 0
  [[ -t 0 && -t 1 ]] || { failed '当前没有交互终端，已取消。自动化请使用 --check 或 --yes。' 2; return $?; }
  if [[ $MODE == uninstall ]]; then
    message "$RED" "移除 $EXTENSION_ID 请输入全大写 YES 并回车，其他输入取消。"
    IFS= read -r answer && [[ $answer == YES ]] || { message "$BLUE" '已取消卸载。'; return 2; }
  else
    local intro_input
    while true; do
      if [[ -t 0 && -t 2 && -n "${TERM:-}" && "$TERM" != dumb && -z "${NO_COLOR+x}" &&
            "${PLAIN_OUTPUT:-0}" != 1 && "${JOBS_PLAIN_OUTPUT:-0}" != 1 && "${IS_SOURCETREE_RUNTIME:-0}" != 1 ]] &&
         ! /usr/bin/env | LC_ALL=C /usr/bin/grep -iE '^(SOURCETREE|SOURCE_TREE)' >/dev/null; then
        printf '\033[1;31m%s\033[0m' '按回车继续，Ctrl+C 取消。' >&2
      else
        printf '%s' '按回车继续，Ctrl+C 取消。' >&2
      fi
      IFS= read -r intro_input || return 2
      [[ -z "$intro_input" ]] && break
    done
  fi
}

initialize_runtime() {
  setopt NO_NOMATCH PIPE_FAIL
  umask 077
  local tmp="${TMPDIR:-/tmp}"
  if [[ $MODE != check ]]; then
    LOG_FILE=$(/usr/bin/mktemp "${tmp%/}/JobsInlineAsk-XXXXXXXX") || { failed '无法创建临时日志。'; return 1; }
    message "$BLUE" "本次日志  $LOG_FILE"
  fi
  message "$BLUE" "操作  $MODE · $EXTENSION_ID"
  typeset -gU path
  path+=('/opt/homebrew/bin' '/usr/local/bin' "$HOME/.local/bin" "$HOME/.npm-global/bin" /usr/bin /bin /usr/sbin /sbin)
  [[ -z "$NVM_BIN" || $NVM_BIN != /* ]] || path+=("$NVM_BIN")
  path+=("$HOME/.volta/bin")
  local prefix="${npm_config_prefix:-$NPM_CONFIG_PREFIX}"
  [[ $prefix != /* ]] || path+=("$prefix/bin")
  export PATH
  trap 'exit 130' INT
  trap 'exit 143' TERM
}

# 含中文的安装包路径必须作为单独参数传入，避免把文件名解释成命令。
verify_payload() {
  local expected actual manifest_text name publisher internal
  message "$RED" '检查本地安装包'
  message "$BLUE" "来源  $SCRIPT_PATH"
  local release_json encoded declared
    # BEGIN JobsInlineAsk VSIX
    release_json='{"id":"JobsKits.jobs-inline-ask","version":"1.0.1","sha256":"198d7770077f8b394bdf32e38d6de3c8cbe35b407b1c66591ef6584f00f9212b"}'
    encoded='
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
'
    # END JobsInlineAsk VSIX
  AVAILABLE=$(/usr/bin/plutil -extract version raw -o - - <<< "$release_json" 2>/dev/null)
  expected=$(/usr/bin/plutil -extract sha256 raw -o - - <<< "$release_json" 2>/dev/null)
  declared=$(/usr/bin/plutil -extract id raw -o - - <<< "$release_json" 2>/dev/null)
  if [[ "$declared" != "$EXTENSION_ID" || ! "$AVAILABLE" =~ '^[0-9]+\.[0-9]+\.[0-9]+$' || ! "$expected" =~ '^[a-f0-9]{64}$' ]]; then
    failed '版本清单格式或扩展标识错误。'
    return 1
  fi
  PAYLOAD=$(/usr/bin/mktemp -d "${TMPDIR:-/tmp}/JobsInlineAsk-VSIX.XXXXXXXX") ||
    { failed '无法创建安装临时目录。'; return 1; }
  PACKAGE="$PAYLOAD/JobsInlineAsk.vsix"
  /usr/bin/base64 -D > "$PACKAGE" <<< "$encoded" || { failed '无法解码 VSIX。'; return 1; }
  actual=$(/usr/bin/shasum -a 256 < "$PACKAGE") || { failed '无法读取 VSIX。'; return 1; }
  [[ ${actual%% *} == "$expected" ]] || { failed 'SHA-256 不一致，已阻止安装。'; return 1; }
  manifest_text=$(/usr/bin/unzip -p "$PACKAGE" extension/package.json 2>/dev/null) || { failed '无法读取扩展包中的清单。'; return 1; }
  name=$(/usr/bin/plutil -extract name raw -o - - <<< "$manifest_text")
  publisher=$(/usr/bin/plutil -extract publisher raw -o - - <<< "$manifest_text")
  internal=$(/usr/bin/plutil -extract version raw -o - - <<< "$manifest_text")
  if [[ "$publisher.$name" != "$EXTENSION_ID" || "$internal" != "$AVAILABLE" ]]; then
    failed '包内扩展标识或版本与交付清单不符。'
    return 1
  fi
  message "$GREEN" "✓ $EXTENSION_ID@$AVAILABLE · SHA-256 校验通过"
}

find_editor() {
  local candidate result version
  local -aU candidates
  candidates=("$(whence -p code)" "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
    "$HOME/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code")
  for candidate in "${candidates[@]}"; do
    [[ $candidate == /* && -f "$candidate" && -x "$candidate" ]] || continue
    result=$("$candidate" --version 2>/dev/null) || continue
    version="${${result%%$'\n'*}%$'\r'}"
    [[ "$version" =~ '^[0-9]+\.[0-9]+\.[0-9]+$' ]] || continue
    if ! is-at-least 1.96.0 "$version"; then
      message "$BLUE" "⚠ VS Code $version 过旧，继续检查其他安装位置。"
      continue
    fi
    CODE="$candidate"
    message "$BLUE" "目标  当前用户的 VS Code $version · $CODE"
    return 0
  done
  message "$LINK" 'https://code.visualstudio.com/download'
  failed '未找到可用的 VS Code 1.96.0 或更高版本。请先安装或升级到稳定版。'
}

read_installed() {
  local listing item rc
  INSTALLED=''
  listing=$("$CODE" --list-extensions --show-versions 2>/dev/null)
  rc=$?
  (( rc == 0 )) || { failed "读取扩展列表失败，退出码 $rc。" "$rc"; return $?; }
  for item in "${(@f)listing}"; do
    item="${item%$'\r'}"
    if [[ ${item:l} == "${EXTENSION_ID:l}@"* ]]; then
      INSTALLED="${item#*@}"
      [[ "$INSTALLED" =~ '^[0-9]+\.[0-9]+\.[0-9]+$' ]] || { failed '已安装版本格式异常，保留现状。'; return 1; }
      break
    fi
  done
}

install_extension() {
  local rc
  if [[ -n "$INSTALLED" ]] && is-at-least "$AVAILABLE" "$INSTALLED"; then
    message "$GREEN" "✓ 已安装 $INSTALLED，保留当前版本。"
    return 0
  fi
  if [[ $MODE == check ]]; then
    message "$BLUE" "⚠ 扩展版本为 ${INSTALLED:-未安装}，需要 $AVAILABLE。"
    return 4
  fi
  message "$RED" "安装 Jobs Inline Ask · ${INSTALLED:-未安装} → $AVAILABLE"
  "$CODE" --install-extension "$PACKAGE"
  rc=$?
  (( rc == 0 )) || { failed "VS Code 安装失败，退出码 $rc。" "$rc"; return $?; }
  read_installed || return $?
  [[ "$INSTALLED" == "$AVAILABLE" ]] || { failed 'VS Code 未回报目标版本，请检查当前用户配置。'; return 1; }
  message "$GREEN" "✓ 已核对安装结果  $EXTENSION_ID@$INSTALLED"
}

remove_extension() {
  local rc
  if [[ -z "$INSTALLED" ]]; then
    message "$GREEN" '✓ 当前未安装此扩展。'
    return 0
  fi
  message "$RED" "仅移除 $EXTENSION_ID@$INSTALLED"
  "$CODE" --uninstall-extension "$EXTENSION_ID"
  rc=$?
  (( rc == 0 )) || { failed "卸载失败，退出码 $rc。" "$rc"; return $?; }
  read_installed || return $?
  [[ -z "$INSTALLED" ]] || { failed '扩展仍存在，请检查 VS Code 配置。'; return 1; }
  message "$GREEN" '✓ 已确认此扩展不在列表中。'
}

find_codex() {
  local arch candidate
  local -aU candidates
  arch=$(/usr/bin/uname -m)
  [[ $arch != arm64 ]] || arch=aarch64
  candidates=("$(whence -p codex)" "$HOME"/.vscode/extensions/openai.chatgpt-*/bin/macos-"$arch"/codex(Nom))
  for candidate in "${candidates[@]}"; do
    [[ $candidate == /* && -f "$candidate" && -x "$candidate" ]] || continue
    CODEX="$candidate"
    return 0
  done
  return 1
}

confirm_extra() {
  local reply=''
  [[ $MODE == interactive && -t 0 && -t 1 ]] || return 1
  message "$RED" "$1 回车同意，输入其他内容后回车跳过。"
  IFS= read -r reply && [[ -z "$reply" ]]
}

# 仅解析公网出口地区，不输出或保存 IP。
jobs_download_region() {
  local trace code=0
  JOBS_ROUTE_REGION="${JOBS_DOWNLOAD_REGION:-}"
  if [ -z "$JOBS_ROUTE_REGION" ]; then
    trace="$(curl -q -fsS --proto '=https' --connect-timeout 2 --max-time 3 --max-filesize 4096 \
      https://www.cloudflare.com/cdn-cgi/trace 2>/dev/null)" || code=$?
    [ "$code" -lt 128 ] || return "$code"
    if [ "$code" -eq 0 ]; then
      JOBS_ROUTE_REGION="$(printf '%s\n' "$trace" | LC_ALL=C awk '/^loc=/{n++; if ($0 ~ /^loc=[A-Z][A-Z]$/) c=substr($0,5)} END{if (n==1) print c}')"
    fi
  fi
  case "$JOBS_ROUTE_REGION" in
    CN|cn) JOBS_ROUTE_REGION=CN ;;
    XX|T1|'') JOBS_ROUTE_REGION=unknown ;;
    [A-Z][A-Z]|overseas|OVERSEAS) JOBS_ROUTE_REGION=overseas ;;
    *) JOBS_ROUTE_REGION=unknown ;;
  esac
}
# 只查询公网出口地区。包索引做小流量传输探测，失败不重放安装命令。
jobs_package_source() {
  local official="$1" mirror="$2" probe="$3" region
  local origin rate best=0 code
  JOBS_PACKAGE_SOURCE=''
  command -v curl >/dev/null 2>&1 || return 0
  jobs_download_region || return $?
  region="$JOBS_ROUTE_REGION"
  case "$region" in CN) set -- "$mirror" "$official" ;; *) set -- "$official" ;; esac
  for origin in "$@"; do
    code=0
    rate="$( { curl -q -fsSL --proto '=https' --proto-redir '=https' --connect-timeout 2 --max-time 4 \
      --max-filesize 1048576 --speed-limit 32768 --speed-time 3 \
      --write-out '\n%{http_code} %{size_download} %{speed_download} %{time_starttransfer}\n' \
      "$origin/$probe" 2>/dev/null || printf '\nFAILED %s\n' "$?"; } | LC_ALL=C awk '
        /"name"[[:space:]]*:/ || /<a [^>]*href=.*(whl|tar\.gz)/ || /^v[0-9]+\.[0-9]+\.[0-9]+/ {valid=1}
        END{if ($1=="FAILED") exit $2; if (valid && $1==200 && $2>0 && $3>0) print int(($2<16384 && $4<1) ? 65536 : $3)}')" || code=$?
    [ "$code" -lt 128 ] || return "$code"
    [ "$code" -eq 0 ] || continue
    case "$rate" in ''|*[!0-9]*) continue ;; esac
    if [ "$rate" -gt "$best" ]; then best="$rate"; JOBS_PACKAGE_SOURCE="$origin"; fi
    if [ "$rate" -ge 32768 ]; then break; fi
  done
  if [ -n "$JOBS_PACKAGE_SOURCE" ] && [ -t 2 ] && [ -z "${NO_COLOR+x}" ] && [ "${TERM:-dumb}" != dumb ] &&
     [ "${PLAIN_OUTPUT:-0}" != 1 ] && [ "${IS_SOURCETREE_RUNTIME:-0}" != 1 ] &&
     ! env | LC_ALL=C grep -iE '^(SOURCETREE|SOURCE_TREE)' >/dev/null; then
    printf '下载出口 %s · \033[34;4m%s\033[0m\n' "$region" "$JOBS_PACKAGE_SOURCE" >&2
  else
    printf '下载出口 %s · %s\n' "$region" "${JOBS_PACKAGE_SOURCE:-未取得有效样本，沿用原配置}" >&2
  fi
}
# 显式源、认证和离线设置留给包管理器处理。当前进程只传递已验证的公开源。
jobs_npm_source() {
  local package="$1" npm_cli="${2:-npm}" settings
  JOBS_PACKAGE_SOURCE=''
  [ -z "${npm_config_registry+x}${NPM_CONFIG_REGISTRY+x}${YARN_NPM_REGISTRY_SERVER+x}${COREPACK_NPM_REGISTRY+x}${NPM_TOKEN+x}${NODE_AUTH_TOKEN+x}" ] || return 0
  [ ! -f .yarnrc.yml ] && [ ! -f .yarnrc ] || return 0
  settings="$("$npm_cli" config list 2>/dev/null)" || return 0
  if printf '%s\n' "$settings" | LC_ALL=C grep -Ei '^[^;]*(registry|_auth|token|offline|proxy)[[:space:]]*=' >/dev/null; then return 0; fi
  jobs_package_source https://registry.npmjs.org https://registry.npmmirror.com "$package/latest"
}
jobs_npm_run() (
  local package="$1" npm_cli="${2:-npm}"
  shift
  case "$npm_cli" in sudo|*pnpm|*corepack|*npx) npm_cli=npm ;; esac
  jobs_npm_source "$package" "$npm_cli" || return $?
  if [ -n "$JOBS_PACKAGE_SOURCE" ]; then
    if [ "$1" = sudo ]; then "$@" --registry="$JOBS_PACKAGE_SOURCE/"; return $?; fi
    export npm_config_registry="$JOBS_PACKAGE_SOURCE/"
    case "$1" in *corepack) export COREPACK_NPM_REGISTRY="$JOBS_PACKAGE_SOURCE" ;; esac
  fi
  "$@"
)

check_codex() {
  local npm_tool prefix registry help version
  message "$RED" '检查 Codex CLI 与登录'
  if ! find_codex; then
    npm_tool=$(whence -p npm)
    if [[ $MODE == interactive && $npm_tool == /* && -x "$npm_tool" ]]; then
      prefix=$("$npm_tool" prefix -g 2>/dev/null) || prefix=''
      registry=$("$npm_tool" config get registry 2>/dev/null) || registry=''
      if [[ $prefix == /* && -n "$registry" ]]; then
        message "$BLUE" "来源  npm · @openai/codex  →  $prefix"
        [[ $registry == https://registry.npmjs.org/ ]] && message "$LINK" "$registry"
        if confirm_extra '缺少 Codex，是否通过当前 npm 源全局安装 @openai/codex？'; then
          jobs_npm_run @openai%2fcodex "$npm_tool" install -g @openai/codex || { failed '扩展已安装，CLI 安装失败。请检查 npm 源和目录权限。' 3; return $?; }
          path+=("$prefix/bin")
          rehash
          find_codex || true
        fi
      fi
    fi
    if [[ -z "$CODEX" ]]; then
      message "$LINK" 'https://developers.openai.com/codex/cli/'
      failed '扩展已就绪，尚未发现 Codex CLI。请安装 CLI 后再运行。' 3
      return $?
    fi
  fi
  version=$("$CODEX" --version 2>/dev/null) || version=''
  help=$("$CODEX" exec --help 2>/dev/null) || help=''
  if [[ -z "$version" || $help != *--ignore-user-config* || $help != *--ephemeral* ]]; then
    failed "扩展已就绪，CLI 版本不兼容。请检查或升级 $CODEX" 3
    return $?
  fi
  message "$BLUE" "$version · $CODEX"
  if ! "$CODEX" login status >/dev/null 2>&1; then
    if confirm_extra 'Codex 未登录。现在打开官方登录流程吗？'; then
      "$CODEX" login || { failed '登录未完成。重新运行安装器可继续。' 3; return $?; }
      "$CODEX" login status >/dev/null 2>&1 || { failed '未能核对登录状态。' 3; return $?; }
    else
      failed '扩展已就绪，完成 codex login 后才能请求解释。' 3
      return $?
    fi
  fi
  message "$GREEN" '✓ Codex CLI 登录检查通过，未向模型发送代码。'
}

main() {
  show_script_intro_and_wait "$@" || return $?
  [[ $MODE != help ]] || return 0
  initialize_runtime || return $?
  autoload -Uz is-at-least
  if [[ $MODE == uninstall ]]; then
    find_editor && read_installed && remove_extension
    return $?
  fi
  verify_payload && find_editor && read_installed && install_extension && check_codex || return $?
  message "$GREEN" '✓ 已就绪。在本地代码行尾输入 // ？？ 或 // AdaptiveTheme??，等待灰字出现后按 Tab 接受。'
}

# zsh 在函数返回时执行函数内的 EXIT 陷阱，清理必须覆盖完整安装过程。
trap 'if [[ -n "$PAYLOAD" ]]; then /bin/rm -f -- "$PACKAGE"; /bin/rmdir -- "$PAYLOAD"; fi' EXIT
main "$@"
