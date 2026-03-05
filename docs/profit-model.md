# NFT Gallery MVP 盈利模型说明（基于链上合约）

## 1. 盈利来源（唯一主路径）

平台的核心收入来自每笔成交时收取的 **手续费（Marketplace Fee）**，在 `NFTGalleryMarket.buy` 中结算并转给 `NFTGalleryMarket.owner`。

- 手续费参数：`NFTGalleryMarket.marketplaceFeeBps`
- 费率调整入口：`NFTGalleryMarket.setMarketplaceFeeBps`（仅 owner，可调上限 10%）
- 当前默认值（部署脚本）：2.5%（`250 bps`），见 `scripts/deploy.js`

---

## 2. 单笔交易分账规则

在 `NFTGalleryMarket.quotePurchase` 与 `NFTGalleryMarket.buy` 中，成交价 `price` 被拆分为：

- 版税：`royaltyAmount`（给创作者）
- 平台费：`feeAmount`（给平台 owner）
- 卖家收入：`sellerAmount`（给卖家）

公式：

$$
feeAmount = price \times \frac{marketplaceFeeBps}{10000}
$$

$$
sellerAmount = price - royaltyAmount - feeAmount
$$

> 说明：平台“合约层”盈利只来自 `feeAmount`，不是版税。

---

## 3. 示例（当前默认参数）

默认：手续费 2.5%，版税 5%（见 `scripts/deploy.js`）

若成交价为 1 ETH：

- 平台收入：0.025 ETH
- 创作者版税：0.05 ETH
- 卖家实收：0.925 ETH

与业务图一致，可参考 `docs/business-diagram.md`。

---

## 4. 收入可观测性（如何对账）

建议用事件做收入审计：

- 成交事件：`NFTGalleryMarket.Sold`
- 可从事件中的 `feeAmount` 聚合平台总收入

统计口径示例：

- 日收入：当日所有 `Sold.feeAmount` 求和
- 累计收入：历史所有 `Sold.feeAmount` 求和
- 单 NFT 贡献：按 `tokenId` 分组汇总 `feeAmount`

---

## 5. 业务边界与风险提示

1. **无成交无收入**：平台收入与成交量强绑定。
2. **费率过高会抑制交易**：虽然上限 10%，但建议小步调整。
3. **当前无提现逻辑需求**：平台费在成交时直接转给 owner 地址。
4. **安全性**：购买使用 `nonReentrant`，降低重入风险，见 `NFTGalleryMarket.buy`。

---

## 6. 结论（一句话）

该合约的盈利模式是：**对每笔 NFT 成交按 `marketplaceFeeBps` 抽取手续费，并在 `buy` 时原子化结算给平台 owner**（实现文件：`contracts/NFTGalleryMarket.sol`）。
