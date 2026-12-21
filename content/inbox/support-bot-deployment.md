---
title: "Support bot 部署：Jira 自动回复与 Teams、网页、Confluence 入口（调研草稿）"
date: 2026-12-17
updated: 2026-12-17
summary: "基于 Claude Code 的 support bot 部署在哪：Jira Automation 触发 GitHub Actions、Jira webhook、Teams bot、GitHub @claude、网页聊天与 Confluence 嵌入"
tags: [ai]
status: active
superseded_by: ""
sources: [web, claude-chat]
aliases: []
draft: true
---

TL;DR：Jira 自动回复先用 Jira Automation 触发 GitHub `repository_dispatch`，在 Actions 里跑 headless Claude Code，只写内部草稿；要 Teams、网页、Confluence 对话时，再做一个 Agent SDK 常驻服务当共用核心，各入口只做转接。

> 暂存草稿：2026-12-17 的调研结果，原样放在 inbox，待整理成正式笔记。

## 推荐

把 bot 拆成“一个核心 + 多个入口”。核心是同一套 prompt、skill、docs checkout 和只读工具；入口按场景加。Jira 自动回复先用 **Jira Automation → GitHub `repository_dispatch` → GitHub Actions 跑 `claude -p --bare`**，事件驱动、不用自己维护服务器。等需要多轮对话（Teams、网页）时，再起一个常驻的 **Agent SDK 小服务**，Jira、Teams、网页都接到它上面。定时 cron 轮询只当兜底。

## 3.1 Jira ticket 自动回复：三种做法对比

| 做法 | 怎么触发 | 优点 | 缺点 / 注意 |
| --- | --- | --- | --- |
| A. 定时 GitHub workflow（cron） | `on: schedule`，每 N 分钟用 Jira API 查新 ticket | 最简单，不用在 Jira 侧配置 | 有延迟；要自己记“哪些处理过”；cron 只从 default branch 跑，public repo 60 天无活动会被自动停用 |
| **B. Jira Automation → `repository_dispatch` → GitHub Actions（推荐起步）** | Jira 规则：issue created / comment added + 条件，动作 Send web request 调 GitHub API | 事件驱动、近实时；runner、secret、日志都在 GitHub；不用维护服务器 | 每次冷启动 checkout + 安装；Jira 规则里要存一个 GitHub token（能改规则的人都能看到，需最小权限）；Actions 分钟数计费 |
| C. Jira webhook → 自己的常驻服务（Agent SDK） | Jira 管理后台或 REST 注册 webhook，可用 JQL 过滤 | 最快；能保留会话上下文；同一服务还能接 Teams 和网页 | 要自己部署、鉴权、扩容；要处理重试和重复投递 |

**做法 B 的流程：**

1. 在 Jira（support 项目）建 Automation rule：trigger 选 issue created（或 comment added），加条件过滤 issue type / label，并排除 bot 自己的 comment，避免循环。
2. 动作选 **Send web request**：`POST https://api.github.com/repos/<org>/<bot-repo>/dispatches`，header 带 `Authorization: Bearer <token>` 和 `Accept: application/vnd.github+json`，body 例如 `{"event_type":"jira-ticket","client_payload":{"issue":"{{issue.key}}"}}`。`client_payload` 最多 10 个顶层字段且有总大小上限，所以只传 issue key，内容让 workflow 自己去 Jira 读。
3. bot repo 里的 workflow：`on: repository_dispatch: types: [jira-ticket]`（只认 default branch 上的 workflow 文件）。步骤：checkout bot repo 和 docs repo → 用 Jira API 读 ticket → `claude -p --bare --allowedTools "Read,Grep,Glob" --max-turns ... --output-format json --json-schema ...` 产出结构化答案（回答正文、引用的文档、置信度）→ 由 workflow 自己的脚本（不是 Claude）调用 Jira API 写回。
4. 也可以直接用 `anthropics/claude-code-action@v1` 的 automation 模式（给 `prompt` 输入就会跑）。它基于 Agent SDK，支持 `plugins`、`claude_args`，以及用 OIDC 登录 Bedrock / Vertex / Foundry。

**写回策略（重要）：** 先让 bot 写 **internal comment / 草稿 + label（如 `bot-suggested`）**，由值班同事确认后再对外回复。跑一段时间、用评测集确认准确率后，再考虑对某些类别直接回复。“写回 Jira”这一步由 workflow 脚本做，Claude 只输出 JSON。这样即使 ticket 内容里有 prompt injection，也拿不到写权限。

**做法 C 的要点（Jira Cloud webhook 官方文档）：** 事件有 `jira:issue_created`、`comment_created` 等，可用 JQL 过滤；可设置 secret，Jira 会带 `X-Hub-Signature`（HMAC）头供校验；失败会重试最多 5 次，可能重复，用 `X-Atlassian-Webhook-Identifier` 去重；要求 HTTPS；通过 REST 注册的 webhook 30 天后过期，需要刷新。服务应先快速返回 200，再异步处理。

## 3.2 Teams 里可以 @mention、可以聊天的 bot

- **SDK：** 微软现在推荐 **Teams SDK**（原 Teams AI library，v1 已弃用），支持 TypeScript、C#、Python，自带 @mention、threaded reply、Adaptive Card、SSO 和 token 管理。想同时上 Teams、Microsoft 365 Copilot 和其他渠道，可以用 **Microsoft 365 Agents SDK**。官方把这类“自带 orchestration 和模型”的 bot 叫 custom engine agent。
- **架构：** Teams bot 只是转接层：收到消息 → 调你的 Agent SDK 核心服务（一个 Teams conversation 对应一个 session，支持多轮）→ 把答案和引用链接发回 Teams。
- **需要的东西：** 公网可达的 HTTPS endpoint；Azure Bot 注册 + Microsoft Entra app（具体步骤见 Teams 平台文档的 agent 注册页）；把 Teams app 发布到你们组织（需要 Teams 管理员批准）。本地开发可以用 dev tunnel。
- **低代码替代：** Copilot Studio 完全托管，但用的是它自己的 orchestrator 和模型，不能直接复用 Claude Code 的 skill 和工具，不太符合“用 Claude Code 做 harness”的目标。
- **在大公司要先问的：** 能不能在租户里注册 bot；能不能把 Teams 消息发给外部模型 API，还是必须走公司已批准的 Bedrock / Vertex / Foundry。这两点通常卡在审批，不在技术。

## 3.3 GitHub repo 里对话

最省事的入口：在 docs repo（或专门的 support repo）装 Claude GitHub App + `claude-code-action@v1`，用户在 issue 里写 `@claude 怎么配置 X？`，interactive 模式会回答。默认只有对 repo 有 write 权限的人能触发（`allowed_non_write_users` 可放宽，但要小心）；工具只给只读。适合工程师用户，不适合非技术用户。

## 3.4 像 ChatGPT 一样的网页聊天

- **自己部署：** 前端一个简单聊天页（流式输出），后端是 Agent SDK 服务。Anthropic 的 hosting 文档给了几种模式：常驻 long-running session（适合聊天 bot）、按任务的 ephemeral container、以及用 `SessionStore` 存会话、空闲时缩容的 hybrid 模式。官方建议：鉴权放在前面的 gateway（接公司 SSO），agent 只接收已鉴权的请求；出站流量走 egress proxy；多用户共享容器时用 `settingSources: []`、独立 `cwd` 和 `CLAUDE_CONFIG_DIR` 隔离；用 `maxTurns` 限制每次运行。资源参考值：每个 agent 约 1 GiB RAM、1 CPU 起。
- **托管选项：** Claude **Managed Agents**（beta）由 Anthropic 托管 agent loop 和沙箱，可以挂 MCP server 和 skill，支持定时运行。缺点是会话数据存在服务端，且不适用 Zero Data Retention（自托管沙箱除外），公司数据要先过合规。
- 这个网页服务就是 3.1 做法 C 和 3.2 Teams bot 共用的“核心”：做一次，三处复用。

## 3.5 嵌进 Confluence

- Confluence Cloud 有原生 **iFrame macro**，可以把上面的网页聊天嵌进页面。限制：目标站点如果设置了 `X-Frame-Options` 会显示空白，要用 https。嵌入后 SSO 登录在 iframe 里是否正常，取决于你们的 SSO 和浏览器 cookie 策略，我没能确认，建议先试。
- 更简单可靠的做法：在 Confluence 首页放一个“问 support bot”的链接，跳到网页版。
- 原生做法是写 Forge app 或 Rovo agent，但这次没查到足够的一手资料，不确定能否接外部 Claude 服务，见下节“未能确认”。

## 3.6 推荐的演进路线

1. **第 1 步：** 本地跑通 + 评测集（30–50 张历史 ticket）。
2. **第 2 步：** Jira Automation → `repository_dispatch` → Actions，只写 internal comment / 草稿。
3. **第 3 步：** 在 docs repo 开 `@claude`，给工程师用。
4. **第 4 步：** 需要多轮对话时，起 Agent SDK 核心服务（网页 + SSO），Confluence 用链接或 iFrame 接入。
5. **第 5 步：** 拿到 IT 批准后接 Teams bot；Jira 也可以改成 webhook 直连这个服务。

**贯穿始终：** 只读工具、不给 Bash；`--max-turns` / `--max-budget-usd` 控成本；开 OpenTelemetry 看工具调用；API key 放 secret manager，或用 OIDC 走 Bedrock / Vertex；ticket 内容当作不可信输入。

## 参考资料

- [Claude Code：GitHub Actions](https://code.claude.com/docs/en/github-actions)
- [Claude Code：Headless 模式](https://code.claude.com/docs/en/headless)
- [Agent SDK：Hosting](https://code.claude.com/docs/en/agent-sdk/hosting.md)
- [Claude Managed Agents overview](https://platform.claude.com/docs/en/managed-agents/overview)
- [Atlassian：Jira Cloud webhooks](https://developer.atlassian.com/cloud/jira/platform/webhooks/)
- [Atlassian KB：用 Send web request 调 REST API](https://support.atlassian.com/automation/kb/how-to-extend-automation-for-jira-with-rest-api-calls/)（这页写的是 Data Center）
- [Atlassian：Confluence Cloud iFrame macro](https://support.atlassian.com/ja/confluence-cloud/docs/insert-the-iframe-macro/)（日文版页面）
- [Microsoft Learn：Teams SDK](https://learn.microsoft.com/en-us/microsoftteams/platform/teams-sdk/)
- [Microsoft Learn：Custom engine agents overview](https://learn.microsoft.com/microsoft-365-copilot/extensibility/overview-custom-engine-agent)
- [peter-evans/repository-dispatch README](https://github.com/peter-evans/repository-dispatch/blob/v2.1.0/README.md)（第三方 action，用来确认 `repository_dispatch` 的 payload 限制和 workflow 写法）

## 未能确认、动手前要核实的

- **Jira Send web request 细节：** Atlassian Cloud 官方页这次没读到完整内容，流程里的写法来自 Data Center 的 KB 和社区实践。如果你们是 **Jira Data Center 部署在内网**，要确认它能不能出站访问 `api.github.com`；反过来，GitHub 托管的 runner 也可能连不到内网 Jira，那就需要 self-hosted runner，或改用做法 C。
- **GitHub token 的最小权限：** 用 fine-grained token 调 `repository_dispatch` 具体要哪项权限，我没在 GitHub 官方文档上核对，建 token 前按官方 REST 文档确认。
- **Teams 细节：** “channel 里只有被 @mention 才收到消息”是常见行为，但这次读的页面没写明；Azure Bot 和 Entra app 的注册步骤也没细读，要看 Teams 平台文档的 agent 注册页。
- **Confluence 原生集成：** Forge app、Rovo agent 能否接外部 Claude 服务，没有查到一手资料。iFrame 里的 SSO 是否顺畅也没验证。
- **Managed Agents：** 目前是 beta，价格页没看，功能和数据处理条款可能变化。
- **公司侧：** 你们的 AI 使用政策、是否已有 Bedrock / Vertex 的 Claude 接入、Teams 租户能否注册自定义 bot，这些只能内部问。
