async function main() {
  const [owner] = await ethers.getSigners();
  const addrConfig = require("../frontend/src/config/contract-address.json");
  const market = await ethers.getContractAt("NFTGalleryMarket", addrConfig.NFTGalleryMarket);

  const base = "data:application/json;utf8,";
  const metas = [
    { name: "Sunrise #1", image: "https://picsum.photos/seed/nft1/400/400", description: "Demo NFT 1" },
    { name: "Sunrise #2", image: "https://picsum.photos/seed/nft2/400/400", description: "Demo NFT 2" },
    { name: "Sunrise #3", image: "https://picsum.photos/seed/nft3/400/400", description: "Demo NFT 3" }
  ];

  for (const m of metas) {
    const uri = base + encodeURIComponent(JSON.stringify(m));
    await (await market.connect(owner).mint(uri)).wait();
  }

  await (await market.connect(owner).approve(await market.getAddress(), 0)).wait();
  await (await market.connect(owner).list(0, ethers.parseEther("1"))).wait();
  console.log("Seed complete");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
