# NFT Gallery MVP (ERC-721 + Marketplace)

一个可本地运行的 Web3 NFT 画廊 MVP：
- 合约：ERC-721（OpenZeppelin）+ 简单市场（list/cancel/buy）
- 前端：Vite React + ethers.js + MetaMask
- 本地链：Hardhat Node

## 1. 环境要求

- Node.js >= 18
- npm >= 9
- MetaMask 浏览器插件

## 2. 项目结构

- `contracts/NFTGalleryMarket.sol`：NFT + marketplace 合约
- `scripts/deploy.js`：部署脚本（会把 ABI/地址导出到前端）
- `scripts/seed-demo.js`：Demo 数据脚本（mint 3 个，list 1 个）
- `test/market.test.js`：基础测试（list/buy happy path）
- `frontend/`：前端 DApp

## 3. 快速启动（从 0 到可买卖）

### Step A: 安装依赖

```bash
cd ~/.openclaw/agents/dev/repo/nft-gallery-mvp
npm install
cd frontend && npm install && cd ..
```

### Step B: 启动本地区块链

```bash
npm run node
```

保持该终端运行。

### Step C: 新开终端部署合约

```bash
cd ~/.openclaw/agents/dev/repo/nft-gallery-mvp
npm run compile
npm run deploy:local
```

部署后会自动写入：
- `frontend/src/config/contract-address.json`
- `frontend/src/abi/NFTGalleryMarket.json`

### Step D: 导入 Hardhat 测试账户到 MetaMask

在 `npm run node` 的日志中复制一个 `Private Key`，导入 MetaMask。

网络配置：
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency Symbol: `ETH`

### Step E: 写入 demo 数据

```bash
npm run seed:local
```

会 mint 3 个 NFT，并上架 token #0（1 ETH）。

### Step F: 启动前端

```bash
npm run frontend
```

打开 Vite 地址（通常 `http://localhost:5173`），连接 MetaMask，即可：
- 查看画廊
- 查看我的 NFT
- mint
- 上架/取消上架
- 购买

## 4. 测试命令

```bash
npm test
```

## 5. 合约能力说明

### Mint 策略
- **公开 mint**（任何地址可 mint）

### marketplace 能力
- `list(tokenId, price)`
- `cancel(tokenId)`
- `buy(tokenId)`

### 事件
- `Listed(tokenId, seller, price)`
- `Cancelled(tokenId, seller)`
- `Sold(tokenId, seller, buyer, price)`

## 6. 常见问题（FAQ）

1. **前端显示合约地址是 0x000...**
   - 说明还没执行 `npm run deploy:local`，或部署失败。

2. **交易报错 `Marketplace not approved`**
   - 需先授权；前端上架按钮流程已自动 `approve + list`。

3. **MetaMask 链不对**
   - 切换到 `31337` 本地网络。

4. **看不到 demo NFT**
   - 确认执行过 `npm run seed:local`，并点击前端“刷新”。

## 7. MVP 已知限制

- 未做版税、手续费、出价拍卖等高级功能
- 未接入索引服务，前端用合约遍历读取（适合小规模 demo）
- 元数据演示使用 data URI / 外链图片，未内置 IPFS 上传功能
