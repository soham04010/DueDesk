import crypto from "crypto";
import fs from "fs";
import path from "path";
import { Pool } from "pg";
import { buildSeedData, type SeedBundle } from "./seed";
import {
  computeStats,
  type ActivityLog,
  type ActorType,
  type CollectionRequest,
  type ItemStatus,
  type ItemType,
  type RequestDetail,
  type RequestItem,
  type RequestStatus,
  type RequestSummary,
} from "./types";

const USE_POSTGRES = Boolean(process.env.DATABASE_URL?.trim());

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

function makeShareToken(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 22);
  const rand = crypto.randomBytes(4).toString("hex");
  return slug ? `${slug}-${rand}` : rand;
}

function deriveAutoStatus(
  current: RequestStatus,
  items: Pick<RequestItem, "status">[]
): RequestStatus {
  if (items.length === 0) return current;
  const allApproved = items.every((i) => i.status === "approved");
  if (allApproved) return "completed";
  const hasAnyActivity = items.some(
    (i) => i.status === "submitted" || i.status === "approved" || i.status === "rejected"
  );
  if (hasAnyActivity && (current === "draft" || current === "sent" || current === "completed")) {
    return "in_review";
  }
  return current;
}

// ---------------------------------------------------------------------------
// Local JSON File Store (fallback when DATABASE_URL is not configured)
// ---------------------------------------------------------------------------

function getJsonFilePath(): string {
  const localDir = path.join(process.cwd(), "data");
  try {
    fs.mkdirSync(localDir, { recursive: true });
    const testPath = path.join(localDir, ".write-check");
    fs.writeFileSync(testPath, "ok");
    fs.unlinkSync(testPath);
    return path.join(localDir, "duedesk.json");
  } catch {
    const tmpDir = path.join("/tmp", "duedesk-data");
    fs.mkdirSync(tmpDir, { recursive: true });
    return path.join(tmpDir, "duedesk.json");
  }
}

let cachedFilePath: string | null = null;
function jsonPath(): string {
  if (!cachedFilePath) cachedFilePath = getJsonFilePath();
  return cachedFilePath;
}

function readJsonStore(): SeedBundle {
  const fp = jsonPath();
  if (!fs.existsSync(fp)) {
    const seed = buildSeedData();
    writeJsonStore(seed);
    return seed;
  }
  try {
    const raw = fs.readFileSync(fp, "utf-8");
    const parsed = JSON.parse(raw) as SeedBundle;
    if (!Array.isArray(parsed.requests) || !Array.isArray(parsed.items) || !Array.isArray(parsed.activity)) {
      const seed = buildSeedData();
      writeJsonStore(seed);
      return seed;
    }
    return parsed;
  } catch {
    const seed = buildSeedData();
    writeJsonStore(seed);
    return seed;
  }
}

function writeJsonStore(data: SeedBundle): void {
  const fp = jsonPath();
  const tmp = `${fp}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmp, fp);
}

// ---------------------------------------------------------------------------
// PostgreSQL Store (production: Neon / Supabase / Railway)
// ---------------------------------------------------------------------------

declare global {
  // eslint-disable-next-line no-var
  var __duedeskPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __duedeskPgReady: Promise<void> | undefined;
}

function getPool(): Pool {
  if (!global.__duedeskPgPool) {
    global.__duedeskPgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      max: 5,
      ssl:
        process.env.DATABASE_URL?.includes("localhost") || process.env.DATABASE_URL?.includes("127.0.0.1")
          ? undefined
          : { rejectUnauthorized: false },
    });
  }
  return global.__duedeskPgPool;
}

async function ensurePg(): Promise<Pool> {
  const pool = getPool();
  if (!global.__duedeskPgReady) {
    global.__duedeskPgReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS requests (
          id TEXT PRIMARY KEY,
          share_token TEXT UNIQUE NOT NULL,
          title TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          client_name TEXT NOT NULL,
          client_email TEXT NOT NULL DEFAULT '',
          firm_name TEXT NOT NULL DEFAULT 'Your Team',
          due_date TEXT,
          status TEXT NOT NULL DEFAULT 'sent',
          created_via TEXT NOT NULL DEFAULT 'Web App',
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS request_items (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
          section TEXT NOT NULL DEFAULT 'General',
          title TEXT NOT NULL,
          instructions TEXT NOT NULL DEFAULT '',
          item_type TEXT NOT NULL DEFAULT 'file',
          required BOOLEAN NOT NULL DEFAULT TRUE,
          status TEXT NOT NULL DEFAULT 'pending',
          client_response TEXT,
          file_name TEXT,
          file_mime TEXT,
          file_size INTEGER,
          file_data_url TEXT,
          owner_feedback TEXT,
          sort_order INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activity_logs (
          id TEXT PRIMARY KEY,
          request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
          actor TEXT NOT NULL,
          action TEXT NOT NULL,
          detail TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_items_request_id ON request_items(request_id);
        CREATE INDEX IF NOT EXISTS idx_activity_request_id ON activity_logs(request_id);
      `);

      const countRes = await pool.query<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM requests");
      if (Number(countRes.rows[0]?.cnt ?? 0) === 0) {
        const seed = buildSeedData();
        for (const r of seed.requests) {
          await pool.query(
            `INSERT INTO requests (id, share_token, title, description, client_name, client_email, firm_name, due_date, status, created_via, created_at, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
             ON CONFLICT (id) DO NOTHING`,
            [r.id, r.shareToken, r.title, r.description, r.clientName, r.clientEmail, r.firmName, r.dueDate, r.status, r.createdVia, r.createdAt, r.updatedAt]
          );
        }
        for (const i of seed.items) {
          await pool.query(
            `INSERT INTO request_items (id, request_id, section, title, instructions, item_type, required, status, client_response, file_name, file_mime, file_size, file_data_url, owner_feedback, sort_order, updated_at)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
             ON CONFLICT (id) DO NOTHING`,
            [i.id, i.requestId, i.section, i.title, i.instructions, i.itemType, i.required, i.status, i.clientResponse, i.fileName, i.fileMime, i.fileSize, i.fileDataUrl, i.ownerFeedback, i.sortOrder, i.updatedAt]
          );
        }
        for (const a of seed.activity) {
          await pool.query(
            `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at)
             VALUES ($1,$2,$3,$4,$5,$6)
             ON CONFLICT (id) DO NOTHING`,
            [a.id, a.requestId, a.actor, a.action, a.detail, a.createdAt]
          );
        }
      }
    })();
  }
  await global.__duedeskPgReady;
  return pool;
}

// Row mappers
function mapRequestRow(row: Record<string, unknown>): CollectionRequest {
  return {
    id: String(row.id),
    shareToken: String(row.share_token),
    title: String(row.title),
    description: String(row.description ?? ""),
    clientName: String(row.client_name),
    clientEmail: String(row.client_email ?? ""),
    firmName: String(row.firm_name ?? "Your Team"),
    dueDate: row.due_date ? String(row.due_date) : null,
    status: String(row.status) as RequestStatus,
    createdVia: String(row.created_via) as CollectionRequest["createdVia"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function mapItemRow(row: Record<string, unknown>): RequestItem {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    section: String(row.section ?? "General"),
    title: String(row.title),
    instructions: String(row.instructions ?? ""),
    itemType: String(row.item_type) as ItemType,
    required: Boolean(row.required),
    status: String(row.status) as ItemStatus,
    clientResponse: row.client_response != null ? String(row.client_response) : null,
    fileName: row.file_name != null ? String(row.file_name) : null,
    fileMime: row.file_mime != null ? String(row.file_mime) : null,
    fileSize: row.file_size != null ? Number(row.file_size) : null,
    fileDataUrl: row.file_data_url != null ? String(row.file_data_url) : null,
    ownerFeedback: row.owner_feedback != null ? String(row.owner_feedback) : null,
    sortOrder: Number(row.sort_order ?? 0),
    updatedAt: String(row.updated_at),
  };
}

function mapActivityRow(row: Record<string, unknown>): ActivityLog {
  return {
    id: String(row.id),
    requestId: String(row.request_id),
    actor: String(row.actor) as ActorType,
    action: String(row.action),
    detail: String(row.detail),
    createdAt: String(row.created_at),
  };
}

export function getStorageMode(): "postgres" | "local-file" {
  return USE_POSTGRES ? "postgres" : "local-file";
}

// ---------------------------------------------------------------------------
// Public Repository API
// ---------------------------------------------------------------------------

export async function listRequests(): Promise<RequestSummary[]> {
  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const [reqRes, itmRes] = await Promise.all([
      pool.query("SELECT * FROM requests ORDER BY updated_at DESC"),
      pool.query("SELECT request_id, status, required FROM request_items"),
    ]);
    const itemsByReq = new Map<string, Pick<RequestItem, "status" | "required">[]>();
    for (const row of itmRes.rows) {
      const rid = String(row.request_id);
      const list = itemsByReq.get(rid) ?? [];
      list.push({ status: String(row.status) as ItemStatus, required: Boolean(row.required) });
      itemsByReq.set(rid, list);
    }
    return reqRes.rows.map((r) => {
      const req = mapRequestRow(r);
      const stats = computeStats(itemsByReq.get(req.id) ?? [], req.dueDate, req.status);
      return { ...req, stats };
    });
  }

  const store = readJsonStore();
  return [...store.requests]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((req) => {
      const items = store.items.filter((i) => i.requestId === req.id);
      return { ...req, stats: computeStats(items, req.dueDate, req.status) };
    });
}

export async function getRequestById(id: string): Promise<RequestDetail | null> {
  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const reqRes = await pool.query("SELECT * FROM requests WHERE id = $1 LIMIT 1", [id]);
    if (reqRes.rows.length === 0) return null;
    const req = mapRequestRow(reqRes.rows[0]);
    const [itmRes, actRes] = await Promise.all([
      pool.query("SELECT * FROM request_items WHERE request_id = $1 ORDER BY sort_order ASC, id ASC", [id]),
      pool.query("SELECT * FROM activity_logs WHERE request_id = $1 ORDER BY created_at DESC LIMIT 60", [id]),
    ]);
    const items = itmRes.rows.map(mapItemRow);
    const activity = actRes.rows.map(mapActivityRow);
    return { ...req, items, activity, stats: computeStats(items, req.dueDate, req.status) };
  }

  const store = readJsonStore();
  const req = store.requests.find((r) => r.id === id);
  if (!req) return null;
  const items = store.items
    .filter((i) => i.requestId === id)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
  const activity = store.activity
    .filter((a) => a.requestId === id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 60);
  return { ...req, items, activity, stats: computeStats(items, req.dueDate, req.status) };
}

export async function getRequestByToken(shareToken: string): Promise<RequestDetail | null> {
  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const reqRes = await pool.query("SELECT * FROM requests WHERE share_token = $1 LIMIT 1", [shareToken]);
    if (reqRes.rows.length === 0) return null;
    return getRequestById(String(reqRes.rows[0].id));
  }

  const store = readJsonStore();
  const req = store.requests.find((r) => r.shareToken === shareToken);
  if (!req) return null;
  return getRequestById(req.id);
}

export interface CreateRequestPayload {
  title: string;
  description?: string;
  clientName: string;
  clientEmail?: string;
  firmName?: string;
  dueDate?: string | null;
  status?: RequestStatus;
  createdVia?: CollectionRequest["createdVia"];
  items: {
    section?: string;
    title: string;
    instructions?: string;
    itemType?: ItemType;
    required?: boolean;
  }[];
}

export async function createRequest(
  payload: CreateRequestPayload,
  actor: ActorType = "Owner"
): Promise<RequestDetail> {
  const now = new Date().toISOString();
  const id = makeId("req");
  const shareToken = makeShareToken(payload.title);
  const req: CollectionRequest = {
    id,
    shareToken,
    title: payload.title,
    description: payload.description ?? "",
    clientName: payload.clientName,
    clientEmail: payload.clientEmail ?? "",
    firmName: payload.firmName ?? "Your Team",
    dueDate: payload.dueDate || null,
    status: payload.status ?? "sent",
    createdVia: payload.createdVia ?? (actor === "Claude MCP" ? "Claude MCP" : "Web App"),
    createdAt: now,
    updatedAt: now,
  };

  const items: RequestItem[] = payload.items.map((item, idx) => ({
    id: makeId("itm"),
    requestId: id,
    section: item.section?.trim() || "General",
    title: item.title,
    instructions: item.instructions ?? "",
    itemType: item.itemType ?? "file",
    required: item.required ?? true,
    status: "pending",
    clientResponse: null,
    fileName: null,
    fileMime: null,
    fileSize: null,
    fileDataUrl: null,
    ownerFeedback: null,
    sortOrder: idx,
    updatedAt: now,
  }));

  const log: ActivityLog = {
    id: makeId("act"),
    requestId: id,
    actor,
    action: "Created request",
    detail:
      actor === "Claude MCP"
        ? `Generated ${items.length} checklist item(s) for ${req.clientName} via remote MCP.`
        : `Created ${items.length} checklist item(s) for ${req.clientName}.`,
    createdAt: now,
  };

  if (USE_POSTGRES) {
    const pool = await ensurePg();
    await pool.query(
      `INSERT INTO requests (id, share_token, title, description, client_name, client_email, firm_name, due_date, status, created_via, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [req.id, req.shareToken, req.title, req.description, req.clientName, req.clientEmail, req.firmName, req.dueDate, req.status, req.createdVia, req.createdAt, req.updatedAt]
    );
    for (const i of items) {
      await pool.query(
        `INSERT INTO request_items (id, request_id, section, title, instructions, item_type, required, status, client_response, file_name, file_mime, file_size, file_data_url, owner_feedback, sort_order, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [i.id, i.requestId, i.section, i.title, i.instructions, i.itemType, i.required, i.status, i.clientResponse, i.fileName, i.fileMime, i.fileSize, i.fileDataUrl, i.ownerFeedback, i.sortOrder, i.updatedAt]
      );
    }
    await pool.query(
      `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [log.id, log.requestId, log.actor, log.action, log.detail, log.createdAt]
    );
    return { ...req, items, activity: [log], stats: computeStats(items, req.dueDate, req.status) };
  }

  const store = readJsonStore();
  store.requests.push(req);
  store.items.push(...items);
  store.activity.push(log);
  writeJsonStore(store);
  return { ...req, items, activity: [log], stats: computeStats(items, req.dueDate, req.status) };
}

export async function updateRequest(
  id: string,
  patch: Partial<Pick<CollectionRequest, "title" | "description" | "clientName" | "clientEmail" | "firmName" | "dueDate" | "status">>,
  actor: ActorType = "Owner"
): Promise<RequestDetail | null> {
  const now = new Date().toISOString();

  if (USE_POSTGRES) {
    const existing = await getRequestById(id);
    if (!existing) return null;
    const updated = {
      title: patch.title ?? existing.title,
      description: patch.description ?? existing.description,
      clientName: patch.clientName ?? existing.clientName,
      clientEmail: patch.clientEmail ?? existing.clientEmail,
      firmName: patch.firmName ?? existing.firmName,
      dueDate: patch.dueDate !== undefined ? patch.dueDate : existing.dueDate,
      status: patch.status ?? existing.status,
    };
    const pool = await ensurePg();
    await pool.query(
      `UPDATE requests SET title=$1, description=$2, client_name=$3, client_email=$4, firm_name=$5, due_date=$6, status=$7, updated_at=$8 WHERE id=$9`,
      [updated.title, updated.description, updated.clientName, updated.clientEmail, updated.firmName, updated.dueDate, updated.status, now, id]
    );
    const changedKeys = Object.keys(patch).filter((k) => patch[k as keyof typeof patch] !== undefined);
    if (changedKeys.length > 0) {
      await pool.query(
        `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
        [makeId("act"), id, actor, "Updated details", `Updated ${changedKeys.join(", ")}.`, now]
      );
    }
    return getRequestById(id);
  }

  const store = readJsonStore();
  const idx = store.requests.findIndex((r) => r.id === id);
  if (idx === -1) return null;
  const existing = store.requests[idx];
  store.requests[idx] = {
    ...existing,
    ...patch,
    updatedAt: now,
  };
  const changedKeys = Object.keys(patch).filter((k) => patch[k as keyof typeof patch] !== undefined);
  if (changedKeys.length > 0) {
    store.activity.push({
      id: makeId("act"),
      requestId: id,
      actor,
      action: "Updated details",
      detail: `Updated ${changedKeys.join(", ")}.`,
      createdAt: now,
    });
  }
  writeJsonStore(store);
  return getRequestById(id);
}

export async function deleteRequest(id: string): Promise<boolean> {
  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const res = await pool.query("DELETE FROM requests WHERE id = $1", [id]);
    return (res.rowCount ?? 0) > 0;
  }
  const store = readJsonStore();
  const before = store.requests.length;
  store.requests = store.requests.filter((r) => r.id !== id);
  if (store.requests.length === before) return false;
  store.items = store.items.filter((i) => i.requestId !== id);
  store.activity = store.activity.filter((a) => a.requestId !== id);
  writeJsonStore(store);
  return true;
}

export async function addItemsToRequest(
  requestId: string,
  newItems: { section?: string; title: string; instructions?: string; itemType?: ItemType; required?: boolean }[],
  actor: ActorType = "Owner"
): Promise<RequestDetail | null> {
  const existing = await getRequestById(requestId);
  if (!existing) return null;
  const now = new Date().toISOString();
  const startOrder = existing.items.length > 0 ? Math.max(...existing.items.map((i) => i.sortOrder)) + 1 : 0;

  const created: RequestItem[] = newItems.map((item, idx) => ({
    id: makeId("itm"),
    requestId,
    section: item.section?.trim() || "General",
    title: item.title,
    instructions: item.instructions ?? "",
    itemType: item.itemType ?? "file",
    required: item.required ?? true,
    status: "pending",
    clientResponse: null,
    fileName: null,
    fileMime: null,
    fileSize: null,
    fileDataUrl: null,
    ownerFeedback: null,
    sortOrder: startOrder + idx,
    updatedAt: now,
  }));

  const detailText =
    created.length === 1
      ? `Added '${created[0].title}'.`
      : `Added ${created.length} new items: ${created.map((c) => c.title).join(", ")}.`;

  if (USE_POSTGRES) {
    const pool = await ensurePg();
    for (const i of created) {
      await pool.query(
        `INSERT INTO request_items (id, request_id, section, title, instructions, item_type, required, status, client_response, file_name, file_mime, file_size, file_data_url, owner_feedback, sort_order, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [i.id, i.requestId, i.section, i.title, i.instructions, i.itemType, i.required, i.status, i.clientResponse, i.fileName, i.fileMime, i.fileSize, i.fileDataUrl, i.ownerFeedback, i.sortOrder, i.updatedAt]
      );
    }
    const nextStatus = existing.status === "completed" ? "in_review" : existing.status;
    await pool.query("UPDATE requests SET status=$1, updated_at=$2 WHERE id=$3", [nextStatus, now, requestId]);
    await pool.query(
      `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [makeId("act"), requestId, actor, "Added items", detailText, now]
    );
    return getRequestById(requestId);
  }

  const store = readJsonStore();
  store.items.push(...created);
  const rIdx = store.requests.findIndex((r) => r.id === requestId);
  if (rIdx !== -1) {
    store.requests[rIdx].updatedAt = now;
    if (store.requests[rIdx].status === "completed") store.requests[rIdx].status = "in_review";
  }
  store.activity.push({
    id: makeId("act"),
    requestId,
    actor,
    action: "Added items",
    detail: detailText,
    createdAt: now,
  });
  writeJsonStore(store);
  return getRequestById(requestId);
}

export async function updateItem(
  itemId: string,
  patch: Partial<Pick<RequestItem, "section" | "title" | "instructions" | "itemType" | "required" | "status" | "ownerFeedback" | "clientResponse">>,
  actor: ActorType = "Owner"
): Promise<{ item: RequestItem; request: RequestDetail } | null> {
  const now = new Date().toISOString();

  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const res = await pool.query("SELECT * FROM request_items WHERE id = $1 LIMIT 1", [itemId]);
    if (res.rows.length === 0) return null;
    const prev = mapItemRow(res.rows[0]);
    const next: RequestItem = {
      ...prev,
      section: patch.section ?? prev.section,
      title: patch.title ?? prev.title,
      instructions: patch.instructions ?? prev.instructions,
      itemType: patch.itemType ?? prev.itemType,
      required: patch.required ?? prev.required,
      status: patch.status ?? prev.status,
      ownerFeedback: patch.ownerFeedback !== undefined ? patch.ownerFeedback : prev.ownerFeedback,
      clientResponse: patch.clientResponse !== undefined ? patch.clientResponse : prev.clientResponse,
      updatedAt: now,
    };

    await pool.query(
      `UPDATE request_items SET section=$1, title=$2, instructions=$3, item_type=$4, required=$5, status=$6, owner_feedback=$7, client_response=$8, updated_at=$9 WHERE id=$10`,
      [next.section, next.title, next.instructions, next.itemType, next.required, next.status, next.ownerFeedback, next.clientResponse, now, itemId]
    );

    const action =
      patch.status === "approved"
        ? "Approved item"
        : patch.status === "rejected"
          ? "Requested fix"
          : patch.status === "pending"
            ? "Reset item"
            : "Edited item";
    const detail =
      patch.status === "rejected" && patch.ownerFeedback
        ? `Flagged '${next.title}' — ${patch.ownerFeedback}`
        : `${action}: '${next.title}'.`;

    await pool.query(
      `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [makeId("act"), next.requestId, actor, action, detail, now]
    );

    const reqRes = await pool.query("SELECT status FROM requests WHERE id=$1", [next.requestId]);
    const allItemsRes = await pool.query("SELECT status FROM request_items WHERE request_id=$1", [next.requestId]);
    const autoStatus = deriveAutoStatus(
      String(reqRes.rows[0]?.status ?? "sent") as RequestStatus,
      allItemsRes.rows.map((r) => ({ status: String(r.status) as ItemStatus }))
    );
    await pool.query("UPDATE requests SET status=$1, updated_at=$2 WHERE id=$3", [autoStatus, now, next.requestId]);

    const request = await getRequestById(next.requestId);
    if (!request) return null;
    return { item: next, request };
  }

  const store = readJsonStore();
  const idx = store.items.findIndex((i) => i.id === itemId);
  if (idx === -1) return null;
  const prev = store.items[idx];
  const next: RequestItem = {
    ...prev,
    ...patch,
    updatedAt: now,
  };
  store.items[idx] = next;

  const action =
    patch.status === "approved"
      ? "Approved item"
      : patch.status === "rejected"
        ? "Requested fix"
        : patch.status === "pending"
          ? "Reset item"
          : "Edited item";
  const detail =
    patch.status === "rejected" && patch.ownerFeedback
      ? `Flagged '${next.title}' — ${patch.ownerFeedback}`
      : `${action}: '${next.title}'.`;

  store.activity.push({
    id: makeId("act"),
    requestId: next.requestId,
    actor,
    action,
    detail,
    createdAt: now,
  });

  const rIdx = store.requests.findIndex((r) => r.id === next.requestId);
  if (rIdx !== -1) {
    const reqItems = store.items.filter((i) => i.requestId === next.requestId);
    store.requests[rIdx].status = deriveAutoStatus(store.requests[rIdx].status, reqItems);
    store.requests[rIdx].updatedAt = now;
  }

  writeJsonStore(store);
  const request = await getRequestById(next.requestId);
  if (!request) return null;
  return { item: next, request };
}

export async function deleteItem(itemId: string, actor: ActorType = "Owner"): Promise<RequestDetail | null> {
  const now = new Date().toISOString();

  if (USE_POSTGRES) {
    const pool = await ensurePg();
    const res = await pool.query("SELECT * FROM request_items WHERE id = $1 LIMIT 1", [itemId]);
    if (res.rows.length === 0) return null;
    const prev = mapItemRow(res.rows[0]);
    await pool.query("DELETE FROM request_items WHERE id = $1", [itemId]);
    await pool.query("UPDATE requests SET updated_at=$1 WHERE id=$2", [now, prev.requestId]);
    await pool.query(
      `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [makeId("act"), prev.requestId, actor, "Removed item", `Removed '${prev.title}'.`, now]
    );
    return getRequestById(prev.requestId);
  }

  const store = readJsonStore();
  const idx = store.items.findIndex((i) => i.id === itemId);
  if (idx === -1) return null;
  const prev = store.items[idx];
  store.items.splice(idx, 1);
  const rIdx = store.requests.findIndex((r) => r.id === prev.requestId);
  if (rIdx !== -1) store.requests[rIdx].updatedAt = now;
  store.activity.push({
    id: makeId("act"),
    requestId: prev.requestId,
    actor,
    action: "Removed item",
    detail: `Removed '${prev.title}'.`,
    createdAt: now,
  });
  writeJsonStore(store);
  return getRequestById(prev.requestId);
}

export async function reorderItems(requestId: string, orderedItemIds: string[]): Promise<RequestDetail | null> {
  const now = new Date().toISOString();
  if (USE_POSTGRES) {
    const pool = await ensurePg();
    for (let i = 0; i < orderedItemIds.length; i++) {
      await pool.query("UPDATE request_items SET sort_order=$1 WHERE id=$2 AND request_id=$3", [i, orderedItemIds[i], requestId]);
    }
    await pool.query("UPDATE requests SET updated_at=$1 WHERE id=$2", [now, requestId]);
    return getRequestById(requestId);
  }

  const store = readJsonStore();
  orderedItemIds.forEach((id, idx) => {
    const it = store.items.find((x) => x.id === id && x.requestId === requestId);
    if (it) it.sortOrder = idx;
  });
  const rIdx = store.requests.findIndex((r) => r.id === requestId);
  if (rIdx !== -1) store.requests[rIdx].updatedAt = now;
  writeJsonStore(store);
  return getRequestById(requestId);
}

export async function submitClientItem(
  shareToken: string,
  itemId: string,
  submission: {
    clientResponse: string;
    fileName?: string | null;
    fileMime?: string | null;
    fileSize?: number | null;
    fileDataUrl?: string | null;
  }
): Promise<RequestDetail | null> {
  const request = await getRequestByToken(shareToken);
  if (!request) return null;
  const target = request.items.find((i) => i.id === itemId);
  if (!target) return null;

  const now = new Date().toISOString();
  const detail = submission.fileName
    ? `${request.clientName} uploaded '${submission.fileName}' for '${target.title}'.`
    : `${request.clientName} submitted '${target.title}'.`;

  if (USE_POSTGRES) {
    const pool = await ensurePg();
    await pool.query(
      `UPDATE request_items
       SET status='submitted',
           client_response=$1,
           file_name=COALESCE($2, file_name),
           file_mime=COALESCE($3, file_mime),
           file_size=COALESCE($4, file_size),
           file_data_url=COALESCE($5, file_data_url),
           owner_feedback=NULL,
           updated_at=$6
       WHERE id=$7 AND request_id=$8`,
      [
        submission.clientResponse || (submission.fileName ? `Uploaded ${submission.fileName}` : "Confirmed"),
        submission.fileName ?? null,
        submission.fileMime ?? null,
        submission.fileSize ?? null,
        submission.fileDataUrl ?? null,
        now,
        itemId,
        request.id,
      ]
    );
    await pool.query("UPDATE requests SET status='in_review', updated_at=$1 WHERE id=$2", [now, request.id]);
    await pool.query(
      `INSERT INTO activity_logs (id, request_id, actor, action, detail, created_at) VALUES ($1,$2,$3,$4,$5,$6)`,
      [makeId("act"), request.id, "Client", "Submitted item", detail, now]
    );
    return getRequestById(request.id);
  }

  const store = readJsonStore();
  const idx = store.items.findIndex((i) => i.id === itemId && i.requestId === request.id);
  if (idx === -1) return null;
  const prev = store.items[idx];
  store.items[idx] = {
    ...prev,
    status: "submitted",
    clientResponse: submission.clientResponse || (submission.fileName ? `Uploaded ${submission.fileName}` : "Confirmed"),
    fileName: submission.fileName ?? prev.fileName,
    fileMime: submission.fileMime ?? prev.fileMime,
    fileSize: submission.fileSize ?? prev.fileSize,
    fileDataUrl: submission.fileDataUrl ?? prev.fileDataUrl,
    ownerFeedback: null,
    updatedAt: now,
  };
  const rIdx = store.requests.findIndex((r) => r.id === request.id);
  if (rIdx !== -1) {
    store.requests[rIdx].status = "in_review";
    store.requests[rIdx].updatedAt = now;
  }
  store.activity.push({
    id: makeId("act"),
    requestId: request.id,
    actor: "Client",
    action: "Submitted item",
    detail,
    createdAt: now,
  });
  writeJsonStore(store);
  return getRequestById(request.id);
}
