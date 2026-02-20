const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Deploying Zylla contracts...\n");

  // Deploy SnapshotRegistry
  console.log("1. Deploying SnapshotRegistry...");
  const SnapshotRegistry = await hre.ethers.getContractFactory("SnapshotRegistry");
  const snapshotRegistry = await SnapshotRegistry.deploy();
  await snapshotRegistry.waitForDeployment();
  const snapshotRegistryAddress = await snapshotRegistry.getAddress();
  console.log("✓ SnapshotRegistry deployed to:", snapshotRegistryAddress);

  // Deploy WrapperFactory
  console.log("\n2. Deploying WrapperFactory...");
  const WrapperFactory = await hre.ethers.getContractFactory("WrapperFactory");
  const wrapperFactory = await WrapperFactory.deploy(snapshotRegistryAddress);
  await wrapperFactory.waitForDeployment();
  const wrapperFactoryAddress = await wrapperFactory.getAddress();
  console.log("✓ WrapperFactory deployed to:", wrapperFactoryAddress);

  // Deploy BridgeRegistry
  console.log("\n3. Deploying BridgeRegistry...");
  const BridgeRegistry = await hre.ethers.getContractFactory("BridgeRegistry");
  const bridgeRegistry = await BridgeRegistry.deploy();
  await bridgeRegistry.waitForDeployment();
  const bridgeRegistryAddress = await bridgeRegistry.getAddress();
  console.log("✓ BridgeRegistry deployed to:", bridgeRegistryAddress);

  const network = hre.network.name;
  const chainId = (await hre.ethers.provider.getNetwork()).chainId.toString();

  console.log("\n=== Deployment Summary ===");
  console.log("Network:", network);
  console.log("Chain ID:", chainId);
  console.log("\nContract Addresses:");
  console.log("  SnapshotRegistry:", snapshotRegistryAddress);
  console.log("  WrapperFactory:", wrapperFactoryAddress);
  console.log("  BridgeRegistry:", bridgeRegistryAddress);

  // Save addresses to deployments file
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  const addresses = {
    snapshotRegistry: snapshotRegistryAddress,
    wrapperFactory: wrapperFactoryAddress,
    bridgeRegistry: bridgeRegistryAddress,
    network: network,
    chainId: chainId,
    deployedAt: new Date().toISOString(),
  };

  const deploymentFile = path.join(deploymentsDir, `${network}.json`);
  fs.writeFileSync(deploymentFile, JSON.stringify(addresses, null, 2));
  console.log(`\n✓ Addresses saved to deployments/${network}.json`);

  // Update frontend config
  const frontendConfigPath = path.join(__dirname, "..", "..", "frontend", "src", "config.js");
  
  if (fs.existsSync(frontendConfigPath)) {
    console.log("\n=== Updating Frontend Config ===");
    
    let configContent = fs.readFileSync(frontendConfigPath, "utf8");
    
    // Update contract addresses
    configContent = configContent.replace(
      /snapshotRegistry:\s*['"][^'"]*['"]/,
      `snapshotRegistry: '${snapshotRegistryAddress}'`
    );
    configContent = configContent.replace(
      /wrapperFactory:\s*['"][^'"]*['"]/,
      `wrapperFactory: '${wrapperFactoryAddress}'`
    );
    configContent = configContent.replace(
      /bridgeRegistry:\s*['"][^'"]*['"]/,
      `bridgeRegistry: '${bridgeRegistryAddress}'`
    );
    
    fs.writeFileSync(frontendConfigPath, configContent);
    console.log("✓ Frontend config updated: frontend/src/config.js");
    
    console.log("\n📋 Next Steps:");
    console.log("1. Restart your frontend dev server");
    console.log("2. Connect your wallet to the deployed network");
    console.log("3. Test the admin functions");
  } else {
    console.log("\n⚠️  Frontend config not found at:", frontendConfigPath);
    console.log("Please manually update frontend/src/config.js with the addresses above");
  }

  console.log("\n✅ Deployment complete!");
  console.log("\n📝 Copy these addresses to your frontend/.env file:");
  console.log(`VITE_SNAPSHOT_REGISTRY_ADDRESS=${snapshotRegistryAddress}`);
  console.log(`VITE_WRAPPER_FACTORY_ADDRESS=${wrapperFactoryAddress}`);
  console.log(`VITE_BRIDGE_REGISTRY_ADDRESS=${bridgeRegistryAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

