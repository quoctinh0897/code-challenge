export interface Item {
  id: number;
  name: string;
  description: string | null;
  price: number | null;
  category: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateItemInput {
  name: string;
  description?: string | null;
  price?: number | null;
  category?: string | null;
}

export interface UpdateItemInput {
  name?: string;
  description?: string | null;
  price?: number | null;
  category?: string | null;
}

export interface ListItemsFilter {
  name?: string;
  category?: string;
  min_price?: number;
  max_price?: number;
  limit: number;
  offset: number;
}

export interface ListItemsResult {
  items: Item[];
  total: number;
  limit: number;
  offset: number;
}
