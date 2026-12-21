---
title: "把 markdown 文档 repo 喂给 agent 做 support bot（调研草稿）"
date: 2026-12-17
updated: 2026-12-17
summary: "让 Claude Code、Copilot、ChatGPT 读团队 md 指南的做法：agentic search、索引文件、skill、搜索 MCP 与 RAG 的取舍"
tags: [ai]
status: active
superseded_by: ""
sources: [web, claude-chat]
aliases: []
draft: true
---

TL;DR：几百个 md 不需要 RAG。把文档 repo checkout 进 bot 工作目录，加 `INDEX.md` 和一个 support skill，让 Claude Code 用 Grep / Glob / Read 查原文并附出处；规模大了再加文档搜索 MCP。

> 暂存草稿：2026-12-17 的调研结果，原样放在 inbox，待整理成正式笔记。

## 推荐

几百个 md 文件这个量级不需要 RAG。把文档 repo 直接 checkout 到 bot 的工作目录，加一个索引文件和一个 support skill，让 Claude Code 自己用 Grep / Glob / Read 去找原文并引用出处。文档上千、用词不统一、搜不准的时候，再加一个文档搜索 MCP server。

Anthropic 的 Boris Cherny 讲过 Claude Code 为什么放弃了早期的 RAG 索引、改用 agentic search（模型多轮调用 glob 和 grep）：效果明显更好，索引不会和原文脱节，也不用把内容上传到第三方去建索引；代价是多花一些延迟和 token。[来源](https://officechai.com/ai/claude-researcher-explains-how-agentic-search-performed-better-than-rag-for-code-generation/)

| 做法 | 怎么做 | 什么时候用 |
| --- | --- | --- |
| 直接 checkout + agentic search | 文档 repo 放进工作目录（submodule 或启动时 `git pull`），只开放 Read、Grep、Glob | 默认起点；文档就是事实来源，永远最新 |
| 索引文件 | `docs/INDEX.md`：每个文件一行，写清标题、适用场景、关键词 | 文件多了以后帮模型先定位，少走弯路 |
| CLAUDE.md | 放短小、每次都要的规则：产品名词表、回答格式、不知道就说不知道 | 每个会话都会加载，所以要短 |
| Skill | `.claude/skills/support-answer/SKILL.md`：先查 INDEX，再 grep，读原文，回答附文件链接；长参考资料放 skill 目录下的附属文件 | 平时只占一行描述的上下文，用到时才加载正文 |
| 文档搜索 MCP server | 自写一个 `search_docs` / `get_doc` 工具，背后用全文检索或混合检索 | 文档量大、同义词多、多语言，或要同时搜 Confluence 等别的来源 |
| Embeddings / RAG | 切块、向量化、建索引、定期重建 | 文档到几万段，或要毫秒级响应；否则维护成本不划算 |

Skill 和 CLAUDE.md 的区别：CLAUDE.md 每次都全文加载；skill 平时只加载 `description`，被调用时才加载正文，附属文件按需读。所以长的排错手册、FAQ 适合放 skill。[来源](https://code.claude.com/docs/en/skills.md)

## 给这个 bot 的具体建议

1. 文档先“喂得好”：每个 md 文件开头加一两行摘要和适用版本，标题层级统一，过期内容标出来。这比换检索技术更见效。
2. 回答必须带出处：要求每个结论链接到 repo 里的文件和章节，找不到就说找不到，并给出转人工的话术。
3. 工具只给只读：bot 只需要读文档，不需要写文件或跑命令。
4. 先做一个小评测集：挑 30 到 50 个历史 ticket 和人工答案，每次改 prompt、改索引都跑一遍，看命中率。

## 不用 Claude Code 的话

- **GitHub Copilot：** 用 Copilot Spaces。可以直接把 repo、文件、issue、PR 和自由文本加进去，GitHub 上的来源会自动更新；组织拥有的 Space 可以给组织成员设 viewer / editor / admin 权限；IDE 里通过 GitHub MCP server 使用 Space 的上下文。有 Copilot 许可就能建，用量算 Copilot Chat 请求。[来源](https://docs.github.com/en/copilot/concepts/spaces)
- **ChatGPT：** GitHub connector 是实时去 GitHub 搜，不建索引、只读，管理员在 GitHub 侧控制它能看到哪些 repo。[来源](https://help.openai.com/en/articles/11145903/) Custom GPT 的 knowledge 最多 20 个文件、每个 512 MB，需要手动上传，不会跟着 repo 自动同步。[来源](https://help-lb.openai.com/en/articles/8843948-knowledge-in-gpts)
- 这两个都适合“组里的人自己来问”，不适合做无人值守的自动回复 bot；做 bot 还是 Claude Code（headless）或 Agent SDK 更顺手，见第三部分。

## 参考资料

- [Claude Code：Skills](https://code.claude.com/docs/en/skills.md)
- [GitHub：Copilot Spaces](https://docs.github.com/en/copilot/concepts/spaces)
- [OpenAI：GitHub connector](https://help.openai.com/en/articles/11145903/)
- [OpenAI：Knowledge in GPTs](https://help-lb.openai.com/en/articles/8843948-knowledge-in-gpts)
- [OfficeChai：Boris Cherny 谈 agentic search 与 RAG](https://officechai.com/ai/claude-researcher-explains-how-agentic-search-performed-better-than-rag-for-code-generation/)（二手媒体转述，不是 Anthropic 官方文档）
