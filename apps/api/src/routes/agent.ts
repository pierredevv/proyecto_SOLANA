import { Router, type Router as RouterType } from "express";

import {
  groupStatusParamsSchema,
  groupStatusRequest,
  parseGroupRequest,
  parseRequestSchema,
  parseSourceRequest,
  planGroupRequest,
  planRequestSchema,
  sourceRequestSchema,
} from "../controllers/agentController.js";
import { validate } from "../middleware/validate.js";

const router: RouterType = Router();

// AI proposals only. The backend never signs: the wallet must confirm explicitly.
router.post("/agent/parse", validate(parseRequestSchema), parseGroupRequest);
router.post("/agent/from-source", validate(sourceRequestSchema), parseSourceRequest);
router.post("/agent/plan", validate(planRequestSchema), planGroupRequest);

// Read-only: decodes on-chain accounts with the generated IDL. No keys, no signing.
router.get(
  "/agent/groups/:groupId",
  validate(groupStatusParamsSchema, "params"),
  groupStatusRequest,
);

export default router;
