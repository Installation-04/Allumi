import "server-only";
import { requireRole } from "@/modules/companies";
import { UUID, type StockUnit } from "@/modules/stock";
import { AppError } from "@/platform/errors";
import { withCompany, type CompanyContext } from "@/platform/tenant";
import { requireOrderAccess } from "./orders";

const pageSize = 25;

type Line = {
  index: number;
  description: string;
  unit: StockUnit;
  ordered: string;
  received: string;
  reserved: string;
  remaining: string;
};

type HistoryEntry = {
  id: string;
  documentId: string | null;
  state: "DRAFT" | "POSTED" | "VOID" | "RELEASED";
  number: string | null;
  reference: string | null;
  date: string;
  released: string | null;
  sources: { index: number; unit: StockUnit; milli: string }[];
};

type OrderBillingLedger = {
  number: string;
  status: "CONFIRMED" | "CANCELLED";
  lines: Line[];
  entries: HistoryEntry[];
  page: number;
  pages: number;
};

export async function getOrderBillingLedger(actor: CompanyContext, orderId: string, page = 1): Promise<OrderBillingLedger> {
  if (!UUID.test(orderId) || !Number.isSafeInteger(page) || page < 1 || page > 1_000_000) {
    throw new AppError("purchaseOrders.notFound");
  }
  return withCompany(actor, async tx => {
    await requireOrderAccess(tx);
    await requireRole(tx, "ledger.read");

    // A single snapshot keeps the outstanding quantities and the history consistent during posting or deletion.
    const [result] = await tx.$queryRaw<(Omit<OrderBillingLedger, "page" | "pages"> & { page: bigint; pages: bigint })[]>`
      WITH target AS (
        SELECT company_id, id, status, number, payload
        FROM purchase_order
        WHERE company_id=${actor.companyId}::uuid AND id=${orderId}::uuid AND status IN ('CONFIRMED','CANCELLED')
      ), reservations AS (
        SELECT b.id, b.company_id, b.document_id, b.created_at, b.released_at, b.sources
        FROM order_bill_draft b JOIN target o ON b.company_id=o.company_id AND b.order_id=o.id
      ), reserved AS (
        SELECT (source->>'index')::int AS line_index, sum((source->>'milli')::bigint) AS milli
        FROM reservations b CROSS JOIN LATERAL jsonb_array_elements(b.sources) source
        WHERE b.released_at IS NULL GROUP BY 1
      ), received AS (
        SELECT r.line_index, sum(r.delta) AS milli
        FROM order_receipt r JOIN target o ON r.company_id=o.company_id AND r.order_id=o.id
        GROUP BY r.line_index
      ), totals AS (
        SELECT greatest(1, (count(*)+${pageSize - 1})/${pageSize}) AS pages FROM reservations
      ), paging AS (
        SELECT least(${page}::bigint, pages) AS page, pages FROM totals
      ), recent AS (
        SELECT * FROM reservations ORDER BY created_at DESC, id DESC
        LIMIT ${pageSize} OFFSET (SELECT (page-1)*${pageSize} FROM paging)
      )
      SELECT o.number, o.status, p.page, p.pages,
        (SELECT jsonb_agg(jsonb_build_object(
          'index', l.ordinal-1, 'description', l.value->>'description', 'unit', l.value->>'unit',
          'ordered', q.milli::text, 'received', coalesce(r.milli,0)::text,
          'reserved', coalesce(b.milli,0)::text, 'remaining', (q.milli-coalesce(b.milli,0))::text
        ) ORDER BY l.ordinal)
          FROM jsonb_array_elements(o.payload->'lines') WITH ORDINALITY l(value,ordinal)
          CROSS JOIN LATERAL (SELECT ((l.value->>'quantity')::numeric*1000)::bigint AS milli) q
          LEFT JOIN reserved b ON b.line_index=l.ordinal-1
          LEFT JOIN received r ON r.line_index=l.ordinal-1) AS lines,
        coalesce((SELECT jsonb_agg(jsonb_build_object(
          'id', b.id, 'documentId', d.id, 'state', coalesce(d.status::text,'RELEASED'),
          'number', d.number, 'reference', d.supplier_reference, 'sources', b.sources,
          'date', (b.created_at AT TIME ZONE 'America/Toronto')::date::text,
          'released', (b.released_at AT TIME ZONE 'America/Toronto')::date::text
        ) ORDER BY b.created_at DESC, b.id DESC)
          FROM recent b LEFT JOIN purchase_document d ON d.company_id=b.company_id AND d.id=b.document_id),'[]') AS entries
      FROM target o CROSS JOIN paging p`;
    if (!result) throw new AppError("purchaseOrders.notFound");
    return { ...result, page: Number(result.page), pages: Number(result.pages) };
  });
}
