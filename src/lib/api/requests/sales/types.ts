// Contratos de ventas (pos_api, camelCase en la respuesta).

export type TicketType = "ORDER" | "SALE";

export type SaleListItem = {
  id: number;
  ticketType: TicketType;
  ticketNumber: string;
  saleNumber: string | null;
  total: number;
  cost: number;
  profit: number;
  margin: number;
  customerName: string;
  createdAt: string;
};

export type SaleLine = {
  id: number;
  name: string;
  quantity: number;
  price: number;
  total: number;
  note: string | null;
};

export type SalePayment = {
  id: number;
  paymentMethod: "CASH" | "TRANSFER" | "CREDIT";
  amountDue: number;
  amountPaid: number;
  changeAmount: number;
  bankName: string | null;
  createdAt: string;
};

export type SaleCredit = {
  id: number;
  totalAmount: number;
  paidAmount: number;
  balance: number;
  dueDate: string;
  status: "PENDING" | "PARTIAL" | "PAID";
  createdAt: string;
};

// Línea de tiempo de estados de la venta/pedido (pos_api la entrega en
// `statusHistory`, ASC por fecha). Paridad con placepos desktop.
export type SaleStatusEventType =
  | "CREATED"
  | "COLLECTED"
  | "CREDIT_OPENED"
  | "INSTALLMENT"
  | "PAID"
  | "VOIDED"
  | "LOANED"
  | "ELECTRONIC_INVOICED"
  | "CREDIT_NOTE"
  | "DEBIT_NOTE"
  | "ELECTRONIC_CREDIT_NOTE"
  | "ELECTRONIC_DEBIT_NOTE"
  | "PAYMENT_REVERSED"
  | "CUSTOMER_CHANGED"
  | "ASSIGNED"
  | "UNASSIGNED"
  | "ORDER_EDITED"
  | "TICKET_NOTE_UPDATED"
  | "ELECTRONIC_REJECTED"
  | "ELECTRONIC_UNRESOLVED";

export type SaleStatusEvent = {
  eventType: SaleStatusEventType;
  amount: number | null;
  createdBy: string | null;
  createdAt: string;
  /**
   * Dato del evento: número de la nota o del documento electrónico, cliente
   * nuevo, empleado o nota del ticket. Ausente en un pos_api anterior.
   */
  reference?: string | null;
};

export type SaleDetail = {
  id: number;
  ticketType: TicketType;
  ticketNumber: string;
  saleNumber: string | null;
  total: number;
  cost: number;
  profit: number;
  margin: number;
  customerName: string;
  // Número de documento del cliente (CC/NIT, `customers.doc_number`). `null`
  // si no lo tiene o si es venta de mostrador. El recibo pinta la línea
  // "Documento:" SOLO cuando hay valor. Opcional por tolerancia a version-skew.
  customerDocNumber?: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  lines: SaleLine[];
  payments: SalePayment[];
  credit: SaleCredit | null;
  // Historial de estados para la Línea de tiempo (solo visible para admin).
  // Opcional por tolerancia a respuestas legadas/caché sin el campo.
  statusHistory?: SaleStatusEvent[];
};

export type SalesListParams = {
  limit?: number;
  ticket_type?: TicketType;
  date_from?: string;
  date_to?: string;
};
