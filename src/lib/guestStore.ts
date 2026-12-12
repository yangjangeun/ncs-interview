import type {
  DebateTurnRow,
  DiscussionSessionRow,
  DiscussionTurnRow,
  PracticeSessionRow,
  PracticeTurnRow,
  SourceDocumentRow,
} from '@/types/database';

/**
 * 회원가입 없이 쓰는 서버 메모리 저장소.
 * 서버리스 인스턴스/재시작 시 비워질 수 있습니다. 로그인하면 DB에 남습니다.
 */
type GuestStore = {
  documents: Map<string, SourceDocumentRow>;
  documentOwners: Map<string, string[]>;
  debateTurns: Map<string, DebateTurnRow[]>;
  discussionSessions: Map<string, DiscussionSessionRow>;
  discussionTurns: Map<string, DiscussionTurnRow[]>;
  practiceSessions: Map<string, PracticeSessionRow>;
  practiceTurns: Map<string, PracticeTurnRow[]>;
};

export function guestStore(): GuestStore {
  const holder = globalThis as typeof globalThis & { __ncsGuestStore?: GuestStore };
  holder.__ncsGuestStore ??= {
    documents: new Map(),
    documentOwners: new Map(),
    debateTurns: new Map(),
    discussionSessions: new Map(),
    discussionTurns: new Map(),
    practiceSessions: new Map(),
    practiceTurns: new Map(),
  };
  return holder.__ncsGuestStore;
}
