import { Request, Response } from "express";
import * as dataService from "../services/data.service";

function pathTable(req: Request): string {
  const t = req.params.table;
  return Array.isArray(t) ? t[0] : t;
}

export async function getTable(req: Request, res: Response) {
  const table = pathTable(req);
  const userId = (req as any).userId;
  try {
    const result = await dataService.queryTable(table, userId, req.query as any);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function postTable(req: Request, res: Response) {
  const table = pathTable(req);
  const userId = (req as any).userId;
  try {
    const result = await dataService.insertRow(table, userId, req.body);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function putTable(req: Request, res: Response) {
  const table = pathTable(req);
  const userId = (req as any).userId;
  try {
    const result = await dataService.upsertRow(table, userId, req.body);
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
}

export async function patchTable(req: Request, res: Response) {
  const table = pathTable(req);
  const { data, filters } = req.body || {};
  const userId = (req as any).userId;

  if (!data || !filters?.length) {
    return res.status(400).json({ error: "data and filters required" });
  }

  try {
    const result = await dataService.patchRow(table, userId, { data, filters });
    res.json(result);
  } catch (err: any) {
    if (err.message === "NO_UPDATABLE_FIELDS") return res.status(400).json({ error: "No updatable fields" });
    if (err.message === "INVALID_FILTERS") return res.status(400).json({ error: "Invalid filters" });
    if (err.message === "NOT_FOUND") return res.status(404).json({ error: "Not found or forbidden" });
    res.status(400).json({ error: err.message });
  }
}

export async function deleteFromTable(req: Request, res: Response) {
  const table = pathTable(req);
  const { filters } = req.body || {};
  const userId = (req as any).userId;

  if (!filters?.length) {
    return res.status(400).json({ error: "filters required" });
  }

  try {
    const result = await dataService.deleteRow(table, userId, { filters });
    res.json(result);
  } catch (err: any) {
    if (err.message === "INVALID_FILTERS") return res.status(400).json({ error: "Invalid filters" });
    res.status(400).json({ error: err.message });
  }
}
