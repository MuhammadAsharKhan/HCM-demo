import http from "./http";

const unwrap = (response) => response.data.data;

export const smartLeave = (message) =>
  http.post("/ai/smart-leave", { message }).then(unwrap);

// One name on the client: conversationUid. The server keeps the old id alias.
export const chatWithAssistant = (message, conversationUid) =>
  http.post("/ai/chat", { message, conversationUid }).then(unwrap);

export const listConversations = ({ cursor, limit } = {}) =>
  http
    .get("/ai/conversations", { params: { cursor, limit } })
    .then(unwrap);

export const getConversation = (uid) =>
  http.get(`/ai/conversations/${uid}`).then(unwrap);

export const deleteConversation = (uid) =>
  http.delete(`/ai/conversations/${uid}`).then(unwrap);

export const dashboardSummary = (filters) =>
  http.post("/ai/dashboard-summary", filters).then(unwrap);

export const getAiStatus = () => http.get("/ai/status").then(unwrap);
