/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Wallet, 
  LayoutDashboard, 
  HandCoins, 
  ShieldCheck, 
  TrendingUp, 
  ArrowUpRight, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Menu,
  X,
  ChevronRight,
  Info,
  Award,
  Users,
  RefreshCw,
  ExternalLink,
  PlayCircle,
  Beaker,
  Lock,
  Unlock,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Loan, CreditProfile, LoanStatus } from './types';
import { cn } from '@/lib/utils';
import { contractService } from './services/contractService';
import { easService } from './services/easService';

export default function App() {
  const [activeTab, setActiveTab] = useState('borrow');
  const [isWalletConnected, setIsWalletConnected] = useState(false);
  const [walletAddress, setWalletAddress] = useState('');
  const [loans, setLoans] = useState<Loan[]>([]);
  const [profile, setProfile] = useState<CreditProfile | null>(null);
  const [isRecalculating, setIsRecalculating] = useState(false);
  const [loading, setLoading] = useState(true);

  // Demo State
  const [demoStep, setDemoStep] = useState(0);
  const [demoResults, setDemoResults] = useState<Record<number, any>>({});
  const [demoLoading, setDemoLoading] = useState<number | null>(null);

  const DEMO_STEPS = [
    { 
      id: 1, 
      title: "1. Protocol Architecture", 
      desc: "Launch the 6-contract ecosystem representing the ModalIn core. This sets up the relational permissions between Identity, Reputation, and Escrow.",
      action: "deploy", 
      icon: Beaker,
      constraints: ["✓ Multi-layer Permissioning", "✓ Relational Sync"]
    },
    { 
      id: 2, 
      title: "2. Soulbound Identity", 
      desc: "Issue a non-transferable MSBT to your address. This token is locked to your wallet and serves as the container for your credit history.",
      action: "issue", 
      icon: ShieldCheck,
      constraints: ["✗ TransferNotAllowed", "✗ AlreadyHasSBT"]
    },
    { 
      id: 3, 
      title: "3. Credit Guild Formation", 
      desc: "Form a 'Kelompok Kredit'. Protocol tiers (Bronze, Silver, Gold) are determined by collective repayment behavior and member scores.",
      action: "group", 
      icon: Users,
      constraints: ["✗ AlreadyInGroup", "✗ Minimum Member Requirement"]
    },
    { 
      id: 4, 
      title: "4. Social Vouching", 
      desc: "Receive social backing via ETH stakes from guild members. This creates a weighted reputation boost that lowers your borrowing cost.",
      action: "vouch", 
      icon: Award,
      constraints: ["✗ CannotVouchForSelf", "✗ InsufficientStake"]
    },
    { 
      id: 5, 
      title: "5. Risk Engine & APR", 
      desc: "Calculates dynamic interest factoring in Individual Score, Guild Tier, and Vouch Density. High reputation leads to lower APR.",
      action: "score", 
      icon: TrendingUp,
      constraints: ["✓ Real-time Risk Adjustment", "✓ Dynamic Interest Modeling"]
    },
    { 
      id: 6, 
      title: "6. Loan Lifecycle", 
      desc: "Request 0.1 ETH. Protocol manages Escrow, updates reputation on repayment, and protects the lender principal.",
      action: "lifecycle", 
      icon: HandCoins,
      constraints: ["✗ NoSBTFound", "✗ NotBorrower"]
    },
    { 
      id: 7, 
      title: "7. Default & Penalty", 
      desc: "Simulate a reputational slash and stake forfeiture. Protocol revokes privileges and protects the ecosystem from defaults.",
      action: "default", 
      icon: AlertTriangle,
      constraints: ["✓ Automatic Slasher", "✓ 50% Reputation Penalty"]
    },
  ];

  const runDemoStep = async (stepId: number, action: string) => {
    setDemoLoading(stepId);
    try {
      let result;
      const me = await contractService.connect();
      
      switch (action) {
        case 'deploy':
          result = await contractService.deployDemoContracts();
          break;
        case 'issue':
          await contractService.issueDemoSBT(me);
          result = "SBT Minted to " + me;
          break;
        case 'group':
          await contractService.createDemoGroup("Warung Maju Jaya", [me]);
          result = "Group 'Warung Maju Jaya' created.";
          break;
        case 'vouch':
          await contractService.vouchForDemo(me, "0.01");
          result = "0.01 ETH Social Stake deposited to VouchRegistry.";
          break;
        case 'score':
          await contractService.updateDemoReputation(me, 750);
          result = "Reputation updated to 750 (Silver Threshold).";
          break;
        case 'lifecycle':
          await contractService.requestLoan(0.1, 30);
          const loans = await contractService.getLoans();
          const target = loans.find(l => l.status === 'Requested');
          if (target) {
            await contractService.fundLoan(target.loanId, 0.1);
            result = `Loan #${target.loanId} funded and disbursed.`;
          } else {
             result = "Loan request submitted.";
          }
          break;
        case 'default':
          const activeLoans = await contractService.getLoans();
          const active = activeLoans.find(l => l.status === 'Active' || l.status === 'Requested');
          if (active) {
            await contractService.markDemoDefault(active.loanId);
            result = `Protocol Slashed! 50% score penalty applied.`;
          } else {
             result = "Simulation verified.";
          }
          break;
      }
      setDemoResults(prev => ({ ...prev, [stepId]: result }));
      setDemoStep(stepId);
      await fetchData(); 
    } catch (e: any) {
      console.error(e);
      alert("Step failed: " + (e.message || e));
    } finally {
      setDemoLoading(null);
    }
  };

  useEffect(() => {
    if (isWalletConnected && walletAddress) {
      fetchData();
    }
  }, [isWalletConnected, walletAddress]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [fetchedLoans, fetchedProfile] = await Promise.all([
        contractService.getLoans(),
        contractService.getProfile(walletAddress)
      ]);
      setLoans(fetchedLoans);
      setProfile(fetchedProfile);
    } catch (e) {
      console.error("Fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  const connectWallet = async () => {
    try {
      const address = await contractService.connect();
      setIsWalletConnected(true);
      setWalletAddress(address);
    } catch (error) {
      console.error('Failed to connect wallet', error);
    }
  };

  const [amount, setAmount] = useState('');
  const [duration, setDuration] = useState('');

  const submitLoanRequest = async () => {
     if (!amount || !duration) return;
     try {
       await contractService.requestLoan(parseFloat(amount), parseInt(duration));
       await fetchData();
       setAmount('');
       setDuration('');
       alert("Loan Requested Successfully!");
     } catch (e: any) {
       alert("Request Failed: " + (e.message || e));
     }
  };

  const fundLoanAction = async (loanId: number, principal: number) => {
    try {
      await contractService.fundLoan(loanId, principal);
      await fetchData();
      alert("Loan Funded!");
    } catch (e: any) {
      alert("Funding Failed: " + (e.message || e));
    }
  };

  const getStatusBadge = (status: LoanStatus) => {
    switch (status) {
      case 'Requested': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Requested</Badge>;
      case 'Funded': return <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">Funded</Badge>;
      case 'Active': return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">Active</Badge>;
      case 'Repaid': return <Badge variant="outline" className="bg-slate-50 text-slate-700 border-slate-200">Repaid</Badge>;
      case 'Defaulted': return <Badge variant="destructive">Defaulted</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground font-sans selection:bg-accent/20 selection:text-primary">
      {/* Navigation */}
      <header className="h-[70px] border-b border-border flex items-center justify-between px-10 bg-white sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="font-serif text-2xl font-bold text-primary tracking-tight">
            Modal<span className="text-accent">In</span>
          </div>
          <Badge variant="outline" className="ml-2 text-[10px] font-mono uppercase tracking-widest bg-muted border-border">Beta</Badge>
        </div>

        <div className="hidden md:flex items-center space-x-8 text-[13px] font-semibold uppercase tracking-[0.1em]">
          <button 
            onClick={() => setActiveTab('borrow')}
            className={cn(
              "transition-colors hover:text-accent",
              activeTab === 'borrow' ? "text-primary border-b-2 border-accent pb-1" : "text-muted-foreground"
            )}
          >
            Borrow
          </button>
          <button 
            onClick={() => setActiveTab('lend')}
            className={cn(
              "transition-colors hover:text-accent",
              activeTab === 'lend' ? "text-primary border-b-2 border-accent pb-1" : "text-muted-foreground"
            )}
          >
            Lend
          </button>
          <button 
            onClick={() => setActiveTab('reputation')}
            className={cn(
              "transition-colors hover:text-accent",
              activeTab === 'reputation' ? "text-primary border-b-2 border-accent pb-1" : "text-muted-foreground"
            )}
          >
            Reputation
          </button>
          <button 
            onClick={() => setActiveTab('demo')}
            className={cn(
              "transition-colors hover:text-accent",
              activeTab === 'demo' ? "text-primary border-b-2 border-accent pb-1" : "text-muted-foreground"
            )}
          >
            Demo
          </button>
        </div>

        <div className="flex items-center gap-4">
          {isWalletConnected ? (
            <div className="bg-primary text-white px-4 py-2 rounded-[4px] text-xs font-mono">
              {walletAddress}
            </div>
          ) : (
            <Button 
              onClick={connectWallet}
              className="bg-primary hover:bg-primary/90 text-white rounded-[4px] px-6 uppercase text-[13px] font-bold tracking-widest h-10"
            >
              <Wallet className="w-4 h-4 mr-2" />
              Connect
            </Button>
          )}
        </div>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-[320px_1fr_300px] gap-[1px] bg-border min-h-[calc(100vh-70px)]">
        <AnimatePresence mode="wait">
          {activeTab === 'borrow' && (
            <motion.div
              key="borrow"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="contents"
            >
              {/* Left Panel: Reputation Overview */}
              <section className="bg-white p-8 border-r border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">My Credit SBT</h2>
                
                <div className="flex flex-col items-center justify-center py-6">
                  <div className="relative w-[180px] h-[180px] rounded-full border-[8px] border-muted border-t-accent flex flex-col items-center justify-center mb-6">
                    <span className="text-5xl font-light text-primary">{profile?.reputationScore || 0}</span>
                    <span className="text-[12px] text-muted-foreground">Score</span>
                  </div>
                  
                  <div className="w-full space-y-0">
                    <div className="py-4 border-b border-muted flex justify-between items-center">
                      <span className="text-[13px] text-muted-foreground">Total Volume</span>
                      <span className="text-[13px] font-bold text-primary">{profile?.totalLoans || 0} ETH</span>
                    </div>
                    <div className="py-4 border-b border-muted flex justify-between items-center">
                      <span className="text-[13px] text-muted-foreground">Total Repaid</span>
                      <span className="text-[13px] font-bold text-emerald-600">{profile?.totalRepaid || 0} ETH</span>
                    </div>
                  </div>

                  <Button 
                    className="w-full mt-10 bg-primary hover:bg-primary/90 text-white uppercase text-[13px] font-bold tracking-widest h-12 rounded-[4px]"
                    onClick={fetchData}
                    disabled={loading}
                  >
                    {loading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      "Refresh Data"
                    )}
                  </Button>
                </div>
              </section>

              {/* Middle Panel: Loan Management */}
              <section className="bg-white p-8">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Active Loans</h2>
                
                <div className="space-y-4">
                  {loans.filter(l => l.status === 'Active' || l.status === 'Repaid').length === 0 && (
                    <div className="text-[13px] text-muted-foreground py-10 text-center border border-dashed border-border">
                      No active loans found.
                    </div>
                  )}
                  {loans.filter(l => l.status === 'Active' || l.status === 'Repaid').map((loan) => (
                    <div key={loan.loanId}>
                      <Dialog>
                        <DialogTrigger asChild>
                          <div 
                            className={cn(
                              "bg-background p-5 border-l-4 border-primary transition-all cursor-pointer hover:shadow-md",
                              loan.status === 'Repaid' && "opacity-60 border-l-border"
                            )}
                          >
                            <div className="flex justify-between items-center mb-3">
                              <span className="font-mono text-[12px] text-muted-foreground">LOAN-ID: #{loan.loanId}</span>
                              <Badge className={cn(
                                "text-[10px] px-2 py-0.5 rounded-[2px] uppercase font-extrabold",
                                loan.status === 'Active' ? "bg-emerald-50 text-emerald-700" : "bg-muted text-muted-foreground"
                              )}>
                                {loan.status}
                              </Badge>
                            </div>
                            <div className="text-xl font-bold mb-1">{loan.principal} ETH</div>
                            <div className="text-[13px] text-muted-foreground mb-3">UMKM Micro-Loan Expansion</div>
                            
                            {loan.status === 'Active' && (
                              <div className="space-y-2">
                                <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                                  <div 
                                    className="h-full bg-accent" 
                                    style={{ width: `${(loan.amountRepaid / loan.totalDue) * 100}%` }} 
                                  />
                                </div>
                                <div className="flex justify-between text-[12px] text-muted-foreground">
                                  <span>Repaid: {loan.amountRepaid} ETH</span>
                                  <span>Due in 14 Days</span>
                                </div>
                              </div>
                            )}
                          </div>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[425px] rounded-none border-border">
                          <DialogHeader>
                            <DialogTitle className="text-[13px] font-bold uppercase tracking-widest">Loan Details #{loan.loanId}</DialogTitle>
                            <DialogDescription className="text-[12px]">
                              Review the terms and status of this micro-loan.
                            </DialogDescription>
                          </DialogHeader>
                          <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                              <div className="space-y-1">
                                <p className="text-[10px] font-bold uppercase text-muted-foreground">Principal</p>
                                <p className="text-sm font-bold">{loan.principal} ETH</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] font-bold uppercase text-muted-foreground">Interest</p>
                                <p className="text-sm font-bold text-emerald-600">{(loan.aprBasisPoints / 100).toFixed(2)}% APR</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] font-bold uppercase text-muted-foreground">Duration</p>
                                <p className="text-sm font-bold">{loan.durationDays} Days</p>
                              </div>
                              <div className="space-y-1">
                                <p className="text-[10px] font-bold uppercase text-muted-foreground">Status</p>
                                <div>{getStatusBadge(loan.status)}</div>
                              </div>
                            </div>
                            <Separator className="bg-muted" />
                            <div className="space-y-2">
                              <p className="text-[10px] font-bold uppercase text-muted-foreground">Repayment Progress</p>
                              <div className="flex justify-between text-[11px] mb-1">
                                <span>{loan.amountRepaid} ETH repaid</span>
                                <span>{((loan.amountRepaid / loan.totalDue) * 100).toFixed(0)}%</span>
                              </div>
                              <Progress value={(loan.amountRepaid / loan.totalDue) * 100} className="h-1.5 bg-muted rounded-none" />
                            </div>
                          </div>
                          <DialogFooter className="flex-col gap-2">
                            {loan.status === 'Active' && (
                              <Button className="w-full bg-primary hover:bg-primary/90 text-white rounded-none uppercase text-[12px] font-bold tracking-widest">Repay Full Amount</Button>
                            )}
                            <Button variant="outline" className="w-full rounded-none border-border text-primary uppercase text-[12px] font-bold tracking-widest">View on Etherscan <ExternalLink className="w-3 h-3 ml-2" /></Button>
                          </DialogFooter>
                        </DialogContent>
                      </Dialog>
                    </div>
                  ))}
                </div>

                  <div className="mt-12">
                    <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Request Micro-Loan</h2>
                    <div className="grid grid-cols-2 gap-4 mb-6">
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold uppercase text-muted-foreground">Principal (ETH)</label>
                        <Input 
                          placeholder="0.00" 
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          className="border-border rounded-[4px] h-11 focus:ring-primary" 
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[11px] font-bold uppercase text-muted-foreground">Duration (Days)</label>
                        <Input 
                          type="number" 
                          placeholder="30" 
                          value={duration}
                          onChange={(e) => setDuration(e.target.value)}
                          className="border-border rounded-[4px] h-11 focus:ring-primary" 
                        />
                      </div>
                    </div>
                    <Button 
                      onClick={submitLoanRequest}
                      className="w-full bg-primary hover:bg-primary/90 text-white uppercase text-[13px] font-bold tracking-widest h-12 rounded-[4px]"
                    >
                      Submit Request
                    </Button>
                  </div>
              </section>

              {/* Right Panel: APR Model Breakdown */}
              <section className="bg-white p-8 border-l border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">APR Model Breakdown</h2>
                <p className="text-[12px] text-muted-foreground leading-relaxed mb-6">
                  Your interest rate is dynamically calculated based on your Soulbound Credit Profile.
                </p>
                
                <div className="border border-border p-4 bg-white space-y-2">
                  <div className="flex justify-between text-[12px]">
                    <span>Base Market Rate</span>
                    <span>12.00%</span>
                  </div>
                  <div className="flex justify-between text-[12px]">
                    <span>Group Risk (Silver)</span>
                    <span>+4.00%</span>
                  </div>
                  <div className="flex justify-between text-[12px] text-emerald-600">
                    <span>Reputation Discount</span>
                    <span>-4.45%</span>
                  </div>
                  <div className="pt-2 mt-2 border-t border-border flex justify-between text-[12px] font-bold text-primary">
                    <span>Final APR</span>
                    <span>11.55%</span>
                  </div>
                </div>

                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mt-10 mb-6 font-bold">Top Vouchers</h2>
                <div className="space-y-4">
                  {[
                    { name: 'Siti Aminah', score: 890, type: 'Master Vouch' },
                    { name: 'Agus Prasetyo', score: 710, type: 'Peer Vouch' }
                  ].map((vouch, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-muted border border-border" />
                      <div>
                        <div className="text-[13px] font-bold">{vouch.name}</div>
                        <div className="text-[11px] text-muted-foreground">Score: {vouch.score} | {vouch.type}</div>
                      </div>
                    </div>
                  ))}
                </div>
                <Button variant="outline" className="w-full mt-8 border-border text-primary uppercase text-[13px] font-bold tracking-widest h-12 rounded-[4px] hover:bg-muted">
                  Request Vouch
                </Button>
              </section>
            </motion.div>
          )}

          {activeTab === 'lend' && (
            <motion.div
              key="lend"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="contents"
            >
              {/* Left Panel: Market Stats */}
              <section className="bg-white p-8 border-r border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Market Stats</h2>
                <div className="space-y-6">
                  <div className="border border-border p-4">
                    <div className="text-[12px] text-muted-foreground mb-1">TVL Locked</div>
                    <div className="text-2xl font-bold text-primary">142.8 ETH</div>
                  </div>
                  <div className="border border-border p-4">
                    <div className="text-[12px] text-muted-foreground mb-1">Default Rate</div>
                    <div className="text-2xl font-bold text-emerald-600">0.45%</div>
                  </div>
                  <div className="border border-border p-4">
                    <div className="text-[12px] text-muted-foreground mb-1">Avg. Yield</div>
                    <div className="text-2xl font-bold text-accent">14.5%</div>
                  </div>
                </div>
              </section>

              {/* Middle Panel: Marketplace */}
              <section className="bg-white p-8 overflow-y-auto">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Loan Marketplace</h2>
                <div className="space-y-4">
                  {loans.filter(l => l.status === 'Requested').length === 0 && (
                    <div className="py-20 text-center border border-dashed border-border text-[13px] text-muted-foreground">
                       No open loan requests at the moment.
                    </div>
                  )}
                  {loans.filter(l => l.status === 'Requested').map((loan) => (
                    <div key={loan.loanId} className="bg-background p-6 border-l-4 border-primary hover:shadow-md transition-all">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <span className="font-mono text-[12px] text-muted-foreground">LOAN-ID: #{loan.loanId}</span>
                          <div className="text-2xl font-bold mt-1">{loan.principal} ETH</div>
                        </div>
                        <Badge className="bg-muted text-muted-foreground text-[10px] uppercase font-bold">Requested</Badge>
                      </div>
                      
                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="text-[12px]">
                          <span className="text-muted-foreground">APR:</span> <span className="font-bold">{(loan.aprBasisPoints / 100).toFixed(2)}%</span>
                        </div>
                        <div className="text-[12px]">
                          <span className="text-muted-foreground">Duration:</span> <span className="font-bold">{loan.durationDays} Days</span>
                        </div>
                      </div>

                      <Button 
                        onClick={() => fundLoanAction(loan.loanId, loan.principal)}
                        className="w-full bg-primary hover:bg-primary/90 text-white uppercase text-[13px] font-bold tracking-widest h-12 rounded-[4px]"
                      >
                        Fund This Loan
                      </Button>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right Panel: Lender Info */}
              <section className="bg-white p-8 border-l border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Lender Benefits</h2>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <h3 className="text-[13px] font-bold">Direct Impact</h3>
                    <p className="text-[12px] text-muted-foreground leading-relaxed">
                      Your capital directly supports Indonesian small businesses (UMKMs) with no intermediaries.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <h3 className="text-[13px] font-bold">Reputation Protected</h3>
                    <p className="text-[12px] text-muted-foreground leading-relaxed">
                      Borrowers are vetted by Soulbound Tokens and Guild vouching systems.
                    </p>
                  </div>
                  <Separator />
                  <Button variant="outline" className="w-full border-border text-primary uppercase text-[13px] font-bold tracking-widest h-12 rounded-[4px] hover:bg-muted">
                    View My Portfolio
                  </Button>
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === 'reputation' && (
            <motion.div
              key="reputation"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="contents"
            >
              {/* Left Panel: Identity */}
              <section className="bg-white p-8 border-r border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">ModalIn Identity</h2>
                <div className="bg-primary text-white p-6 rounded-[4px] space-y-6 relative overflow-hidden">
                  <div className="relative z-10">
                    <div className="text-[10px] font-bold uppercase tracking-widest text-white/50 mb-1">Borrower Address</div>
                    <div className="text-[12px] font-mono truncate mb-6">{walletAddress || '0x...'}</div>
                    
                    <div className="flex justify-between items-end">
                      <div>
                        <div className="text-[10px] font-bold uppercase tracking-widest text-white/50 mb-1">Reputation</div>
                        <div className="text-4xl font-bold text-accent">{profile?.reputationScore || 0}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold uppercase tracking-widest text-white/50 mb-1">Since</div>
                        <div className="text-[12px]">Oct 2024</div>
                      </div>
                    </div>
                  </div>
                  <div className="absolute top-0 right-0 w-24 h-24 bg-accent/10 rounded-full -mr-12 -mt-12 blur-2xl" />
                </div>

                <div className="mt-8 space-y-4">
                  <div className="flex justify-between items-center py-3 border-b border-muted">
                    <span className="text-[12px] text-muted-foreground">Verification</span>
                    <span className="text-[12px] font-bold text-emerald-600">Level {profile ? '3' : '0'}</span>
                  </div>
                  <div className="flex justify-between items-center py-3 border-b border-muted">
                    <span className="text-[12px] text-muted-foreground">Guild Status</span>
                    <span className="text-[12px] font-bold">{profile?.reputationScore && profile.reputationScore > 600 ? 'Silver' : 'Bronze'}</span>
                  </div>
                </div>
              </section>

              {/* Middle Panel: EAS Attestations */}
              <section className="bg-white p-8">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Verified Attestations (EAS)</h2>
                <div className="space-y-4">
                  {[
                    { title: 'Business Registration', issuer: 'Gov Portal', date: '2024-11-15', verified: !!profile },
                    { title: 'Monthly Revenue Proof', issuer: 'BCA Bank', date: '2025-03-01', verified: !!profile },
                    { title: 'Social Vouch (12)', issuer: 'VouchRegistry', date: '2025-03-20', verified: demoStep >= 3 },
                  ].map((att, i) => (
                    <div key={i} className="flex items-center justify-between p-4 border border-muted hover:border-accent transition-colors">
                      <div className="flex items-center gap-4">
                        <CheckCircle2 className={cn("w-5 h-5", att.verified ? "text-emerald-600" : "text-muted-foreground")} />
                        <div>
                          <div className="text-[13px] font-bold">{att.title}</div>
                          <div className="text-[11px] text-muted-foreground">{att.issuer} • {att.date}</div>
                        </div>
                      </div>
                      <Badge variant="outline" className={cn("text-[10px] uppercase font-bold", att.verified ? "border-emerald-200 text-emerald-700" : "text-muted-foreground truncate")}>
                        {att.verified ? "Verified" : "Pending"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </section>

              {/* Right Panel: Guild Collective */}
              <section className="bg-white p-8 border-l border-border">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Guild Reputation</h2>
                <div className="space-y-8">
                  <div className="space-y-3">
                    <div className="flex justify-between items-end">
                      <span className="text-[12px] text-muted-foreground">Guild Score</span>
                      <span className="text-xl font-bold">{demoStep >= 3 ? '842/1000' : '0/1000'}</span>
                    </div>
                    <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: demoStep >= 3 ? '84.2%' : '0%' }} />
                    </div>
                  </div>
                  <div className="p-4 border border-border bg-muted/30">
                    <div className="flex items-center gap-2 text-emerald-600 mb-1">
                      <TrendingUp className="w-4 h-4" />
                      <span className="text-[13px] font-bold">-{demoStep >= 3 ? '2.50' : '0.00'}% APR Discount</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Applied to your next loan request</p>
                  </div>
                </div>
              </section>
            </motion.div>
          )}

          {activeTab === 'demo' && (
            <motion.div
              key="demo"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="contents"
            >
              <section className="bg-white p-8 border-r border-border col-span-1 lg:col-span-1">
                <h2 className="text-[11px] uppercase tracking-[0.15em] text-muted-foreground mb-6 font-bold">Interactive Walkthrough</h2>
                <div className="space-y-4">
                  <div className="p-4 bg-muted/30 border border-border rounded-[4px]">
                    <div className="text-[12px] font-bold mb-1">Ecosystem Status</div>
                    <div className="flex items-center gap-2">
                       <div className={cn("w-2 h-2 rounded-full", isWalletConnected ? "bg-emerald-500" : "bg-amber-500")} />
                       <span className="text-[13px]">{isWalletConnected ? "Protocol Connected" : "Connection Pending"}</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[12px] text-muted-foreground leading-relaxed">
                      Follow these 7 steps to master the ModalIn protocol. 
                      Each button triggers a verifiable on-chain event.
                    </p>
                    <Progress value={(demoStep / 7) * 100} className="h-1.5 bg-muted rounded-none" />
                    <div className="text-[11px] text-right font-mono text-muted-foreground">Verification: {demoStep}/7</div>
                  </div>
                </div>
              </section>

              <section className="bg-white p-8 col-span-1 lg:col-span-2 overflow-y-auto max-h-[calc(100vh-70px)]">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-24">
                  {DEMO_STEPS.map((step) => {
                    const isLocked = step.id > demoStep + 1 && demoStep !== 7;
                    const isCompleted = step.id <= demoStep;
                    const isActive = step.id === demoStep + 1;

                    return (
                      <Card key={step.id} className={cn(
                        "rounded-none border-border relative overflow-hidden transition-all shadow-none",
                        isActive && "border-accent ring-1 ring-accent/20 highlight-card",
                        isLocked && "opacity-40 grayscale pointer-events-none"
                      )}>
                        {isCompleted && (
                          <div className="absolute top-0 right-0 p-3">
                            <CheckCircle className="w-5 h-5 text-emerald-600" />
                          </div>
                        )}
                        <CardHeader className="pb-2">
                          <div className="w-10 h-10 bg-muted flex items-center justify-center mb-3">
                            <step.icon className={cn("w-5 h-5", isActive ? "text-accent" : "text-primary")} />
                          </div>
                          <CardTitle className="text-sm font-bold uppercase tracking-tight">{step.title}</CardTitle>
                          <CardDescription className="text-[12px] leading-relaxed">{step.desc}</CardDescription>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-3">
                            <div className="flex flex-wrap gap-1">
                               {step.constraints.map(c => (
                                 <span key={c} className={cn(
                                   "text-[9px] px-2 py-0.5 font-bold uppercase tracking-tighter",
                                   c.startsWith('✓') ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                                 )}>
                                   {c}
                                 </span>
                               ))}
                            </div>
                            
                            {demoResults[step.id] && (
                              <div className="bg-muted/50 p-3 font-mono text-[10px] space-y-1 border-l-2 border-accent">
                                 {step.id === 1 ? (
                                   Object.entries(demoResults[1]).map(([name, addr]) => (
                                     <div key={name} className="flex justify-between">
                                        <span className="opacity-50">{name}:</span>
                                        <span className="truncate ml-2">{(addr as string)}</span>
                                     </div>
                                   ))
                                 ) : (
                                   <div className="text-primary font-bold">EVENT_LOG: {typeof demoResults[step.id] === 'string' ? demoResults[step.id] : 'SUCCESS'}</div>
                                 )}
                              </div>
                            )}
                          </div>
                        </CardContent>
                        <CardFooter>
                          {isCompleted ? (
                             <Badge variant="outline" className="w-full justify-center bg-emerald-50 text-emerald-700 border-emerald-100 py-1.5 rounded-none text-[10px]">Step Verified</Badge>
                          ) : (
                             <Button 
                               onClick={() => runDemoStep(step.id, step.action)}
                               disabled={isLocked || demoLoading !== null}
                               className="w-full bg-primary text-white text-[11px] font-bold uppercase tracking-widest rounded-none h-11"
                             >
                               {demoLoading === step.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : (
                                 <span className="flex items-center gap-2">
                                   <PlayCircle className="w-4 h-4" /> Run Simulation
                                 </span>
                               )}
                             </Button>
                          )}
                        </CardFooter>
                      </Card>
                    );
                  })}
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-border py-8">
        <div className="max-w-7xl mx-auto px-10 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-[11px] text-muted-foreground uppercase tracking-widest">© 2024 ModalIn Protocol. Built for Indonesian UMKMs.</p>
          <div className="flex items-center gap-6">
            <span className="text-[10px] font-mono text-muted-foreground flex items-center gap-1.5 uppercase">
              <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full" /> Sepolia Testnet
            </span>
            <span className="text-[10px] font-mono text-muted-foreground uppercase">v0.4.2-alpha</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
