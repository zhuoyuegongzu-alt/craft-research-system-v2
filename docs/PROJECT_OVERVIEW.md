# 科研工法管理系统 — 完整项目总结（v1.0）

> 与代码现状一一对照的"全景手册"。任何后续接手的 AI 助手或开发者，仅读这一份就能完整接管。
> 同目录另有 `PRD.md`（按时间线整理的需求/决策版），本文是按"代码 + 数据 + 流程"维度的对照版。

---

## 0. 一句话定位

面向中国建筑国企（CSCEC 风格、暗红 `#AD0F09`、安全帽 logo）的"科研工法"全生命周期管理系统：覆盖**工法编制 → 申报材料 → 专家评审 → 结果录入 → 成果修订**五大阶段，多角色协作。

---

## 1. 页面 / 路由全清单

文件路由约定（TanStack Start v1，文件名即路由）：

### 1.1 公共/认证

| 路由 | 文件 | 行数 | 功能 |
|---|---|---:|---|
| `/` | `src/routes/index.tsx` | 165 | **登录页**：账号 + 密码 + 4 角色单选；登录后 `manager → /manager`，其余 → `/projects?role=xxx`。Toast 提示，安全帽 logo + 暗红渐变背景 |
| `/register` | `register.tsx` | 14 | 注册（占位） |
| `/forgot-password` | `forgot-password.tsx` | 14 | 找回密码（占位） |

### 1.2 角色工作台

| 路由 | 文件 | 行数 | 功能 |
|---|---|---:|---|
| `/manager` | `manager.tsx` | 76 | **管理人员主页 / 跨模块入口枢纽**：4 个卡片入口 — 项目列表、评审任务、评审结果、模板管理 |
| `/author` | `author.tsx` | 23 | 编制人首页（占位） |
| `/tech-lead` | `tech-lead.tsx` | 14 | 审阅人首页（占位） |
| `/expert` | `expert.tsx` | 14 | 专家首页（占位） |

### 1.3 工法 / 项目主流程

| 路由 | 文件 | 行数 | 功能 |
|---|---|---:|---|
| `/projects` | `projects.tsx` | 456 | **工法列表页**（list = method，非 project）：`role` 必填 search 参数；批次筛选（当前/历史/全部）；状态筛选；按项目聚类分组；阶段优先级排序；归档/恢复；仅 manager 可见「+ 新建工法」 |
| `/admin/templates` | `admin.templates.tsx` | 389 | **模板管理**：4 类（method/photo/application/review）系统级模板 CRUD，含文件上传与展示型（图片+文字）配置 |
| `/review-tasks` | `review-tasks.tsx` | 283 | **评审任务工作台**：聚合所有项目"评审意见单"评论；按工法分组、组内时间倒序；筛选 + 跳项目页；manager 标"已敦促"，author 标"已处理" |
| `/review-results` | `review-results.tsx` | 339 | **评审结果工作台**：汇总各项目阶段 4 结果，支持快速录入/修改 |

### 1.4 项目详情（layout 路由 + 子模块）

| 路由 | 文件 | 行数 | 功能 |
|---|---|---:|---|
| `/project/$projectId` | `project.$projectId.tsx` | 152 | **layout 路由**：projectId 校验、workspace 切换监听（`localStorage.currentWorkspaceId` + `workspace:changed` 事件）、`<ErrorBoundary>` 包裹、`key={workspaceId::projectId}` 强制 remount 子路由防脏数据 |
| `/project/$projectId/` | `project.$projectId.index.tsx` | 742 | **项目详情主页**：5 阶段流程条 + 阶段分组的模块行列表；阶段锁；阶段 5 完成判断 |
| `/project/$projectId/document` | `…document.tsx` | 234 | **工法正文模块**（多版本流转 + 评论 + 模板下载 + 历史 timeline） |
| `/project/$projectId/photos` | `…photos.tsx` | 597 | **照片模块**（单版本覆盖 + 审核） |
| `/project/$projectId/application` | `…application.tsx` | 605 | **申报书模块**（单文件 + 审核流） |
| `/project/$projectId/review` | `…review.tsx` | 471 | **评审意见单**（阶段感知：阶段 2 = 初稿、阶段 3 = 定稿） |
| `/project/$projectId/result` | `…result.tsx` | 309 | **评审结果**（阶段 4-A） |
| `/project/$projectId/roster` | `…roster.tsx` | 441 | **编制人员名单**（阶段 4-B，5 人 JSONB） |
| `/project/$projectId/revision-method` | `…revision-method.tsx` | 272 | **阶段 5 — 工法正文修订**（多版本） |
| `/project/$projectId/revision-photo` | `…revision-photo.tsx` | 214 | **阶段 5 — 照片修订**（单版本覆盖） |
| `/project/$projectId/revision-application` | `…revision-application.tsx` | 309 | **阶段 5 — 申报书修订**（条件提交：need_resubmit 弹窗） |

### 1.5 根 layout

`src/routes/__root.tsx`（93 行）：
- 全站 head / meta / og / twitter card
- `<RootShell>` 提供 html shell
- `<RootComponent>` 用 `mounted` gate 避免浏览器扩展引起的 hydration mismatch 灰屏
- 包裹 `<ErrorBoundary>` + `<Toaster>`
- 自定义 `notFoundComponent`（404）

---

## 2. 用户角色与权限

### 2.1 角色枚举（`src/features/document/types.ts`）

| 代码 | 中文名 | 短标签 | 主要职责 |
|---|---|---|---|
| `author` | 工法编制人员 | 编制 | 编制工法/上传材料/响应评审意见 |
| `manager` | 工法管理人员 | 管理 | 全局管理、模板、批次、归档、定稿、结果录入、敦促 |
| `tech-lead` | **审阅人**（原"技术负责人"，全局已替换） | 审阅 | 审阅工法/申报书，发表评论，看完整版本 timeline |
| `expert` | 专家组成员 | 专家 | 阶段 3 评审、发表评论 |

`VALID_ROLES` 在多处校验，未知角色 fallback 到 `author` 或 `manager`。

### 2.2 RBAC 矩阵（核心模块）

| 操作 | author | manager | tech-lead | expert |
|---|:-:|:-:|:-:|:-:|
| 创建工法 | ❌ | ✅ | ❌ | ❌ |
| 工法正文 — 上传新版本 | ✅ | ✅（批注版）| ❌ | ❌ |
| 工法正文 — 通过/退回 | ❌ | ✅ | ❌ | ❌ |
| 工法正文 — 评论 | ✅ | ✅ | ✅ | ✅ |
| 工法正文 — 历史 timeline 查看 | — | ✅ | ✅ | — |
| 申报书 — 上传/编辑 | ✅ | ✅ | ❌（只看是否上传） | ❌（只看是否上传，**不弹任何提醒**） |
| 评审意见单 — 阶段 2 上传初稿 | ✅ | — | — | — |
| 评审意见单 — 阶段 3 定稿/标记已确认 | ❌ | ✅ | ❌ | ❌ |
| 评审结果录入/修改 | ❌ | ✅ | ❌ | ❌ |
| 编制人员名单 — 录入 | ❌ | ✅（**专属**） | ❌ | ❌ |
| 编制人员名单 — 各工法编制人**确认** | ✅（仅本工法） | — | — | — |
| 阶段 5 任意材料填报 | ✅（**专属**） | ✅ | ❌（只读） | ❌（只读） |
| 评审任务 — 标"已敦促" | — | ✅ | — | — |
| 评审任务 — 标"已处理" | ✅ | — | — | — |
| 模板管理 | — | ✅ | — | — |
| 归档/恢复工法 | — | ✅ | — | — |

> 角色通过 URL search param `?role=xxx` 在路由间传递。**这是演示态，不是真实登录态**。

---

## 3. 核心业务流程

### 3.1 五阶段流程

```
阶段 1            阶段 2            阶段 3            阶段 4            阶段 5
工法编制    →     申报材料    →     专家评审    →     结果录入    →     成果修订
─────────         ─────────         ─────────         ─────────         ─────────
工法正文          申报书            评审意见单(定稿)   评审结果           工法正文(多版本)
照片              评审意见单(初稿)                     编制人员名单       照片(覆盖)
                                                                        申报书(条件)
```

### 3.2 阶段锁（解锁规则）

- 阶段 1 全通过（工法正文 + 照片均 approved）→ 解锁阶段 2
- 阶段 2 全通过 → 解锁阶段 3
- 项目进入阶段 3（`stage ≥ 3`）→ **解耦解锁**阶段 4（评审结果可提前录入）
- 阶段 4 完整完成（`review_results` 已录入 ∧ `author_rosters.status = 'confirmed'`）→ 解锁阶段 5
- 阶段 5 完成 = 工法正文 `completed` ∧ 照片 `completed` ∧ 申报书（`need_resubmit=false` ∨ `need_resubmit=true ∧ 已上传新版本`）

### 3.3 评审意见单状态机（阶段感知）

```
阶段 2:   未上传 ──[author 上传初稿]──> 已上传
阶段 3:   初稿  ──[manager 开始整理]──> 修改中 ──[标记定稿]──> 已确认
```

### 3.4 阶段 5 工法正文版本流转

```
未上传 ──[上传 V1]──> 已上传 ──[上传 V2]──> 修改中 ──[manager 标记通过]──> 已完成
```

### 3.5 编制人员名单流程

```
未录入 ──[manager 录入5人]──> 待编制人确认 ──[各编制人确认]──> 已完成
                                  ↑          (manager 可解锁回退)
```

### 3.6 评审任务联动

`expert/tech-lead` 在评审意见单评论 → 进入工作台 → `manager` 标"已敦促" → `author` 在项目内标"已处理" → 状态实时同步。**排序：先按 projectId 分组，组内按 createdAt DESC，最新的在该工法第一条。**

---

## 4. 数据结构（Lovable Cloud / Supabase）

### 4.1 数据库表（11 张）

| 表 | 主键 | 关键字段 | 用途 |
|---|---|---|---|
| `methods` | id (uuid) | name, project_id, project_name, lead_author, batch_id, current_stage(int, default 1), status(enum `method_status`), archived_at, created_by | 工法主数据；过渡期 `project_id` UNIQUE |
| `batches` | id | name, is_current(bool) | 批次（当前/历史） |
| `templates` | id | module(enum), kind(`file`/`showcase`), title, description, file_path, file_name, file_size, mime_type, showcase_images(jsonb), showcase_notes | 系统级模板（4 类） |
| `photo_submissions` | id | project_id, status(enum `photo_status`: empty/uploaded/pending/approved/rejected), uploader, uploaded_at, submitted_at, reviewed_at, reviewed_by, reject_reason | 照片审核记录 |
| `photo_files` | id | submission_id, file_name, file_path, file_size, mime_type | 照片文件（属于 submission） |
| `application_submissions` | id | project_id, status(enum `application_status`), file_*, uploader, submitted_at, reviewed_at, reviewed_by, reject_reason | 申报书审核记录 |
| `review_results` | id | project_id (unique), project_name, result_type(enum: company/group/rejected), notes, recorded_by, recorded_at | 阶段 4 评审结果 |
| `author_rosters` | id | project_id, project_name, members(jsonb 5 人), status(enum `author_roster_status`: draft/confirmed), updated_by, confirmed_by, confirmed_at | 阶段 4 编制人员名单 |
| `revision_methods` | id | project_id, project_name, status(enum `revision_method_status`), versions(jsonb), current_version | 阶段 5 工法正文（多版本） |
| `revision_photos` | id | project_id, project_name, status(enum `revision_photo_status`), file_*, uploader | 阶段 5 照片（覆盖式） |
| `revision_applications` | id | project_id, project_name, need_resubmit(enum: unconfirmed/yes/no), file_*, confirmed_by, confirmed_at | 阶段 5 申报书（条件提交） |

> ⚠️ 当前所有表 **没有外键约束**，关联靠 `project_id`(text) 业务键维护。
> ⚠️ 当前 RLS 全为 `using true`（公开读写）—— 演示阶段，未来必须收紧。

### 4.2 枚举值速查

- `method_status`: `in_progress | pending | not_started | completed | archived`
- `photo_status`: `empty | uploaded | pending | approved | rejected`
- `application_status`: `empty | submitted | approved | rejected`
- `author_roster_status`: `draft | confirmed`
- `revision_method_status`: `empty | uploaded | editing | completed`
- `revision_photo_status`: `empty | uploaded | completed` 等
- `revision_application_resubmit`: `unconfirmed | yes | no`
- `result_type`: `company | group | rejected`（label：公司工法 / **公司及集团级工法** / 不通过）
- `template_kind`: `file | showcase`
- `template_module`: `method | photo | application | review`

### 4.3 Storage Buckets

| Bucket | Public | 用途 |
|---|:-:|---|
| `templates` | ✅ | 系统模板文件 + **复用为申报书 application/{projectId}/** |
| `photos` | ✅ | 照片（阶段 2） |
| `revisions` | ✅ | 阶段 5 工法正文/照片/申报书 |

### 4.4 数据库函数 / 触发器

- 函数：`update_updated_at_column()` —— 用于 trigger 自动维护 `updated_at`（**当前实际未挂任何 trigger**，是为了未来扩展）

### 4.5 关系图（文字版）

```
batches 1 ──< methods (project_id UNIQUE)        # 过渡期 1 project = 1 method

project_id (text 业务键) ──┬── photo_submissions 1 ──< photo_files
                          ├── application_submissions
                          ├── review_results       (unique)
                          ├── author_rosters
                          ├── revision_methods     (versions JSONB)
                          ├── revision_photos
                          └── revision_applications

templates  (按 module 区分，全局共享，所有项目读取)
```

---

## 5. 已实现 vs 未实现

### 5.1 已完整实现 ✅

- 登录页（4 角色单选 + Toast + 跳转）
- 管理人员首页（4 入口卡片）
- 工法列表（批次/状态筛选、归档、新建工法弹窗、按项目分组、状态优先排序）
- 项目详情主页（5 阶段流程条 + 模块行列表 + 阶段锁）
- 模板管理 `/admin/templates`（4 类 CRUD + 文件 + 展示型）
- 工法正文（多版本、评论、历史 timeline、模板下载、4 角色 RBAC）
- 照片模块（系统模板展示、上传、审核、空值兜底防灰屏）
- 申报书模块（单文件审核流、角色感知—审阅人不弹提醒）
- 评审意见单（阶段 2 / 阶段 3 模式切换、版本号、上传人身份）
- 评审结果（独立录入页 + 工作台聚合页）
- 编制人员名单（5 人 JSONB、manager 录入、编制人确认、状态联动主页）
- 阶段 5 三模块（工法多版本 / 照片覆盖 / 申报书 need_resubmit 弹窗）
- 评审任务工作台（按工法分组 + 时间倒序 + 状态筛选 + 跳项目）
- 全局 ErrorBoundary + 路由级 errorComponent / notFoundComponent
- 项目 layout 监听 workspace 切换 + key remount 防脏数据

### 5.2 占位 / 未实现 🟡

- `/register` 注册页（仅占位）
- `/forgot-password` 找回密码（仅占位）
- `/author` `/tech-lead` `/expert` 角色首页（仅占位，目前都直接进 `/projects`）
- 真实**身份认证**：当前角色靠 URL `?role=` 演示位，未接 Supabase Auth
- 真实**多租户/workspace**：layout 已监听 `localStorage.currentWorkspaceId` 但没有真正的 workspace 表
- 评审任务的"评论"目前是 `src/features/review-tasks/store.ts` 内**内存 mock 数组**（页面刷新即重置），未持久化到数据库

### 5.3 已知约束 / 待重构 🔴

- **过渡期硬约束**：1 project = 1 method（`methods.project_id` UNIQUE）。原因：5 个阶段表全部用 `project_id` 业务键，未来需统一迁移到 `method_id`
- `current_stage` **不是真实数据源**，只是展示字段；目前没有自动同步逻辑（理想是触发器或服务端计算）
- **所有表 RLS = `true`**：演示态，生产前必须按角色收紧
- **没有外键约束**：`project_id` 是裸 text，删除工法不会级联
- 一些 enum label 历史名称："集团级工法" → 已改为 **"公司及集团级工法"**；"技术负责人" → 已改为 **"审阅人"**

---

## 6. 关键组件 / 弹窗 / 表单

### 6.1 复用组件

`src/components/`
- `ErrorBoundary.tsx` — class 组件，全局/局部 fallback UI
- `ui/*` — shadcn/ui 全套（button/dialog/select/input/badge/skeleton/sonner toast 等）

### 6.2 工法正文模块组件（`src/features/document/`）

- `ActionPanel.tsx` (221) — 操作区：按角色渲染按钮组
- `CommentSection.tsx` (132) — 评论区
- `HistoryDialog.tsx` (136) — 历史版本 timeline 弹窗
- `TemplateSection.tsx` (124) — 系统模板展示区
- `VersionInfo.tsx` (60) — 当前版本信息卡
- `mockData.ts` (96) — 工法正文模块的 mock 数据（**还未接库，演示用**）
- `types.ts` (60) — 角色/状态/Comment/Version 类型

### 6.3 工法管理（`src/features/methods/`）

- `MethodCreateDialog.tsx` (124) — 新建工法弹窗：名称 / 所属项目 / 主笔人 / 批次（auto 选当前批次）；提交时生成 `m_${timestamp36}` 作为 project_id 占位
- `api.ts` (109) — `listBatches / listMethods / createMethod / archiveMethod / unarchiveMethod / sortMethods`

### 6.4 各业务 API 模块

| 模块 | 文件 | 关键导出 |
|---|---|---|
| 申报书 | `features/applications/api.ts` (154) | `loadApplicationSubmission / uploadFile / submit / approve / reject` |
| 编制人员名单 | `features/author-roster/api.ts` (102) | `getRosterByProject / upsertRoster / rosterDisplayStatus` |
| 照片 | `features/photos/api.ts` (172) | `loadSubmission / uploadPhoto / submit / approve / reject` |
| 评审结果 | `features/review-results/api.ts` (73) | `listResults / getResultByProject / upsertResult` |
| 评审任务 | `features/review-tasks/store.ts` (96) | **内存 store**：`getComments / setCommentStatus / subscribe` |
| 阶段 5 修订 | `features/revision/api.ts` (375) | `loadStage5 / isStage5Completed / uploadMethodVersion / replacePhoto / setApplicationResubmit / uploadApplicationFile` |
| 模板 | `features/templates/api.ts` (95) | `listTemplates / upsertTemplate / uploadTemplateFile / deleteTemplate` |

### 6.5 主要弹窗

- `MethodCreateDialog`（新建工法）
- 工法正文 — 上传/退回/历史 timeline
- 照片 — 上传/退回原因
- 申报书 — 提交确认 / 退回原因 / 自审通过
- 评审意见单 — 上传初稿 / 上传定稿 / 标记定稿
- 评审结果 — 录入/修改弹窗
- 编制人员名单 — 5 人编辑 + 确认
- 阶段 5 申报书 — `need_resubmit` 二选一弹窗

---

## 7. 技术栈与第三方服务

### 7.1 前端

- **Framework**：TanStack Start v1（SSR + 文件路由）
- **构建**：Vite 7
- **UI**：React 19 + Tailwind CSS v4（`src/styles.css`，`@import "tailwindcss"`，oklch 色值）
- **路由**：TanStack Router（自动生成 `routeTree.gen.ts`，禁止手改）
- **组件库**：shadcn/ui（`src/components/ui/*`）+ lucide-react 图标
- **Toast**：sonner（`<Toaster position="top-center" richColors />`）
- **包管理**：bun（`bunfig.toml`、`package.json`）
- **TS**：strict 模式，路由参数类型必须保留

### 7.2 后端 / 服务

- **Lovable Cloud（= Supabase）**：
  - Postgres 数据库（11 张表，全部 RLS enabled 但策略 `true`）
  - Storage（3 个 public bucket：templates / photos / revisions）
  - Auth（**当前未启用**，角色靠 URL search param 演示）
  - Edge Functions（**当前未使用**）
- **AI**：Lovable AI Gateway（`LOVABLE_API_KEY` 已配置但**当前代码未使用**）
- **部署目标**：Cloudflare Worker（`wrangler.jsonc` + nodejs_compat）

### 7.3 已配置 Secrets

`SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` / `SUPABASE_SERVICE_ROLE_KEY` / `SUPABASE_DB_URL` / `LOVABLE_API_KEY`

### 7.4 不可改的文件

- `src/integrations/supabase/client.ts` — 自动生成
- `src/integrations/supabase/types.ts` — 数据库类型自动生成
- `src/routeTree.gen.ts` — TanStack 自动生成
- `.env` — 自动注入 `VITE_SUPABASE_*`

---

## 8. 设计风格 / 关键约束 / Prompt 规则

### 8.1 视觉

- 主色：暗红 `rgb(173,15,9)` ≈ `#AD0F09` → oklch 写在 `--brand` `--primary` `--ring`
- Logo：安全帽（lucide `HardHat`）
- 风格：中国建筑国企，专业克制，企业级
- 阴影：`var(--shadow-card)` `0 10px 40px -10px oklch(0.3 0.12 28 / 0.22)`
- 渐变：`var(--gradient-brand)` 暗红双段
- **布局**：项目详情、项目列表均**用行布局**，避免大量卡片网格（manager 首页是入口枢纽，例外用 2x2 卡片）
- **色彩使用**：禁止裸 Tailwind 色（`text-red-500`），必须用语义 token（`text-brand` `bg-card` `border-border` `text-muted-foreground`）

### 8.2 业务规则（不可违反）

1. **角色名称**：所有"技术负责人"必须显示为"审阅人"，含评论区身份标签
2. **结果类型**："集团级工法"已统一为"公司及集团级工法"
3. **审阅人**：阶段 5 任何材料**只读**；申报书页面**不弹任何提醒**
4. **编制人员名单**：仅 manager 录入；5 人才可确认；需各工法编制人在详情页确认
5. **申报书页面**：除编制人外，其他角色只显示"是否上传"
6. **阶段 4 与阶段 3 解耦**：`stage ≥ 3` 即可录入评审结果
7. **阶段 5 解锁**：必须阶段 4 完整完成（结果 + 名单都到位）
8. **工法管理页顶部导航**：仅 `[返回管理首页] [当前角色] [退出]`，**不放跨模块入口**（评审任务等只在 `/manager` 提供）
9. **过渡期 1:1**：禁止一个项目创建多个工法
10. **`current_stage`**：不是真实数据源，UI 展示用，不可手动维护
11. **数据存储**：一律用 Lovable Cloud，**不允许 localStorage 作为单一数据源**（layout 监听 `currentWorkspaceId` 是例外，仅用于切换信号）

### 8.3 稳定性约束（防灰屏护栏）

- 所有 query 失败 → 兜底 `[]` / `null`，不允许 `data.xxx.map` 直接调用
- 所有 `useEffect` 跳转加条件锁，禁止 render 期间跳转
- 所有 page 必须有 `loading / empty / error` 三态
- 全局 `<ErrorBoundary>` + 路由级 `errorComponent` / `notFoundComponent`
- `__root.tsx` 用 `mounted` gate 避免浏览器扩展导致的 hydration mismatch
- `project layout` 用 `key={workspaceId::projectId}` 强制 remount 子路由清空脏 state

### 8.4 Lovable 平台约束

- 用户面前不要说 "Supabase"，说"后端"或"Lovable Cloud"
- 不可编辑 `client.ts` `types.ts` `routeTree.gen.ts` `.env`
- 数据库变更必须通过 migration 工具
- 使用 `<presentation-open-backend>` 让用户进入后端管理台

---

## 9. 未来开发交接说明（写给下一个 AI 助手）

### 9.1 你接手时**必须**先读

1. `docs/PROJECT_OVERVIEW.md`（本文）
2. `docs/PRD.md`（按时间线整理的需求决策史）
3. `src/routes/__root.tsx` `src/routes/project.$projectId.tsx`（layout 防灰屏机制）
4. `src/integrations/supabase/types.ts`（数据库结构真理）

### 9.2 你接手时**不要**做的事

- ❌ 不要改 `routeTree.gen.ts`、`client.ts`、`types.ts`、`.env`（会被覆盖）
- ❌ 不要把"技术负责人"加回去
- ❌ 不要在工法列表页顶部再加跨模块入口
- ❌ 不要给审阅人/专家加阶段 5 的写权限
- ❌ 不要给申报书审阅人加确认弹窗
- ❌ 不要让一个项目创建多个工法（除非完成阶段表 `project_id → method_id` 迁移）
- ❌ 不要用 localStorage 作为业务数据主源（角色 URL 参数与 workspace 信号除外）
- ❌ 不要写裸色（`bg-red-500`），用 `text-brand` 等 token
- ❌ 不要直接 `data.xxx.map`，必须 `(data?.xxx ?? []).map`

### 9.3 你接手时**优先**要做的事

按价值排序：

1. **接 Supabase Auth**：把 `?role=xxx` 演示位换成真实登录态 + 服务端校验
2. **收紧 RLS**：当前所有表 `using true`，按角色矩阵收紧
3. **持久化评审任务评论**：把 `features/review-tasks/store.ts` 的内存 mock 改成数据库表
4. **接入工法正文**：`features/document/mockData.ts` 还是假数据，需要建 `document_*` 表并迁移
5. **`current_stage` 自动同步**：写数据库触发器，根据各阶段表状态推算
6. **阶段表迁 `method_id`**：一次性迁移所有 `project_id` → `method_id`，然后放开 1 project N method
7. **完善角色首页**：`/author /tech-lead /expert` 现在是占位
8. **真正的 workspace/多租户**：建 `workspaces` 表 + `members` 表

### 9.4 常见 build error 的预防

- `<Link to="/projects">` **必须**带 `search={{ role }}`（`/projects` 路由把 role 设为必填 search）
- `useNavigate` 跳 `/projects` 同理：`navigate({ to: "/projects", search: { role } })`
- 任何 enum 新增值，记得同步 `_LABEL` `_STYLE` 两个 record，否则运行时出 undefined

### 9.5 调试灰屏 Checklist（按顺序排查）

1. 看 `code--read_runtime_errors`，查 hydration mismatch / TypeError
2. 检查最近改的页面是否有 `data.xxx.map` 没兜底
3. 检查 `<Link to="/projects">` 是否漏 `search`
4. 检查浏览器扩展（`__root.tsx` 已有防御）
5. 检查 workspace 切换时 layout `key` remount 是否生效

---

## 10. 仓库结构速查

```
src/
├── routes/                        # 文件即路由（21 个路由）
│   ├── __root.tsx                 # 全局 layout（hydration gate + ErrorBoundary）
│   ├── index.tsx                  # /  登录
│   ├── projects.tsx               # /projects 工法列表
│   ├── manager.tsx                # /manager 管理首页
│   ├── admin.templates.tsx        # /admin/templates 模板管理
│   ├── review-tasks.tsx           # /review-tasks 评审任务工作台
│   ├── review-results.tsx         # /review-results 评审结果工作台
│   ├── project.$projectId.tsx     # 项目详情 layout（防灰屏）
│   ├── project.$projectId.index.tsx
│   ├── project.$projectId.{document,photos,application,review,result,roster}.tsx
│   └── project.$projectId.revision-{method,photo,application}.tsx
├── features/                      # 业务模块（API + 类型 + 子组件）
│   ├── methods/        # 工法主数据
│   ├── document/       # 工法正文（含子组件 ActionPanel/CommentSection/HistoryDialog…）
│   ├── photos/
│   ├── applications/
│   ├── review-results/
│   ├── review-tasks/   # 评论 mock store
│   ├── author-roster/
│   ├── revision/       # 阶段 5 全部
│   └── templates/
├── components/
│   ├── ErrorBoundary.tsx
│   └── ui/             # shadcn 全套
├── integrations/supabase/         # client.ts / types.ts 自动生成
├── styles.css                     # Tailwind v4 + design tokens (oklch)
└── routeTree.gen.ts               # 自动生成
docs/
├── PRD.md                         # 时间线整理的需求决策版
└── PROJECT_OVERVIEW.md            # 本文：代码现状对照版
supabase/
└── config.toml                    # 项目级配置（不可改 project-level 项）
```

---

**最后更新**：2026-04-26
**与代码状态一致性**：100%（所有路由/表/字段都已对照实际文件验证）
