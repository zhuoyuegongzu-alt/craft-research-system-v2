# 科研工法管理系统 — 完整 PRD（整合版 v1.0）

> 本文档整合了从项目启动至今的全部需求、设计决策与关键约束，可作为后续开发与重构的"单一事实来源（Single Source of Truth）"。

---

## 0. 总览

**产品定位**：面向中国建筑国企（CSCEC 风格）的"科研工法"全生命周期管理系统，覆盖工法的编制、申报、专家评审、结果录入、成果修订五大阶段。

**视觉风格**：
- 主色：暗红色 `rgb(173,15,9)` ≈ `#AD0F09`（OKLCH 等价值已写入 `src/styles.css` 的 `--brand` / `--primary` / `--ring`）
- Logo：安全帽
- 整体氛围：中国建筑国企，专业、克制、企业级
- 阴影变量：`--shadow-card`
- 排版：行式列表为主，避免大量卡片网格（项目详情、项目列表均改为行布局）

**技术栈**：
- TanStack Start v1（SSR + 文件路由）+ Vite 7 + React 19 + Tailwind v4
- 数据/存储/认证：**Lovable Cloud（Supabase）** —— 早期就明确拍板的决策，不再使用 localStorage
- 路由参数承载角色：所有页面通过 `?role=xxx` 在路由间传递当前角色

---

## 1. 角色体系

| 代码 | 中文名 | 短标签 | 登录后跳转 |
|---|---|---|---|
| `author` | 工法编制人员 | 编制 | `/projects?role=author` |
| `manager` | 工法管理人员 | 管理 | `/manager?role=manager` |
| `tech-lead` | **审阅人**（原"技术负责人"，全局已改名，包括评论区"赵六（技术）"也改成"审阅"） | 审阅 | `/tech-lead?role=tech-lead` |
| `expert` | 专家组成员 | 专家 | `/expert?role=expert` |

> ⚠️ 历史决策：所有"技术负责人"字样必须替换为"审阅人"，包括 `ROLE_LABELS`、评论区身份标签、UI 提示。

---

## 2. 登录 / 注册 / 找回密码

### 2.1 登录页 `/`
- 标题：科研工法管理系统；副标题：支持多角色登录；居中布局
- 输入：账号（邮箱/手机号）、密码
- **必选**：4 个角色单选（radio）
- 主按钮：登录；辅助：注册、忘记密码
- 校验：账号、密码、角色三者必填

### 2.2 `/register` & `/forgot-password`
- 标准表单，最小可用即可

---

## 3. 顶层导航与"管理首页"

每个角色登录后进入对应工作台：`/manager`、`/author`、`/tech-lead`、`/expert`。

**重要原则**：跨模块入口（如"评审任务"）只在管理首页提供，**不**出现在工法列表页等单一模块页面里。当前工法列表页顶部仅保留：
- 左：`[返回管理首页]`
- 右：`[当前角色]` `[退出]`

---

## 4. 工法列表页 `/projects`

### 4.1 列表单位
**列表单位 = 工法（不是项目）**。一个项目下可能有多个工法（过渡期 1:1，见 §11）。
顶部统计：`共 X 个工法`。

### 4.2 工法卡片字段
工法名称 / 所属项目（标签）/ 当前阶段（1-5）/ 主笔人 / 更新时间 / 批次 / 状态标签。

### 4.3 分组与排序
- 一级分组：按"所属项目"聚类
- 二级排序：状态优先级 `进行中 > 待处理 > 未开始 > 已完成 > 已归档`
- 三级排序：`updated_at DESC`

### 4.4 批次筛选
顶部：当前批次（默认）/ 历史批次 / 全部。默认仅显示"当前批次"。

### 4.5 归档机制
状态：`in_progress / pending / not_started / completed / archived`。
- 阶段 5 完成 → 自动 `completed`
- 管理员可手动归档/恢复
- 已归档默认不显示，搜索能查到

### 4.6 搜索
按工法名称 / 项目名称 / 主笔人。范围包含历史与归档。

### 4.7 创建规则
- 仅 `manager` 可见「+ 新建工法」按钮
- 字段：工法名称、所属项目、主笔人、批次
- `current_stage` 默认 1，**不可手动设置**
- 编制人不可创建工法

### 4.8 顶部导航（已收紧）
左：返回管理首页 / 右：当前角色 + 退出。**不再展示「评审任务」入口**。

---

## 5. 项目详情页 `/project/$projectId`

### 5.1 顶部
项目信息（阶段、状态、负责人、批次、更新时间）+ 5 阶段流程条（✔/▶/⏳）。

### 5.2 阶段分组（行布局）

| 阶段 | 名称 | 模块 |
|---|---|---|
| 1 | 工法编制 | 工法正文 + 照片 |
| 2 | 申报材料 | 申报书 + 评审意见单（初稿）|
| 3 | 专家评审 | 评审意见单（定稿）|
| 4 | 结果录入 | 评审结果 + 编制人员名单 |
| 5 | 成果修订 | 工法正文 + 照片 + 申报书 |

### 5.3 阶段锁
- 阶段 1 完成 → 解锁阶段 2
- 阶段 2 完成 → 解锁阶段 3
- 阶段 3 进入即解锁阶段 4（`stage ≥ 3` 即可）
- 阶段 4 **完整完成**（评审结果已录入 + 名单已确认）→ 解锁阶段 5

---

## 6. 模板体系（系统级）

### 6.1 关键决策
- **存储方式**：启用 Lovable Cloud
- **管理入口**：管理首页快捷入口 + `/admin/templates` 两者都做
- **改造范围**：四类模板全部建好，项目侧只接工法正文

### 6.2 四类
工法正文（docx）/ 照片（图片+PDF+Word）/ 申报书 / 评审意见单。

### 6.3 数据
- `templates` 表：`module`(method/photo/application/review) + `kind` + `file_url`
- 文件存 storage bucket
- 项目页面**只读展示**，不参与版本流转
- 移除项目内"上传模板"按钮

---

## 7. 五大业务模块

### 7.1 工法正文 `/project/$id/document`
- V1, V2, V3...，多版本，保留全部历史
- 信息区：当前版本、状态、上传人、更新时间、新版本提醒、`[下载文件]` `[下载模板]`
- 评论区：所有角色可见，区分身份
- **操作权限**：
  - `author`：上传新版本、标记已处理
  - `manager`：上传批注版、通过、退回修改
  - `expert` / `tech-lead`：**不显示操作按钮**，仅评论
- 审阅人特殊：「历史版本」timeline 形式查看编制 ↔ 管理来回提交版本

### 7.2 照片模块 `/project/$id/photos`
- 阶段 2，**只保留当前版本**，必须审核通过才能进入下一阶段
- **数据存储**：Lovable Cloud Storage
- **页面位置**：新增独立路由
- **阶段锁**：项目首页禁用后续模块
- 表 `photo_submissions`(pending/approved) + `photo_files`
- 顶部展示「照片模板区」，来自 `/admin/templates`
- 防崩加固：所有 query 失败 → `[]`

### 7.3 申报书 `/project/$id/application`
- 单文件 + 审核流，参考工法但简化
- 表 `application_submissions`：`file_url / file_name / status(empty|submitted|approved|rejected) / uploader / reviewer / updated_at`
- 接入系统模板
- **只有编制人**显示完整操作；其他角色（含审阅人）只显示"是否上传"，**不显示**"确认编制人员名单修改"等弹窗
- 审阅人查看时**不应弹任何提醒**

### 7.4 评审意见单 `/project/$id/review`（阶段感知）

阶段 2（初稿）：编制人上传初稿 → 状态 未上传/已上传。

阶段 3（定稿）：管理员可下载初稿 / 上传新版本 / 多次修改 / 标记定稿；状态 初稿 → 修改中 → 已确认；显示当前版本（V1/V2）+ 上传人身份。

顶部流程条：阶段 3 名称 = "专家评审"。

### 7.5 评审结果 `/project/$id/result`（阶段 4-A）
- **存储**：持久化到 Lovable Cloud
- **解锁范围**：`stage ≥ 3`
- **入口**：管理首页 + 评审任务工作台顶部
- 表 `review_results`：`project_id (unique)` + `result_type`
- `result_type` 包含 **"公司及集团级工法"**（原"集团级工法"已改名）

### 7.6 编制人员名单 `/project/$id/roster`（阶段 4-B）
- **存储**：持久化到 Lovable Cloud
- **角色字段**：自由文本
- **解锁权限**：仅 `manager`
- **工作台联动**：评审任务工作台新增一列展示名单状态
- 表 `author_rosters`：5 人 JSONB + status(`draft|confirmed`)
- 校验：必须 5 人才能确认；确认前可改；确认后锁定（管理员可解锁）
- 阶段 4 完成 = 评审结果已录入 + 名单已确认

---

## 8. 阶段 5：成果修订

**关键决策**：
- **解锁条件**：阶段 4 完整完成才解锁
- **存储**：全部持久化到 Lovable Cloud
- **申报书弹窗触发**：点击「申报书」卡片才弹
- **路由**：三个独立路由 `/project/$id/revision-{method,photo,application}`

### 8.1 工法正文（多版本）
V1, V2, V3...；状态：未上传 → 已上传 → 修改中 → 已完成；编制：上传新版本；管理：上传 + 直接标记通过。

### 8.2 照片（单版本覆盖）
状态：未上传 / 已上传 / 已完成。

### 8.3 申报书（条件提交）
点击卡片 → 弹窗确认是否需要修订。不需要 → 跳过；需要 → 上传新版本走审核流。

---

## 9. 评审任务工作台 `/review-tasks`

- 入口：仅 `manager` 首页提供（**不放工法列表页顶部**）
- 数据：聚合所有项目的"评审意见单"评论
- 字段：项目名 / 评论内容 / 评论人（专家 or 审阅人）/ 状态（未处理 / 已处理 / 已敦促）/ 阶段（阶段 3）
- 筛选：状态 / 评论人类型；点击 → 对应项目页
- `manager` 标记"已敦促"；`author` 在项目内标记"已处理"，状态实时同步
- **排序**：先按工法（projectId）分组，组内时间倒序，最新在第一条

---

## 10. 数据架构（Lovable Cloud / Supabase）

| 表名 | 作用 | 关键字段 |
|---|---|---|
| `templates` | 系统级模板 | module, kind, file_url |
| `photo_submissions` | 照片项目状态 | project_id, status |
| `photo_files` | 照片文件 | submission_id, file_url |
| `application_submissions` | 申报书 | project_id, file_url, status |
| `review_results` | 评审结果 | project_id (unique), result_type |
| `author_rosters` | 编制人员名单 | project_id, members (jsonb), status |
| `revision_*`(method/photo/application) | 阶段 5 修订记录 | project_id, version, file_url, status |
| `batches` | 批次 | name, is_current |
| `methods` | 工法主数据 | name, project_id (UNIQUE 过渡期), batch_id, lead_author, current_stage, status, archived_at |

存储桶：`templates` / `photos` / `applications` / `revisions`。

---

## 11. 工法/项目关系：过渡期约束（重要）

✅ **过渡期：1 个 project = 1 个 method**（`methods.project_id` 设 UNIQUE）

原因：5 个阶段表全部依赖 `project_id`，多工法会导致阶段数据混在一起。

🚫 **当前禁止**：一个项目创建多个工法。

🔒 **`current_stage` 不是真实数据源**：仅作展示，由阶段流转同步更新，严禁手动维护。

🔮 **后续重构**：把阶段表的 `project_id` → `method_id`，再放开多工法。

---

## 12. 已实施的稳定性加固

- 路由跳转加条件锁，避免 A↔B 死循环
- 跳转放在 `useEffect` 而非 render 阶段
- 全局 `ErrorBoundary` + 路由级 `errorComponent` + `notFoundComponent`
- 所有 query 加空值兜底
- 严格角色校验 `VALID_ROLES`，未知角色重定向回 `/`
- `__root.tsx` mounted gate，避免浏览器扩展引发的 hydration mismatch 灰屏

---

## 13. 决策点速查（你被问过且已拍板的所有问题）

| 议题 | 选择 |
|---|---|
| 模板存储方式 | **启用 Lovable Cloud 后端** |
| 模板管理入口 | 管理首页快捷 + `/admin/templates` 两者都做 |
| 模板改造范围 | 四类全部建好，项目侧只接工法正文 |
| 照片模块数据存储 | Lovable Cloud Storage |
| 照片模块页面位置 | 新增独立路由 |
| 照片模块阶段锁 | 项目首页禁用后续模块 |
| 评审结果存储 | 持久化到 Lovable Cloud |
| 评审结果解锁范围 | `stage ≥ 3` 即解锁 |
| 评审结果工作台入口 | 管理首页 + 评审任务工作台顶部 |
| 名单存储 | 持久化到 Lovable Cloud |
| 名单角色字段 | 自由文本 |
| 名单解锁权限 | 仅 manager |
| 名单工作台联动 | 是，新增一列展示名单状态 |
| 阶段 5 解锁条件 | 阶段 4 完整完成才解锁 |
| 阶段 5 存储 | 全部持久化到 Lovable Cloud |
| 阶段 5 申报书触发 | 点击卡片才弹窗 |
| 阶段 5 路由 | 三个独立路由 `revision-{method,photo,application}` |
| 工法数据模型 | 新建 `methods` 表，过渡期强制 Project↔Method 1:1 |
| 批次 | 独立 `batches` 表 + 当前批次标记 |
| 工法创建权限 | 仅 manager |
| 是否全量迁移阶段表 | **否**，渐进式 |
