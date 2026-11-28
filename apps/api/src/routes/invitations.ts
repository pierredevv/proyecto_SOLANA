import { Router, type Router as RouterType } from "express";
import {
  getInvitation,
  getInvitationsByWallet,
  postInvitation,
} from "../controllers/invitationsController.js";

const router: RouterType = Router();

router.post("/invitations", postInvitation);
router.get("/invitations", getInvitationsByWallet);
router.get("/invitations/:code", getInvitation);

export default router;
