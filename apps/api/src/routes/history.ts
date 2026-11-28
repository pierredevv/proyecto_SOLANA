import { Router, type Router as RouterType } from "express";
import { getGroupHistory, getWalletEvents } from "../controllers/historyController.js";

const router: RouterType = Router();

router.get("/groups/:id/history", getGroupHistory);
router.get("/events", getWalletEvents);

export default router;
