import { exec } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs/promises';
import path from 'path';

const execAsync = promisify(exec);
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const contractsDir = join(__dirname, '..', 'contracts');

/**
 * Deploy a single contract or all contracts
 * @param {string} network - Network name (localhost, sepolia, mainnet, etc.)
 * @param {string} contractName - Optional contract name to deploy single contract
 * @returns {Promise<Object>} Deployment results with addresses
 */
export async function deployContracts(network = 'localhost', contractName = null) {
  try {
    // Check if Hardhat is available
    const hardhatPath = join(contractsDir, 'node_modules', '.bin', 'hardhat');
    
    // Change to contracts directory
    process.chdir(contractsDir);

    let command;
    if (contractName) {
      // Deploy single contract (would need custom script)
      command = `npx hardhat run scripts/deploy-single.js --network ${network} --contract ${contractName}`;
    } else {
      // Deploy all contracts
      command = `npx hardhat run scripts/deploy-and-update.js --network ${network}`;
    }

    console.log(`Executing: ${command}`);
    const { stdout, stderr } = await execAsync(command, {
      cwd: contractsDir,
      timeout: 300000, // 5 minute timeout
    });

    // Parse deployment addresses from output or read from file
    const deploymentFile = join(contractsDir, 'deployments', `${network}.json`);
    
    let addresses = {};
    try {
      const data = await fs.readFile(deploymentFile, 'utf8');
      addresses = JSON.parse(data);
    } catch (error) {
      console.error('Could not read deployment file:', error);
      // Try to parse from stdout
      const addressRegex = /(?:SnapshotRegistry|WrapperFactory|BridgeRegistry).*?deployed to:\s*(0x[a-fA-F0-9]{40})/g;
      let match;
      while ((match = addressRegex.exec(stdout)) !== null) {
        if (match[1]) {
          if (stdout.includes('SnapshotRegistry')) addresses.snapshotRegistry = match[1];
          if (stdout.includes('WrapperFactory')) addresses.wrapperFactory = match[1];
          if (stdout.includes('BridgeRegistry')) addresses.bridgeRegistry = match[1];
        }
      }
    }

    return {
      success: true,
      addresses,
      output: stdout,
      network,
    };
  } catch (error) {
    console.error('Deployment error:', error);
    return {
      success: false,
      error: error.message,
      output: error.stdout || error.stderr || error.message,
      network,
    };
  }
}

/**
 * Get deployment addresses for a network
 */
export async function getDeploymentAddresses(network = 'localhost') {
  try {
    const deploymentsDir = join(contractsDir, 'deployments');
    
    // Check if deployments directory exists
    try {
      await fs.access(deploymentsDir);
    } catch (error) {
      // Directory doesn't exist, return null
      return null;
    }
    
    const deploymentFile = join(deploymentsDir, `${network}.json`);
    
    // Check if file exists
    try {
      await fs.access(deploymentFile);
    } catch (error) {
      // File doesn't exist, return null
      return null;
    }
    
    const data = await fs.readFile(deploymentFile, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading deployment addresses for ${network}:`, error.message);
    return null;
  }
}

/**
 * Compile contracts
 */
export async function compileContracts() {
  try {
    process.chdir(contractsDir);
    const { stdout, stderr } = await execAsync('npx hardhat compile', {
      cwd: contractsDir,
      timeout: 120000, // 2 minute timeout
    });

    return {
      success: true,
      output: stdout,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
      output: error.stdout || error.stderr || error.message,
    };
  }
}

