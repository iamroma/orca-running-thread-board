# orca-running-thread-board

> **English quickstart** — `orca-running-thread-board` is an Orca sidebar plugin that shows a live, hierarchical board of Orca bots, sessions, and workers (including nested workers), with agent and model labels. The direct-workspace group stays on top and is split by project / worktree (same-name workspaces show their path), with bots below; every group shows a `Running / Waiting / Needs you` summary. The board is rebuilt from Orca on every refresh, so finished tasks appear even if nobody was watching; finished tasks stay for 7 days while unfinished ones stay until they end. It only reads local Orca data and makes no network requests. Zero npm dependencies; requires Orca >= 1.4.248 (plugin API 1). Install with `orca plugin install iamroma/orca-running-thread-board@v1.1.0` (or without the version for the latest `vX.Y.Z` tag), then approve the trusted-worker plugin. Open it from the right sidebar as `运行线程 · Threads`. It is in English unless your system's first language is Chinese; the `EN` / `中` button at the top right switches, and the choice is remembered. It opens on `All` (an overview status board grouped by Needs you / Running / Waiting / Done, with `1h / 12h / 24h / All` filtering and side-by-side clickable Bot/workspace and session icons); click a tile to drill into a single status, or the selected tile again for the whole tree, and expand groups with the chevrons or the top-right expand-all button. Licensed under MIT.

![把精力留给等你的事：运行线程看板分层显示运行中与等你处理的任务](images/cover.png)

| 谁派生了谁，一层层看清 | 点一下，只看等你的 | 深色浅色，随手切换 |
| --- | --- | --- |
| ![看板按 Bot、会话、Worker 逐层展开，没有 Bot 的会话按项目分组](images/overview.png) | ![选中「等你处理」后，看板只显示等你处理的任务及其上级](images/waiting.png) | ![看板的浅色与深色主题](images/dark.png) |

Orca 侧栏插件「运行线程看板 · Running Thread Board」：实时、分层展示本机正在运行和最近 7 天内结束的 Orca 任务，看清每个任务从哪里发起、又派生了什么。高保真原型见 `docs/prototype.html`。

> 插件 id 为 `running-thread-board`（本机安装后的插件键：`local.running-thread-board`）。Orca 保留了 `orca-` 前缀的插件 id 给官方插件，所以 manifest id 不含该前缀；仓库名保持 `orca-running-thread-board`。

## 安装

要求 Orca `>= 1.4.248`（pluginApi 1），无外部 npm 依赖、无网络请求。

```sh
orca plugin install iamroma/orca-running-thread-board@v1.1.0   # 固定到 v1.1.0 tag 对应的确切提交
orca plugin install iamroma/orca-running-thread-board          # 安装最新 vX.Y.Z tag，同样钉到确切 commit
```

插件以 `execution: "trusted-worker"` 运行独立 Node 进程，安装时会先要求审批：不带审批时命令返回 `approval_required`（exit code 3）并列出将授予的权限与指纹，按提示用 `orca plugin install iamroma/orca-running-thread-board@v1.1.0 --approve <fingerprint>` 重跑即可。

声明权限仅 `storage:own`（保存 Worker 归属缓存、主题与语言选择、视图偏好、固定会话与已读记录）与 `workspace:write`（只用于点击任务时打开 / 聚焦对象）；数据只读本机 Orca，无网络请求。安装后在 Orca 右侧栏插件里打开「运行线程 · Threads」面板。

## 快速上手

安装并批准权限后，在 Orca 右侧栏打开「运行线程 · Threads」插件面板即可；面板只在可见时约每 2 秒刷新，切走自动暂停、切回立即刷新。

### 一眼看懂面板

```text
直接工作区（非 Bot）        ← 始终排在最上
└─ 项目 / 文件夹组          ← 如 orca-running-thread-board → 支持按文件夹…分组
   └─ 会话 → Worker
Bot                        ← 按最早任务创建时间排下面
└─ 会话 → Worker → 子 Worker
```

- **顶部五格统计**：按「先总后分」排列为 `总览`（默认首页，下方是整个看板最近一次活动的时间，有任务在跑就是 `刚刚`）、`等你处理`（大于 0 时数字变琥珀色，并显示最久等待时长）、`运行中`、`等待中`、`已完成`。`总览` 为 4 个状态的聚合态势看板，其余四格为单状态专属视图（会话与各层 Worker 各自计入，互不重叠）；点一格切换视图，选中的格子带底色和边框，再点一次显示完整的树；鼠标悬停格子时轻微上浮并出现浅阴影。`已完成` 下方的 `未读 N` 是完成后还没看过的条数。
- **一条任务两行**：第一行是名称，第二行左边是 agent 和模型，右边是状态和时间；等待原因另起一行。在「全局看板」中，每个会话左侧并排显示「Bot / 项目归属图标 + 会话图标」，两个图标都可独立点击直达对应对象，无需额外文字占行。运行中是计时，等待类是等了多久，已完成是 `2 小时前` / `昨天 15:20`；悬停看准确时间和耗时。
- **右上角两个按钮**：中文 / 英文切换（系统首选语言是中文时默认中文，否则默认英文，会记住选择；任务名等你自己的内容不翻译）、深色 / 浅色切换（默认浅色，会记住选择）。
- **列表标题右侧**：时间范围切换（在「全局看板」里提供 `1h / 12h / 24h / 全部`，默认 `全部`）、搜索与按 Agent 筛选、「全部展开 / 全部折叠」，都只作用于列表。
- **分组只占一行**：Bot、直接工作区（含项目 / 文件夹组）只显示名称，图标上的圆点是里面最紧急的状态，折叠时也看得出有没有事等你；鼠标停在名称上可看 `运行中 N · 等待中 N · 等你处理 N`（会话与各层 Worker 各自计入）。同名文件夹会多一行路径用来区分。
- **连接线**：从上级图标连到每个下级图标，看得出谁派生了谁。行右侧的数字是里面有几个会话（分组）或 Worker（任务），点它展开 / 折叠。
- **颜色**：任务行默认不显示底色，鼠标悬停时轻微上浮并出现临时灰色背景和浅阴影。图标右下角的圆点是状态：橙色等你处理、蓝色运行中、灰色空心等待中，排队中和已完成没有圆点。类型用小图标的颜色和形状区分：Bot 紫、会话青绿、Worker 洋红、工作区灰。

### 常用操作

| 想做什么 | 怎么操作 |
| --- | --- |
| 展开查看某个 Bot 或文件夹 | 完整的树默认全部折叠；点 Bot、文件夹或时间分段的整行即可展开 / 收起；会话与 Worker 有下级时点行右侧的数字。也可以点任务列表标题右侧的「全部展开 / 全部折叠」。 |
| 只看还在跑的任务 | 点顶部「运行中」格子，只留下这类任务并自动展开；再点一次恢复完整树和原折叠状态。 |
| 看哪些等得太久、该回头看了 | 点顶部「等待中」：等得最久的在最上面，每条写明在等什么、属于哪个 Bot；想只看某个 Bot，搜它的名字。 |
| 一眼查有没有事等你 | 看顶部「等你处理」的琥珀色数字，点一下就只剩这些任务并自动展开。 |
| 打开 Bot、工作区或某个会话 / Worker | 在全局看板中，每行左侧并排的 Bot 头像 / 项目工作区图标、会话图标以及整行均可直接点击：点 Bot 头像打开 Bot 聊天，点项目/工作区图标打开工作区，点会话图标或整行打开对应会话/Worker。 |
| 一眼感知全局各状态任务 | 打开面板默认进入「总览 · 全局看板」，按 `等你处理 → 运行中 → 等待中 → 已完成` 四个可折叠分区汇总展示；右上角可一键在 `1h / 12h / 24h / 全部` 之间切换，当时间筛选藏起旧任务时分区右侧会出现 `全部 N →` 一键跳转到对应全量视图。 |
| 时刻关注某个会话 | 鼠标移到会话上，点右侧的图钉固定到上方；切换格子、搜索、滚动时都一直显示，再点一次图钉取消。 |
| 看完整的树 | 再点一次已选中的格子。 |
| 离开回来后找刚完成的 | 点顶部「已完成」：按完成时间从新到旧分段列出，每个会话一条，Worker 收在里面。带蓝点的是完成后还没看过的，格子上的 `未读 N` 是条数；点「只看未读」只留下这些，点开它或点「全部标为已读」后消失。 |
| 按名字或 Agent 找任务 | 点任务列表标题右侧的放大镜，输入关键词（多个词用空格隔开），或在旁边选 Agent；可以和上面的状态、「只看未读」叠加。按 Esc 清空，再按一次关闭。 |
| 处理等待中的 Item | 等待会话下的每个 Item 都是一行独立的子层级，整行可点：会先跳到对应会话，再在 Orca 右侧栏打开该 Item；也可以直接点会话 / Worker 整行定位会话。 |
| 区分同名文件夹 | 同层工作区重名时，名称下面会直接显示实际路径（如 `/Users/…/App` 或 `C:\team-a\项目`），无需逐条猜归属；路径过长时悬停可看完整内容。 |

### 使用小贴士

- 拖动选中文字不会触发打开，可以复制任务名。键盘：`Tab` 选中一行，`回车` 打开任务或展开分组，`←` / `→` 收起 / 展开。
- 筛选是面板本地状态，关闭面板后不保留；折叠状态同样只保存在当前面板会话中。
- 数据来自本机只读采集，状态变化会有少量缓存延迟（Worker 等待约 8 秒、Bot 待办约 15 秒 / 2 分钟、会话模型约 20 秒），稍等下一次刷新即可。

## 它显示什么

树形结构由四种看板节点组成，直接工作区下还会自动派生项目 / 文件夹分组容器（也是伪根节点）：

- **Bot**（根）：只显示当前有会话或 Worker 可展示的 Bot；头像使用 Orca 里该 Bot 设置的真实头像（上传图片 / mascot / emoji），读取不到时才回退名称首字。
- **会话**（第二层）：Bot 的 chat 线程 / `orcaSessionId`，或直接工作区里的普通 agent 会话；名称下面显示会话的 agent 与模型，例如 `pi · easyrouter-agent/deepseek-v4.1-flash`（位置作为尾部信息保留，通用空位置会省略）。
- **Worker**（第三层，可递归）：该会话派生的 Orca orchestration Worker；Worker 再派生的子 Worker 继续嵌套；名称下面显示 `<provider> · <model>`。Antigravity 会话还会把 provider 内部的子智能体（`<subagentDescriptor.role>`）和正在运行的后台命令（命令摘要）显示为会话下的子行，分别带 `子智能体` / `后台命令` 标记。
- **直接工作区（非 Bot）**：会话收在默认折叠的「直接工作区」下。同一 Git 项目的工作区归在项目名下，例如 `jira-bug-extension → main → 会话`。项目只有一个同名工作区时省去重复的项目层。
- **状态汇总**：在 Bot 与直接工作区（含项目 / 文件夹组）名称的悬停提示里：`运行中 N · 等待中 N · 等你处理 N`，会话与各层 Worker 各自计入，不受筛选影响。
- **打开面板**：第一次打开时选中「总览 · 全部」全局看板；之后沿用上次选的格子和时间范围（`1h / 12h / 24h / 全部`）；搜索条件和「只看未读」不记。
- **默认折叠**：离开总览后的完整树里所有可展开节点默认折叠，可用任务列表标题右侧的按钮一键全部展开 / 全部折叠；总览看板本身默认展开所有会话下的 Worker / 子智能体 / 后台命令。

不包含：agent 内部子代理（例如 Claude Code Task 工具）、其他机器 / 配对服务器、远程主机。

看板内容每次刷新都从 Orca 重建，不依赖「之前看到过它在运行」：

- **未结束的任务**一直显示：agent 状态为 `working` / `blocked` / `waiting` 的会话、关联到开放 `needs_you` / `waiting` / `in_progress` 待办的会话（即使 agent 已 `done`），以及处于排队、启动、运行、等待状态的 Worker。
- **已完成的任务**从最近一次活动起保留 7 天，之后自动移除，不需要手动清理。会话的最近活动取 `max(agent.updatedAt, chat.lastActivityAt)`，Worker 取完成时间。面板没打开、插件没运行时跑完的任务同样会出现。
- 超期的会话如果还挂着 7 天内的 Worker，会作为父节点保留。从未使用过的空会话不显示。

配色原则是让「等你处理」最显眼（深 / 浅主题各有一套取值）：

- **行底色**：所有任务行默认都没有底色，只在鼠标悬停时显示临时灰色背景；状态通过图标圆点、状态文字和时间区分。
- **类型色只用在图标上**：Bot 显示真实头像，读不到时用紫色首字兜底；会话与 Worker 显示对应 agent/provider 的图标（如 pi、Claude、Codex、opencode、Antigravity），未识别的 provider 保留会话 / Worker 类型图标；项目分组优先显示 Orca 里设置的项目图标（emoji 或图片），没有时回退文件夹图标。会话图标青绿、Worker 图标洋红、工作区图标中性灰；已完成的会话和 Worker 保留颜色但更淡。连接线是中性色。
- **状态**：图标右下角的圆点加第二行的文字，每种状态都有文字，不只靠颜色区分。「等待中」和「已完成」两个列表里状态都一样，所以不再写。

类型只由图标表示，鼠标停在图标上可看名称；读不到 agent 时才写 `会话` 或 `Worker`。

## 展示顺序

- 每一级兄弟节点（根 / Bot 下会话 / 会话下 Worker / Worker 下嵌套 Worker）都严格按任务真实创建时间（`createdAt`）**正序**：老的在上、新的在下，新任务追加在末尾。
- 排序只看创建时间，不按运行中 / 等待中 / 等你处理 / 排队中 / 已完成状态重排；状态切换、过滤或折叠都不会让已有节点跳来跳去。例外是「总览」「等待中」「已完成」三个视图，它们按时间排列。
- 「直接工作区（非 Bot）」伪根固定排在所有 Bot 之前；Bot 之间按最早后代任务的创建时间排序（仍在 7 天内的已完成任务也参与计算，避免跳位）；直接工作区下的项目 / 文件夹组按最早后代任务的创建时间排序。创建时间缺失时，会话回退到最早的 Worker 创建时间或活动时间，并在本次运行期间保持不变。

## 状态规则

- **运行中**：working 的会话 / Worker。
- **等你处理**：
  - 会话：agent 状态 `blocked` 或 `waiting`，**或**该会话 chat 有至少 1 个 `needs_you` 开放待办。待办场景即使 agent 已 `done` 也保持活跃；面板会把该会话全部开放 `needs_you` Item 列在会话下方，作为独立的一行子层级，按时间从老到新排列（最新的排在最后），每行显示 `Item #331 更换 JumpServer 口令…`、`Item #332 冲刺第 3 批…` 这样的编号和标题内容，整行可点击打开对应 Item；不再只显示第一条与「等 N 项」。摘要 `waitNote` 仍为 `等你处理 Item #218`（多项时为 `等你处理 Item #218 等 2 项`）。`chat.id` 匹配 `orcaSessionId` 的普通 Bot 会话与直接工作区会话都适用，不在 `agent list` 里的待办 chat 也会按 item 的 chat id/标题在对应 Bot 下合成等待会话。待办关闭/不再是 `needs_you` 且无其他活跃状态后，会话正常转入「已完成」。已完成的会话会因待办重新出现而恢复为等待。
  - Worker：`worker-show` 的 `observation.agentWait` 报告在等人回答的提示（短 TTL 缓存、不拖慢轮询），或 `projection.attention` 要求 `input`/`approval`/`guidance`，或 stage 直接报告 waiting/blocked。
  - 仅当检测到等待时显示等待备注；`agentWait: null` 表示已检查且不等待。`waiting` item 不会触发「等你处理」，而是归入下面的「等待中」。
- **等待中**（`waiting_external`）：
  - 会话自身 agent 已结束或缺失、没有任何活跃 Worker 后代、也没有 `needs_you` 待办，但该会话 chat 有至少 1 个开放 `waiting` 或 `in_progress` item（Orca 的外部等待：租约、定时重试、QA/其他 Bot 等，不是等待 owner）。`in_progress` 会话正在推进或等外部条件时也可能保持该状态（例如等共享 SIT 部署租约释放后定时重试）。
  - 保持活跃并撑着 Bot 根节点，不进入已完成；面板会把该会话全部开放 `waiting` / `in_progress` Item 列在会话下方，每行一个子层级，按时间从老到新排列（最新的排在最后），显示标题及 `wait.text` 原因，整行可点；摘要 `waitNote` 在 `waiting` item 有 `wait.text` 时为 `等待中 Item #222 · <wait.text>`（空白折叠、截断在约 78 字内），否则 `in_progress` 或无原因时为 `等待中 Item #227`；多项时附 `等 N 项`。同一 chat 同时有 `waiting` 与 `in_progress` 时优先使用 `waiting` item 的 `wait.text`/原因，若无原因则取确定性的 `in_progress` item；用中性的灰色样式而不是琥珀的「等你处理」。
  - 优先级：`needs_you` → 等你处理；活跃 agent / 活跃或排队 Worker / agent `blocked|waiting` 保持原状态，**不会**被降级为等待中；仅当会话本会落入已完成且还有 `waiting`/`in_progress` item 时才是等待中。同一 chat 同时有 `needs_you` 与 `waiting`/`in_progress` 时显示等你处理。
  - 不在 `agent list` 里的 waiting/needs_you chat 也会按 item 的 chat id/标题在对应 Bot 下合成等待会话；`in_progress` item 可能是旧的非会话 chat，因此仅当 chat 能映射到真实会话或已知非群聊 Bot chat 时才合成，避免为失效的群聊/不存在 chat id 生成幽灵会话。`waiting`/`in_progress` item 解决/状态改变且没有其他活跃状态后正常转入已完成；item 重新出现时会话恢复为等待。`planned` 等其他状态仍不纳入。
- **排队中**（只在任务上写明，没有单独的统计格）：Worker 处于 queued / pending / starting 等尚未真正运行的状态。
- **已完成**：
  - Worker 进入终态（succeeded / failed / stopped / cancelled 等）；
  - 会话自身 agent 已结束、没有任何开放的 `needs_you` / `waiting` / `in_progress` 待办 **且**没有任何活跃的 Worker 后代；
  - Bot / 伪根的会话全部完成。
- 每条只显示一个时间，准确时间在悬停提示里：
  - **运行中**：从 `startedAt` 开始跳动的计时（`mm:ss` / `h:mm:ss`）；悬停显示开始时间。
  - **等你处理**：等了多久，如 `18m`，从当前等待状态开始算；悬停显示开始时间。
  - **等待中**：同样是等了多久（在「等待中」列表里写作 `已等 18m`），从备注所指 item 开始等待的时间（`wait.at`）算起；`in_progress` 等没有这个时间的，从会话最后活动算起。
  - **已完成**：何时完成，依次写作 `刚刚` / `25 分钟前` / `2 小时前`（今天）/ `昨天 15:20` / `12-20`。会话用最后活动时间近似。悬停显示准确时间和耗时；会话只在本次插件运行期间看到过它运行时才有耗时（Orca 不提供已结束轮次的开始时间）。
- 刷新失败时继续显示上一次的数据，并提示 `刷新失败，数据截至 15:20 · <原因>`。
- 会话的 agent 优先取 `agent list` 的 `agent`（缺失时回退本地会话记录里的 `provider`），模型优先取本地会话记录的 `options.model`；缺失时对 pi 会话只读查看其对话记录（`providerHandleChain` 里的 `.jsonl`）中的 `model_change` 兜底，对 antigravity 会话从 handle 的 `resumeCursor` 解析 `model-effort` 兜底。推理强度（effort）优先取 `options.effort`，缺失时同样从 pi 对话记录或 antigravity `resumeCursor` 兜底。按 `agent · model · effort` 显示，只显示已知项，不会出现空分隔符或 `undefined`。

## 按钮

- **打开**：点会话或 Worker 的整行、或点 Bot 头像，在 Orca 中聚焦真实对象。
  - Bot：`orca bot chats open <homeChatId> --bot <name> --focus`。
  - Bot 会话：打开对应 bot chat；失败时回退到工作区。
  - 直接工作区会话（非 Bot）：打开会话所在工作区（宿主 API `workspace.open`，失败时回退 `orca worktree activate`）。Orca 目前没有公开的方法切换到指定的非 Bot 会话标签页，所以工作区里有多个标签页时会停在上次打开的那个，提示会写明要选择的会话名。
  - Worker：优先 `terminal.focus` / `workspace.open` 宿主 API，再回退 `orca worktree activate --worktree id:<worktreeId>`；无自身目标时打开父会话（父会话不是 Bot 会话时，只打开其工作区），失败会以 toast 给出可读原因。
  - 打开成功会闪烁该行。
  - 点分组（Bot、项目、文件夹、时间分段）的整行是展开 / 收起；双击的第二下会被忽略，不会重复打开或又收起。
- **Item #N 跳转**：等待会话下方列出的每个 Item 行整行可点（`Item #N` 与标题）；同一会话同时有 Item 和 Worker 时，Item 始终排在 Worker 上面。点击后先跳转到对应会话，再通过 Orca 深链 `orca://bot/<botId>?botItem=<N>` 在右侧栏打开对应 Item 事项。点会话行其他位置仍是打开会话。
- **状态统计**（头部五格，兼作图例）：`总览` 排在第一位，其后依次为 `等你处理`、`运行中`、`等待中`、`已完成`。点击单状态格只显示该状态的会话 / Worker 及其祖先链（`总览`、`等待中`、`已完成` 为分区视图，见下），并自动展开；选另一格即切换，再点当前项恢复完整树和最初的折叠状态。数量为 0 的单状态格置灰不可点（正在筛选的除外）。`运行中` 悬停显示会话与 Worker 各多少：Worker 在跑时其所属会话也算运行中。`最久` 从当前等待状态的开始时间算起，不一定是待办的提出时间。`已完成` 是最近 7 天内完成的任务。
- **搜索与按 Agent 筛选**（任务列表标题右侧，放大镜图标）：打开后从左到右是 Agent 下拉、搜索框和暂停按钮。
  - 关键词匹配任务名、所属 Bot / 项目 / 工作区 / 上级会话的名称、agent 和模型；不分大小写和全角半角，多个词要同时满足。不支持拼音和错别字。
  - Agent 只看任务自己用的 agent，不看模型：选 `claude` 不会带出使用 Claude 模型的 opencode。括号里是在其他条件下选它会剩几条，读不到 agent 的归为「未识别」。
  - 与状态筛选、「只看未读」叠加；结果自动展开并保留上级，搜索框里的条数不含只为保留层级而显示的上级。选中某一格时只在那一格里找，没有结果时可点「在全部任务里找」。顶部五格始终是总数。
  - 点右侧的漏斗暂停：条件不生效但内容保留，再点一次恢复；暂停时改关键词或换 Agent 会自动恢复。
  - 条件不保存，关闭搜索即清空，并恢复原来的折叠状态。
- **固定会话**：鼠标移到会话上，点右侧的图钉即可固定，最多 10 个，最近固定的在前，不随状态变化。固定区在统计下方，显示为始终浮起的强调卡片（蓝色浅边框、淡底色和柔和阴影），比普通列表更醒目；每个会话一行：左侧显示所属 Bot 头像或项目图标（无图标时回退文件夹 / 会话图标），同一行依次是名称、位置、状态和时间；状态圆点紧挨状态文字并使用对应状态的颜色（等你处理琥珀、运行中蓝色、等待中灰色空心、已完成灰色、未读高亮），时间按列向左对齐；鼠标悬停在某个固定会话行上时该行轻微上浮并出现浅阴影；最右边是取消固定按钮（悬停加深，可随时取消）。数量多时在区内滚动，最高占面板的三成。点行打开；取消固定后从固定区消失。固定的会话仍留在下方列表里，带蓝色图钉。它不受 7 天保留期限制：超过后只在固定区显示，不进列表，也不计入任何数字。会话在 Orca 里找不到时显示「已不在 Orca 中」，由你自己取消。只能固定会话，不能固定 Bot 和 Worker。
- **总览 · 全局看板**（默认首页）：按 `等你处理 → 运行中 → 等待中 → 已完成` 四个可折叠状态分区汇总展示，只显示当前时间范围内有任务的分区，空状态分区直接隐藏；全部为空时显示空状态提示。有任务的分区默认展开、区内按最新活动从新到旧排列。
  - **浮动状态卡片与紧急提级**：每个有任务的状态分区是一个随状态浅色边框和淡底色区分的圆角卡片（等你处理琥珀、运行中蓝色、等待中灰色、已完成淡灰），默认平放，鼠标移到卡片上时才轻微上浮并出现柔和阴影；内部任务保持原有层级。每个会话按自身主状态在对应分区出现一次，其子 Worker、Antigravity 子智能体和后台命令默认全部展开在会话下方，也可点折叠按钮收起；若进行中会话下存在处于「等你处理」的子 Worker，会额外提级到「等你处理」分区并标出 `子 Worker` 与所属会话名，确保不漏看。无所属会话的孤立 Worker 按自身状态归区（孤立排队中归入「运行中」并标 `排队中`）。
  - **双图标并排直达**：每个任务左侧并排展示「Bot 头像 / 项目工作区图标」与「会话 / Worker 图标」，两枚图标及整行均可独立点击（点 Bot 头像开 Bot 聊天、点项目/工作区图标开工作区、点会话图标开会话），悬停图标可看完整归属名称，省去冗余文字行且不影响按 Bot / 项目名搜索。
  - **四档时间筛选与跨 Tab 联动**：列表右上角按 `1h / 12h / 24h / 全部` 排列，支持一键切换（默认 `全部`）。`全部` 下「已完成」超过 5 条时默认展示最新 5 条并提供「展开其余 N 条」按钮；切到 `1h` / `12h` / `24h` 时按严格滚动时间窗口过滤，当某状态存在窗口外的全量任务时，显示中的分区头会自动露出 `全部 N →` 一键直达对应单状态视图。开启搜索或按 Agent 筛选时在分区内原地过滤并自动隐藏 0 命中空分区。顶部「总览」格数字严格等于下方 4 个分区聚合总数，下方时间显示整个看板最近一次活动。
- **等待中列表**：点「等待中」后按最新等待在前排列，分为 1 天内 / 1–3 天 / 3 天以上，每段里面也是最新的等待在前。时间分段下面按树形结构缩进会话，和其他视图一致；每个会话一条，名称下面注明所属 Bot 和 agent，等待原因单独成行（超过约 78 字的部分不显示）。
- **已完成列表**：点「已完成」后按完成时间从新到旧，分为最近 1 小时 / 今天 / 昨天 / 更早（更早默认收起），时间分段下面同样按树形结构缩进会话；每个已完成的会话一条，注明所属 Bot，或所属项目 › 工作区，其 Worker 收在里面；没有所属会话的 Worker 单独一条；会话还没结束时，里面已完成的 Worker 不列出，所以条数会小于格子上的数字。
- **未读标记**：会话完成后没有从看板点开过，名称前有蓝点；「只看未读」只列出这些，看过一条就少一条，离开「已完成」后自动关闭；看过后又跑了一轮会重新标记。直接在 Orca 里打开的会话插件无从得知，可用「全部标为已读」清除；搜索或筛选时，它只标记当前列出的。首次使用时，已有的完成任务都算看过。
- **主题切换**（头部，月亮 / 太阳图标）：默认浅色，点击在深色和浅色间切换，选择会保存，不随 Orca 的主题变化。Orca 与面板深浅一致时沿用 Orca 的主题颜色，不一致时使用面板自带的配色。
- 任务列表标题右侧还有全部折叠 / 展开按钮。底部为只读说明。完整的树默认全部折叠。

## 数据来源（全部只读）

除点击打开外，数据收集只读取本机 Orca CLI（`--environment local --json`，`spawn`/`execFile` 且 `shell:false`，清掉继承的 `ORCA_*` 会话变量，只保留 `ORCA_USER_DATA_PATH`）与本地只读会话记录 DB：

- `orca bot list --json`：Bot 名称、id、agent。
- `orca bot chats --bot <name> --all --json`：chat 标题、Home Chat、群聊、`lastActivityAt` 等。`agent list` 不含已休眠或已关闭的 chat，这些会话靠这里补齐，因此会读取全部 Bot；有活跃工作或开放 item 的 Bot 缓存约 1 分钟，其余约 5 分钟。
- `orca bot item list --bot <name> --status needs_you,waiting,in_progress --limit 100 [--cursor <c>] --json`：每个 Bot 的开放 `needs_you` / `waiting` / `in_progress` item（读取 `number` / `status` / `title` / `chat.id` / `chat.title` / `wait.text` / `wait.at` / `updatedAt`，分页安全最多 5 页/500 条）。启动时先对全部 Bot 做一次初始扫描；之后有活跃会话/Worker 或缓存中带开放 `needs_you`/`waiting`/`in_progress` item 的「热」Bot 约每 15 秒刷新，其余空闲 Bot 约每 2 分钟刷新，单 Bot 请求 single-flight；失败时记一次日志/警告并保留上次缓存，不阻塞其他数据。`planned` / closed 等其他状态不纳入。
- `orca agent list --json`：全部打开着的 agent 会话，包括已结束的。worker 的 assignee 会话（来自 `resource.endpointIncarnation` / dispatch）不会误显示为普通会话。
- `orca worktree ps --limit 1000 --json`：通过 worktree 的 `bot` / `botHome` 字段辅助映射 Bot 与工作区，并取会话当前状态的开始时间（`stateStartedAt`）。缓存约 15 秒。
- `orca orchestration worker-list --limit 100 --full [--cursor] --json`：按创建时间从新到旧分页。启动时及之后每 10 分钟翻到展示起点（7 天边界或升级起点）再往前 3 天为止；其余刷新只读最新一页（与已知记录接不上时继续翻，直到接上），并用 `--terminal-state active` 单独读仍在运行的 Worker。
- `orca orchestration dispatch-show --task <taskId> --json --full`：每个 Worker 的归属会话与派发/完成时间，`worker-list` 不提供这些。只读展示起点前 1 天之后派发的（更早的仅在仍运行或其会话近期有活动时才读）。每个 Worker 在运行时和结束后各读一次，结束后的结果不再变化，可长期缓存；单次刷新最多花约 6 秒，读不完的下次继续并在面板提示剩余数量。
- `orca orchestration task-list --run <runId> --json --brief`：任务标题，按 run 缓存；没有活跃 Worker 的 run 约 1 小时才重读。
- `orca orchestration worker-show --dispatch <id> --json --full`：有界、带缓存地检查活跃 Worker 的 `observation.agentWait`。
- Bot 头像（只读）：读取 `~/.orca/bots/*/bot.json` 的 `avatar`；上传头像读取同目录 `avatar.png`，mascot 头像读取 Orca 安装目录 `app.asar.unpacked/out/renderer/assets/` 里对应的 SVG，emoji 直接显示；面板按需请求头像并只在内存中缓存，找不到时回退名称首字。
- 项目图标（只读）：读取 Orca 本地 `profiles/local-default/profile-state.db` 中 `repos` / `projects` 文档的 `repoIcon`（emoji 或图片 data URL），按仓库 ID 与项目 `sourceRepoIds` 映射到直接工作区下的项目分组行；读取失败时继续显示文件夹图标。
- Worker 后台命令：`orca orchestration worker-list --full` 的 `projection.stage.backgroundWait.commands` 与 `since` 会作为该 Worker 下的 `后台命令` 子行显示（运行中，从 `since` 开始计时）；`orca orchestration worker-show` 的等待状态之外，不额外读取或修改 Worker 数据。
- Antigravity 子任务（只读）：按会话记录里的 `providerHandleChain[].handle.nativeId` 在 `agy-sessions/*/brain/<nativeId>/.system_generated/` 中读取：`subagents/*.json` 提供子智能体角色与存活状态；`logs/transcript.jsonl` 跟踪正在运行的后台命令（开始、取消、完成通知），增量读取并缓存。其它 provider 不受影响。
- 本地 Orca 会话记录数据库（只读）：`$ORCA_USER_DATA_PATH/agent-session-domain.db`（macOS 为 `~/Library/Application Support/Orca/agent-session-domain.db`）中的 `agent_session_records(session_id, record_json)`。使用 Node 26 内置 `node:sqlite` 的 `DatabaseSync(..., { readOnly: true })`，通过 SQL `json_extract` 读取 `$.provider` 与 `$.options.model`（含 `$.model` 兜底），供看板上的会话和已结束的 Worker 显示 agent/model。当 `options.model` 为空且 `providerHandleChain` 指向本地 pi `.jsonl` 记录时，会只读查看文件开头/结尾的 `model_change` 作为模型兜底。按 sessionId 缓存，命中 TTL 20 秒、缺失 10 秒；不会在每 2 秒轮询里反复打开或扫描数据库。找不到 DB / `node:sqlite` 不可用 / 数据库忙或锁住 / JSON 损坏时只记一次日志并降级为只显示 agent，绝不影响看板其他数据。

不会调用 `orchestration check` / `send` / `worker-start` / `worker-stop` 等任何写操作；数据收集路径只读，也从不写入 Orca 数据库。

## 权限

`orca-plugin.json` 声明：

- `storage:own`：只保存六个 key，互不影响：
  - `board.cache.workers.v1`：已结束 Worker 的归属缓存，只为省去重启后的逐个读取，上限 128 KiB，超出时舍弃最旧的。丢失、损坏或写入失败都不影响看板内容。
  - `panel.theme.v1`：面板主题选择（`light` / `dark`）；读不到时使用浅色。
  - `panel.lang.v1`：面板语言选择（`zh` / `en`）；没选过或读不到时，系统首选语言是中文就用中文，否则用英文。
  - `panel.reviewed.v1`：已读记录，只有一个时间点（在它之前完成的都算看过）和之后逐条看过的会话 ID 与时间；超过 8 天的自动清除。
  - `panel.view.v1`：上次选的格子与总览时间范围（`1h` / `12h` / `24h` / `all`），自动兼容旧版本缓存；没有记录或读不到时是「总览 · 全部」。
  - `panel.pins.v1`：固定的会话，只有会话 ID 和固定时的名称，最多 10 条。
- `workspace:write`：仅用于点击打开时调用宿主 `workspace.open` / `terminal.focus`。

`execution: "trusted-worker"`：插件 worker 以当前用户账号权限运行独立 Node 进程，因此能以只读方式执行本机 Orca CLI，并只读打开本地 Orca 会话记录数据库读取会话的 provider/model（`node:sqlite` read-only 连接，只执行 `SELECT`，不写入、不修改 Orca 数据）；没有申请未使用的 `workspace:read` / `agent:read` 等。没有外部 npm 依赖、网络请求、图片或字体资源。

## 已知限制与口径

- 仅本地：`--environment local`，不包含其他机器 / 配对服务器。
- 7 天的覆盖范围取决于 Orca 还能列出什么：`agent list` 和 `bot chats` 都不再返回的会话无法显示，例如已关闭标签的非 Bot 会话、Orca 内部的自动整理会话。
- 展示起点之前派发、运行超过 1 天、起点之后才结束的 Worker，如果插件从未见过它运行、Orca 也不再列出它的会话，可能不会出现。
- 已完成的会话通常没有耗时，见「状态规则」。
- Worker 标题依赖 `task-list`，失败时回退为工作区名 + dispatch 短 id 或 taskId；Worker 等待检测有约 8 秒缓存，可能略有延迟。
- 开放 `needs_you` / `waiting` / `in_progress` item 发现存在缓存延迟（热 Bot 约 15 秒、空闲 Bot 约 2 分钟；item 被回答/关闭/状态改变后同理），且只检查每个 Bot 最近 5 页（最多 500 条）；`bot item list` 失败时保留上次 item 并最多降级为缺少该等待信号。`in_progress` item 若指向不在 `agent list` 且无法对应已知 Bot chat 的旧 chat，不会合成会话。
- 群聊成员会话：普通 Bot chat 的 `chat.id` 通常等于 `orcaSessionId`；群聊 / 特殊 chat id（`bot-group-member-…`）的数据没有稳定的一一对应字段，只能尽力按 chat id、标题或 worktree 的 `bot` 字段映射。无法证明 Bot 归属的会话仍会显示在「直接工作区（非 Bot）」下而不是被丢弃。
- 点 Bot 头像时优先用该 Bot 的 Home Chat；如果拿不到 Home Chat id 会回退到它当前会话的 chat，再不行给出提示。
- 会话的起始时间（耗时/timer）取 Orca 报告的当前状态开始时间，缺失时取本次运行首次看到它活跃的时刻或其活跃 Worker 的派发时间；Worker 起始时间取 dispatch 的派发时间。用于排序的创建时间优先取真实值：会话取本地会话 DB 的 `record_json.createdAt`；Worker 优先取 dispatch 的 `created_at`/`createdAt`，再回退 `dispatched_at` / worker-list 时间。
- 会话模型来自本地会话记录 DB：通常有 `options.model` / `options.effort`；当前部分 opencode / opencode2 记录没有 `options.model`，此时只显示 agent（如 `opencode`）。pi 会话如果 DB 里模型或 effort 为空，会回退读其 `.jsonl` 对话记录里的 `model_change` / `thinking_level_change`；antigravity 会话缺失时会从 `providerHandleChain` 的 ACP `resumeCursor` 中解析 `model-effort`（如 `gemini-4-neon-high`）。看板上显示为 `pi · easyrouter-agent/deepseek-v4.1-flash · high`。模型支持会话中 `/model` 切换，但最多有约 20 秒缓存延迟；DB 暂时不可用时沿用本次运行中已读到的值，否则只显示 agent。
- v0.5.1 起不再有「关闭」功能：以前关闭过的任务若仍在 7 天内会重新显示。旧版保存的 `board.dismissed.v1` / `board.state.v1` 不再读取，也不改写或删除。

## 开发

```sh
orca plugin types .      # 生成 .orca/types（已 gitignore）
orca plugin validate .   # 校验 manifest 与页面入口
orca plugin test .       # 运行 src/*.test.ts（纯 Node，无真实 Orca 依赖）
orca plugin check .      # 只覆盖 components 面板 / custom editor；HTML 面板不在此检查范围内
orca plugin dev load .   # 把当前目录作为开发插件加载（改文件自动重载，常驻生效）
orca plugin dev watch .  # 加载并持续输出日志与重载事件（Ctrl-C 卸载）
```

无构建步骤：Orca 加载时直接转译 `src/*.ts`；面板是零依赖的 `panel/index.html` + `styles.css` + `i18n.js`（中英文文案）+ `app.js`，通过 `window.orca.plugin.request('board.get' | 'board.view' | 'board.openItem' | 'board.botAvatar', input)` 与 worker 通信，仅在 `document.visibilityState === 'visible'` 时约每 2 秒轮询，隐藏即停、恢复可见立即刷新。`npx tsc -p .` 为可选类型检查（本仓库不附带 `node_modules` / TypeScript 依赖）。
