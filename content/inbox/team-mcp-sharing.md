---
title: "团队内共享自写的 MCP server（调研草稿）"
date: 2026-12-17
updated: 2026-12-17
summary: "不发布到公开 marketplace 时，怎么让组员用上自己写的 Claude Code MCP server：私有 plugin marketplace、内部包仓库、remote MCP 的取舍"
tags: [ai]
status: active
superseded_by: ""
sources: [web, claude-chat]
aliases: []
draft: true
---

TL;DR：源码放团队 GitHub repo，打包发到内部 Artifactory，再用一个私有 Claude Code plugin marketplace（也是 git repo）分发；只在需要集中管凭证或共享状态时才部署成 remote HTTP server。

> 暂存草稿：2026-12-17 的调研结果，原样放在 inbox，待整理成正式笔记。

## 推荐

MCP 源码放团队 GitHub repo，打包发到你们自己的 Artifactory（内部 npm 或 PyPI），再用一个私有的 Claude Code plugin marketplace（也是一个 git repo）把“装哪个包、怎么启动、要哪些配置”分发给组员。只有需要集中管凭证或共享状态时，才把它部署成 remote HTTP MCP server。

| 方式 | 组员要做什么 | 适合 | 主要缺点 |
| --- | --- | --- | --- |
| 1. 项目级 `.mcp.json` 提交进 repo | clone repo，首次打开时批准 | 只在某个 repo 里用的工具 | 每个 repo 都要复制配置；离开这个 repo 就没有 |
| 2. 发布到 Artifactory 的 npm / PyPI，用 `npx` / `uvx` 启动 | 一行 `claude mcp add` 或靠 plugin 自动配 | 有版本号、能回滚、走公司已有的包管控 | 要搭发布流水线 |
| 3. 私有 plugin marketplace（推荐的分发层） | `/plugin marketplace add` 加 `/plugin install`，或由 repo / 管理员自动注册 | 一次打包 MCP、skills、hooks，统一升级 | 组员机器要能用 git 拉这个私有 repo |
| 4. Remote HTTP MCP（部署到内部平台） | `claude mcp add --transport http <name> <url>`，OAuth 登录 | 要用服务账号、共享缓存，或也想给 claude.ai / Cowork 用 | 要运维一个服务，还要做鉴权 |
| 5. 管理员下发 managed settings | 什么都不用做 | 全公司或大团队统一推送 | 需要 Claude org Owner 或 MDM 权限 |

## Claude Code 里配置放在哪

- 三种作用域：local（默认，只你自己、只这个项目，存在 `~/.claude.json`）、project（写进项目根目录的 `.mcp.json`，跟着版本控制共享）、user（你所有项目）。命令：`claude mcp add --scope project ...`。[来源](https://code.claude.com/docs/en/mcp)
- `.mcp.json` 支持 `${VAR}` 和 `${VAR:-default}` 环境变量展开，可用在 `command`、`args`、`env`、`url`、`headers` 里，所以 token 只放在各人的环境变量里，不要写进 repo。
- 交互模式下，Claude Code 会先让你批准 `.mcp.json` 里的项目级 server；`claude -p`（headless）和 Agent SDK 里不会弹窗，直接加载。这点对后面做 bot 很重要。
- Remote server 支持 OAuth（`/mcp` 里登录，或 `claude mcp login <name>`），也支持 `headersHelper`：连接时跑一个脚本生成 header，适合公司内部 SSO、Kerberos 或短期 token。

## 推荐做法：私有 plugin marketplace

Plugin 可以把 MCP server、skills、hooks 打成一个包。MCP 写在 plugin 根目录的 `.mcp.json`，路径用 `${CLAUDE_PLUGIN_ROOT}`。[来源](https://code.claude.com/docs/en/plugins/components.md)

1. 建一个团队 repo，例如 `team-claude-plugins`，根目录放 `.claude-plugin/marketplace.json`，列出每个 plugin 的 `name` 和 `source`（repo 内相对路径、另一个 GitHub repo，或 monorepo 子目录 `git-subdir`）。[来源](https://code.claude.com/docs/en/plugin-marketplaces)
2. 每个 plugin 的 `.mcp.json` 里用 `npx -y @your-scope/your-mcp@1.2.0`（包从 Artifactory 的 npm 源拉）或 `node ${CLAUDE_PLUGIN_ROOT}/dist/server.js` 启动。
3. 要 token 的话，在 `plugin.json` 里声明 `userConfig`，字段设 `"sensitive": true`。安装时会弹框，值存进 Claude Code 的凭证存储，不进 `settings.json`。
4. 组员执行 `/plugin marketplace add your-org/team-claude-plugins`，再 `/plugin install your-mcp@team-tools`。这里 `team-tools` 是 `marketplace.json` 里 `name` 字段的值，不是 repo 名。
5. 想让某个 repo 的人自动拿到：在那个 repo 里跑一次 `claude plugin marketplace add your-org/team-claude-plugins --scope project`，把生成的 `.claude/settings.json` 提交进去。组员信任该目录后自动注册。[来源](https://code.claude.com/docs/en/plugins/host-marketplace.md)
6. 升级：改 `plugin.json` 的 `version`。不改 version 的话，组员会一直停在缓存版本上。也可以不写 version，让组员跟着 commit 走。

私有 repo 的访问用的是组员本机已有的 git 凭证（SSH key 或 `gh auth setup-git`），marketplace 文件里没有地方放 token。如果公司用的是 GitHub Enterprise Server 或 GitLab，`add` 命令要给完整 URL。

## 公司层面统一下发（找平台或管理员）

- 管理员在 managed settings 里设 `extraKnownMarketplaces` 加 `enabledPlugins`，所有机器开会话时自动注册并启用；还可以用 `strictKnownMarketplaces` 只允许公司自己的 marketplace。[来源](https://code.claude.com/docs/en/plugins/org.md)
- Team / Enterprise 计划可以在 claude.ai 的组织设置里同步 marketplace，这时不靠组员的 git 凭证。
- 下发途径三选一：claude.ai 后台的 server-managed settings、MDM、或机器上的 `managed-settings.json`。

## 顺带：Copilot 也能用同一份配置

VS Code 里 Copilot 现在也读工作区根目录的 `.mcp.json`，顶层键同样是 `mcpServers`，同样用 `${NAME}` 引用环境变量；旧的 `.vscode/mcp.json`（顶层键 `servers`）已标为 deprecated。[来源](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) 所以一个 stdio MCP 写好后，Claude Code 和 Copilot 都能接。

说明：`npx github:org/repo`、`uvx --from git+https://...` 这类直接从 git 跑的方式是 npm 和 uv 自己的功能，不是 Claude Code 文档里的内容；能用，但没有版本管理，组里人多了建议还是走 Artifactory 的包。

## 参考资料

- [Claude Code：MCP](https://code.claude.com/docs/en/mcp)
- [Claude Code：Plugin components](https://code.claude.com/docs/en/plugins/components.md)
- [Claude Code：Plugin marketplaces](https://code.claude.com/docs/en/plugin-marketplaces)
- [Claude Code：Host a marketplace](https://code.claude.com/docs/en/plugins/host-marketplace.md)
- [Claude Code：Plugins for organizations](https://code.claude.com/docs/en/plugins/org.md)
- [VS Code：MCP configuration reference](https://code.visualstudio.com/docs/agents/reference/mcp-configuration)
