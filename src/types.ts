export type LoanStatus = 'Requested' | 'Funded' | 'Active' | 'Repaid' | 'Defaulted';

export interface Loan {
  loanId: number;
  borrower: string;
  principal: number;
  interestAmount: number;
  totalDue: number;
  aprBasisPoints: number;
  durationDays: number;
  fundedAt: number;
  dueDate: number;
  amountRepaid: number;
  status: LoanStatus;
}

export interface CreditProfile {
  reputationScore: number;
  totalLoans: number;
  totalRepaid: number;
  lastUpdated: number;
}

export interface EASAttestation {
  id: string;
  schema: string;
  attester: string;
  recipient: string;
  time: number;
  data: any;
}
