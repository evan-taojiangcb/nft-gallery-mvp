const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  const Factory = await ethers.getContractFactory("NFTGalleryMarket");

  // 教学默认值：手续费 2.5%，版税 5%
  const marketplaceFeeBps = 250;
  const defaultRoyaltyBps = 500;
  const contract = await Factory.deploy(deployer.address, marketplaceFeeBps, defaultRoyaltyBps);
  await contract.waitForDeployment();

  const address = await contract.getAddress();
  console.log("NFTGalleryMarket deployed to:", address);
  console.log("marketplaceFeeBps:", marketplaceFeeBps, "defaultRoyaltyBps:", defaultRoyaltyBps);

  const outDir = path.join(__dirname, "..", "frontend", "src", "config");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "contract-address.json"), JSON.stringify({ NFTGalleryMarket: address }, null, 2));

  const artifact = await artifacts.readArtifact("NFTGalleryMarket");
  const abiDir = path.join(__dirname, "..", "frontend", "src", "abi");
  fs.mkdirSync(abiDir, { recursive: true });
  fs.writeFileSync(path.join(abiDir, "NFTGalleryMarket.json"), JSON.stringify(artifact.abi, null, 2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
