import { Router, type Router as RouterType } from "express";

import {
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

export default router;
