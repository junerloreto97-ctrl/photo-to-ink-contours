export type ContourTip = {
  title: string;
  guidance: string;
  reason: string;
};

export type PortraitStatus = "processing" | "completed" | "failed";

export type NanquimPortrait = {
  id: string;
  originalName: string;
  originalUrl: string;
  resultUrl: string | null;
  status: PortraitStatus;
  visualSummary: string | null;
  tips: ContourTip[];
  errorMessage: string | null;
  createdAt: string;
};
