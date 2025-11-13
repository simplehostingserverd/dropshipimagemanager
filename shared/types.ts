export interface Product {
  id: number;
  sku: string;
  name: string;
  status: "pending" | "processed" | "approved";
}
export interface Image {
  id: number;
  productId: number;
  url: string;
  status: "pending" | "processed" | "approved";
}