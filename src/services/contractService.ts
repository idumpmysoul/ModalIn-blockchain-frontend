import { ethers } from 'ethers';
import { Loan, CreditProfile } from '../types';

// Importing ABIs
import SoulboundTokenArtifact from '../abis/SoulboundToken.json';
import GuildSBTArtifact from '../abis/GuildSBT.json';
import VouchRegistryArtifact from '../abis/VouchRegistry.json';
import ReputationEngineArtifact from '../abis/ReputationEngine.json';
import InterestRateModelArtifact from '../abis/InterestRateModel.json';
import LoanEscrowArtifact from '../abis/LoanEscrow.json';

import { CONTRACT_ADDRESSES as INITIAL_ADDRESSES } from '../config/contracts';

declare global {
  interface Window {
    ethereum?: any;
  }
}

class ContractService {
  private provider: ethers.BrowserProvider | null = null;
  private signer: ethers.Signer | null = null;
  private addresses = { ...INITIAL_ADDRESSES };

  async connect(useLocal = false) {
    if (!useLocal && typeof window.ethereum !== 'undefined') {
      try {
        this.provider = new ethers.BrowserProvider(window.ethereum);
        this.signer = await this.provider.getSigner();
        return await this.signer.getAddress();
      } catch (e) {
        console.warn("Wallet connection failed, falling back to local demo wallet");
      }
    }

    // Local / Fake Wallet Logic
    let privateKey = localStorage.getItem('modalin_demo_key');
    if (!privateKey) {
      // Hardhat default #0 for local consistency, or random
      privateKey = ethers.Wallet.createRandom().privateKey;
      localStorage.setItem('modalin_demo_key', privateKey);
    }

    this.signer = new ethers.Wallet(privateKey);
    // Use a mock provider for simulation if no node is detected
    try {
      const rpc = new ethers.JsonRpcProvider("http://127.0.0.1:8545");
      this.provider = new ethers.BrowserProvider(rpc as any);
    } catch(e) {
      this.provider = null;
    }
    
    return await this.signer.getAddress();
  }

  private async getContract(name: string, addressOverride?: string) {
    if (!this.signer) await this.connect();
    const address = addressOverride || (this.addresses as any)[name];
    if (!address) throw new Error(`Address for ${name} not found`);

    let abi;
    switch (name) {
      case 'SoulboundToken': abi = SoulboundTokenArtifact.abi; break;
      case 'GuildSBT': abi = GuildSBTArtifact.abi; break;
      case 'VouchRegistry': abi = VouchRegistryArtifact.abi; break;
      case 'ReputationEngine': abi = ReputationEngineArtifact.abi; break;
      case 'InterestRateModel': abi = InterestRateModelArtifact.abi; break;
      case 'LoanEscrow': abi = LoanEscrowArtifact.abi; break;
      default: throw new Error(`Unknown contract ${name}`);
    }

    return new ethers.Contract(address, abi, this.signer);
  }

  async getLoans(): Promise<Loan[]> {
    try {
      const escrow = await this.getContract('LoanEscrow');
      const loans: Loan[] = [];
      
      // Since there's no "getAllLoans", we'll fetch a reasonable range or just the current user's for this demo
      // In a real app we'd use events or a subgraph
      const address = await this.signer?.getAddress();
      if (!address) return [];

      const loanIds: bigint[] = await escrow.getBorrowerLoans(address);
      
      for (const id of loanIds) {
        const l = await escrow.loans(id);
        loans.push(this.mapLoan(l));
      }

      // Also fetch some requested loans for marketplace (simulated demo behavior)
      // For this demo, let's just fetch IDs 1 to 10
      for (let i = 1; i <= 10; i++) {
        try {
          const l = await escrow.loans(i);
          if (l.borrower === ethers.ZeroAddress) break;
          if (!loans.find(ex => ex.loanId === Number(l.loanId))) {
             loans.push(this.mapLoan(l));
          }
        } catch (e) { break; }
      }

      return loans;
    } catch (e) {
      console.error("Error fetching loans:", e);
      return [];
    }
  }

  private mapLoan(l: any): Loan {
    const statusMap: any = {
      0: 'Requested',
      1: 'Funded',
      2: 'Active',
      3: 'Repaid',
      4: 'Defaulted'
    };
    return {
      loanId: Number(l.loanId),
      borrower: l.borrower,
      principal: Number(ethers.formatEther(l.principal)),
      interestAmount: Number(ethers.formatEther(l.interestAmount)),
      totalDue: Number(ethers.formatEther(l.totalDue)),
      aprBasisPoints: Number(l.aprBasisPoints),
      durationDays: Number(l.durationDays),
      fundedAt: Number(l.fundedAt),
      dueDate: Number(l.dueDate),
      amountRepaid: Number(ethers.formatEther(l.amountRepaid)),
      status: statusMap[Number(l.status)]
    };
  }

  async getProfile(address: string): Promise<CreditProfile> {
    try {
      const sbt = await this.getContract('SoulboundToken');
      const p = await sbt.getProfile(address);
      return {
        reputationScore: Number(p.reputationScore),
        totalLoans: Number(ethers.formatEther(p.totalLoans)),
        totalRepaid: Number(ethers.formatEther(p.totalRepaid)),
        lastUpdated: Number(p.lastUpdated)
      };
    } catch (e) {
      console.error("Error fetching profile:", e);
      return { reputationScore: 0, totalLoans: 0, totalRepaid: 0, lastUpdated: 0 };
    }
  }

  async requestLoan(principal: number, duration: number) {
    const escrow = await this.getContract('LoanEscrow');
    const tx = await escrow.requestLoan(ethers.parseEther(principal.toString()), duration);
    return await tx.wait();
  }

  async fundLoan(loanId: number, amount: number) {
    const escrow = await this.getContract('LoanEscrow');
    const tx = await escrow.fundLoan(loanId, { value: ethers.parseEther(amount.toString()) });
    return await tx.wait();
  }

  // --- Demo Mode Methods ---

  async deployDemoContracts() {
    if (!this.signer) await this.connect();
    
    const deploy = async (artifact: any, ...args: any[]) => {
      const factory = new ethers.ContractFactory(artifact.abi, artifact.bytecode, this.signer!);
      const contract = await factory.deploy(...args);
      await contract.waitForDeployment();
      return await contract.getAddress();
    };

    const sbtAddr = await deploy(SoulboundTokenArtifact);
    const guildAddr = await deploy(GuildSBTArtifact);
    const vouchAddr = await deploy(VouchRegistryArtifact);
    
    const repEngineAddr = await deploy(ReputationEngineArtifact, sbtAddr, guildAddr, vouchAddr);
    const rateModelAddr = await deploy(InterestRateModelArtifact, sbtAddr, guildAddr);
    const escrowAddr = await deploy(LoanEscrowArtifact, sbtAddr, guildAddr, rateModelAddr, vouchAddr);

    // Setup permissions
    const sbt = new ethers.Contract(sbtAddr, SoulboundTokenArtifact.abi, this.signer);
    await (await sbt.setAuthorizedUpdater(repEngineAddr, true)).wait();
    await (await sbt.setAuthorizedUpdater(escrowAddr, true)).wait();
    
    const guild = new ethers.Contract(guildAddr, GuildSBTArtifact.abi, this.signer);
    await (await guild.setAuthorizedUpdater(repEngineAddr, true)).wait();
    await (await guild.setAuthorizedUpdater(escrowAddr, true)).wait();

    const vouch = new ethers.Contract(vouchAddr, VouchRegistryArtifact.abi, this.signer);
    await (await vouch.setLoanEscrow(escrowAddr)).wait();

    // Authenticate deployer to issue SBT
    const deployerAddr = await this.signer!.getAddress();
    await (await sbt.setAuthorizedUpdater(deployerAddr, true)).wait();

    this.addresses = {
      SoulboundToken: sbtAddr,
      GuildSBT: guildAddr,
      VouchRegistry: vouchAddr,
      ReputationEngine: repEngineAddr,
      InterestRateModel: rateModelAddr,
      LoanEscrow: escrowAddr
    };

    return this.addresses;
  }

  async issueDemoSBT(address: string) {
    const sbt = await this.getContract('SoulboundToken');
    const tx = await sbt.mint(address);
    return await tx.wait();
  }

  async createDemoGroup(name: string, members: string[]) {
    const guild = await this.getContract('GuildSBT');
    const tx = await guild.createGroup(name, members);
    return await tx.wait();
  }

  async vouchForDemo(borrower: string, stakeEth: string) {
    const vouch = await this.getContract('VouchRegistry');
    const tx = await vouch.vouch(borrower, { value: ethers.parseEther(stakeEth) });
    return await tx.wait();
  }

  async updateDemoReputation(user: string, score: number) {
    const sbt = await this.getContract('SoulboundToken');
    const tx = await sbt.updateReputation(user, score);
    return await tx.wait();
  }

  async markDemoDefault(loanId: number) {
    const escrow = await this.getContract('LoanEscrow');
    const tx = await escrow.markDefault(loanId);
    return await tx.wait();
  }

  async fastForwardTime(seconds: number) {
    // This only works on local Hardhat nodes
    if (this.provider) {
      await this.provider.send('evm_increaseTime', [seconds]);
      await this.provider.send('evm_mine', []);
    }
  }
  
  getContractAddress(name: string) {
    return (this.addresses as any)[name];
  }
}

export const contractService = new ContractService();

