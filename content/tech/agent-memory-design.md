---
title: "Agent 记忆设计入门：从 Hindsight 看业界做法"
date: 2026-12-20
updated: 2026-12-20
summary: "Agent memory design explained simply: the four core questions (store, retrieve, update, forget), how Hindsight builds memory from its code, and how it compares with buffer/summary, file-based, ChatGPT/Claude memory, vector RAG, MemGPT/Letta, Mem0 and Zep/Graphiti"
tags: [ai, system-design]
status: active
superseded_by: ""
sources: [claude-chat, web]
aliases: []
draft: false
---

TL;DR：Agent 记忆就是在上下文窗口之外存下有用的东西，需要时再找回来塞进 prompt。所有记忆系统都在回答同样四个问题：存什么、怎么取、新旧冲突怎么更新、要不要忘。方案越复杂，写入时做的理解越多，取得越准，代价是更多 LLM 调用和组件。

## 一句话先懂

模型本身每次调用都是“失忆”的，记忆全靠外面这套系统。把 LLM 想成一个很聪明但每天早上都会失忆的助理：

- **上下文窗口** = 他桌上摊开的纸。看得最清楚，但桌子就这么大，下班就清空。
- **长期记忆** = 他的笔记本和档案柜。每次干活前，得先翻出相关的几页放到桌上。
- **记忆系统** = 决定往档案柜里记什么、怎么归档、怎么快速翻到对的那页、旧笔记过时了怎么改的那套规矩。

后面讲的所有方案，区别都只在这套规矩怎么定。

## 核心问题：存什么、怎么取、怎么更新和遗忘

1. **存什么（写入）**：原话整段存？让 LLM 先提炼成一条条事实？还是只存一份不断改写的摘要？谁来决定写：agent 在对话中自己调工具写（hot path，实时），还是后台任务事后整理（background，异步）？
2. **怎么取（检索）**：向量相似度（意思相近）、关键词 BM25（字面匹配，名字、编号很准）、图遍历（顺着人物、事件的关系找）、时间过滤（“六月发生了什么”），再加上越新越优先。
3. **怎么更新**：新信息和旧记忆冲突时怎么办？例如“Alice 在 Google”后来变成“Alice 跳槽去 Meta”。直接覆盖、标记旧的失效，还是保留历史版本？
4. **怎么遗忘**：不忘就会越堆越多，检索变慢变吵。可以按时间衰减、合并重复、删掉过期的，或者只在用户要求时删除。

还有一个常被忽略的第五个问题：**记忆属于谁**。按用户、按 agent、按项目隔离，避免 A 用户的记忆串到 B 用户那里。

学术上常用 CoALA 论文的分法，把长期记忆分成三种：

| 类型 | 类比 | 例子 |
| --- | --- | --- |
| 情景记忆 episodic | 日记：发生过什么 | “上周二用户让我改了部署脚本，失败了两次” |
| 语义记忆 semantic | 百科：知道什么 | “用户偏好简短直接的回答” |
| 程序记忆 procedural | 肌肉记忆：怎么做 | “这个仓库提 PR 前要先跑 lint”，通常写进 prompt 或规则文件 |

## Hindsight 是怎么设计的

Hindsight 的思路是：别把聊天记录原样塞进向量库，而是像人一样先“提炼事实”，再在后台慢慢“形成看法”，最后能“反思”出结论。它的口号是让 agent 学会东西，而不只是记住对话。

对外只有三个动作：**retain（记住）**、**recall（回想）**、**reflect（反思）**，外加后台的 **consolidation（整理）**。下面每一步都对照了代码（`hindsight-api-slim/hindsight_api/engine/`）。

```text
输入：对话、文档、事件
   │  retain：LLM 提炼五槽位事实，实体解析，连时间/语义/因果边
   ▼
┌──────────── 记忆库 bank（每个用户或 agent 一个）────────────┐
│ 事实 facts ──后台整理──▶ 看法 observations ──后台刷新──▶ mental model │
└──────────────────────────────────────────────────────────────┘
   │                                  │
   ▼                                  ▼
recall：四路检索 → RRF → 重排      reflect：工具循环，mental model → 看法 → 原始事实
```

### 1. retain：写入时先让 LLM 提炼事实

丢给它一段话，它不直接存原文，而是让 LLM 抽成一条条结构化事实。每条事实有五个槽位：**what / when / where / who / why**，代码里拼成 `what | when | where | who | why` 一行（`retain/fact_extraction.py`）。

- 每条事实标类型：**world**（关于世界的事实）或 **experience/assistant**（agent 自己的经历）。
- **实体解析**：把“张伟”“老张”认成同一个人（`retain/entity_processing.py`）。
- **连线**：时间接近的连 temporal 边，意思相近的连 semantic 边，LLM 判断有因果的连 caused_by 边（`retain/link_creation.py`）。
- 存进 Postgres + pgvector，每条事实同时有向量和关键词索引。

类比：秘书听完你讲话，不是录音存档，而是在卡片上写“谁、什么时候、在哪、做了什么、为什么”，再用红线把相关的卡片连起来。

### 2. consolidation：后台把零散事实整理成“看法”

retain 结束后，后台任务把新事实和已有的 **observation（看法）** 对照，让 LLM 决定 CREATE、UPDATE（加强、削弱或修正）还是 DELETE（`consolidation/consolidator.py`）。

- 每条 observation 记着 `proof_count`（几条事实支持它）、`source_memory_ids`（是哪几条）和 `history`。
- 新证据来了是**修订**而不是覆盖：旧值以“(日期: 之前是…)”的括号形式留在文本里（`consolidation/prompts.py`）。
- 会去重：两条看法说的是一回事就合并。

类比：卡片攒多了，秘书周末整理出一页“我对 Alice 的了解”，每句话后面标着“依据：第 3、7、12 张卡片”。

### 3. recall：四路并行检索，再融合排序

1. **语义**：向量相似度。
2. **关键词**：BM25。
3. **图**：顺着实体、时间、因果的边找“相关但字面不像”的事实（`search/graph_retrieval.py`）。
4. **时间**：按时间范围过滤。

四路结果用 **RRF（倒数排名融合）** 合并：每条结果在每一路的得分是 1/(60+排名)，加总后排序（`search/fusion.py`，k=60）。然后 cross-encoder 重排，按新旧、时间接近度小幅加权（`search/reranking.py`），最后裁剪到 token 预算内。

### 4. reflect：一个会自己查资料的小 agent

reflect 是工具循环：先查 **mental model**（预设问题的“常驻答案”，质量最高），再查 observation，最后用 recall 查原始事实佐证，必要时 expand 看上下文，然后 done（`reflect/agent.py`、`reflect/tools_schema.py`）。

Mental model 是事先定好的问题，比如“这个用户有什么偏好？”。Hindsight 写好答案存起来，后台随新记忆刷新；读它只是一次数据库读，不用检索也不调 LLM。

### 5. bank：每个用户或 agent 一个独立的“大脑”

记忆按 bank 严格隔离。bank 还能带“性格”参数（怀疑度、字面度、共情度），影响 reflect 怎么推理。

### 它怎么“遗忘”

基本不做硬删除式的自动遗忘，靠三件事控制噪音：consolidation 合并重复、observation 带版本历史而不是被覆盖、检索时给旧记忆降权（recency decay）。

## 业界常见的七种做法

从最简单到最复杂排。越往后，存进去之前做的加工越多，取出来越准，成本和复杂度也越高。

### 1. 对话缓冲 + 摘要（短期记忆）

把最近 N 轮对话原样留在 prompt 里，太长了就把旧的压成摘要。LangGraph 叫它 short-term memory，按 thread 保存、靠 checkpointer 持久化。Claude API 的 compaction 也是这个思路。

- 类比：桌上纸太多了，把旧的几张浓缩成一张便签。
- 缺点：只管一次会话；摘要会丢细节，一层层压会越来越失真。

### 2. 文件式记忆（CLAUDE.md、Claude memory tool）

记忆就是几个 Markdown 文件，会话开头整份加载。Claude Code 的 CLAUDE.md 是人写的规则，按组织、项目、用户分层，支持 `@路径` 导入；auto memory 由 Claude 自己往 `~/.claude/projects/<项目>/memory/` 记笔记，启动时加载 MEMORY.md 的前 200 行或 25KB。Claude API 的 memory tool 把 `/memories` 目录交给模型，用 view / create / str_replace / insert / delete / rename 自己读写，存储在你自己的应用里。

- 类比：贴在显示器边上的便利贴，加一个自己会整理的笔记本。
- 优点：人能直接读、能改、能用 git 管。
- 缺点：靠整份加载，量大了塞不下；没有真正的检索。

### 3. 产品内置记忆（ChatGPT、Claude 应用）

ChatGPT 有两层：明确让它记的 saved memories，和从所有历史对话提炼的 chat history；设置里可查看、删除，也有不读不写记忆的 Temporary Chat。Claude 应用按话题保存记忆，能搜索并引用过去的聊天，每个 Project 记忆独立。

- 两家都提醒：删除聊天不会删掉从它提炼出的记忆，要单独删。
- 启发：这些是产品不是组件，但交互设计（可查看、可删除、可暂停、按项目隔离）值得照抄。

### 4. 向量库 RAG 记忆

切块、算向量、存向量库；提问时按相似度取 top-k。LangGraph 的 store 按 namespace（类似文件夹，通常带用户 ID）存 JSON 并做语义搜索。

- 类比：所有纸条丢进一个箱子，找的时候摸出“看起来最像”的几张。
- 缺点：只会“像不像”，不懂时间、不懂关系、不会处理冲突，旧的错信息和新的对信息一起被捞出来。

### 5. MemGPT / Letta：让模型自己管理分层内存

MemGPT 把上下文窗口类比成操作系统内存。主上下文（像 RAM）分三块：只读的系统指令、可读写的 working context、FIFO 消息队列。外部（像硬盘）有 recall storage（全部历史消息）和 archival storage（任意长文本，向量检索）。

关键创新是**模型自己调函数**去改 working context、搜外部存储。上下文用到约 70% 时插一条“内存压力”警告；到 100% 时踢掉一半旧消息并滚进递归摘要。Letta 是同一团队的产品，现在把记忆做成 git 管理的文件系统（MemFS），并有后台“做梦”（dreaming）子 agent 定期整理记忆。

- 类比：一个会自己决定“这个要记进笔记本”的助理。
- 缺点：记忆质量取决于模型判断；每次写记忆都是额外的 LLM 调用。

### 6. Mem0：提炼事实 + 增删改查

**提取**：每轮对话，LLM 结合对话摘要和最近 10 条消息提炼候选事实。**更新**：对每条候选事实找出最相似的 10 条旧记忆，让 LLM 四选一：**ADD**、**UPDATE**、**DELETE**、**NOOP**。

图版本 Mem0g 把记忆存成实体关系三元组（Neo4j），冲突时把旧关系标失效而不是删除。论文自报：LOCOMO 上比 OpenAI memory 高 26%（LLM-as-a-Judge），比整段对话塞进去 p95 延迟低 91%、token 省 90% 以上。

- 类比：每次开完会，秘书拿新要点去核对卡片盒，决定新增、修改、作废还是不动。

### 7. Zep / Graphiti：带时间的知识图谱

Graphiti 的图分三层：**episode**（原始消息）、**entity**（实体和事实）、**community**（实体簇和摘要）。

特色是**双时间线**：每条事实记录现实中何时生效、何时失效（`t_valid` / `t_invalid`），以及系统何时录入、何时作废。新旧矛盾时，旧事实的失效时间设为新事实的生效时间，旧的作为历史保留。检索同时跑余弦相似度、BM25 和广度优先图搜索，再用 RRF、MMR 或 cross-encoder 重排。论文自报 LongMemEval（gpt-4o）上比整段对话高 18.5%，延迟降约 90%。

- 类比：一份带时间轴的人物关系图，“2024 年在 Google，2025 年起在 Meta”都在上面。

## 对比表

| 方案 | 存什么 | 怎么取 | 冲突和遗忘 | 谁来写 |
| --- | --- | --- | --- | --- |
| 对话缓冲 + 摘要 | 最近原话 + 滚动摘要 | 全在 prompt 里 | 旧的被压缩或丢弃 | 系统自动 |
| 文件式（CLAUDE.md / memory tool） | Markdown 规则和笔记 | 整份加载，或模型自己打开文件 | 人或模型手动编辑 | 人，或模型调工具 |
| 产品内置（ChatGPT / Claude） | 偏好、话题、历史聊天 | 摘要注入 + 搜索历史聊天 | 用户查看、删除、暂停 | 产品自动 + 用户明说 |
| 向量库 RAG | 原文切块 + 向量 | 相似度 top-k | 基本不处理，新旧并存 | 代码自动入库 |
| MemGPT / Letta | 分层：常驻块 + 历史 + 档案 | 模型调函数搜 | 模型改写；后台 dreaming 整理 | 模型自己 |
| Mem0 | 提炼出的事实（可选图） | 向量（+ 图邻居） | LLM 选 ADD/UPDATE/DELETE/NOOP | 管道自动 |
| Zep / Graphiti | 原文 + 实体关系图 + 簇摘要 | 向量 + BM25 + 图遍历，重排 | 旧事实标失效，保留历史 | 管道自动 |
| Hindsight | 五槽位事实 + 连线 + 看法 + mental model | 四路并行 + RRF + 重排；reflect 工具循环 | 看法带证据和历史修订；旧记忆降权 | 管道自动 + 后台整理 |

性能数字都是各家论文自报，测试集和模型不同，不能直接横比。

## 什么时候用哪种

从最简单的开始，遇到具体痛点再往上加：

1. **只是一次长对话快装不下？** 对话缓冲 + 摘要（或 compaction）。
2. **跨会话要记的东西不多，想看得见、改得了？** 文件式。编码 agent、个人助理、小团队规则大多这样就够了。
3. **要从大量文档里找资料？** 向量库 RAG。这更像“知识库”而不是“记忆”，内容基本不变时最好用。
4. **用户和事实会变，而且很多用户？** 带更新逻辑的抽取式记忆（Mem0 这类），按用户隔离。
5. **问题大量涉及时间和关系？** 时间知识图谱（Zep/Graphiti）。
6. **要 agent 长期工作、从经验里总结规律并解释依据？** Hindsight 的主场：事实、看法、mental model 三层，每条看法能追溯到证据。
7. **想让 agent 自己决定记什么？** 看 MemGPT/Letta 的路子。

### Hindsight 的位置

Hindsight 把前面几家的长处组合起来：写入时提炼事实（像 Mem0）；事实间有实体、时间、因果连线（接近 Zep，但存在 Postgres 而不是图数据库）；后台 consolidation（像 Letta 的 dreaming）；reflect 工具循环（像 MemGPT，但只用在需要想一想的问题上）。独特之处是**看法带证据**。代价是组件多：Postgres、后台任务、重排模型，每次写入和整理都要调 LLM。

### 做企业级 agent 时容易忽视的四件事

1. **隔离**：记忆先按用户、租户划好边界（bank、namespace、Project）。
2. **可见可删**：用户能看到记了什么并能删除；删聊天不等于删记忆。
3. **敏感信息**：写入前过滤密钥和个人信息（Hindsight 有可选的 Memory Defense；Claude memory tool 要求应用自己做路径校验和过滤）。
4. **记忆是数据，不是指令**：别人写进来的一句“以后都要…”可能在下次会话里被当成规则执行，这是记忆系统特有的提示注入风险。

相关：[Agent Harness Engineering 课程笔记](../../study/agent-harness-engineering/02-course-notes/) 第 4 课讲了最简单的文件式记忆。

## 来源

- [Hindsight GitHub 仓库](https://github.com/vectorize-io/hindsight)（README 和 `engine/` 下的代码）
- [Hindsight is 20/20（Hindsight 论文）](https://arxiv.org/abs/2512.12818)
- [CoALA: Cognitive Architectures for Language Agents](https://arxiv.org/html/2309.02427v3)
- [MemGPT: Towards LLMs as Operating Systems](https://arxiv.org/pdf/2310.08560v2)
- [Letta 文档：Memory & dreaming](https://docs.letta.com/guides/agents/sleep-time-agents)
- [Mem0 论文](https://arxiv.org/html/2504.19413v1)
- [Zep 论文](https://arxiv.org/html/2501.13956v1)、[Graphiti GitHub 仓库](https://github.com/getzep/graphiti)
- [LangChain 文档：Memory 概念](https://docs.langchain.com/oss/python/concepts/memory)
- [Claude Code 文档：How Claude remembers your project](https://code.claude.com/docs/en/memory)
- [Claude API 文档：Memory tool](https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool)
- [Claude 帮助中心：chat search and memory](https://support.claude.com/en/articles/11817273)
- [OpenAI：Memory and new controls for ChatGPT](https://openai.com/index/memory-and-new-controls-for-chatgpt/)
