import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import {
  AssistantActionProposal,
  AssistantAttachment,
  AssistantMessage,
  AssistantSession,
} from "../types";
import { useLogistics } from "./LogisticsContext";
import {
  buildAssistantLiveSnapshot,
  executeAssistantAction,
} from "../utils/assistantSnapshot";
import { TabType } from "../components/Navigation";

const STORAGE_KEY_SESSIONS = "isl_logistics_va_sessions_v1";

function createWelcomeMessage(): AssistantMessage {
  return {
    id: "welcome-" + Date.now(),
    sender: "assistant",
    text: "Assalamu'alaikum! Saya **Asisten Virtual Cerdas Islamicity Hub** (bertenaga Gemini 4 Hydrogen). Saya terhubung langsung dengan data gudang, stok kritis & FEFO, Surat Jalan transfer, audit opname, pemasok halal, serta metrik SDGs Anda.\n\nAnda dapat bertanya, mengunggah foto dokumen/rak gudang, mendiktekan perintah suara, atau meminta saya membuatkan draf transfer, sesi opname, program SDGs, maupun mengunduh laporan PDF/CSV secara langsung.",
    timestamp: new Date().toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function createEmptySession(): AssistantSession {
  const nowIso = new Date().toISOString();
  return {
    id: "va-sess-" + Date.now().toString(36),
    title: "Konsultasi Logistik Baru",
    createdAt: nowIso,
    updatedAt: nowIso,
    interactionId: null,
    messages: [createWelcomeMessage()],
  };
}

interface VirtualAssistantContextType {
  sessions: AssistantSession[];
  activeSessionId: string;
  activeSession: AssistantSession;
  isDrawerOpen: boolean;
  setIsDrawerOpen: (open: boolean) => void;
  toggleDrawer: () => void;
  isStreaming: boolean;
  activeTab: TabType;
  createNewSession: () => void;
  selectSession: (sessionId: string) => void;
  deleteSession: (sessionId: string) => void;
  sendMessage: (text: string, attachment?: AssistantAttachment | null) => Promise<void>;
  runActionProposal: (messageId: string, proposalId: string) => string;
}

const VirtualAssistantContext = createContext<VirtualAssistantContextType | undefined>(
  undefined
);

export const VirtualAssistantProvider: React.FC<{
  children: ReactNode;
  activeTab: TabType;
  onNavigate: (tab: TabType) => void;
}> = ({ children, activeTab, onNavigate }) => {
  const logistics = useLogistics();

  const [sessions, setSessions] = useState<AssistantSession[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SESSIONS);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((s: AssistantSession) => ({
            ...s,
            messages: (s.messages || []).map((m) => ({ ...m, isStreaming: false })),
          }));
        }
      }
    } catch {
      // Fallback to fresh session
    }
    return [createEmptySession()];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(
    () => sessions[0]?.id || ""
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  useEffect(() => {
    try {
      // Strip transient previewUrl if huge, keep concise history
      localStorage.setItem(STORAGE_KEY_SESSIONS, JSON.stringify(sessions.slice(0, 15)));
    } catch {
      // Ignore storage quota overflow gracefully
    }
  }, [sessions]);

  // Global keyboard shortcut Alt+A to toggle Virtual Assistant Drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "a" || e.key === "A")) {
        e.preventDefault();
        setIsDrawerOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) || sessions[0];

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => !prev);
  }, []);

  const createNewSession = useCallback(() => {
    const fresh = createEmptySession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveSessionId(fresh.id);
  }, []);

  const selectSession = useCallback((sessionId: string) => {
    setActiveSessionId(sessionId);
  }, []);

  const deleteSession = useCallback(
    (sessionId: string) => {
      setSessions((prev) => {
        const remaining = prev.filter((s) => s.id !== sessionId);
        if (remaining.length === 0) {
          const fresh = createEmptySession();
          setActiveSessionId(fresh.id);
          return [fresh];
        }
        if (activeSessionId === sessionId) {
          setActiveSessionId(remaining[0].id);
        }
        return remaining;
      });
    },
    [activeSessionId]
  );

  const sendMessage = useCallback(
    async (text: string, attachment?: AssistantAttachment | null) => {
      const trimmed = text.trim();
      if ((!trimmed && !attachment?.data) || isStreaming) return;

      const targetSessionId = activeSession?.id;
      if (!targetSessionId) return;

      const nowTime = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const userMsg: AssistantMessage = {
        id: "u-" + Date.now().toString(36),
        sender: "user",
        text: trimmed || "Analisis foto logistik terlampir",
        timestamp: nowTime,
        attachment: attachment
          ? { previewUrl: attachment.previewUrl, fileName: attachment.fileName }
          : undefined,
      };

      const aiMsgId = "a-" + (Date.now() + 1).toString(36);
      const placeholderAiMsg: AssistantMessage = {
        id: aiMsgId,
        sender: "assistant",
        text: "",
        timestamp: nowTime,
        thoughts: [],
        toolTraces: [],
        proposedActions: [],
        isStreaming: true,
      };

      setSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== targetSessionId) return sess;
          const isFirstUserTurn = sess.messages.filter((m) => m.sender === "user").length === 0;
          const nextTitle = isFirstUserTurn
            ? (trimmed || "Analisis Dokumen Foto").slice(0, 44)
            : sess.title;
          return {
            ...sess,
            title: nextTitle,
            updatedAt: new Date().toISOString(),
            messages: [...sess.messages, userMsg, placeholderAiMsg],
          };
        })
      );

      setIsStreaming(true);

      const updateAiMessage = (
        updater: (msg: AssistantMessage) => AssistantMessage,
        newInteractionId?: string | null
      ) => {
        setSessions((prev) =>
          prev.map((sess) => {
            if (sess.id !== targetSessionId) return sess;
            return {
              ...sess,
              interactionId:
                newInteractionId !== undefined ? newInteractionId : sess.interactionId,
              updatedAt: new Date().toISOString(),
              messages: sess.messages.map((m) => (m.id === aiMsgId ? updater(m) : m)),
            };
          })
        );
      };

      try {
        const liveSnapshot = buildAssistantLiveSnapshot({
          warehouses: logistics.warehouses,
          products: logistics.products,
          transfers: logistics.transfers,
          opnames: logistics.opnames,
          logs: logistics.logs,
          suppliers: logistics.suppliers,
          purchaseOrders: logistics.purchaseOrders,
          sdgInitiatives: logistics.sdgInitiatives,
          sdgTargets: logistics.sdgTargets,
          activeWarehouseId: logistics.activeWarehouseId,
          activeTab,
        });

        const response = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            previousInteractionId: activeSession?.interactionId || undefined,
            liveSnapshot,
            attachment: attachment
              ? { mimeType: attachment.mimeType, data: attachment.data }
              : undefined,
          }),
        });

        if (!response.ok) {
          let errText = `Gagal terhubung ke Asisten Virtual (HTTP ${response.status}).`;
          try {
            const errJson = await response.json();
            if (errJson?.error) errText = errJson.error;
          } catch {
            // keep HTTP status message
          }
          updateAiMessage((m) => ({
            ...m,
            text: errText,
            isStreaming: false,
            isError: true,
          }));
          return;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          updateAiMessage((m) => ({
            ...m,
            text: "Stream respons dari server tidak tersedia.",
            isStreaming: false,
            isError: true,
          }));
          return;
        }

        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() || "";

          for (const block of blocks) {
            const dataLine = block
              .split("\n")
              .find((line) => line.startsWith("data: "));
            if (!dataLine) continue;

            try {
              const event = JSON.parse(dataLine.slice(6));

              if (event.type === "text_delta" && event.text) {
                updateAiMessage((m) => ({
                  ...m,
                  text: m.text + event.text,
                }));
              } else if (event.type === "thought" && event.text) {
                updateAiMessage((m) => ({
                  ...m,
                  thoughts: [...(m.thoughts || []), event.text],
                }));
              } else if (event.type === "tool_status" && event.trace) {
                updateAiMessage((m) => {
                  const existing = m.toolTraces || [];
                  if (existing.some((t) => t.id === event.trace.id)) return m;
                  return {
                    ...m,
                    toolTraces: [...existing, event.trace],
                  };
                });
              } else if (event.type === "action_proposal" && event.proposal) {
                updateAiMessage((m) => {
                  const existing = m.proposedActions || [];
                  if (existing.some((a) => a.id === event.proposal.id)) return m;
                  return {
                    ...m,
                    proposedActions: [...existing, event.proposal],
                  };
                });
              } else if (event.type === "done") {
                updateAiMessage(
                  (m) => ({
                    ...m,
                    text:
                      m.text.trim() ||
                      (m.proposedActions && m.proposedActions.length > 0
                        ? "Silakan tinjau dan jalankan tindakan yang telah saya siapkan di bawah ini."
                        : "Permintaan telah diproses."),
                    isStreaming: false,
                  }),
                  event.interactionId ?? null
                );
              } else if (event.type === "error") {
                updateAiMessage((m) => ({
                  ...m,
                  text: event.error || "Terjadi kesalahan saat memproses AI.",
                  isStreaming: false,
                  isError: true,
                }));
              }
            } catch {
              // ignore malformed chunk
            }
          }
        }

        // Ensure streaming flag cleared
        updateAiMessage((m) => ({ ...m, isStreaming: false }));
      } catch (err: any) {
        updateAiMessage((m) => ({
          ...m,
          text:
            err?.message ||
            "Koneksi ke server Asisten Virtual terputus. Periksa koneksi jaringan Anda.",
          isStreaming: false,
          isError: true,
        }));
      } finally {
        setIsStreaming(false);
      }
    },
    [activeSession, isStreaming, logistics, activeTab]
  );

  const runActionProposal = useCallback(
    (messageId: string, proposalId: string): string => {
      const targetMsg = activeSession?.messages.find((m) => m.id === messageId);
      const proposal = targetMsg?.proposedActions?.find((p) => p.id === proposalId);
      if (!proposal) return "Aksi tidak ditemukan.";

      const resultMsg = executeAssistantAction({
        proposal,
        onNavigate,
        logistics,
      });

      setSessions((prev) =>
        prev.map((sess) => {
          if (sess.id !== activeSession.id) return sess;
          return {
            ...sess,
            messages: sess.messages.map((m) => {
              if (m.id !== messageId) return m;
              return {
                ...m,
                proposedActions: (m.proposedActions || []).map((act: AssistantActionProposal) =>
                  act.id === proposalId
                    ? { ...act, executed: true, executionResult: resultMsg }
                    : act
                ),
              };
            }),
          };
        })
      );

      return resultMsg;
    },
    [activeSession, logistics, onNavigate]
  );

  return (
    <VirtualAssistantContext.Provider
      value={{
        sessions,
        activeSessionId: activeSession?.id || "",
        activeSession,
        isDrawerOpen,
        setIsDrawerOpen,
        toggleDrawer,
        isStreaming,
        activeTab,
        createNewSession,
        selectSession,
        deleteSession,
        sendMessage,
        runActionProposal,
      }}
    >
      {children}
    </VirtualAssistantContext.Provider>
  );
};

export const useVirtualAssistant = () => {
  const ctx = useContext(VirtualAssistantContext);
  if (!ctx) {
    throw new Error(
      "useVirtualAssistant must be used within a VirtualAssistantProvider"
    );
  }
  return ctx;
};
