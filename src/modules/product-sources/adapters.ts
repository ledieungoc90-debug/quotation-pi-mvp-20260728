import type { ProductOption } from "@/components/document/product-picker-model";

export type SourcedProductOption = ProductOption & {
  sourceId: string;
  sourceRecordId: string;
  sourceName: string;
};

export interface ProductSourceAdapter {
  listProducts(query?: string): Promise<SourcedProductOption[]>;
  getProduct(recordId: string): Promise<SourcedProductOption | null>;
}
