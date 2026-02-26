export type TransactionMessage = {
  id: string;
  origin: string;
  destination: string;
  amount: number;
  currency: string;
  status: "pending" | "success" | "error";
};
