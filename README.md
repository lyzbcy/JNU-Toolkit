# JNU-Toolkit · 江南大学实用工具包

给江南大学同学用的 8 个 AI 技能。按需安装一个，就能在自己的浏览器或本地文件夹里开始使用。

**新工具** · [期末评教](tools/jnu-course-evaluation/SKILL.md) 会先对照本学期课表和合授名单，等你确认再逐门分档。[查 QQ 邮箱](tools/qq-mail-check/SKILL.md) 可以搜索通知和邀请、核对正文与来信身份。

## 选一个工具

| 你想做什么 | 安装目录 | 版本 | 试着对 AI 说 |
| --- | --- | --- | --- |
| 核对课程、完成期末评教 | [jnu-course-evaluation](tools/jnu-course-evaluation/SKILL.md) | 1.0.0 | 先列出本学期待评课程、教师与截止时间，等我确认。 |
| 查个人 QQ 邮箱 | [qq-mail-check](tools/qq-mail-check/SKILL.md) | 1.0.0 | 找本周的项目邀请，核实发信域和下一步，不回信。 |
| e江南请假、销假 | [ejiangnan-leave](tools/ejiangnan-leave/) | 1.0.1 | 对照上课日期查请假审批，只读不建单。 |
| 查 CG 作业和提交状态 | [lyzbcy-cg](tools/lyzbcy-cg/SKILL.md) | 1.1.0 | 只查指定学期的一门课，对照课程通知列出还缺哪些凭据。 |
| 整理校园邮件 | [jnu-mail](tools/jnu-mail/SKILL.md) | 1.0.0 | 查最近的面试通知，整理待办和材料。 |
| 查毕设选题和进度 | [jnu-graduation-check](tools/jnu-graduation-check/SKILL.md) | 1.0.0 | 核对我的课题、导师和下一步截止时间。 |
| 准备毕设材料 | [jnu-graduation-prep](tools/jnu-graduation-prep/SKILL.md) | 1.0.0 | 按今年通知和老师样例核对开题报告。 |
| 人工智能与计算机学院综测填报 | [zongce-fill](tools/zongce-fill/SKILL.md) | 1.2.8 | 根据空白模板和证书整理加分项，先给我核对。 |

## 安装一个技能

使用支持本地 SKILL.md 的 AI 工具。[下载仓库 ZIP](https://github.com/lyzbcy/JNU-Toolkit/archive/refs/heads/main.zip) 并解压，把 tools 下需要的整个文件夹复制到 AI 的技能目录。也可以使用下面的命令。示例目录为 ~/.agents/skills，按你的客户端设置调整路径。

<details>
<summary>macOS / Linux</summary>

```bash
git clone https://github.com/lyzbcy/JNU-Toolkit.git
mkdir -p "$HOME/.agents/skills"
cp -R JNU-Toolkit/tools/ejiangnan-leave "$HOME/.agents/skills/"
```

</details>

<details>
<summary>Windows PowerShell</summary>

```powershell
git clone https://github.com/lyzbcy/JNU-Toolkit.git
New-Item -ItemType Directory -Force -Path "$HOME\.agents\skills"
Copy-Item -Recurse -Path ".\JNU-Toolkit\tools\ejiangnan-leave" -Destination "$HOME\.agents\skills"
```

</details>

重新加载技能或开启新会话。安装其他工具时，替换命令中的 ejiangnan-leave，按对应 SKILL.md 配好依赖。根目录的 [SKILL.md](SKILL.md) 供维护者使用。

## 使用评教与查信技能

两个工具都能单独安装，复用本人 Edge 登录态，支持 Kimi WebBridge。使用上面命令时将目录名换成对应的工具名。所附 JavaScript 供能操作网页的 AI 在指定标签页执行，无需额外 npm 依赖。

- **期末评教** · 从 [e江南](https://e.jiangnan.edu.cn/) 的「AI智鼋教务平台」进入，先查个人课表再查学生评价系统。本人复核后按当期规则和本人反馈分档。下一步可能保存草稿，最终提交可能无法修改。只查状态请说「只查不填」。
- **QQ 邮箱** · 打开 [个人 QQ 邮箱](https://mail.qq.com/) 并核对账号。按关键词扫描列表，选定目标后再读详情，可能变成已读。工具不自动发送或报名。学校邮箱请用 jnu-mail。

## 第一次使用 e江南请假

1. 让 AI 连接你自己的浏览器，例如通过 Kimi WebBridge。需要统一认证时，在学校页面自行扫码或完成验证。
2. 说「明天有课，需要离校请一天事假。先核对资料，填好后等我确认」。提供实际理由、目的地、紧急联系人及电话、辅导员、任课老师、班长和本次沟通截图。其他证明按学校要求准备。
3. 如果上次请假仍待销假，先核对旧单日期并说明是否实际出行。只想销假也可以直接说「帮我销上次的假」。
4. 核对天数、人员和附件后再提交。AI 会重新打开原流水确认进度。**待审核不代表已批准**。只想查进度时请说明「只查不填」，创建草稿和上传附件都会把资料保存到学校系统。

[查看请假与销假用法](tools/ejiangnan-leave/README.md) · [学校办理入口](https://ehall.jiangnan.edu.cn/infoplus/form/XSRCQJ/start)

## 其他工具需要准备什么

- **CG 和邮箱**使用本人 Edge 会话。校园邮箱工具需要 Python 3.10+ 和 Kimi WebBridge。打开邮件可能改变已读状态。
- **毕设核验**只读选题和进度。**毕设准备**需要当年通知、导师样例和自己的研究材料。请本人核实内容、签名并提交。
- **综测填报**需要 Python、openpyxl、当年空白模板及真实佐证。工具根据学院细则算分、校验格式、复查佐证，经本人确认后打包。规则和模板以当年学院通知为准，有争议的分值请班长或辅导员核定。[查看填报指南](guides/综测填报指南.html)

## 隐私和反馈

仅操作本人有权使用的账号和材料。请在仓库外保存个人资料，勿在 Issue、截图或提交中附带姓名、学号、电话、验证码、会话信息或私人单据链接。反馈问题时提供工具版本、所在步骤和脱敏后的错误提示即可。

开发者可查看[文档导航](docs/agent.md)、[技术约定](docs/tech.md)和[更新记录](docs/roadmap.md)。

## 📄 License

MIT © [lyzbcy](https://lyzbcy.github.io/)

## 关于作者

🐟 **捞鱼** —— 一个弱小但有梦想的开发者
个人主页：[lyzbcy.github.io](https://lyzbcy.github.io/)

如果这个工具帮到了你，欢迎点一个 ⭐ star，或在 [Discussions](https://github.com/lyzbcy/JNU-Toolkit/discussions) 留下你的真实评价——这对我很有帮助。

欢迎加入捞鱼 QQ 粉丝群，交流工具使用体验和建议：

[![加入 QQ 群](https://lyzbcy.github.io/laoyu-public-assets/img/qq-group.jpg)](https://lyzbcy.github.io/laoyu-public-assets/img/qq-group.jpg)
