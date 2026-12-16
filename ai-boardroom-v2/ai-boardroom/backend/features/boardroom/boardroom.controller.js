import DiscussionReport from "../message/discussionReport.model.js";
import { generateBoardroomVerdict } from "./boardroom.service.js";
import { resolveProviderOverride } from "../../shared/agentModelRegistry.js";

export async function createVerdict(req, res) {
  try {
    const {
      sessionId = "",
      topic,
      messages = [],
      ollamaModel = "",
      apiRoutingMode = "",
      localApiProvider = "",
    } = req.body || {};
    if (!topic) return res.status(400).json({ message: "topic is required." });

    const generatedAt = Date.now();
    const result = await generateBoardroomVerdict({
      topic,
      messages,
      ollamaModel,
      localApiProvider,
      providerOverride: resolveProviderOverride(apiRoutingMode),
    });
    const verdict = {
      ...result,
      mode: "boardroom",
      topic,
      sessionId: String(sessionId || "").trim(),
      generatedAt,
    };

    if (verdict.sessionId) {
      await DiscussionReport.findOneAndUpdate(
        { sessionId: verdict.sessionId, topic },
        {
          $set: {
            mode: "boardroom",
            verdict,
            messageCount: Array.isArray(messages) ? messages.length : 0,
            generatedAt,
            updatedAt: generatedAt,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    }

    return res.json({ verdict });
  } catch (error) {
    console.error("Boardroom verdict failed:", error);
    return res.status(500).json({ message: "Failed to generate Boardroom verdict.", error: error.message });
  }
}
