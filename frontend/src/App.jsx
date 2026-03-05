import { useEffect, useMemo, useState } from 'react'
import { ethers } from 'ethers'
import abi from './abi/NFTGalleryMarket.json'
import addressJson from './config/contract-address.json'
import './App.css'

const TARGET_CHAIN_ID = 31337n
const HERO_BG = 'https://www.figma.com/api/mcp/asset/4b169e1d-d4e2-47fb-8e25-4da121c49524'
const CARD_IMAGES = [
  'https://www.figma.com/api/mcp/asset/4d9a491c-94f0-443d-bb53-e3ec721c33a8',
  'https://www.figma.com/api/mcp/asset/69bc5687-2e8c-4a11-b3b7-9f48e2a1a845',
  'https://www.figma.com/api/mcp/asset/5176205c-2fa0-4a90-a363-3a2158b44005',
  'https://www.figma.com/api/mcp/asset/282fa3c1-d000-4607-95f2-1a725fcba558',
  'https://www.figma.com/api/mcp/asset/9286b9d7-0024-49ed-88cc-3adeaecb70ba',
  'https://www.figma.com/api/mcp/asset/4ece6d5b-457d-45c0-9cd5-a38d7edef834',
  'https://www.figma.com/api/mcp/asset/1c81181a-ad54-437c-8826-616484765d82',
  'https://www.figma.com/api/mcp/asset/27bbecf9-81f8-4136-877c-9a8c21f020aa',
]
const MINT_COLLECTION_IMAGES = [
  'https://www.figma.com/api/mcp/asset/be426f14-066a-4f0d-9f9c-5f8a64fdbbde',
  'https://www.figma.com/api/mcp/asset/5a0135e1-9059-4c20-beb8-90966f6f2777',
  'https://www.figma.com/api/mcp/asset/5db652f7-8524-4a1b-9adb-2a68739ed4f2',
  'https://www.figma.com/api/mcp/asset/33276b9d-aca4-45c2-af1a-ae05368b145b',
]
const UI_ICONS = {
  logo: 'https://www.figma.com/api/mcp/asset/7e6f1d40-6177-47f9-ab18-3038fcfa718d',
  search: 'https://www.figma.com/api/mcp/asset/de190119-c013-4a3c-a958-bf70ae936e81',
  bell: 'https://www.figma.com/api/mcp/asset/3c60b010-436b-4288-9fd4-3145dad328ac',
  wallet: 'https://www.figma.com/api/mcp/asset/9fa74715-12aa-4926-8f1f-abf183cc0fe4',
  all: 'https://www.figma.com/api/mcp/asset/b3998fa0-bcda-4c8d-9ce2-a5cbf7c49583',
  sale: 'https://www.figma.com/api/mcp/asset/08e67d72-54b9-4d6a-9261-835004923481',
  mine: 'https://www.figma.com/api/mcp/asset/430ff92e-4b4d-4b27-aad1-5e35b313ffa6',
  fav: 'https://www.figma.com/api/mcp/asset/940d3fe1-577b-4e3f-9291-b40bd019c7c2',
  learning: 'https://www.figma.com/api/mcp/asset/79dec0c1-411e-4423-8739-c84947a33f8e',
  docs: 'https://www.figma.com/api/mcp/asset/ca3cafc5-984c-4a30-93ea-2c755046020b',
  quiz: 'https://www.figma.com/api/mcp/asset/97dc4ec2-ad1a-4e5c-aa24-a0a384364a7a',
  sort: 'https://www.figma.com/api/mcp/asset/87d0f5c6-f1f1-4d29-a354-a65e18f4e2bf',
  filter: 'https://www.figma.com/api/mcp/asset/c9068f37-1d1e-491b-a7a0-8b2b261a1310',
  eth: 'https://www.figma.com/api/mcp/asset/2e137b81-533f-4ec0-8cb3-bfa40ebee5db',
  upload: 'https://www.figma.com/api/mcp/asset/1f1f9757-b2f8-44a7-9bcd-10ee6ebbe093',
  listView: 'https://www.figma.com/api/mcp/asset/d14ce936-1964-405c-ac85-25b788d1cb9a',
}

const fallbackItems = [
  { tokenId: 4092, name: 'Etherel Fluid #4092', collection: 'Liquid Dreams', price: '0.45', serial: '#4092' },
  { tokenId: 1205, name: 'Cyber Punk #1205', collection: 'Future Bots', price: '1.20', serial: '#1205' },
  { tokenId: 88, name: 'Geo Shape #0088', collection: 'Prismatics', price: '0.05', serial: '#0088' },
  { tokenId: 7731, name: 'Neon Verse #7731', collection: 'Synth Worlds', price: '0.88', serial: '#7731' },
  { tokenId: 3321, name: 'Light Speed #3321', collection: 'Velocities', price: '0.15', serial: '#3321' },
  { tokenId: 9910, name: 'Mystic Fog #9910', collection: 'Ether Elements', price: '0.72', serial: '#9910' },
  { tokenId: 2214, name: 'Golden Era #2214', collection: 'Luxury Assets', price: '2.50', serial: '#2214' },
  { tokenId: 8801, name: 'Glitch God #8801', collection: 'Ancient Future', price: '0.33', serial: '#8801' },
]

function shortAddr(v) {
  if (!v) return '-'
  return `${v.slice(0, 6)}...${v.slice(-4)}`
}

function weiToEth(v) {
  return Number(ethers.formatEther(v || 0)).toFixed(2)
}

async function parseMetadata(uri) {
  if (!uri) return null
  try {
    if (uri.startsWith('data:application/json')) {
      const text = decodeURIComponent(uri.split(',')[1] || '')
      return JSON.parse(text)
    }
    const r = await fetch(uri)
    return await r.json()
  } catch {
    return null
  }
}

function App() {
  const [provider, setProvider] = useState(null)
  const [signer, setSigner] = useState(null)
  const [account, setAccount] = useState('')
  const [networkOk, setNetworkOk] = useState(false)
  const [contract, setContract] = useState(null)
  const [tokens, setTokens] = useState([])
  const [loading, setLoading] = useState(false)
  const [txState, setTxState] = useState('')
  const [view, setView] = useState('market')
  const [activeTab, setActiveTab] = useState('all')
  const [collectionTab, setCollectionTab] = useState('collected')
  const [sortAsc, setSortAsc] = useState(true)
  const [search, setSearch] = useState('')
  const [showListedOnly, setShowListedOnly] = useState(false)
  const [favorites, setFavorites] = useState([])
  const [mintForm, setMintForm] = useState({ name: '', description: '', image: '' })

  const marketAddress = addressJson.NFTGalleryMarket

  useEffect(() => {
    if (!window.ethereum) return
    const p = new ethers.BrowserProvider(window.ethereum)
    setProvider(p)

    const onChanged = () => connectWallet(true)
    window.ethereum.on('accountsChanged', onChanged)
    window.ethereum.on('chainChanged', onChanged)
    return () => {
      window.ethereum.removeListener('accountsChanged', onChanged)
      window.ethereum.removeListener('chainChanged', onChanged)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!provider) return
    if (!marketAddress || marketAddress === ethers.ZeroAddress) return
    setContract(new ethers.Contract(marketAddress, abi, provider))
  }, [provider, marketAddress])

  useEffect(() => {
    if (!contract) return
    reloadData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contract, account])

  async function connectWallet(silent = false) {
    if (!provider || !window.ethereum) {
      if (!silent) alert('请安装 MetaMask')
      return
    }
    await provider.send('eth_requestAccounts', [])
    const s = await provider.getSigner()
    const addr = await s.getAddress()
    const n = await provider.getNetwork()
    setSigner(s)
    setAccount(addr)
    setNetworkOk(n.chainId === TARGET_CHAIN_ID)
    setContract(new ethers.Contract(marketAddress, abi, s))
  }

  async function withTx(label, fn) {
    try {
      setTxState(`${label}: waiting signature`)
      const tx = await fn()
      setTxState(`${label}: submitted ${tx.hash.slice(0, 10)}...`)
      await tx.wait()
      setTxState(`${label}: confirmed`)
      await reloadData()
    } catch (e) {
      const reason = e?.shortMessage || e?.reason || e?.message || 'unknown error'
      setTxState(`${label}: ${reason}`)
    }
  }

  async function reloadData() {
    if (!contract) return
    setLoading(true)
    try {
      const next = Number(await contract.nextTokenId())
      const items = []
      for (let i = 0; i < next; i++) {
        try {
          const [owner, uri, listing] = await Promise.all([
            contract.ownerOf(i),
            contract.tokenURI(i),
            contract.listings(i),
          ])
          const meta = await parseMetadata(uri)
          items.push({
            tokenId: i,
            owner,
            meta,
            listing: {
              seller: listing.seller,
              price: listing.price,
              active: listing.active,
            },
          })
        } catch {
          // ignore burned or invalid ids
        }
      }
      setTokens(items)
    } finally {
      setLoading(false)
    }
  }

  async function onMint() {
    if (!contract || !signer) {
      await connectWallet(false)
      return
    }
    const payload = {
      name: mintForm.name || 'Untitled NFT',
      description: mintForm.description || 'Education NFT Demo',
      image: mintForm.image || 'https://picsum.photos/seed/edu-nft/400/400',
    }
    const uri = `data:application/json;utf8,${encodeURIComponent(JSON.stringify(payload))}`
    await withTx('mint', () => contract.connect(signer).mint(uri))
    setMintForm({ name: '', description: '', image: '' })
    setView('market')
  }

  async function onList(tokenId) {
    if (!contract || !signer) {
      await connectWallet(false)
      return
    }
    const v = prompt('输入上架价格（ETH）', '0.1')
    if (!v) return
    const price = ethers.parseEther(v)
    await withTx('list', async () => {
      await (await contract.connect(signer).approve(marketAddress, tokenId)).wait()
      return contract.connect(signer).list(tokenId, price)
    })
  }

  async function onBuy(tokenId, price) {
    if (!contract || !signer) {
      await connectWallet(false)
      return
    }
    await withTx('buy', () => contract.connect(signer).buy(tokenId, { value: price }))
  }

  async function onDelist(tokenId) {
    if (!contract || !signer) {
      await connectWallet(false)
      return
    }
    await withTx('delist', () => contract.connect(signer).delist(tokenId))
  }

  function toggleFavorite(tokenId) {
    setFavorites((prev) => (prev.includes(tokenId) ? prev.filter((v) => v !== tokenId) : [...prev, tokenId]))
  }

  const normalizedItems = useMemo(() => {
    if (!tokens.length) {
      return fallbackItems.map((item, index) => ({
        tokenId: item.tokenId,
        serial: item.serial,
        name: item.name,
        collection: item.collection,
        priceLabel: item.price,
        priceNum: Number(item.price),
        image: CARD_IMAGES[index],
        listed: true,
        chainData: null,
      }))
    }

    return tokens.map((token, index) => ({
      tokenId: token.tokenId,
      serial: `#${token.tokenId}`,
      name: token.meta?.name || `NFT #${token.tokenId}`,
      collection: token.meta?.collection || token.meta?.description || 'On-chain asset',
      priceLabel: token.listing.active ? weiToEth(token.listing.price) : '--',
      priceNum: token.listing.active ? Number(ethers.formatEther(token.listing.price)) : Number.MAX_SAFE_INTEGER,
      image: token.meta?.image || CARD_IMAGES[index % CARD_IMAGES.length],
      listed: token.listing.active,
      chainData: token,
    }))
  }, [tokens])

  const filteredItems = useMemo(() => {
    const lower = search.trim().toLowerCase()
    let items = normalizedItems

    if (activeTab === 'sale') items = items.filter((item) => item.listed)
    if (activeTab === 'mine' && account) {
      items = items.filter((item) => item.chainData && item.chainData.owner.toLowerCase() === account.toLowerCase())
    }
    if (activeTab === 'mine' && !account) items = []
    if (activeTab === 'fav') items = items.filter((item) => favorites.includes(item.tokenId))
    if (showListedOnly) items = items.filter((item) => item.listed)
    if (lower) {
      items = items.filter((item) => {
        const haystack = `${item.name} ${item.collection} ${item.serial}`.toLowerCase()
        return haystack.includes(lower)
      })
    }

    const sorted = [...items].sort((a, b) => (sortAsc ? a.priceNum - b.priceNum : b.priceNum - a.priceNum))
    return sorted.slice(0, 8)
  }, [normalizedItems, activeTab, account, favorites, search, showListedOnly, sortAsc])

  const mintCollectionItems = useMemo(() => {
    const mine = normalizedItems.filter((item) => item.chainData && account && item.chainData.owner.toLowerCase() === account.toLowerCase())
    const source = mine.length ? mine : normalizedItems
    return source.slice(0, 4).map((item, index) => ({
      ...item,
      image: MINT_COLLECTION_IMAGES[index] || item.image,
    }))
  }, [normalizedItems, account])

  const listedCount = normalizedItems.filter((item) => item.listed).length
  const mineCount = normalizedItems.filter((item) => item.chainData && account && item.chainData.owner.toLowerCase() === account.toLowerCase()).length
  const txStep = txState.includes('confirmed') ? 3 : txState.includes('submitted') || txState.includes('waiting signature') ? 2 : 1

  return (
    <div className="page">
      <div className="edu-banner">Educational Sandbox Mode: All transactions are simulated on the Testnet. No real funds are used.</div>

      <header className="header">
        <div className="brand-area">
          <div className="brand">
            <img className="brand-icon" src={UI_ICONS.logo} alt="" aria-hidden="true" />
            <span>NFT EduMarket</span>
          </div>
          <label className="search">
            <img src={UI_ICONS.search} alt="" aria-hidden="true" />
            <input placeholder="Search collections, items..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </label>
        </div>
        <div className="header-right">
          <nav className="header-nav">
            <a href="#market" className={view === 'market' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setView('market') }}>Marketplace</a>
            <a href="#create" className={view === 'mint' ? 'active' : ''} onClick={(e) => { e.preventDefault(); setView('mint') }}>Create</a>
            <a href="#learn">Learn</a>
            <a href="#stats" onClick={(e) => { e.preventDefault(); alert(`Listed: ${listedCount}\nMine: ${mineCount}`) }}>Stats</a>
          </nav>
          <button className="icon-btn" type="button" aria-label="notifications">
            <img src={UI_ICONS.bell} alt="" aria-hidden="true" />
          </button>
          <button className={`wallet-btn ${account && !networkOk ? 'wallet-btn-warn' : ''}`} type="button" onClick={() => connectWallet(false)}>
            <img src={UI_ICONS.wallet} alt="" aria-hidden="true" />
            {account ? shortAddr(account) : 'Connect Wallet'}
          </button>
        </div>
      </header>

      {view === 'market' && (
        <main className="content">
          <aside className="sidebar">
            <section className="progress-card">
              <div className="progress-title">
                <strong>Progress Tracker</strong>
                <span>35%</span>
              </div>
              <div className="progress-track"><div className="progress-fill" /></div>
              <p>Current Module: Smart Contracts</p>
            </section>

            <div className="side-group">
              <h4>Marketplace</h4>
              <button className={`side-link ${activeTab === 'all' ? 'active' : ''}`} type="button" onClick={() => setActiveTab('all')}><img src={UI_ICONS.all} alt="" aria-hidden="true" />All NFTs</button>
              <button className={`side-link ${activeTab === 'sale' ? 'active' : ''}`} type="button" onClick={() => setActiveTab('sale')}><img src={UI_ICONS.sale} alt="" aria-hidden="true" />On Sale</button>
              <button className={`side-link ${activeTab === 'mine' ? 'active' : ''}`} type="button" onClick={() => setActiveTab('mine')}><img src={UI_ICONS.mine} alt="" aria-hidden="true" />My Collection</button>
              <button className={`side-link ${activeTab === 'fav' ? 'active' : ''}`} type="button" onClick={() => setActiveTab('fav')}><img src={UI_ICONS.fav} alt="" aria-hidden="true" />Favorites</button>
            </div>

            <div className="side-group">
              <h4>Education</h4>
              <button className="side-link" type="button"><img src={UI_ICONS.learning} alt="" aria-hidden="true" />Learning Path</button>
              <button className="side-link" type="button"><img src={UI_ICONS.docs} alt="" aria-hidden="true" />Documentation</button>
              <button className="side-link" type="button"><img src={UI_ICONS.quiz} alt="" aria-hidden="true" />Quizzes</button>
            </div>
          </aside>

          <section className="gallery">
            <section className="hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(15,23,42,0.88) 0%, rgba(15,23,42,0.42) 100%), url(${HERO_BG})` }}>
              <h1>Explore the Genesis Collection</h1>
              <p>Learn how ERC-721 transactions work by buying, selling, and transferring NFTs on the testnet.</p>
              <button type="button" onClick={() => setView('mint')}>Mint Your First NFT</button>
            </section>

            <div className="gallery-head">
              <h2>Marketplace Gallery</h2>
              <div className="gallery-filters">
                <button type="button" onClick={() => setSortAsc((v) => !v)}>
                  <img src={UI_ICONS.sort} alt="" aria-hidden="true" />
                  Price: {sortAsc ? 'Low to High' : 'High to Low'}
                </button>
                <button type="button" onClick={() => setShowListedOnly((v) => !v)}>
                  <img src={UI_ICONS.filter} alt="" aria-hidden="true" />
                  {showListedOnly ? 'Listed Only' : 'All Items'}
                </button>
              </div>
            </div>

            {(loading || txState || (account && !networkOk)) && (
              <div className="status-line">
                {loading ? 'Loading on-chain data...' : txState || 'Connected'}
                {account ? ` | ${shortAddr(account)}` : ''}
                {account ? ` | ${networkOk ? 'Hardhat 31337' : 'Wrong network (switch to 31337)'}` : ''}
              </div>
            )}

            <div className="nft-grid">
              {filteredItems.map((item, index) => {
                const chainItem = item.chainData
                const isOwner = !!(chainItem && account && chainItem.owner.toLowerCase() === account.toLowerCase())
                const isSeller = !!(chainItem && account && chainItem.listing.seller.toLowerCase() === account.toLowerCase())
                const isFav = favorites.includes(item.tokenId)

                return (
                  <article key={`${item.tokenId}-${index}`} className="nft-card">
                    <div className="nft-cover">
                      <img src={item.image} alt={item.name} />
                      <span>{item.serial}</span>
                    </div>
                    <div className="nft-body">
                      <h3>{item.name}</h3>
                      <p className="collection">Collection: {item.collection}</p>
                      <div className="price-action">
                        <div>
                          <small>Price</small>
                          <strong><img src={UI_ICONS.eth} alt="" aria-hidden="true" />{item.priceLabel} ETH</strong>
                        </div>
                        {!chainItem && <button type="button" className="buy-btn buy-btn-muted">Demo</button>}
                        {chainItem && !chainItem.listing.active && isOwner && (
                          <button type="button" className="buy-btn" onClick={() => onList(chainItem.tokenId)}>List</button>
                        )}
                        {chainItem && chainItem.listing.active && !isOwner && (
                          <button type="button" className="buy-btn" onClick={() => onBuy(chainItem.tokenId, chainItem.listing.price)}>Buy Now</button>
                        )}
                        {chainItem && chainItem.listing.active && isSeller && (
                          <button type="button" className="buy-btn" onClick={() => onDelist(chainItem.tokenId)}>Delist</button>
                        )}
                        {chainItem && !chainItem.listing.active && !isOwner && (
                          <button type="button" className="buy-btn buy-btn-muted">Not Listed</button>
                        )}
                      </div>
                      <div className="card-meta">
                        <button type="button" className={`fav-btn ${isFav ? 'active' : ''}`} onClick={() => toggleFavorite(item.tokenId)}>
                          {isFav ? 'Favorited' : 'Favorite'}
                        </button>
                        {chainItem && <span>{shortAddr(chainItem.owner)}</span>}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>

            {!filteredItems.length && <div className="empty-state">No items in this view.</div>}

            <div className="load-more">
              <button type="button" onClick={reloadData}>Load More Items</button>
            </div>
          </section>
        </main>
      )}

      {view === 'mint' && (
        <main className="mint-main">
          {(loading || txState || (account && !networkOk)) && (
            <div className="status-line mint-status">
              {loading ? 'Loading on-chain data...' : txState || 'Ready to mint'}
              {account ? ` | ${shortAddr(account)}` : ''}
              {account ? ` | ${networkOk ? 'Hardhat 31337' : 'Wrong network (switch to 31337)'}` : ''}
            </div>
          )}

          <section className="mint-layout">
            <section className="mint-left">
              <h2>Mint New NFT</h2>
              <p>Create your unique digital asset on the blockchain. Learn how metadata is stored.</p>

              <div className="mint-field">
                <label>Asset Image</label>
                <div className="mint-upload">
                  <div className="mint-upload-icon"><img src={UI_ICONS.upload} alt="" aria-hidden="true" /></div>
                  <strong>Click to upload or drag and drop</strong>
                  <small>SVG, PNG, JPG or GIF (max. 5MB)</small>
                </div>
                <input placeholder="Image URL (optional)" value={mintForm.image} onChange={(e) => setMintForm((v) => ({ ...v, image: e.target.value }))} />
              </div>

              <div className="mint-field">
                <label>Asset Name</label>
                <input placeholder="e.g. Cosmic Cube #001" value={mintForm.name} onChange={(e) => setMintForm((v) => ({ ...v, name: e.target.value }))} />
              </div>

              <div className="mint-field">
                <label>Description</label>
                <textarea placeholder="Describe the properties and story of your NFT..." value={mintForm.description} onChange={(e) => setMintForm((v) => ({ ...v, description: e.target.value }))} />
              </div>

              <div className="mint-field">
                <div className="mint-prop-head">
                  <label>Properties (Optional)</label>
                  <button type="button">+ Add Property</button>
                </div>
                <div className="mint-props">
                  <div><span>BACKGROUND</span><strong>Galaxy Blue</strong></div>
                  <div><span>RARITY</span><strong>Legendary</strong></div>
                </div>
              </div>

              <button className="mint-submit" type="button" onClick={onMint}>Mint to Blockchain</button>
            </section>

            <section className="mint-right">
              <div className="mint-right-head">
                <div>
                  <h3>My Collection</h3>
                  <p>Manage your owned and created assets</p>
                </div>
                <div className="mint-view-toggle">
                  <button type="button" className="active" aria-label="grid view">▦</button>
                  <button type="button" aria-label="list view"><img src={UI_ICONS.listView} alt="" aria-hidden="true" /></button>
                </div>
              </div>

              <div className="mint-tabs">
                <button type="button" className={collectionTab === 'collected' ? 'active' : ''} onClick={() => setCollectionTab('collected')}>Collected <span>12</span></button>
                <button type="button" className={collectionTab === 'created' ? 'active' : ''} onClick={() => setCollectionTab('created')}>Created <span>5</span></button>
                <button type="button" className={collectionTab === 'listed' ? 'active' : ''} onClick={() => setCollectionTab('listed')}>Listed <span>2</span></button>
                <button type="button" className={collectionTab === 'activity' ? 'active' : ''} onClick={() => setCollectionTab('activity')}>Activity</button>
              </div>

              <div className="mint-cards">
                {mintCollectionItems.map((item, idx) => {
                  const badge = idx === 2 ? 'Listed' : item.serial
                  const footerLabel = idx === 0 ? 'PRICE' : idx === 1 ? 'LAST SALE' : idx === 2 ? 'CURRENT PRICE' : 'HIGHEST OFFER'
                  const actionLabel = idx === 2 ? 'Edit' : idx === 1 ? 'Details' : 'List'
                  return (
                    <article className="mint-card" key={`mint-card-${item.tokenId}-${idx}`}>
                      <div className="mint-card-cover">
                        <img src={item.image} alt={item.name} />
                        <span className={idx === 2 ? 'is-listed' : ''}>{badge}</span>
                      </div>
                      <div className="mint-card-body">
                        <h4>{item.name}</h4>
                        <p>{item.collection}</p>
                        <div className="mint-card-meta">
                          <div>
                            <small>{footerLabel}</small>
                            <strong><img src={UI_ICONS.eth} alt="" aria-hidden="true" />{item.priceLabel} ETH</strong>
                          </div>
                          <button type="button">{actionLabel}</button>
                        </div>
                      </div>
                    </article>
                  )
                })}

                <article className="mint-placeholder">
                  <div>+</div>
                  <h4>Mint New</h4>
                  <p>Create another masterpiece for your collection</p>
                </article>
              </div>
            </section>
          </section>

          <section className="mint-stepper">
            <h4>Transaction Status</h4>
            <div className="step-list">
              <div className={`step-item ${txStep >= 1 ? 'active' : ''}`}>
                <span className="dot">{txStep > 1 ? '✓' : '1'}</span>
                <div>
                  <strong>Prepare Metadata</strong>
                  <small>{txStep > 1 ? 'Metadata prepared.' : 'Uploading asset to IPFS...'}</small>
                </div>
              </div>
              <div className={`step-item ${txStep >= 2 ? 'active' : ''}`}>
                <span className="dot">{txStep > 2 ? '✓' : '2'}</span>
                <div>
                  <strong>Sign Transaction</strong>
                  <small>{txStep > 2 ? 'Transaction signed.' : 'Waiting for wallet signature...'}</small>
                </div>
              </div>
              <div className={`step-item ${txStep >= 3 ? 'active' : ''}`}>
                <span className="dot">3</span>
                <div>
                  <strong>Minting on Chain</strong>
                  <small>{txStep >= 3 ? 'Mint confirmed on chain.' : 'Confirming block...'}</small>
                </div>
              </div>
            </div>
          </section>
        </main>
      )}
    </div>
  )
}

export default App
