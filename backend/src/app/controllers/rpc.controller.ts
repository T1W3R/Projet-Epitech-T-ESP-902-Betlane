import { Request, Response } from "express";
import * as rpcService from "../services/rpc.service";

export async function callRpc(req: Request, res: Response) {
  const fn = req.params.functionName;
  const functionName = Array.isArray(fn) ? fn[0] : fn;
  const userId = (req as any).userId;

  try {
    const result = await rpcService.callRpcFunction(functionName, userId, req.body || {});
    res.json(result);
  } catch (err: any) {
    console.error("RPC Error:", err.message);
    res.status(400).json({ error: err.message });
  }
}
