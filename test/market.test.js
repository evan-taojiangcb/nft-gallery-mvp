const assert = require("assert");
const { ethers } = require("hardhat");

describe("NFTGalleryMarket", function () {
  it("supports mint/list/buy with royalty and fee split", async function () {
    const [platformOwner, seller, buyer] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("NFTGalleryMarket");
    const market = await Factory.deploy(platformOwner.address, 250, 500); // 2.5% fee, 5% royalty
    await market.waitForDeployment();

    await (await market.connect(seller).mint("ipfs://demo")).wait();
    await (await market.connect(seller).approve(await market.getAddress(), 0)).wait();

    const price = ethers.parseEther("1");
    await (await market.connect(seller).list(0, price)).wait();

    const [quotedPrice, royalty, fee, sellerAmount, royaltyReceiver] = await market.quotePurchase(0);
    assert.equal(quotedPrice.toString(), price.toString());
    assert.equal(royaltyReceiver, seller.address);
    assert.equal(royalty.toString(), ethers.parseEther("0.05").toString());
    assert.equal(fee.toString(), ethers.parseEther("0.025").toString());
    assert.equal(sellerAmount.toString(), ethers.parseEther("0.925").toString());

    const sellerBefore = await ethers.provider.getBalance(seller.address);
    const platformBefore = await ethers.provider.getBalance(platformOwner.address);

    await (await market.connect(buyer).buy(0, { value: price })).wait();

    assert.equal(await market.ownerOf(0), buyer.address);
    const listing = await market.listings(0);
    assert.equal(listing.active, false);

    const sellerAfter = await ethers.provider.getBalance(seller.address);
    const platformAfter = await ethers.provider.getBalance(platformOwner.address);

    // seller 同时拿到 royalty + sellerAmount = 0.975 ETH
    assert.equal((sellerAfter - sellerBefore).toString(), ethers.parseEther("0.975").toString());
    assert.equal((platformAfter - platformBefore).toString(), ethers.parseEther("0.025").toString());
  });

  it("supports delist by seller", async function () {
    const [owner, seller] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("NFTGalleryMarket");
    const market = await Factory.deploy(owner.address, 250, 500);
    await market.waitForDeployment();

    await (await market.connect(seller).mint("ipfs://demo2")).wait();
    await (await market.connect(seller).approve(await market.getAddress(), 0)).wait();
    await (await market.connect(seller).list(0, ethers.parseEther("0.1"))).wait();

    await (await market.connect(seller).delist(0)).wait();
    const listing = await market.listings(0);
    assert.equal(listing.active, false);
  });
});
