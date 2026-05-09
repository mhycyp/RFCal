# RFCal v0.1 计算引擎规格

## 1. 目的

本文档定义 RFCal v0.1 的基础射频链路计算口径。目标是先覆盖 SysCal4 日常使用中最核心的串行链路计算：增益、噪声、输出功率、输出 P1dB 和压缩裕量。

计算引擎必须独立于界面实现，方便后续在桌面端、命令行、批量报告或自动测试中复用。

## 2. v0.1 计算边界

v0.1 只处理单路径串行链路。

支持：

- 每级固定增益或插入损耗
- 每级固定噪声系数
- 每级固定输出 P1dB
- 单一输入功率
- 单一工作带宽
- 常温噪声模型

不支持：

- 多分支功分/合路拓扑
- 频率相关增益曲线
- 混频频率转换和镜像关系
- IP3、杂散、相噪完整分析
- 温度扫描和容差分析

## 3. 基础单位

内部计算应遵守以下单位：

| 参数 | 展示单位 | 内部说明 |
| --- | --- | --- |
| 功率 | dBm | 功率传播用 dB 加减，必要时转 mW |
| 增益 | dB | 放大器为正，损耗器件为负 |
| 噪声系数 | dB | 计算 Friis 时转线性噪声因子 |
| P1dB | dBm | v0.1 使用输出 P1dB |
| 带宽 | MHz | 噪声功率计算时转 Hz |
| 温度 | K | 默认 290 K |

## 4. 输入数据结构

### 4.1 LinkInput

```ts
type LinkInput = {
  inputPowerDbm: number;
  bandwidthMHz: number;
  temperatureK: number;
  sourceImpedanceOhm: number;
};
```

默认值：

```ts
const defaultLinkInput = {
  inputPowerDbm: -45,
  bandwidthMHz: 1,
  temperatureK: 290,
  sourceImpedanceOhm: 50,
};
```

### 4.2 LinkStage

```ts
type StageType =
  | "signal_input"
  | "cable"
  | "attenuator"
  | "amplifier"
  | "filter"
  | "switch"
  | "mixer"
  | "splitter_combiner"
  | "output";

type LinkStage = {
  id: string;
  name: string;
  model?: string;
  type: StageType;
  gainDb: number;
  noiseFigureDb?: number;
  outputP1dBDbm?: number;
  frequencyMinMHz?: number;
  frequencyMaxMHz?: number;
  notes?: string;
};
```

## 5. 默认值和空值处理

### 5.1 Gain

`gainDb` 是必填字段。损耗器件使用负值，例如 3 dB 衰减器填写 `-3`。

### 5.2 Noise Figure

`noiseFigureDb` 可以为空。

处理规则：

- 放大器、混频器等有源器件：如果为空，标记为缺失，不参与有效总 NF 计算。
- 常温无源损耗器件：如果为空，可自动推导 `NF_dB = -gainDb`。
- 如果无源器件 `gainDb >= 0`，不可自动推导 NF。

常温无源器件包括：

- cable
- attenuator
- filter
- switch
- splitter_combiner

### 5.3 Output P1dB

`outputP1dBDbm` 可以为空。

处理规则：

- 如果某级为空，该级不参与链路 P1dB 限制计算。
- 如果所有级都为空，链路 P1dB 结果为空。
- 界面应提示 P1dB 数据不完整。

## 6. 计算输出结构

```ts
type StageResult = {
  stageId: string;
  index: number;
  inputPowerDbm: number;
  outputPowerDbm: number;
  gainDb: number;
  cumulativeGainDb: number;
  noiseFigureDb?: number;
  effectiveInputP1dBDbm?: number;
  outputP1dBDbm?: number;
  marginToStageOutputP1dBDb?: number;
};

type LinkResult = {
  totalGainDb: number;
  outputPowerDbm: number;
  cascadedNoiseFigureDb?: number;
  inputP1dBDbm?: number;
  outputP1dBDbm?: number;
  compressionMarginDb?: number;
  limitingStageId?: string;
  stageResults: StageResult[];
  warnings: CalculationWarning[];
};

type CalculationWarning = {
  code: string;
  message: string;
  stageId?: string;
};
```

## 7. 功率和增益计算

第一级输入功率为链路输入功率：

```text
Pin_1 = Pin_system
```

第 i 级：

```text
Pout_i = Pin_i + Gain_i
Pin_(i+1) = Pout_i
CumulativeGain_i = sum(Gain_1 ... Gain_i)
```

总增益：

```text
Gain_total = sum(Gain_i)
```

最终输出功率：

```text
Pout_total = Pin_system + Gain_total
```

## 8. 噪声系数计算

### 8.1 dB 与线性转换

```text
F_i = 10^(NF_i / 10)
G_i = 10^(Gain_i / 10)
NF_i = 10 * log10(F_i)
Gain_i = 10 * log10(G_i)
```

### 8.2 Friis 公式

```text
F_total = F_1
        + (F_2 - 1) / G_1
        + (F_3 - 1) / (G_1 * G_2)
        + ...
```

转换回 dB：

```text
NF_total_dB = 10 * log10(F_total)
```

### 8.3 计算要求

- Friis 公式必须使用线性值。
- 负增益模块对应的线性增益小于 1，仍可参与计算。
- 如果任一级 NF 缺失且无法推导，则总 NF 返回空，并产生 warning。
- 如果某级线性增益小于等于 0，应视为非法输入。

## 9. P1dB 计算

### 9.1 每级 OP1dB 折算到链路输入端

第 i 级模块的 OP1dB 是该模块输出端压缩点。折算到链路输入端：

```text
IIP1dB_by_stage_i = OP1dB_i - CumulativeGain_i
```

其中：

```text
CumulativeGain_i = Gain_1 + Gain_2 + ... + Gain_i
```

链路输入 P1dB 取最小值：

```text
IIP1dB_total = min(IIP1dB_by_stage_i)
```

限制级：

```text
limitingStage = stage with min(IIP1dB_by_stage_i)
```

### 9.2 链路输出 P1dB

```text
OP1dB_total = IIP1dB_total + Gain_total
```

等价写法：

```text
OP1dB_total = min(OP1dB_i + Gain_after_i)
```

其中 `Gain_after_i` 是第 i 级之后所有模块的增益和。

### 9.3 压缩裕量

链路输出压缩裕量：

```text
CompressionMargin = OP1dB_total - Pout_total
```

每级本地输出压缩裕量：

```text
StageMargin_i = OP1dB_i - Pout_i
```

注意：链路最终压缩裕量应以折算后的链路 OP1dB 为准；每级本地裕量用于在界面中标出当前级风险。

## 10. 噪声功率和灵敏度预留

v0.1 主界面可以先不展示灵敏度，但计算引擎应预留基础函数。

热噪声底：

```text
NoiseFloor_dBm = -174 + 10 * log10(BW_Hz)
```

等效输入噪声：

```text
InputNoise_dBm = NoiseFloor_dBm + NF_total_dB
```

输出噪声：

```text
OutputNoise_dBm = InputNoise_dBm + Gain_total_dB
```

如果需要指定解调 SNR：

```text
Sensitivity_dBm = NoiseFloor_dBm + NF_total_dB + RequiredSNR_dB
```

## 11. 计算示例

输入：

```text
Pin = -45 dBm
Stage 1: Cable, Gain = -1 dB, NF = 1 dB, OP1dB = 60 dBm
Stage 2: LNA, Gain = 20 dB, NF = 1.5 dB, OP1dB = 10 dBm
Stage 3: Filter, Gain = -2 dB, NF = 2 dB, OP1dB = 50 dBm
```

功率：

```text
Stage 1 Pout = -46 dBm
Stage 2 Pout = -26 dBm
Stage 3 Pout = -28 dBm
Total Gain = 17 dB
Final Pout = -28 dBm
```

P1dB：

```text
Stage 1 input-referred P1dB = 60 - (-1) = 61 dBm
Stage 2 input-referred P1dB = 10 - 19 = -9 dBm
Stage 3 input-referred P1dB = 50 - 17 = 33 dBm
Input P1dB total = -9 dBm
Output P1dB total = -9 + 17 = 8 dBm
Compression margin = 8 - (-28) = 36 dB
Limiting stage = Stage 2
```

噪声：

```text
F1 = 10^(1 / 10) = 1.2589
G1 = 10^(-1 / 10) = 0.7943
F2 = 10^(1.5 / 10) = 1.4125
G2 = 10^(20 / 10) = 100
F3 = 10^(2 / 10) = 1.5849

F_total = 1.2589 + (1.4125 - 1) / 0.7943 + (1.5849 - 1) / (0.7943 * 100)
F_total = 1.7856
NF_total = 2.52 dB
```

## 12. 数值精度和显示

内部计算建议保留完整浮点精度。

界面显示建议：

- 功率：2 位小数
- 增益：2 位小数
- NF：2 位小数
- P1dB：2 位小数
- 裕量：2 位小数

导出 CSV 可保留 3 到 4 位小数，便于复核。

## 13. 单元测试要求

计算引擎至少包含以下测试：

- 单级增益模块功率传播
- 多级增益和损耗累计
- 常温无源损耗自动推导 NF
- Friis 级联 NF 示例
- OP1dB 限制级识别
- 缺失 NF 时产生 warning
- 缺失全部 P1dB 时 P1dB 结果为空
- 空链路时返回输入功率和 0 dB 总增益

## 14. 后续扩展接口

后续版本可能增加：

- IIP3/OIP3 级联计算
- 频率相关参数曲线
- 多路径拓扑计算
- 混频器频率转换
- 容差和 Monte Carlo
- 器件库参数继承

因此 v0.1 的计算函数应尽量保持纯函数形式：

```ts
function calculateLink(input: LinkInput, stages: LinkStage[]): LinkResult;
```
