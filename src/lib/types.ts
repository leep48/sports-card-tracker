export type SubsetCategory = "base" | "insert" | "autograph" | "relic";

export interface AuthUserSummary {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface AuthState {
  user: AuthUserSummary | null;
  googleAuthConfigured: boolean;
}

export interface PackOddsEntry {
  packFormatName: string;
  packFormatSlug: string;
  oddsText: string;
  oddsDenominator: number;
}

export interface ParallelWithOdds {
  id: string;
  subsetId: string;
  name: string;
  printRun: number | null;
  colorHex: string;
  sortOrder: number;
  hobbyOdds: string | null;
  allOdds: PackOddsEntry[];
}

export interface VariantImageKeys {
  frontThumbKey: string | null;
  frontImageKey: string | null;
  backThumbKey: string | null;
  backImageKey: string | null;
}

export interface SetCardItem {
  id: string;
  setId: string;
  subsetId: string;
  subsetName: string;
  subsetSlug: string;
  subsetCategory: SubsetCategory;
  playerId: string;
  playerName: string;
  cardNumber: string;
  team: string;
  isRookie: boolean;
  coverImage: VariantImageKeys | null;
}

export interface SetListItem {
  id: string;
  slug: string;
  name: string;
  season: string;
  manufacturer: string;
  sport: string;
  cardCount: number;
  subsetCount: number;
  ownedCount: number;
}

export interface SetDetailData {
  set: {
    id: string;
    slug: string;
    name: string;
    season: string;
    manufacturer: string;
    sport: string;
  };
  subsets: Array<{
    id: string;
    slug: string;
    name: string;
    category: SubsetCategory;
  }>;
  cards: SetCardItem[];
  parallelsBySubset: Record<string, ParallelWithOdds[]>;
  imagesByVariant: Record<string, VariantImageKeys>;
  ownedByVariant: Record<string, number>;
}

export interface CollectionItem {
  key: string;
  cardId: string;
  parallelId: string;
  quantity: number;
  cardNumber: string;
  team: string;
  isRookie: boolean;
  frontThumbKey: string | null;
  frontImageKey: string | null;
  backThumbKey: string | null;
  backImageKey: string | null;
  playerName: string;
  setName: string;
  setSlug: string;
  subsetName: string;
  subsetCategory: SubsetCategory;
  parallelName: string;
  printRun: number | null;
  colorHex: string;
  hobbyOdds: string | null;
  allOdds: PackOddsEntry[];
  latestAddedAt: number;
}

export interface EbayListingItem {
  itemId: string;
  title: string;
  price: number;
  currency: string;
  url: string;
  imageUrl?: string;
  buyingOptions: string[];
}

export interface CardEbayListingsOk {
  status: "ok";
  query: string;
  matchScope: "variant" | "card";
  ebaySearchUrl: string;
  totalListings: number;
  sampleSize: number;
  currency: string;
  lowestPrice: number | null;
  medianPrice: number | null;
  highestPrice: number | null;
  listings: EbayListingItem[];
  fetchedAt: number;
  cached: boolean;
}

export type CardEbayListingsResult =
  | CardEbayListingsOk
  | {
      status: "unconfigured";
      query: string;
      ebaySearchUrl: string;
      fetchedAt: number;
      cached: false;
    }
  | {
      status: "error";
      message: string;
      query: string;
      ebaySearchUrl: string;
      fetchedAt: number;
      cached: false;
    };
