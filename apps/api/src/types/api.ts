export type ApiError = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

export type PaginationQuery = {
  limit?: number;
  offset?: number;
};
