# LEGO Set Explorer 优化架构设计

> 版本: 2.0 | 日期: 2026-06-09 | 架构师: 高见远

---

## Part A: 系统设计

### 1. 实现方案

#### 核心技术挑战

1. **InstancedMesh 迁移**：当前每个 stud 独立创建 `CylinderGeometry + Mesh`，32×32 底板产生 1024 个 draw calls。需替换为按颜色分桶的 `InstancedMesh`，将 N×M draw calls 降至 N（颜色数）。
2. **Raycasting 性能**：`hitScene()` 遍历场景所有子 mesh，50+ 积木时卡顿。需将非选中积木的 body mesh 合并为单个 `BufferGeometry`，raycasting 仅对合并 mesh + 选中/ghost mesh 执行。
3. **Builder 代码模块化**：2630 行内联 JS 需拆分为独立 ES Module 文件，同时保持 Three.js importmap 不变、向后兼容已保存数据。
4. **侧栏 UI 重设计**：纯 CSS 方案（无框架），增大字体/触摸目标，手风琴折叠面板，卡片式按钮。

#### 框架与库选型

| 选型 | 理由 |
|------|------|
| 纯静态 HTML + ES Modules | 5 页面规模无需 SPA 框架；ES Modules 原生浏览器支持 |
| Three.js 0.165.0（不变） | 保持现有 importmap，避免版本升级风险 |
| modern-normalize | 替换 2010 年 html5reset.css，提供现代 CSS Reset |
| THREE.MeshBVH（可选 P2） | Raycasting 极端优化；Phase 2 再评估是否需要 |

#### 架构模式

- **模块模式**：每个 JS 文件是一个 ES Module，导出函数/常量/类
- **单例状态**：`placedBricks`、`brickHistory` 等状态在 `index.js` 中维护，通过函数参数传递
- **发布-订阅**：状态变更通过回调函数通知相关模块（如 stud 渲染器、统计面板）

---

### 2. 文件清单

#### 新增文件

```
css/builder.css                  — Builder 页面独立样式（从 inline 提取 + 侧栏重设计）
js/builder/constants.js          — 颜色、尺寸常量 + DEBUG 开关
js/builder/scene.js              — Three.js 场景初始化（renderer, camera, lights, grid, shadow）
js/builder/stud-renderer.js      — InstancedMesh stud 批量渲染管理器
js/builder/mesh-builders.js      — 各类型积木 mesh 构建函数
js/builder/placement.js          — 放置/删除/撤销 + 物理检测（checkSupport, getBaseY, has3DOverlap）
js/builder/ghost.js              — Ghost 预览 + snapToGrid（合并后）
js/builder/interaction.js        — 指针事件 + raycasting + 选择/旋转
js/builder/instructions.js       — Build Steps 步骤图逻辑
js/builder/stats.js              — 统计面板逻辑
js/builder/save-load.js          — 保存/加载构建数据
js/builder/mobile.js             — 移动端工具栏逻辑
js/builder/index.js              — 入口模块，初始化 + UI 绑定
```

#### 修改文件

```
builder.html                     — 移除 inline CSS/JS，改为 link + module script 引用
js/state.js                      — 移除 console.log 残留
css/style.css                    — Browse/Compare 头部统一 + 导航动画
css/html5reset.css               — 替换为 modern-normalize
browse.html                      — 头部样式统一
compare.html                     — 头部样式统一
index.html                       — 添加 favicon + 页面过渡
my-sets.html                     — 添加 favicon
```

---

### 3. 数据结构与接口

```mermaid
classDiagram
    class Constants {
        +LEGO_COLORS: Array~{name,hex}~
        +BRICK_H: float = 1.2
        +PLATE_H: float = 0.4
        +STUD_RADIUS: float = 0.29
        +STUD_H: float = 0.17
        +DEBUG: boolean = false
        +getStudGridOffsets(w, d, type): Array~{gx,gz}~
    }

    class SceneManager {
        +renderer: WebGLRenderer
        +scene: Scene
        +camera: PerspectiveCamera
        +controls: OrbitControls
        +sunLight: DirectionalLight
        +gridHelper: GridHelper
        +init(container): void
        +updateGrid(bounds): void
        +updateShadowMap(brickCount): void
        +animate(): void
    }

    class StudRenderer {
        +STUD_GEO: CylinderGeometry
        +studMeshes: Map~string, InstancedMesh~
        +rebuildAll(placedBricks): void
        +addStudInstances(brick): void
        +removeStudInstances(color): void
        +dispose(): void
    }

    class MeshBuilder {
        +buildRect(w, d, type, color): Group
        +buildSlope(w, d, color): Group
        +buildRound(w, d, color): Group
        +buildWedge(w, d, color): Group
        +buildArch(color): Group
        +buildDecor(type, color): Group
        +buildInvSlope(w, d, color): Group
        +buildCurve(w, d, color): Group
        +buildSideStudBrick(w, d, color): Group
        +buildCurvedSlope(w, d, color): Group
        +buildTechnicPlate(w, d, color): Group
        +buildCorner(w, d, color): Group
        +buildBaseplate(w, d, color): Group
        +buildBrickMesh(entry): Group
    }

    class Placement {
        +placedBricks: Array~BrickEntry~
        +brickHistory: Array
        +placeBrick(entry): void
        +removeBrick(entry): void
        +undoLast(): void
        +resetAll(): void
        +getBaseY(cellX, cellZ, w, d): float
        +checkSupport(entry): boolean
        +has3DOverlap(entry): boolean
        +hasBrickAbove(entry): boolean
        +getBrickHeight(type): float
    }

    class GhostManager {
        +ghostMesh: Group|null
        +updateGhost(mode, currentW, currentD, currentType, currentColor): void
        +hidePreview(): void
        +snapToGrid(pt, w, d): Vector3
    }

    class InteractionManager {
        +raycaster: Raycaster
        +mergedBodyMesh: Mesh|null
        +selectedEntry: BrickEntry|null
        +hitScene(event): Intersection|null
        +hitBrickEntry(event): BrickEntry|null
        +selectBrick(entry): void
        +clearSelection(): void
        +moveEntry(entry, dx, dz): void
        +rotateSelected(): void
        +rebuildMergedMesh(placedBricks): void
    }

    class InstructionsPanel {
        +buildLayerSteps(): Array~Step~
        +renderStepCanvas(step, canvas): void
        +drawBrickOnCanvas(ctx, entry, scale): void
    }

    class StatsPanel {
        +computeStats(): StatsData
        +renderStatsPanel(data): void
    }

    class SaveLoad {
        +getBrickData(): Array~SerializedBrick~
        +loadBrickData(data): void
        +initDialogHandlers(): void
    }

    class MobileUI {
        +initMobileToolbar(): void
        +showColorPopup(): void
        +showShapePopup(): void
    }

    class BuilderApp {
        +mode: string
        +currentColor: string
        +currentW: int
        +currentD: int
        +currentType: string
        +init(): void
        +setMode(mode): void
        +setColor(color): void
        +setShape(w, d, type): void
    }

    class BrickEntry {
        +cellX: int
        +cellZ: int
        +posY: float
        +w: int
        +d: int
        +type: string
        +color: string
        +mesh: Group
    }

    BuilderApp --> Constants : uses
    BuilderApp --> SceneManager : owns
    BuilderApp --> StudRenderer : owns
    BuilderApp --> MeshBuilder : uses
    BuilderApp --> Placement : owns
    BuilderApp --> GhostManager : owns
    BuilderApp --> InteractionManager : owns
    BuilderApp --> InstructionsPanel : uses
    BuilderApp --> StatsPanel : uses
    BuilderApp --> SaveLoad : uses
    BuilderApp --> MobileUI : uses

    Placement --> BrickEntry : manages
    StudRenderer --> Constants : uses
    MeshBuilder --> Constants : uses
    InteractionManager --> BrickEntry : selects
    GhostManager --> Placement : reads
    InstructionsPanel --> Placement : reads
    StatsPanel --> Placement : reads
    SaveLoad --> Placement : reads/writes
    SceneManager --> StudRenderer : attaches to scene
```

---

### 4. 程序调用流程

#### 4.1 放置积木流程（InstancedMesh 优化后）

```mermaid
sequenceDiagram
    actor User
    participant App as BuilderApp
    participant Ghost as GhostManager
    participant Place as Placement
    participant Mesh as MeshBuilder
    participant Stud as StudRenderer
    participant Scene as SceneManager
    participant Interact as InteractionManager

    User->>App: 点击视口
    App->>Interact: hitScene(event)
    Interact->>Interact: raycaster.intersectObject(mergedBodyMesh)
    Interact-->>App: intersection point

    App->>Ghost: snapToGrid(point, w, d)
    Ghost-->>App: snapped position

    App->>Place: placeBrick(entry)
    Place->>Place: getBaseY(cellX, cellZ, w, d)
    Place->>Place: checkSupport(entry)
    Place->>Place: has3DOverlap(entry)

    alt 放置合法
        Place->>Mesh: buildBrickMesh(entry)
        Note over Mesh: 不再创建独立 stud mesh
        Mesh-->>Place: body Group (无 studs)

        Place->>Stud: rebuildAll(placedBricks)
        Note over Stud: 按颜色分桶创建 InstancedMesh
        Stud->>Scene: 更新 stud InstancedMesh 到场景

        Place->>Interact: rebuildMergedMesh(placedBricks)
        Note over Interact: 合并所有 body mesh 为单个 BufferGeometry

        App->>Ghost: updateGhost(...)
        App->>Scene: updateGrid(bounds)
        App->>Scene: updateShadowMap(brickCount)
    else 放置非法
        App-->>User: 无操作/提示
    end
```

#### 4.2 初始化流程

```mermaid
sequenceDiagram
    participant HTML as builder.html
    participant App as BuilderApp
    participant Const as Constants
    participant Scene as SceneManager
    participant Stud as StudRenderer
    participant Place as Placement
    participant Ghost as GhostManager
    participant Interact as InteractionManager
    participant Save as SaveLoad
    participant Mobile as MobileUI

    HTML->>App: script module 加载
    App->>Const: 读取常量配置
    App->>Scene: init(container)
    Scene->>Scene: 创建 renderer, camera, controls, lights
    Scene->>Scene: 创建初始 GridHelper(16, 16)
    Scene->>Scene: 设置 shadow map 1024×1024

    App->>Stud: init()
    Note over Stud: 预创建共享 STUD_GEO

    App->>Place: init()
    App->>Ghost: init()
    App->>Interact: init(scene, camera)

    App->>Save: initDialogHandlers()
    App->>Mobile: initMobileToolbar()

    App->>App: 绑定 UI 事件（模式/颜色/形状按钮）
    App->>Scene: animate() 启动渲染循环
```

---

### 5. 不明确之处与假设

| # | 不明确之处 | 假设 |
|---|-----------|------|
| 1 | `checkSupport()` 是否依赖 stud mesh 的 3D 位置？ | 假设否——支撑检测基于 `getStudGridOffsets()` 返回的逻辑坐标，不需要 3D mesh。InstancedMesh 仅影响渲染，不影响逻辑 |
| 2 | InstancedMesh 的 stud 是否需要参与 raycasting？ | 假设否——当前 `hitScene()` 主要检测 body mesh 用于放置，stud 不需要被点击 |
| 3 | 用户是否在 `file://` 协议下使用？ | 假设否——importmap + CDN 已要求 HTTP 服务器，本地模块导入不会有 CORS 问题 |
| 4 | 旧版保存数据中是否含未知 type 字段？ | 假设是——`loadBrickData()` 需对未知 type 做容错处理，默认当作 rect |
| 5 | 移动端工具栏 popup 的层级管理？ | 假设使用简单的 z-index + click-outside-close，不引入第三方 popup 库 |
| 6 | `buildLayerSteps()` 缓存策略的失效条件？ | 假设仅在 `placeBrick/removeBrick/undoLast/resetAll` 时失效，不在每帧检查 |

---

## Part B: 任务分解

### 6. 所需依赖包

```
- modern-normalize@^2.0.0: 替换 html5reset.css 的现代 CSS Reset
- three@0.165.0: 3D 渲染引擎（已有，不升级）
```

> 注：本项目为纯静态 HTML 站点，无 npm 构建流程。`modern-normalize` 通过 CDN 引入（`<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/modern-normalize@2/modern-normalize.min.css">`），替换 `css/html5reset.css` 的引用。Three.js 保持现有 importmap CDN 配置不变。

---

### 7. 任务列表（按依赖顺序）

#### T01: 项目基础设施 + Builder 代码模块化

**源文件**：
- `css/builder.css`（新建 — 从 builder.html 提取全部 inline CSS）
- `css/html5reset.css`（修改 — 替换为 modern-normalize CDN 引用）
- `builder.html`（修改 — 移除 inline CSS/JS，改为 link + module script）
- `js/state.js`（修改 — 移除 console.log，添加 DEBUG 开关）
- `js/builder/constants.js`（新建 — LEGO_COLORS, BRICK_H, PLATE_H, STUD_*, DEBUG）
- `js/builder/scene.js`（新建 — 场景初始化、渲染循环、动态网格/阴影骨架）
- `js/builder/index.js`（新建 — 入口模块，导入所有子模块，初始化 + UI 绑定）

**依赖**：无

**优先级**：P0

**详细子任务**：
1. 从 builder.html `<style>` 提取所有 CSS → `css/builder.css`，builder.html 添加 `<link>` 引用
2. 替换 `css/html5reset.css` 引用为 modern-normalize CDN
3. 在 builder.html 中将 2630 行 inline `<script>` 拆分为模块文件：
   - `constants.js`：LEGO_COLORS 数组、BRICK_H/PLATE_H/STUD_* 常量、getStudGridOffsets()、DEBUG 开关
   - `scene.js`：renderer/camera/controls/lights/grid 初始化、animate()、updateGrid()骨架、updateShadowMap()骨架
   - `index.js`：主入口，导入子模块，初始化所有组件，绑定 UI 事件
   - 其余函数暂放在 index.js 中（后续任务逐步迁移）
4. 移除 `js/state.js` 中所有 console.log，替换为 `DEBUG && console.log()`
5. 合并 `snapToGrid(pt)` 和 `snapToGridGeneric(pt, w, d)` 为 `snapToGrid(pt, w?, d?)`，w/d 默认取 currentW/currentD
6. 验证：5 个页面正常加载，Builder 功能完整不变

---

#### T02: Builder 渲染性能优化（InstancedMesh + 动态网格 + 动态阴影）

**源文件**：
- `js/builder/stud-renderer.js`（新建 — InstancedMesh stud 批量渲染管理器）
- `js/builder/mesh-builders.js`（新建 — 从 index.js 迁移各类型积木构建函数）
- `js/builder/scene.js`（修改 — 实现动态网格和动态阴影贴图逻辑）

**依赖**：T01

**优先级**：P0

**详细子任务**：
1. 创建 `stud-renderer.js`：
   - 预创建共享 `STUD_GEO = new THREE.CylinderGeometry(STUD_RADIUS, STUD_RADIUS, STUD_H, 14)`
   - `rebuildAll(placedBricks)`：按颜色分桶收集所有 stud 世界坐标 → 创建 N 个 InstancedMesh（N=颜色数）
   - `addStudInstances(brick)` / `removeStudInstances(color)`：增量更新（可选，先实现全量 rebuild）
2. 修改 `mesh-builders.js` 中 `addStuds()`：移除独立 stud mesh 创建逻辑，改为仅构建 body mesh（stud 由 StudRenderer 统一管理）
3. 实现 `scene.js` 中 `updateGrid(bounds)`：
   - 计算已放积木边界 + padding(8) → 动态 GridHelper 大小
   - 最小 16×16，移除旧 grid → 创建新 grid
   - debounce 300ms 避免频繁重建
4. 实现 `scene.js` 中 `updateShadowMap(brickCount)`：
   - 0-20 积木：shadow map 1024×1024
   - 20+ 积木：shadow map 2048×2048
   - 仅在积木数跨越阈值时更新（避免每帧重设）
5. 验证：放置 50+ 积木时帧率显著提升，studs 正常渲染

---

#### T03: Builder 交互优化（Raycasting + 侧栏 UI + 移动端 + 新手引导）

**源文件**：
- `js/builder/interaction.js`（新建 — Raycasting 优化 + 选择/旋转/指针事件）
- `js/builder/ghost.js`（新建 — 从 index.js 迁移 ghost 预览逻辑）
- `js/builder/mobile.js`（新建 — 移动端工具栏增强 + 颜色/积木弹窗）
- `js/builder/index.js`（修改 — 集成交互/ghost/移动模块）

**依赖**：T01

**优先级**：P0

**详细子任务**：
1. 创建 `interaction.js`：
   - `rebuildMergedMesh()`：所有非选中积木的 body mesh 合并为单个 BufferGeometry
   - `hitScene()`：仅对 mergedBodyMesh + ghostMesh + selectedMesh 做 raycasting
   - 迁移 selectBrick/clearSelection/moveEntry/rotateSelected
2. 创建 `ghost.js`：
   - 迁移 updateGhost/hidePreview/snapToGrid（已合并版）
   - Ghost mesh 仅包含 body（不含 studs），降低复杂度
3. 创建 `mobile.js`：
   - 添加「颜色」按钮 → 弹出颜色选择 popup（4 列大色块）
   - 添加「积木」按钮 → 弹出积木选择 popup（按分类折叠）
   - 增大触摸目标（min 44px）
4. 新手引导 overlay：
   - 首次打开 Builder 检测 `localStorage.legoBuilderTutorialSeen`
   - 显示半透明 overlay + 操作步骤提示
   - 「开始拼搭」按钮关闭 + 标记已读
5. 快捷键面板优化：默认半透明(opacity 0.3)，hover 全透明度；小屏改为 ? 按钮弹出
6. 验证：50+ 积木时 raycasting 流畅，移动端可用，新手引导正常显示

---

#### T04: Builder UI 重设计（侧栏 + 统计面板 + 保存/加载对话框）

**源文件**：
- `css/builder.css`（修改 — 侧栏重设计样式）
- `builder.html`（修改 — 侧栏 HTML 结构更新）
- `js/builder/stats.js`（新建 — 统计面板逻辑迁移 + 默认展开）
- `js/builder/save-load.js`（新建 — 保存/加载逻辑迁移 + 自定义确认弹窗）
- `js/builder/instructions.js`（新建 — Build Steps 逻辑迁移）

**依赖**：T01

**优先级**：P1

**详细子任务**：
1. 侧栏 HTML 结构更新：
   - 品牌头部区域
   - Mode 区域：增大按钮 + 图标
   - Shapes 区域：卡片式按钮 + 手风琴折叠面板（Basic/Slope/Special/Plate 分类）
   - Color 区域：4 列大色块网格（增大圆形尺寸）
   - Actions 区域：品牌色渐变按钮
2. 侧栏 CSS 重设计：
   - 基础字体 0.66rem → 0.875rem（14px）
   - 按钮最小高度 36px，颜色选择器 min 44px
   - 手风琴折叠：`max-height` + `overflow: hidden` + CSS transition
   - 卡片式积木按钮：border + hover shadow + active 缩放
3. 创建 `stats.js`：
   - 迁移 computeStats/renderStatsPanel
   - 有积木时默认展开统计摘要
   - 无积木时显示空态提示
4. 创建 `save-load.js`：
   - 迁移 getBrickData/loadBrickData
   - Load 对话框重设计：列表项 + 「加载」按钮 + 「删除」按钮
   - 替换 `confirm()` 为自定义确认弹窗（与站点风格一致）
5. 创建 `instructions.js`：迁移 buildLayerSteps/renderStepCanvas/drawBrickOnCanvas + 添加缓存
6. 验证：侧栏视觉效果提升，移动端布局正常，保存/加载功能不变

---

#### T05: 全站统一（头部样式 + 导航动画 + favicon + 响应式）

**源文件**：
- `css/style.css`（修改 — 头部统一 + 导航动画）
- `browse.html`（修改 — 头部样式替换）
- `compare.html`（修改 — 头部样式替换）
- `index.html`（修改 — favicon + 页面过渡）
- `my-sets.html`（修改 — favicon + 页面过渡）

**依赖**：T01

**优先级**：P1

**详细子任务**：
1. 统一 Browse/Compare 页面头部：
   - 将 `intro-header` 替换为 `section-heading` 风格
   - 统一背景色（与 iPieces Hero 一致）、间距、字体大小
2. 导航栏移动端动画：
   - 汉堡菜单展开/收起添加 `slide-down` 动画（`max-height` + `transition`）
3. 添加 favicon：
   - 创建 LEGO 风格 favicon（SVG 或 ICO）
   - 所有 5 个 HTML 页面添加 `<link rel="icon">`
4. Compare 页面表格响应式：
   - 添加横向滚动容器 + 滚动提示箭头
5. 验证：5 页面视觉统一，导航动画流畅，favicon 显示

---

### 8. 共享知识

- **数据格式向后兼容**：已保存构建数据格式 `{cellX, cellZ, posY, w, d, type, color}` 不变；新增字段使用默认值
- **localStorage keys 不变**：`legoSavedBuilds`、`legoCompareList` 等 key 保持一致
- **DEBUG 开关**：所有模块使用 `import { DEBUG } from './constants.js'`，用 `DEBUG && console.log(...)` 替代残留 console.log
- **InstancedMesh stud 不参与 raycasting**：只有 body mesh 参与 hit test，studs 仅影响视觉渲染和逻辑支撑检测
- **Three.js importmap 不变**：builder.html 中 `three@0.165.0` 的 importmap 配置保持原样
- **所有模块使用 ES Module**：`import/export` 语法，`<script type="module">` 加载
- **CSS 变量约定**：使用 `--builder-*` 前缀定义 Builder 专属 CSS 变量，避免与全局 `style.css` 冲突
- **合并 mesh 策略**：`rebuildMergedMesh()` 在每次 placeBrick/removeBrick 后调用，debounce 100ms
- **stud 世界坐标计算**：`StudRenderer` 使用与 `getStudGridOffsets()` 相同的逻辑计算 stud 位置，确保渲染位置与支撑检测逻辑一致

---

### 9. 任务依赖图

```mermaid
graph LR
    T01[T01: 项目基础设施<br/>+ Builder 代码模块化]
    T02[T02: 渲染性能优化<br/>InstancedMesh + 动态网格/阴影]
    T03[T03: 交互优化<br/>Raycasting + 移动端 + 引导]
    T04[T04: UI 重设计<br/>侧栏 + 统计 + 保存/加载]
    T05[T05: 全站统一<br/>头部 + 导航 + favicon]

    T01 --> T02
    T01 --> T03
    T01 --> T04
    T01 --> T05

    style T01 fill:#ff6b6b,color:#fff
    style T02 fill:#ffd93d,color:#333
    style T03 fill:#6bcb77,color:#fff
    style T04 fill:#4d96ff,color:#fff
    style T05 fill:#9b59b6,color:#fff
```

> **说明**：T01 是所有后续任务的基础（提供模块化骨架），T02-T05 之间相互独立，可并行实施。推荐实施顺序：T01 → T02 → T03 → T04 → T05。
