import {
  FileText,
  HandCoins,
  Landmark,
  Coins,
  BadgeCheck,
  Ban,
  History,
  ReceiptText,
  FileMinus2,
  FilePlus2,
  Undo2,
  UserRoundPen,
  UserPlus,
  UserMinus,
  PencilLine,
  StickyNote,
  FileX2,
  CircleAlert,
} from "@lucide/svelte";
import type { IconComponent } from "$lib/types/icon";
import type {
  SaleStatusEvent,
  SaleStatusEventType,
} from "$lib/api/requests/sales";
import { formatCurrency } from "$lib/utils/numbers";

// Port fiel de placepos desktop (`components/TicketViewer/utils/statusTimeline.ts`).
// Lógica pura y testeable: el componente traduce el `tone` semántico a colores.

export type { SaleStatusEvent, SaleStatusEventType };

// Tono semántico del evento; el componente lo traduce a hsl.
export type TimelineTone = "slate" | "emerald" | "amber" | "violet" | "rose";

export interface TimelineDescriptor {
  label: string;
  icon: IconComponent;
  tone: TimelineTone;
  /**
   * Cómo se muestra `reference`: `number` va pegado al nombre («Nota crédito
   * NC-063»); `detail` va tras un separador («Cliente cambiado · ANA»).
   */
  referenceStyle?: "number" | "detail";
}

// Descriptor por defecto para tipos desconocidos (defensa en el borde): nunca
// debería ocurrir con datos del backend, pero evita romper el render.
const FALLBACK_DESCRIPTOR: TimelineDescriptor = {
  label: "Movimiento",
  icon: History,
  tone: "slate",
};

const DESCRIPTORS: Record<SaleStatusEventType, TimelineDescriptor> = {
  CREATED: { label: "Venta creada", icon: FileText, tone: "slate" },
  COLLECTED: { label: "Cobrada", icon: HandCoins, tone: "emerald" },
  CREDIT_OPENED: { label: "Crédito abierto", icon: Landmark, tone: "amber" },
  INSTALLMENT: { label: "Abono", icon: Coins, tone: "violet" },
  PAID: { label: "Pagada por completo", icon: BadgeCheck, tone: "emerald" },
  VOIDED: { label: "Anulada", icon: Ban, tone: "rose" },
  LOANED: { label: "Mercancía entregada", icon: HandCoins, tone: "amber" },
  ELECTRONIC_INVOICED: {
    label: "Facturada electrónicamente",
    icon: ReceiptText,
    tone: "violet",
    referenceStyle: "number",
  },
  CREDIT_NOTE: {
    label: "Nota crédito",
    icon: FileMinus2,
    tone: "rose",
    referenceStyle: "number",
  },
  DEBIT_NOTE: {
    label: "Nota débito",
    icon: FilePlus2,
    tone: "emerald",
    referenceStyle: "number",
  },
  ELECTRONIC_CREDIT_NOTE: {
    label: "Nota crédito electrónica",
    icon: ReceiptText,
    tone: "violet",
    referenceStyle: "number",
  },
  ELECTRONIC_DEBIT_NOTE: {
    label: "Nota débito electrónica",
    icon: ReceiptText,
    tone: "violet",
    referenceStyle: "number",
  },
  PAYMENT_REVERSED: {
    label: "Pago reversado",
    icon: Undo2,
    tone: "rose",
    referenceStyle: "detail",
  },
  CUSTOMER_CHANGED: {
    label: "Cliente cambiado",
    icon: UserRoundPen,
    tone: "amber",
    referenceStyle: "detail",
  },
  ASSIGNED: {
    label: "Compartido con",
    icon: UserPlus,
    tone: "slate",
    referenceStyle: "number",
  },
  UNASSIGNED: {
    label: "Asignación retirada",
    icon: UserMinus,
    tone: "slate",
    referenceStyle: "detail",
  },
  ORDER_EDITED: { label: "Pedido editado", icon: PencilLine, tone: "amber" },
  TICKET_NOTE_UPDATED: {
    label: "Nota del ticket actualizada",
    icon: StickyNote,
    tone: "slate",
    referenceStyle: "detail",
  },
  // Intentos de FE que no terminaron aceptados (todo intento queda).
  ELECTRONIC_REJECTED: {
    label: "Documento electrónico no aceptado",
    icon: FileX2,
    tone: "rose",
    referenceStyle: "number",
  },
  ELECTRONIC_UNRESOLVED: {
    label: "Envío a la DIAN sin respuesta",
    icon: CircleAlert,
    tone: "amber",
    referenceStyle: "number",
  },
};

// Mapea el tipo de evento a su etiqueta, icono y tono. Puro y testeable.
export const getTimelineDescriptor = (
  eventType: SaleStatusEventType,
): TimelineDescriptor => DESCRIPTORS[eventType] ?? FALLBACK_DESCRIPTOR;

// Etiqueta legible del evento combinando el nombre con el monto cuando aplica
// (crédito abierto y abonos traen monto; los demás eventos no).
export const formatTimelineLabel = (event: SaleStatusEvent): string => {
  const { label, referenceStyle } = getTimelineDescriptor(event.eventType);
  const reference = event.reference?.trim();
  const named =
    reference && referenceStyle === "number"
      ? `${label} ${reference}`
      : reference && referenceStyle === "detail"
        ? `${label} · ${reference}`
        : label;
  if (event.amount !== null && event.amount > 0) {
    return `${named} · ${formatCurrency(event.amount)}`;
  }
  return named;
};

// Normaliza el historial: tolera ausente/vacío y garantiza orden ascendente por
// fecha (el backend ya lo entrega ASC, pero lo reforzamos para no depender de él).
export const prepareTimeline = (
  history?: SaleStatusEvent[] | null,
): SaleStatusEvent[] => {
  if (!history || history.length === 0) return [];
  return [...history].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
};

// Colores (hsl) por tono, para el punto/icono de cada evento en la línea.
export const TIMELINE_TONE_COLORS: Record<
  TimelineTone,
  { fg: string; bg: string }
> = {
  slate: { fg: "hsl(215, 16%, 47%)", bg: "hsla(215, 16%, 47%, 0.12)" },
  emerald: { fg: "hsl(158, 64%, 34%)", bg: "hsla(158, 64%, 38%, 0.12)" },
  amber: { fg: "hsl(32, 95%, 44%)", bg: "hsla(32, 95%, 44%, 0.12)" },
  violet: { fg: "hsl(258, 70%, 56%)", bg: "hsla(258, 70%, 56%, 0.12)" },
  rose: { fg: "hsl(0, 84%, 55%)", bg: "hsla(0, 84%, 55%, 0.12)" },
};
