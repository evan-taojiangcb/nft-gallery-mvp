# NFT Gallery MVP 业务图解（围绕业务说明）

> 适用范围：本地 Hardhat 网络（chainId=31337）下的教学 Demo。

## 1. 业务目标与边界

- 目标：实现一个最小可用的 NFT 画廊交易闭环（Mint → List → Buy/Delist）。
- 合约角色：
  - 创作者（Creator）：铸造 NFT，默认获得版税。
  - 卖家（Seller）：持有并上架 NFT。
  - 买家（Buyer）：按标价购买 NFT。
  - 平台（Owner）：接收平台手续费，可调整费率。
- 交易资产：
  - NFT：ERC-721。
  - 货币：ETH（wei 计价）。
- 版税协议：ERC-2981（按成交价计算）。

---

## 2. 业务生命周期（按阶段拆分）

先看阶段总览，再看每个阶段的独立流程。

```mermaid
flowchart LR
  S0[阶段0 部署初始化] --> S1[阶段1 钱包接入]
  S1 --> S2[阶段2 资产生成 Mint]
  S2 --> S3[阶段3 资产上架 List]
  S3 --> S4[阶段4 市场成交 Buy]
  S3 --> S5[阶段5 撤单下架 Delist]
  S4 --> S3[新持有者可再次上架]
```

### 阶段 0：部署初始化周期（Admin）

- 入口：部署脚本执行。
- 关键动作：部署 `NFTGalleryMarket`，初始化 `marketplaceFeeBps` 与 `defaultRoyaltyBps`。
- 输出：前端可读取的 ABI 与合约地址。

```mermaid
sequenceDiagram
  autonumber
  participant Admin as 平台管理员
  participant C as NFTGalleryMarket
  participant FE as 前端

  Admin->>C: 部署合约(设置 fee/royalty)
  C-->>Admin: 返回合约地址
  FE->>FE: 读取 ABI 与合约地址
```

### 阶段 1：钱包接入周期（User + Wallet）

- 入口：用户点击连接钱包。
- 关键动作：获取 `account + chainId` 并校验网络。
- 输出：通过后才能进入 Mint / Market / Portfolio / History。

```mermaid
sequenceDiagram
  autonumber
  participant User as 用户
  participant Wallet as 钱包(MetaMask)
  participant FE as 前端

  User->>Wallet: 连接钱包
  Wallet-->>FE: 返回 account + chainId
  alt 网络不匹配
    FE-->>User: 提示切换到 Hardhat 31337
  else 网络正确
    FE-->>User: 允许进入业务页面
  end
```

### 阶段 2：资产生成周期（Mint）

- 入口：`mint` 页面提交 NFT 元数据（name/description/image）。
- 关键动作：调用 `mint(uri)`。
- 输出：创建 token，`owner=creator`，并写入默认版税配置。

```mermaid
sequenceDiagram
  autonumber
  participant Seller as 创作者/卖家
  participant FE as 前端
  participant Wallet as 钱包
  participant C as NFTGalleryMarket

  Seller->>FE: 填写 Mint 表单
  FE->>Wallet: 发起 mint(uri)
  Wallet->>C: mint(uri)
  C-->>FE: Minted(tokenId, creator, tokenURI)
```

### 阶段 3：资产流通准备周期（Approve + List）

- 入口：持有者决定出售 NFT。
- 关键动作：先 `approve`，后 `list(tokenId, price)`。
- 输出：`listing.active=true`，NFT 进入在售状态。

```mermaid
sequenceDiagram
  autonumber
  participant Seller as 卖家
  participant Wallet as 钱包
  participant C as NFTGalleryMarket
  participant FE as 前端

  Seller->>Wallet: approve(tokenId)
  Wallet->>C: approve(market, tokenId)
  Seller->>Wallet: list(tokenId, price)
  Wallet->>C: list(tokenId, price)
  C-->>FE: Listed(tokenId, seller, price)
```

### 阶段 4：市场成交周期（Quote + Buy + Settlement）

- 入口：买家在市场页看到在售 NFT。
- 关键动作：`quotePurchase` 预估 + `buy` 成交。
- 输出：NFT 转移给买家，ETH 分账（版税/平台费/卖家收入），写入 `Sold` 事件。

```mermaid
sequenceDiagram
  autonumber
  participant Buyer as 买家
  participant FE as 前端
  participant Wallet as 钱包
  participant C as NFTGalleryMarket
  participant Creator as 创作者
  participant Owner as 平台Owner
  participant Seller as 卖家

  Buyer->>FE: 浏览 Market + PriceBreakdown
  FE->>C: quotePurchase(tokenId)
  C-->>FE: price/royalty/fee/sellerAmount
  Buyer->>Wallet: buy(tokenId, {value: price})
  Wallet->>C: buy(tokenId)
  C->>C: 校验在售/价格/所有权
  C->>Buyer: 转移 NFT
  C->>Creator: 支付版税
  C->>Owner: 支付手续费
  C->>Seller: 支付卖家收入
  C-->>FE: Sold(...)
```

### 阶段 5：撤单回退周期（Delist）

- 入口：卖家临时不卖或调整策略。
- 关键动作：调用 `delist(tokenId)`。
- 输出：挂单删除，NFT 回到“已持有未在售”状态，可后续再次上架。

```mermaid
sequenceDiagram
  autonumber
  participant Seller as 卖家
  participant Wallet as 钱包
  participant C as NFTGalleryMarket
  participant FE as 前端

  Seller->>Wallet: delist(tokenId)
  Wallet->>C: delist(tokenId)
  C-->>FE: Delisted(tokenId, seller)
```

---

## 3. 页面视图与业务动作映射

| 视图 | 用户可见内容 | 核心交互动作 | 对应合约调用 | 成功后反馈 |
|---|---|---|---|---|
| `market` | 全部 NFT 卡片、在售状态、价格分解 | Buy / Delist / List-Resell | `buy` / `delist` / `approve+list` | 卡片状态刷新、交易状态更新 |
| `mint` | Mint 表单（Name/Description/Image URL） | Mint | `mint` | 新 NFT 出现于持仓或市场 |
| `portfolio` | 我持有、我在售、我的交易摘要 | 观察为主（列表信息） | 读链查询 | 持仓统计更新 |
| `history` | 事件表格 + 筛选（tokenId/wallet/txHash） | 条件筛选、追溯行为 | 事件查询（Minted/Listed/Delisted/Sold） | 历史记录可定位 |

---

## 4. 购买交易时序图（最关键业务）

```mermaid
sequenceDiagram
    autonumber
    participant U as 买家(前端)
    participant W as 钱包(MetaMask)
    participant C as NFTGalleryMarket
    participant S as 卖家地址
    participant R as 版税接收人(创作者)
    participant O as 平台Owner

    U->>C: quotePurchase(tokenId)
    C-->>U: price/royalty/fee/sellerAmount

    U->>W: 发起 buy(tokenId,{value:price})
    W->>C: 提交交易

    C->>C: 校验 listed、price、seller ownership
    C->>C: delete listings[tokenId]
    C->>C: safeTransfer(seller -> buyer)
    C->>R: royaltyAmount
    C->>O: feeAmount
    C->>S: sellerAmount
    C-->>U: emit Sold(...)
```

---

## 5. NFT 状态机（单个 token）

```mermaid
stateDiagram-v2
    [*] --> Minted: mint(uri)
    Minted --> Listed: approve + list(price)
    Listed --> Sold: buy(value=price)
    Listed --> Minted: delist/cancel
    Sold --> Listed: 新 owner 再次 approve + list
```

说明：
- `Minted` 表示已铸造但未在售。
- `Listed` 表示挂单有效（`active=true`）。
- `Sold` 后挂单被删除，token 进入新 owner 的 `Minted`（未上架）状态。

---

## 6. 资金分配图（结算规则）

```mermaid
flowchart LR
    P[成交总价 price] --> A[版税 royaltyAmount]
    P --> B[平台费 feeAmount]
    P --> C[卖家收入 sellerAmount]

    A --> AR[创作者/版税接收人]
    B --> OW[平台 Owner]
    C --> SE[卖家 Seller]
```

结算公式：

- `feeAmount = price * marketplaceFeeBps / 10000`
- `royaltyAmount = royaltyInfo(tokenId, price)`
- `sellerAmount = price - royaltyAmount - feeAmount`

示例（price=1 ETH, royalty=5%, fee=2.5%）：
- 版税：0.05 ETH
- 平台费：0.025 ETH
- 卖家到手：0.925 ETH

---

## 7. 关键数据结构与事件（业务可观测性）

### 7.1 数据结构

```mermaid
classDiagram
    class Listing {
      +address seller
      +uint256 price
      +bool active
    }

    class ContractState {
      +uint256 nextTokenId
      +uint96 defaultRoyaltyBps
      +uint96 marketplaceFeeBps
      +mapping(uint256 => Listing) listings
    }
```

### 7.2 事件与用途

- `Minted(tokenId, creator, tokenURI)`：用于构建铸造历史。
- `Listed(tokenId, seller, price)`：用于市场上架列表与价格追踪。
- `Delisted(tokenId, seller)`：用于撤单记录。
- `Sold(tokenId, seller, buyer, price, royaltyAmount, feeAmount, sellerAmount)`：用于成交分析与审计。

---

## 8. 失败分支与排查（按业务环节）

```mermaid
flowchart TD
    A[发起交易] --> B{失败类型}
    B -->|Not owner| C[当前钱包不是 token owner]
    B -->|Marketplace not approved| D[未先 approve]
    B -->|Incorrect price| E[msg.value 与挂单价不一致]
    B -->|Not listed| F[token 未在售或已被下架]
    B -->|Seller no longer owner| G[上架后 token 所有权发生变化]
    B -->|余额不足| H[本地链账户 ETH 不足]
    B -->|钱包拦截| I[MetaMask 安全警告/风控]
```

高频处理建议：
- 先检查网络是否 `31337`，再检查账户是否有测试 ETH。
- 上架前必须完成 `approve`。
- 购买时 `value` 必须与链上 `price` 完全一致。

---

## 9. 一句话业务闭环

**创作者铸造 NFT 并自动绑定版税，持有者可上架，买家按标价成交后合约原子化完成 NFT 转移与资金分账，前端通过事件流在 market/portfolio/history 三个视图完成全生命周期可视化。**
