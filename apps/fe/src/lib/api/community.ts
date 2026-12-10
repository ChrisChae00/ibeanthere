import type {
  CommentLikeResponse,
  CommentListResponse,
  FeedResponse,
  LogComment,
  VoteRequest,
  VoteResponse,
} from '@/types/api';
import { API_BASE_URL, getAuthHeaders, handleResponse, apiFetch } from './client';

const BASE = `${API_BASE_URL}/api/v1/community`;

export async function getFeed(
  params: {
    scope: 'all' | 'following';
    sort: 'latest' | 'week' | 'month';
    cursor?: string;
  },
  // anonymous skips the browser session lookup so server components can call this.
  opts?: { anonymous?: boolean },
): Promise<FeedResponse> {
  const qs = new URLSearchParams({ scope: params.scope, sort: params.sort });
  if (params.cursor) qs.set('cursor', params.cursor);
  // Optional auth: a token fills my_vote; following without one is a 401.
  const headers = opts?.anonymous ? undefined : await getAuthHeaders(false);
  const response = await apiFetch(`${BASE}/feed?${qs}`, {
    method: 'GET',
    headers,
    ...(opts?.anonymous ? { next: { revalidate: 60 } } : {}),
  });
  return handleResponse<FeedResponse>(response);
}

export async function voteLog(visitId: string, body: VoteRequest): Promise<VoteResponse> {
  const headers = await getAuthHeaders();
  const response = await apiFetch(`${BASE}/visits/${visitId}/vote`, {
    method: 'PUT',
    headers,
    body: JSON.stringify(body),
  });
  return handleResponse<VoteResponse>(response);
}

export async function clearVote(visitId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await apiFetch(`${BASE}/visits/${visitId}/vote`, { method: 'DELETE', headers });
  return handleResponse<void>(response);
}

export async function getComments(visitId: string, cursor?: string): Promise<CommentListResponse> {
  const qs = cursor ? `?${new URLSearchParams({ cursor })}` : '';
  // Optional auth: a token fills my_liked and can_delete.
  const headers = await getAuthHeaders(false);
  const response = await apiFetch(`${BASE}/visits/${visitId}/comments${qs}`, { method: 'GET', headers });
  return handleResponse<CommentListResponse>(response);
}

export async function postComment(visitId: string, body: string): Promise<LogComment> {
  const headers = await getAuthHeaders();
  const response = await apiFetch(`${BASE}/visits/${visitId}/comments`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ body }),
  });
  return handleResponse<LogComment>(response);
}

export async function deleteComment(commentId: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await apiFetch(`${BASE}/comments/${commentId}`, { method: 'DELETE', headers });
  return handleResponse<void>(response);
}

export async function setCommentLike(commentId: string, liked: boolean): Promise<CommentLikeResponse> {
  const headers = await getAuthHeaders();
  const response = await apiFetch(`${BASE}/comments/${commentId}/like`, { method: liked ? 'PUT' : 'DELETE', headers });
  return handleResponse<CommentLikeResponse>(response);
}
