# LEGO Set Explorer 全站优化 PRD

> 版本: 1.0 | 日期: 2026-06-09 | 主理人: 齐活林

## 1. 优化目标

将 LEGO Set Explorer 从「课程作业级」提升到「产品级」体验，重点：
- **Builder 页面**：性能提升 3-5x，UI/UX 达到 BrickLink Studio 级专业感
- **全站视觉**：统一 iPieces 风格，消除风格不一致
- **交互流畅度**：操作响应 < 100ms，移动端可用
- **代码质量**：Builder 代码模块化，消除 console.log 残留

## 2. 问题清单

### P0 — 必须修复（阻塞核心体验）

| # | 页面 | 问题 | 影响 | 建议方案 |
|---|------|------|------|---------|
| P0-1 | Builder | 每个 stud 独立创建 CylinderGeometry + Mesh → 大模型（32×32 底板 1024 个 mesh）帧率暴跌 | 性能 | InstancedMesh 批量渲染 studs；geometry 缓存 |
| P0-2 | Builder | raycaster 遍历所有子 mesh 做 hit test → 放置 50+ 积木后明显卡顿 | 性能 | 合并静态 mesh 为 BufferGeometry；或用 BVH 加速 |
| P0-3 | Builder | 2630 行 JS 全内联在 HTML → 难维护、无法做 tree-shaking | 代码质量 | 拆分为 js/builder-core.js（模块化） |
| P0-4 | Builder | 侧栏控件字体 0.66rem，颜色选择器太小，积木分类间距过密 | UI | 重新设计侧栏布局，增大控件尺寸和间距 |
| P0-5 | Builder | 移动端底部工具栏仅 5 按钮，缺少颜色/积木选择入口 | UX | 添加「颜色」和「积木」快捷入口到移动端工具栏 |
| P0-6 | Builder | 无新手引导 → 新用户不知如何开始拼搭 | UX | 首次打开显示欢迎 overlay + 操作提示 |

### P1 — 应该优化（明显改善体验）

| # | 页面 | 问题 | 影响 | 建议方案 |
|---|------|------|------|---------|
| P1-1 | Builder | snapToGrid 和 snapToGridGeneric 几乎重复 | 代码质量 | 合并为一个带参数的函数 |
| P1-2 | Builder | loadBrickData 大量 console.log 残留 | 代码质量 | 移除或替换为可开关的 debug flag |
| P1-3 | Builder | 阴影贴图固定 2048×2048 → 小场景浪费 GPU | 性能 | 根据积木数量动态调整（0-20: 1024, 20+: 2048） |
| P1-4 | Builder | Grid 200×200 过大 → 大部分空白 | 性能 | 动态网格，根据已放积木范围 + padding 计算 |
| P1-5 | Builder | buildLayerSteps() 每次 updateCount 都重算 | 性能 | 缓存结果，仅在积木变化时重算 |
| P1-6 | Builder | 两步加载确认（先点击高亮，再点击确认）→ UX 混乱 | UX | 改为：列表项 + 「加载」按钮 + 确认弹窗 |
| P1-7 | Builder | 快捷键面板常驻占屏幕右下角 | UX | 改为可折叠/半透明，hover 时显示 |
| P1-8 | 全站 | Browse/Compare 页面头部仍用旧式 intro-header 样式，与 iPieces Hero 不统一 | UI | 统一为 section-heading 风格 |
| P1-9 | 全站 | html5reset.css 使用 2010 年版本，hr 颜色硬编码 #dc9292 | 代码质量 | 更新为现代 CSS Reset（如 modern-normalize） |
| P1-10 | Builder | 保存对话框使用原生 confirm() | UX | 改为自定义确认弹窗（与站点风格一致） |
| P1-11 | Builder | 统计面板默认折叠，新用户不知道 | UX | 有积木时默认展开摘要 |
| P1-12 | 全站 | 导航栏移动端汉堡菜单无过渡动画 | UI | 添加 slide-down 动画 |

### P2 — 锦上添花

| # | 页面 | 问题 | 影响 | 建议方案 |
|---|------|------|------|---------|
| P2-1 | Builder | 无暗色主题 | UI | 添加 dark mode toggle |
| P2-2 | Builder | 截图只支持 PNG 白底 | UX | 支持透明背景选项 |
| P2-3 | Builder | 无批量操作（多选删除/移动） | UX | 框选或 Ctrl+点击多选 |
| P2-4 | Builder | 步骤图纸 canvas 固定 218px 宽 | UI | 自适应侧栏宽度 |
| P2-5 | 全站 | Compare 页面表格缺少响应式处理 | UI | 移动端横向滚动提示 |
| P2-6 | 全站 | 无页面切换过渡动画 | UI | 添加 fade 过渡 |
| P2-7 | Builder | 无撤销重做栈（只有单步 undo） | UX | 实现完整 undo/redo 栈 |
| P2-8 | 全站 | favicon 缺失 | UI | 添加 LEGO 风格 favicon |

## 3. Builder 侧栏 UI 重设计方案

### 当前问题
- 字体 0.66rem 太小，不可读
- 颜色选择器圆形按钮太小
- 积木分类之间间距不够
- 按钮样式单调

### 建议方案
```
┌──────────────────────┐
│ 🧱 LEGO Builder       │ ← 品牌 header
├──────────────────────┤
│ Mode                  │
│ [👁View] [✏Place]    │ ← 增大按钮，加图标
│ [🗑Delete] [🎯Select] │
├──────────────────────┤
│ Shapes                │
│ ┌──┐┌──┐┌──┐┌──┐     │ ← 卡片式按钮，更大的触摸目标
│ │1×1││1×2││1×3││1×4│ │
│ └──┘└──┘└──┘└──┘     │
│ ...分类折叠面板...     │ ← 手风琴式折叠，减少滚动
├──────────────────────┤
│ Color                 │
│ 🔴🟡🔵🟢⚪⚫         │ ← 更大的色块，4 列网格
│ 🔘🟤🟦🟣🟩🟨         │
├──────────────────────┤
│ Actions               │
│ [↩Undo] [🔄Reset]    │
│ [📸Screenshot] [💾Save]│
└──────────────────────┘
```

## 4. 性能优化详细方案

### Builder InstancedMesh 策略
```javascript
// Before: 每个 stud 独立 mesh（N 个积木 × M 个 studs = N×M 个 draw calls）
const stud = new THREE.Mesh(studGeo, studMat);
grp.add(stud);

// After: 同色 studs 合并为 InstancedMesh（1 draw call per color）
const instancedStuds = new THREE.InstancedMesh(studGeo, studMat, maxCount);
// 通过 setMatrixAt 设置每个 stud 的变换
```

### Raycasting 优化
```javascript
// Before: 遍历所有 mesh 子对象
placedBricks.forEach(b => b.mesh.traverse(c => { if (c.isMesh) targets.push(c); }));

// After: 1. 使用 merged static mesh 减少对象数
//        2. 或使用 THREE.MeshBVH 加速射线检测
```

### 动态网格
```javascript
// Before: 固定 200×200 网格
const gridHelper = new THREE.GridHelper(200, 200, ...);

// After: 基于积木范围动态生成
function updateGrid() {
  const bounds = getBuildBounds();
  const padding = 8;
  const size = Math.max(bounds.width, bounds.depth, 16) + padding * 2;
  // 重建 gridHelper
}
```

## 5. 代码重构方案

### Builder 模块拆分
```
js/
  builder/
    index.js          — 入口，初始化 + UI wiring
    constants.js      — LEGO_COLORS, BRICK_H, PLATE_H, STUD_* 等
    scene.js          — Three.js 场景设置（renderer, camera, lights, grid）
    mesh-builders.js  — buildRect, buildSlope, buildRound, etc.
    physics.js        — checkSupport, snapToGrid, getBaseY, has3DOverlap
    interaction.js    — pointer events, keyboard shortcuts, mode management
    instructions.js   — Build Steps 面板逻辑
    stats.js          — Statistics 面板逻辑
    save-load.js      — 保存/加载构建逻辑
    mobile.js         — 移动端工具栏逻辑
```

## 6. 实施优先级

### Phase 1: 基础优化（最高 ROI）
1. Builder 代码拆分（P0-3）
2. InstancedMesh stud 渲染（P0-1）
3. 移除 console.log / 添加 debug flag（P1-2）
4. 侧栏 UI 重设计（P0-4）

### Phase 2: 体验提升
5. 移动端工具栏增强（P0-5）
6. 射线检测优化（P0-2）
7. 新手引导 overlay（P0-6）
8. 动态网格 + 阴影优化（P1-3, P1-4）

### Phase 3: 全站统一
9. Browse/Compare 页面头部统一（P1-8）
10. 导航动画优化（P1-12）
11. Load 对话框优化（P1-6）
12. 快捷键面板优化（P1-7）

## 7. 成功指标

| 指标 | 当前 | 目标 |
|------|------|------|
| Builder 帧率（50 积木） | ~30fps | 60fps |
| Builder 帧率（200 积木） | ~10fps | 30+fps |
| Builder 首次加载 | ~1.5s | <1s |
| 移动端可用性 | 基本不可用 | 可正常拼搭 |
| Lighthouse Performance | ~60 | 85+ |
