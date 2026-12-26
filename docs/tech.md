# 技术约定
工具各自独立安装与版本管理。jnu-mail 使用 Python 3.10+ 标准库和 Kimi WebBridge 本机 HTTP 契约，复用用户 Edge 会话。
结构化输出仅 `{ok,data}` 或 `{ok:false,error:{code,message}}`，错误非零退出。不回显服务错误全文、凭据或登录页 HTML。私有结果须显式写入仓库外路径。
更新复用 cg 的发行包 SHA-256、文件白名单和缓存分发模式。jnu-mail 使用独立 tag mail-vX.Y.Z。每天首次在后台检测，下载验真后暂存到用户缓存，下次命令采用该完整版本；失败继续旧版。不存在桌面客户端，无需客户端安装器或应用重启。版本目标每次网络检查重新读取，不能拿旧缓存冒充查新成功。
公开发布前检查 Git diff、白名单 ZIP 及秘密扫描。真实验收仅保留脱敏结论，原始邮件与截图不进入仓库。

## CG 作业检查

Python 3.10+ 运行 `python -m unittest discover -s tools/lyzbcy-cg/tests`，Node.js 20+ 运行 `node --test tests/cg.test.cjs`。测试使用合成页面和文件，覆盖唯一匹配、无匹配、多学期冲突、跨课菜单与同名下载件。变更课程筛选时确保筛选在切课请求之前生效。发行名为 cg-vX.Y.Z，lyzbcy-cg.zip 仅包含 scripts/update.py 中 FILES 列出的文件，顶层目录为 lyzbcy-cg。

## ejiangnan-leave

独立复制工具目录即可安装，随仓库源码分发。运行时使用浏览器，JavaScript 助手只操作指定学校表单，不保存用户数据。维护时在仓库根目录用 Node.js 20+ 执行 `node --test tests/ejiangnan-leave.test.cjs`。测试只使用合成页面。调整控件时，同时更新操作说明与测试。表单变更后先人工核对字段，不能用真实提交做回归测试。

## QQ 网页邮箱和期末评教

两项工具随仓库源码独立分发。助手为浏览器函数表达式，不存储会话，不需要第三方包。参照一键投递的 QQ 列表和详情视图，单独实现通用关键词查信，支持开放的 Shadow DOM。评教助手仅收集、比对和单项选择，不自动保存或提交。用 Node.js 20+ 从仓库根执行 `node --test tests/*.test.cjs`。只用合成数据做回归，真实提交须有本人授权。
