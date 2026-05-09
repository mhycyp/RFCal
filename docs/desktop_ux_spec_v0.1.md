# RFCal v0.1 桌面端界面规格

## 1. 产品形态

RFCal v0.1 是一款本地桌面软件，核心界面应围绕“射频链路”本身展开。打开软件后，用户应该直接进入可编辑的链路工作台，而不是进入宣传页或复杂首页。

第一版界面目标：

- 比 SysCal4 更清晰、更现代
- 保留横向链路阅读方式
- 支持快速录入和快速复核
- 让总结果、逐级结果和风险模块一眼可见
- 支持导出链路框图和计算表

## 2. 主窗口布局

主窗口采用五区布局：

```text
+--------------------------------------------------------------------------------+
| Top Bar: Project / Save / Undo / Redo / Export / Units / Settings              |
+-------------------+--------------------------------------+---------------------+
| Component Library | Link Canvas                          | Properties Panel    |
|                   |                                      |                     |
|                   | [Stage] -> [Stage] -> [Stage]        | Selected Stage      |
|                   |                                      | Parameters          |
+-------------------+--------------------------------------+---------------------+
| Result Summary: Gain / NF / Pout / OP1dB / Margin / Limiting Stage             |
+--------------------------------------------------------------------------------+
| Stage Table: index, name, Pin, Gain, Pout, NF, OP1dB, margin, cumulative gain   |
+--------------------------------------------------------------------------------+
```

建议默认比例：

- 左侧器件库：220 px
- 右侧属性面板：320 px
- 底部结果区：260 px，可折叠
- 中央画布占用剩余空间

## 3. 顶部工具栏

顶部工具栏包含：

- 新建项目
- 打开项目
- 保存
- 另存为
- 撤销
- 重做
- 导出
- 单位设置
- 计算设置

工具栏应使用图标按钮为主，文字标签只用于关键动作或当前项目名。

项目标题显示格式：

```text
ProjectName.rfcal
```

未保存时显示未保存状态。

## 4. 左侧器件库

左侧器件库分为两部分：

- 基础模块
- 用户器件库

### 4.1 基础模块

v0.1 预置：

- Input
- Cable
- Attenuator
- Amplifier
- Filter
- Switch
- Mixer
- Splitter/Combiner
- Output

### 4.2 用户器件库

用户可以把常用模块保存为模板，例如：

```text
GKD102A000 400 switch
ILA-0118C amplifier
GSD0010200 RF attenuator
```

v0.1 可先把器件库保存在本地 JSON 文件中。

## 5. 中央链路画布

中央画布是主工作区，采用横向信号流：

```text
Input -> Module 1 -> Module 2 -> ... -> Output
```

### 5.1 画布交互

必须支持：

- 从器件库拖拽模块到链路
- 选中模块
- 删除模块
- 复制模块
- 拖拽调整模块顺序
- 缩放画布
- 横向滚动长链路
- 自动重新计算

### 5.2 模块卡片

模块卡片应紧凑，适合长链路横向排列。

基础显示：

```text
Name
Model
Gain  -1.20 dB
NF     1.20 dB
OP1dB  60.00 dBm
Pout  -46.20 dBm
```

卡片状态：

- 正常：中性边框
- 参数缺失：黄色提示
- 接近压缩：橙色提示
- 已超过 P1dB：红色提示
- 当前选中：高亮边框

### 5.3 长链路阅读

SysCal4 的优势是能横向快速扫完整条链路。RFCal 应保留这种阅读效率。

长链路处理：

- 顶部可显示小地图或横向滚动条
- 支持适配窗口宽度
- 支持按模块类型折叠显示
- 支持导出时自动分页或生成长图

## 6. 右侧属性面板

选中模块后，右侧面板显示可编辑字段。

### 6.1 基础字段

- 名称
- 型号
- 类型
- Gain
- NF
- OP1dB
- 频率下限
- 频率上限
- 备注

### 6.2 输入体验

输入框应显示单位后缀：

```text
Gain [dB]
NF [dB]
OP1dB [dBm]
```

损耗器件可提供快捷输入：

```text
Insertion Loss = 1.2 dB
自动保存为 Gain = -1.2 dB
```

### 6.3 参数校验

需要即时提示：

- Gain 为空
- NF 为空且无法自动推导
- OP1dB 为空
- 数值格式非法
- 频率范围上下限冲突

## 7. 结果摘要栏

结果摘要栏固定在画布下方，优先显示用户最关心的总结果：

```text
Total Gain: -48.00 dB
Total NF: 8.81 dB
Final Pout: 3.00 dBm
Output P1dB: 48.00 dBm
Margin: 45.00 dB
Limit: ILA-0118C
```

摘要栏支持颜色状态：

- 裕量大于 10 dB：正常
- 裕量 3 到 10 dB：注意
- 裕量 0 到 3 dB：警告
- 裕量小于 0 dB：超限

## 8. 底部逐级结果表

底部表格用于工程复核，应支持复制和导出。

列：

- Index
- Name
- Model
- Type
- Pin dBm
- Gain dB
- Pout dBm
- NF dB
- OP1dB dBm
- Margin dB
- Cumulative Gain dB

表格能力：

- 按列排序
- 复制选中行
- 导出 CSV
- 点击行后选中画布模块
- 缺失参数高亮

## 9. 项目文件

v0.1 使用 `.rfcal` 文件保存项目，本质为 JSON。

项目内容：

- 项目名称
- 创建时间
- 修改时间
- 链路输入参数
- 模块列表
- 用户布局位置
- 显示设置

示例结构：

```json
{
  "version": "0.1",
  "projectName": "TRX_1_20",
  "linkInput": {
    "inputPowerDbm": -45,
    "bandwidthMHz": 0.03,
    "temperatureK": 290,
    "sourceImpedanceOhm": 50
  },
  "stages": []
}
```

## 10. 导出能力

v0.1 支持：

- SVG 链路框图
- PNG 链路框图
- CSV 逐级结果
- PDF 简版报告

### 10.1 链路框图导出

导出图应包含：

- 项目名
- 输入参数摘要
- 横向链路模块
- 每个模块的 Gain / NF / OP1dB / Pout
- 总结果摘要

### 10.2 CSV 导出

CSV 应包含：

- 链路输入参数
- 总结果
- 逐级结果表

### 10.3 Visio 方向

v0.1 不直接承诺 `.vsdx` 原生导出。建议先实现 SVG/PDF，后续研究：

- 通过 SVG 导入 Visio
- 生成 Draw.io XML
- 使用 VSDX 文件结构生成基础 Visio 图

## 11. 键盘快捷键

建议支持：

| 快捷键 | 动作 |
| --- | --- |
| Cmd/Ctrl + N | 新建 |
| Cmd/Ctrl + O | 打开 |
| Cmd/Ctrl + S | 保存 |
| Cmd/Ctrl + Z | 撤销 |
| Cmd/Ctrl + Shift + Z | 重做 |
| Delete | 删除选中模块 |
| Cmd/Ctrl + D | 复制选中模块 |
| Cmd/Ctrl + E | 导出 |

## 12. 技术实现建议

推荐：

- Tauri：桌面壳、本地文件访问、轻量打包
- React + TypeScript：主界面
- React Flow：链路画布
- Zustand：前端状态管理
- TanStack Table：逐级结果表
- Vitest：计算引擎单元测试

代码结构建议：

```text
src/
  app/
  components/
  engine/
  models/
  export/
  fixtures/
```

计算引擎放在 `src/engine/`，不得依赖 React。

## 13. MVP 开发切片

建议按以下顺序开发：

1. 数据模型和计算引擎
2. 示例链路 JSON
3. 基础桌面界面骨架
4. 横向链路画布
5. 属性编辑面板
6. 结果摘要栏和逐级表格
7. 项目保存/打开
8. SVG/CSV 导出
9. 单元测试和示例校验

## 14. v0.1 验收场景

验收时至少跑通：

- 新建一个含 5 级模块的接收链路
- 修改输入功率后，所有 Pout 实时更新
- 修改某级 Gain 后，总增益和后续所有 Pout 实时更新
- 修改某级 NF 后，级联 NF 实时更新
- 修改某级 OP1dB 后，限制级和压缩裕量实时更新
- 保存为 `.rfcal` 后重新打开，数据一致
- 导出 SVG 后可看清模块和结果
- 导出 CSV 后可复核逐级结果
