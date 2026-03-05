// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

// ============================================================================
// 导入 OpenZeppelin 标准库
// ============================================================================
import "@openzeppelin/contracts/access/Ownable.sol";                          // 权限控制：提供 onlyOwner 修饰符，限定平台管理员操作
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol"; // ERC-721 可枚举扩展：支持按索引遍历所有 token
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol"; // ERC-721 URI 存储扩展：为每个 token 单独存储 metadata URI
import "@openzeppelin/contracts/token/common/ERC2981.sol";                    // ERC-2981 版税标准：让 NFT 在每次交易时自动计算创作者版税
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";                   // 重入保护：防止恶意合约在 ETH 转账回调中重复调用 buy()

// ============================================================================
// NFTGalleryMarket 合约
// ============================================================================
// 一体化 NFT 画廊 + 市场合约，集成了以下功能：
//   1. 铸造 (Mint)   — 任何人都可以铸造 NFT，自动设置版税
//   2. 上架 (List)    — NFT 持有者设定价格挂单出售
//   3. 下架 (Delist)  — 卖家取消挂单
//   4. 购买 (Buy)     — 买家支付 ETH 购买，资金自动分配给 创作者(版税) + 平台(手续费) + 卖家
//   5. 报价 (Quote)   — 查询某个 NFT 的价格分解明细
//
// 资金分配示例（售价 1 ETH，版税 5%，手续费 2.5%）：
//   版税 0.05 ETH → 创作者 | 手续费 0.025 ETH → 平台 | 剩余 0.925 ETH → 卖家
// ============================================================================
contract NFTGalleryMarket is ERC721URIStorage, ERC721Enumerable, ERC2981, Ownable, ReentrancyGuard {

    // ------------------------------------------------------------------------
    // 状态变量
    // ------------------------------------------------------------------------

    /// @notice 下一个待铸造的 token ID（自增计数器，从 0 开始）
    uint256 public nextTokenId;

    /// @notice 默认版税比例（基点 bps，1 bps = 0.01%）。immutable：部署后不可修改
    /// @dev 例如 500 = 5%。上限 2000 = 20%
    uint96 public immutable defaultRoyaltyBps;

    /// @notice 平台手续费比例（基点 bps），可由 owner 调整
    /// @dev 例如 250 = 2.5%。上限 1000 = 10%
    uint96 public marketplaceFeeBps;

    // ------------------------------------------------------------------------
    // 挂单数据结构
    // ------------------------------------------------------------------------

    /// @notice 挂单信息：谁在卖、卖多少、是否有效
    struct Listing {
        address seller;   // 卖家地址
        uint256 price;    // 售价（单位: wei）
        bool active;      // 是否在售
    }

    /// @notice tokenId => 挂单信息 的映射
    mapping(uint256 => Listing) public listings;

    // ------------------------------------------------------------------------
    // 事件（用于前端监听和链上日志记录）
    // ------------------------------------------------------------------------

    /// @notice 铸造事件：记录新 NFT 的 tokenId、创作者地址、metadata URI
    event Minted(uint256 indexed tokenId, address indexed creator, string tokenURI);

    /// @notice 上架事件：记录 tokenId、卖家、价格
    event Listed(uint256 indexed tokenId, address indexed seller, uint256 price);

    /// @notice 下架事件：记录 tokenId、卖家
    event Delisted(uint256 indexed tokenId, address indexed seller);

    /// @notice 成交事件：记录完整交易明细（tokenId、买卖双方、价格、版税、手续费、卖家实收）
    event Sold(
        uint256 indexed tokenId,
        address indexed seller,
        address indexed buyer,
        uint256 price,
        uint256 royaltyAmount,
        uint256 feeAmount,
        uint256 sellerAmount
    );

    // ------------------------------------------------------------------------
    // 构造函数
    // ------------------------------------------------------------------------

    /// @notice 部署合约，设置 NFT 名称/符号、平台管理员、手续费和版税比例
    /// @param initialOwner      平台管理员地址（拥有 onlyOwner 权限，接收手续费）
    /// @param _marketplaceFeeBps 平台手续费比例（bps），上限 10%
    /// @param _defaultRoyaltyBps 默认版税比例（bps），上限 20%
    constructor(address initialOwner, uint96 _marketplaceFeeBps, uint96 _defaultRoyaltyBps)
        ERC721("GalleryNFT", "GNFT")  // NFT 集合名称: GalleryNFT，符号: GNFT
        Ownable(initialOwner)          // 设置合约 owner
    {
        require(_marketplaceFeeBps <= 1_000, "Fee too high");     // 手续费不能超过 10%
        require(_defaultRoyaltyBps <= 2_000, "Royalty too high"); // 版税不能超过 20%
        marketplaceFeeBps = _marketplaceFeeBps;
        defaultRoyaltyBps = _defaultRoyaltyBps;
    }

    // ========================================================================
    // 管理员功能
    // ========================================================================

    /// @notice 修改平台手续费比例（仅 owner 可调用）
    /// @param newFeeBps 新的手续费比例（bps），上限 10%
    function setMarketplaceFeeBps(uint96 newFeeBps) external onlyOwner {
        require(newFeeBps <= 1_000, "Fee too high");
        marketplaceFeeBps = newFeeBps;
    }

    // ========================================================================
    // 铸造功能 (Mint)
    // ========================================================================

    /// @notice 铸造一个新的 NFT
    /// @dev 任何人都可以调用。铸造后自动将调用者设为版税接收人
    /// @param uri  token 的 metadata URI（通常是 IPFS 链接或 data URI）
    ///             格式遵循 ERC-721 Metadata JSON Schema：{ name, description, image }
    /// @return tokenId 新铸造的 token ID
    function mint(string calldata uri) external returns (uint256 tokenId) {
        tokenId = nextTokenId;   // 获取当前 ID
        nextTokenId += 1;        // 自增，为下一次铸造准备

        _safeMint(msg.sender, tokenId);                             // 铸造 NFT 给调用者（安全版本，会检查接收方是否能处理 ERC-721）
        _setTokenURI(tokenId, uri);                                 // 存储该 token 的 metadata URI
        _setTokenRoyalty(tokenId, msg.sender, defaultRoyaltyBps);   // 设置版税：接收人=创作者，比例=默认值

        emit Minted(tokenId, msg.sender, uri);                      // 触发铸造事件
    }

    // ========================================================================
    // 上架功能 (List)
    // ========================================================================

    /// @notice 将自己持有的 NFT 上架出售
    /// @dev 调用前必须先 approve 本合约，让合约有权在交易时转移 token
    ///      前端会先调用 approve(合约地址, tokenId)，再调用 list()
    /// @param tokenId 要上架的 token ID
    /// @param price   售价（单位: wei），必须大于 0
    function list(uint256 tokenId, uint256 price) external {
        require(ownerOf(tokenId) == msg.sender, "Not owner");  // 只有 token 持有者才能上架
        require(price > 0, "Price must be > 0");                // 售价不能为 0
        // 检查合约是否已被授权转移该 token（单个授权 or 全部授权）
        require(
            getApproved(tokenId) == address(this) || isApprovedForAll(msg.sender, address(this)),
            "Marketplace not approved"
        );

        // 创建挂单记录
        listings[tokenId] = Listing({seller: msg.sender, price: price, active: true});
        emit Listed(tokenId, msg.sender, price);
    }

    // ========================================================================
    // 下架功能 (Delist / Cancel)
    // ========================================================================

    /// @notice 取消上架，将 NFT 从市场移除
    /// @param tokenId 要下架的 token ID
    function delist(uint256 tokenId) public {
        Listing memory item = listings[tokenId];
        require(item.active, "Not listed");            // 必须是在售状态
        require(item.seller == msg.sender, "Not seller"); // 只有卖家本人能下架

        delete listings[tokenId];                      // 清除挂单记录（active 变为 false）
        emit Delisted(tokenId, msg.sender);
    }

    /// @notice cancel 是 delist 的别名，提供更语义化的函数名
    function cancel(uint256 tokenId) external {
        delist(tokenId);
    }

    // ========================================================================
    // 报价查询 (Quote) — 只读，不消耗 gas
    // ========================================================================

    /// @notice 查询购买某个 NFT 时的价格分解明细
    /// @param tokenId 要查询的 token ID
    /// @return price           总售价
    /// @return royaltyAmount   版税金额（归创作者）
    /// @return feeAmount       平台手续费金额（归 owner）
    /// @return sellerAmount    卖家实际收到的金额
    /// @return royaltyReceiver 版税接收人地址（即创作者）
    function quotePurchase(uint256 tokenId)
        public
        view
        returns (uint256 price, uint256 royaltyAmount, uint256 feeAmount, uint256 sellerAmount, address royaltyReceiver)
    {
        Listing memory item = listings[tokenId];
        require(item.active, "Not listed");

        price = item.price;
        // 调用 ERC-2981 标准接口获取版税信息
        (royaltyReceiver, royaltyAmount) = royaltyInfo(tokenId, price);
        // 计算平台手续费：售价 × 手续费比例 / 10000
        feeAmount = (price * marketplaceFeeBps) / 10_000;
        // 卖家实收 = 总价 - 版税 - 手续费
        sellerAmount = price - royaltyAmount - feeAmount;
    }

    // ========================================================================
    // 购买功能 (Buy) — 核心交易逻辑
    // ========================================================================

    /// @notice 购买一个在售的 NFT
    /// @dev nonReentrant 修饰符防止重入攻击（因为函数中有多次 ETH 转账）
    ///      买家需要发送恰好等于售价的 ETH（msg.value == price）
    /// @param tokenId 要购买的 token ID
    function buy(uint256 tokenId) external payable nonReentrant {
        Listing memory item = listings[tokenId];
        require(item.active, "Not listed");                         // 必须在售
        require(msg.value == item.price, "Incorrect price");        // 支付金额必须精确等于售价
        require(ownerOf(tokenId) == item.seller, "Seller no longer owner"); // 防止卖家在上架后私下转走了 token

        // 获取价格分解
        (uint256 price, uint256 royaltyAmount, uint256 feeAmount, uint256 sellerAmount, address royaltyReceiver) =
            quotePurchase(tokenId);
        require(price == msg.value, "Price mismatch");              // 双重校验

        // --- 步骤 1: 清除挂单 ---
        delete listings[tokenId];

        // --- 步骤 2: 转移 NFT 所有权（卖家 → 买家）---
        _safeTransfer(item.seller, msg.sender, tokenId);

        // --- 步骤 3: 分配 ETH ---

        // 3a. 版税 → 创作者
        if (royaltyAmount > 0) {
            (bool okRoyalty,) = payable(royaltyReceiver).call{value: royaltyAmount}("");
            require(okRoyalty, "Royalty transfer failed");
        }

        // 3b. 手续费 → 平台 owner
        if (feeAmount > 0) {
            (bool okFee,) = payable(owner()).call{value: feeAmount}("");
            require(okFee, "Fee transfer failed");
        }

        // 3c. 剩余金额 → 卖家
        (bool okSeller,) = payable(item.seller).call{value: sellerAmount}("");
        require(okSeller, "Seller transfer failed");

        // 触发成交事件（前端通过此事件构建交易历史）
        emit Sold(tokenId, item.seller, msg.sender, msg.value, royaltyAmount, feeAmount, sellerAmount);
    }

    // ========================================================================
    // 内部函数重写（解决多重继承的菱形冲突）
    // ========================================================================
    // Solidity 多重继承时，如果多个父合约定义了同名函数，子合约必须显式 override
    // 以下函数本身不包含业务逻辑，只是调用 super 向上传递

    /// @dev 重写 _update：ERC721 和 ERC721Enumerable 都定义了此函数
    ///      用于在 mint/transfer/burn 时更新 token 的枚举索引
    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    /// @dev 重写 _increaseBalance：ERC721 和 ERC721Enumerable 都定义了此函数
    ///      用于在 mint 时更新持有者的 token 计数
    function _increaseBalance(address account, uint128 value) internal override(ERC721, ERC721Enumerable) {
        super._increaseBalance(account, value);
    }

    /// @dev 重写 tokenURI：ERC721 和 ERC721URIStorage 都定义了此函数
    ///      优先使用 ERC721URIStorage 中为每个 token 单独存储的 URI
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        return super.tokenURI(tokenId);
    }

    /// @dev 重写 supportsInterface：三个父合约都定义了此函数
    ///      让合约正确声明自己支持 ERC-721、ERC-721 Enumerable、ERC-2981 等接口
    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721Enumerable, ERC721URIStorage, ERC2981)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
