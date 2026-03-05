# NFT Gallery MVP — 业务生命周期与页面交互

## 一、生命周期总览

```
部署合约 → 连接钱包 → 铸造NFT → 上架出售 → 浏览/报价 → 购买交易 → 下架取消
```

---

## 二、各阶段详解

### 1. 合约部署（链下 / 管理员操作）

| 项目   | 说明                                                                                       |
| ------ | ------------------------------------------------------------------------------------------ |
| 脚本   | `scripts/deploy.js`                                                                        |
| 参数   | `initialOwner`（平台方地址）、`marketplaceFeeBps=250`（2.5% 手续费）、`defaultRoyaltyBps=500`（5% 版税） |
| 产出   | 合约地址 → `frontend/src/config/contract-address.json`；ABI → `frontend/src/abi/NFTGalleryMarket.json` |
| 页面   | 无（命令行 `npm run deploy:local`）                                                         |

可选执行 `scripts/seed-demo.js` 写入 3 个示例 NFT 并上架 token #0。

---

### 2. 连接钱包（前端入口）

| 项目       | 说明                                        |
| ---------- | ------------------------------------------- |
| 函数       | `App` 组件的 `connectWallet()`               |
| 链 ID 校验 | `TARGET_CHAIN_ID = 31337n`（Hardhat 本地链）  |
| 状态       | `provider`、`signer`、`account`、`networkOk` |
| 事件监听   | `accountsChanged`、`chainChanged` 自动重连    |

**页面交互：**

1. 点击 **"连接钱包"** 按钮
2. MetaMask 弹窗授权
3. 页面显示已连接账户地址

---

### 3. 铸造 NFT（Mint）

| 项目     | 说明                                                          |
| -------- | ------------------------------------------------------------- |
| 合约方法 | `market.mint(tokenURI)`                                       |
| 前端状态 | `mintForm = { name, description, image }`                     |
| 结果     | 铸造一个 ERC-721 token，版税接收人自动设为铸造者，版税比例 5%（ERC-2981） |

**页面交互：**

1. 切换到 **Mint 视图**
2. 填写 `name`、`description`、`image`（URL）
3. 点击 **"铸造"** → MetaMask 确认交易
4. `txState` 显示交易进度
5. 铸造成功后自动刷新数据 `reloadData()`

---

### 4. 上架出售（List）

| 项目     | 说明                                                    |
| -------- | ------------------------------------------------------- |
| 合约方法 | `market.approve(marketAddress, tokenId)` → `market.list(tokenId, price)` |
| 前提     | 调用者是 token 的 owner                                   |
| 结果     | 创建 `listings[tokenId]` 记录，`active = true`            |

**页面交互：**

1. 在 **"我的 NFT"** 视图中找到未上架的 token
2. 输入上架价格（ETH）
3. 点击 **"上架"** → 两笔交易：先 `approve`，再 `list`
4. 上架后该 NFT 出现在 **"画廊/市场"** 视图

---

### 5. 浏览市场 & 报价查询（Quote）

| 项目     | 说明                                                                        |
| -------- | --------------------------------------------------------------------------- |
| 合约方法 | `market.quotePurchase(tokenId)` → 返回 `[price, royalty, fee, sellerAmount, royaltyReceiver]` |
| 前端组件 | `PriceBreakdown`                                                            |
| 视图状态 | `view = 'market'`                                                           |

**页面交互：**

1. 默认进入 **市场视图**，展示所有 `active` 的上架 NFT
2. 每个 NFT 卡片显示价格分解：

```
售价:          1.000 ETH (100%)
├── 版税:      0.050 ETH (5%)     → 创作者
├── 手续费:    0.025 ETH (2.5%)   → 平台
└── 卖家收入:  0.925 ETH (92.5%)  → 卖家
```

---

### 6. 购买交易（Buy）

| 项目     | 说明                                                   |
| -------- | ------------------------------------------------------ |
| 合约方法 | `market.buy(tokenId, { value: price })`                |
| 资金分配 | royalty → 创作者，fee → 平台 owner，剩余 → 卖家          |
| 结果     | NFT 所有权转移，`listing.active = false`                |
| 防护     | `ReentrancyGuard` 防重入攻击                             |

**页面交互：**

1. 在市场视图点击 **"购买"**
2. MetaMask 弹窗，确认支付 ETH 金额
3. 交易完成后，NFT 出现在买家的 **"我的 NFT"** 视图
4. 交易记录写入 `history`

---

### 7. 下架取消（Delist）

| 项目     | 说明                            |
| -------- | ------------------------------- |
| 合约方法 | `market.delist(tokenId)`        |
| 前提     | 调用者是 listing 的 seller       |
| 结果     | `listing.active = false`        |

**页面交互：**

1. 在 **"我的 NFT"** 视图找到已上架的 token
2. 点击 **"取消上架"** → MetaMask 确认
3. NFT 从市场视图移除，回到"我的 NFT"普通状态

---

## 三、页面视图与操作映射

```
┌─────────────────────────────────────────────────┐
│                  App 顶部导航栏                    │
│  [画廊/市场]  [我的NFT]  [铸造]  [交易历史]         │
│          连接状态: 0x1234...abcd                   │
├─────────────────────────────────────────────────┤
│                                                  │
│  view='market'   → 浏览上架NFT / 查看报价 / 购买    │
│  view='my'       → 查看持有NFT / 上架 / 下架        │
│  view='mint'     → 填写表单 / 铸造新NFT             │
│  view='history'  → 交易历史筛选 (tokenId/wallet/tx) │
│                                                  │
└─────────────────────────────────────────────────┘
```

`historyFilter` 支持按 `tokenId`、`wallet`、`txHash` 三个维度筛选交易记录。

---

## 四、完整数据流

```
          铸造(mint)              上架(list)           购买(buy)
用户A ──────────────→ Token#0 ──────────────→ Market ──────────────→ 用户B
  │   ERC-721 owner    │    listings[0]=active  │     ETH 分配:       │
  │                    │                        │  ├─ royalty → 用户A  │
  │                    │                        │  ├─ fee → platform   │
  │                    │                        │  └─ rest → 用户A     │
  │                    │                        │                     │
  │                    │    下架(delist)          │                     │
  │                    │ ←──────────────────────┘                     │
  │                    │  listings[0]=inactive                        │
```

> **备注：** 当卖家同时是创作者时，卖家会收到 `royalty + sellerAmount`
> （例：0.975 ETH = 0.05 版税 + 0.925 卖家收入）。

---

## 五、技术栈

| 层      | 技术                                         |
| ------- | -------------------------------------------- |
| 智能合约 | Solidity · Hardhat · OpenZeppelin (ERC-721, ERC-2981, ReentrancyGuard) |
| 前端     | React 19 · Vite 7 · ethers.js 6              |
| 本地链   | Hardhat Network（chainId 31337）               |
