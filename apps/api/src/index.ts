import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

import healthRoutes from "./routes/health.js";
import groupsRoutes from "./routes/groups.js";
import usersRoutes from "./routes/users.js";
import invitationsRoutes from "./routes/invitations.js";
import historyRoutes from "./routes/history.js";
import agentRoutes from "./routes/agent.js";

const app = express();

// Minimal security: restrict CORS
app.use(
  cors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean),
    credentials: true,
  })
);

app.use(express.json({ limit: "256kb" }));
app.use(requestLogger);

// API routes
app.use("/api", healthRoutes);
app.use("/api", groupsRoutes);
app.use("/api", usersRoutes);
app.use("/api", invitationsRoutes);
app.use("/api", historyRoutes);
app.use("/api", agentRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.PORT, () => {
  console.log(`[api] listening on http://localhost:${env.PORT}`);
});
