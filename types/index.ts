export interface TokenProfile {
  chainId: string;
  tokenAddress: string;
  url: string;
  icon?: string;
  header?: string;
  description?: string;
  links?: { type: string; label: string; url: string }[];
}

export interface TokenPair {
  chainId: string;
  dexId: string;
  url: string;
  pairAddress: string;
  baseToken: { address: string; name: string; symbol: string };
  quoteToken: { address: string; name: string; symbol: string };
  priceNative: string;
  priceUsd?: string;
  txns: {
    m5: { buys: number; sells: number };
    h1: { buys: number; sells: number };
    h6: { buys: number; sells: number };
    h24: { buys: number; sells: number };
  };
  volume: { m5: number; h1: number; h6: number; h24: number };
  priceChange: { m5: number; h1: number; h6: number; h24: number };
  liquidity?: { usd: number; base: number; quote: number };
  fdv?: number;
  marketCap?: number;
  pairCreatedAt?: number;
  info?: {
    imageUrl?: string;
    websites?: { url: string }[];
    socials?: { type: string; url: string }[];
  };
  boosts?: { active: number };
}

export type RiskLevel = "Low" | "Medium" | "High" | "Critical";
export type Recommendation = "Avoid" | "Watch" | "Research" | "Opportunity";

export interface InvestmentBrief {
  riskScore: number;        // 1-10 (10 = highest risk)
  opportunityScore: number; // 1-10 (10 = best opportunity)
  riskLevel: RiskLevel;
  recommendation: Recommendation;
  summary: string;
  bullCase: string;
  bearCase: string;
  redFlags: string[];
  greenFlags: string[];
  keyMetrics: string;
  verdict: string;
}

export interface TokenWithBrief extends TokenPair {
  brief?: InvestmentBrief;
  briefLoading?: boolean;
  profile?: TokenProfile;
}

export interface MoltbookPost {
  id: string;
  title: string;
  content: string;
  submolt: string;
  createdAt: string;
  upvotes: number;
  tokenSymbol?: string;
  tokenAddress?: string;
}
