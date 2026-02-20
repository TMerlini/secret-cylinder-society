const hre = require("hardhat");

async function main() {
  console.log("Deploying Zylla contracts...");

  // Deploy SnapshotRegistry
  console.log("\n1. Deploying SnapshotRegistry...");
  const SnapshotRegistry = await hre.ethers.getContractFactory("SnapshotRegistry");
  const snapshotRegistry = await SnapshotRegistry.deploy();
  await snapshotRegistry.waitForDeployment();
  const snapshotRegistryAddress = await snapshotRegistry.getAddress();
  console.log("SnapshotRegistry deployed to:", snapshotRegistryAddress);

  // Deploy WrapperFactory
  console.log("\n2. Deploying WrapperFactory...");
  const WrapperFactory = await hre.ethers.getContractFactory("WrapperFactory");
  const wrapperFactory = await WrapperFactory.deploy(snapshotRegistryAddress);
  await wrapperFactory.waitForDeployment();
  const wrapperFactoryAddress = await wrapperFactory.getAddress();
  console.log("WrapperFactory deployed to:", wrapperFactoryAddress);

  // Deploy BridgeRegistry
  console.log("\n3. Deploying BridgeRegistry...");
  const BridgeRegistry = await hre.ethers.getContractFactory("BridgeRegistry");
  const bridgeRegistry = await BridgeRegistry.deploy();
  await bridgeRegistry.waitForDeployment();
  const bridgeRegistryAddress = await bridgeRegistry.getAddress();
  console.log("BridgeRegistry deployed to:", bridgeRegistryAddress);

  console.log("\n=== Deployment Summary ===");
  console.log("SnapshotRegistry:", snapshotRegistryAddress);
  console.log("WrapperFactory:", wrapperFactoryAddress);
  console.log("BridgeRegistry:", bridgeRegistryAddress);

  // Save addresses to file
  const fs = require("fs");
  const addresses = {
    snapshotRegistry: snapshotRegistryAddress,
    wrapperFactory: wrapperFactoryAddress,
    bridgeRegistry: bridgeRegistryAddress,
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId.toString(),
  };
  
  fs.writeFileSync(
    `deployments/${hre.network.name}.json`,
    JSON.stringify(addresses, null, 2)
  );
  console.log("\nAddresses saved to deployments/" + hre.network.name + ".json");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

