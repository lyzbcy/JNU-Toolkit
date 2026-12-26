# 可选表单助手

读取同目录 `scripts/form.js` 全文作为函数表达式。每次在目标标签的 evaluate 中执行 `(源码)(动作名, 参数对象)` 并等待 Promise。用 JSON 序列化参数，勿拼接用户输入或把参数输出到日志。WebBridge 返回的 data.value 内层 ok 必须为 true。失败先看页面，按控件标签操作。不要在登录页运行。所有表单动作均需 flow 字符串，取当前已核对的流水号。

| 动作 | 除 flow 外的参数及作用 |
| --- | --- |
| travel | traveled 为本人确认的布尔值，只选出行情况 |
| basic | from、to 用 YYYY-MM-DD，contact、phone、reason 为字符串，away、classes 为布尔值，type 为事假或病假 |
| destination | key 依次为 MDDsheng、MDDshi，label 为完整省名或市名 |
| person | key 为 FDYbzr、KCLS_0 起的实际行名后缀或 SQRbz，name 为姓名，id 为本人核对的数字字符串。缺少编号时用界面核对 |
| audit | 同 basic，离校另传 MDDsheng、MDDshi 完整地名。只核对基本字段，人员和附件仍逐项复核 |
| verify | 在新标签核验常见的辅导员待审状态，其他状态查时间线 |

例如在已获本人明确出行答复后，参数结构为 `{"flow":"当前流水号","traveled":true}`。脚本不会点击任何提交按钮。
