
export interface NotificationItem {
  id: string;
  name: string;
  avatar: string;
  actionKey:
    | "documentUploaded"
    | "documentProcessed"
    | "documentProcessingFailed"
    | "summaryGenerated"
    | "questionsGenerated";
  project: string;
  timeKey: "minAgo" | "hrAgo";
  timeCount: number;
  status: "online" | "offline" | "busy";
}
