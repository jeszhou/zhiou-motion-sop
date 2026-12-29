#!/bin/sh
cd -P -- "${0%/*}" || exit 1
run_install() {
    if ! command -v node >/dev/null 2>&1; then
        printf '%s\n' '未找到 Node.js 18 或更新版。没有安装。请先自行准备依赖，再重新双击。可直接打开 examples/试跑.html。'
        return 1
    fi
    node -e 'process.exit(Number(process.versions.node.split(".")[0])>=18?0:1)' || {
        printf '%s\n' '请检查 Node.js 版本，至少需要 18。'
        return 1
    }
    node ./setup/install.mjs
}
run_install
result=$?
if [ -t 0 ] && [ "$1" != '--batch' ]; then
    printf '%s' '按回车结束。'
    read -r answer
fi
exit "$result"
